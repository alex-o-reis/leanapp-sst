<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/Nr28Helper.php';
require_once __DIR__ . '/SstMailer.php';

/**
 * Motor de regras e disparo automático de lembretes por e-mail
 * para Planos de Ação próximos do vencimento ou atrasados.
 */
class SstLembretesHelper
{
    /**
     * Lista todas as regras cadastradas com nome da obra vinculada.
     */
    public static function listarRegras(): array
    {
        return Model::query(
            "SELECT r.*, o.nome AS obra_nome, b.codigo AS base_codigo
             FROM planos_acao_lembretes_regras r
             LEFT JOIN obras o ON o.id = r.obra_id
             LEFT JOIN bases b ON b.id = o.base_id
             ORDER BY r.ativo DESC, r.dias_antecedencia DESC, r.id DESC"
        )->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Lista histórico recente dos lembretes enviados/simulados.
     */
    public static function listarLogs(int $limit = 60): array
    {
        $limit = max(1, min(200, $limit));
        return Model::query(
            "SELECT l.*, pa.assunto AS plano_assunto, pa.prazo AS plano_prazo,
                    o.nome AS obra_nome, b.codigo AS base_codigo
             FROM planos_acao_lembretes_logs l
             LEFT JOIN planos_acao pa ON pa.id = l.plano_acao_id
             LEFT JOIN vistorias v ON v.id = pa.vistoria_id
             LEFT JOIN obras o ON o.id = v.obra_id
             LEFT JOIN bases b ON b.id = v.base_id
             ORDER BY l.id DESC
             LIMIT {$limit}"
        )->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Calcula os planos em aberto que entram na janela de disparo (a partir de X dias antes do prazo).
     */
    public static function listarPendenciasElegiveis(?array $regras = null, ?int $regraFiltroId = null): array
    {
        date_default_timezone_set('America/Sao_Paulo');
        $hoje = date('Y-m-d');
        $regras = $regras ?? self::listarRegras();

        $planos = Model::query(
            "SELECT pa.*, v.obra_id, v.base_id, v.data_vistoria,
                    o.nome AS obra_nome, b.codigo AS base_codigo,
                    vr.item_codigo_snapshot, vr.item_descricao_snapshot,
                    nr.tipo_sm, nr.grau_i, nr.total_empregados, nr.reincidencia_confirmada
             FROM planos_acao pa
             INNER JOIN vistorias v ON v.id = pa.vistoria_id
             INNER JOIN vistoria_respostas vr ON vr.id = pa.resposta_id
             LEFT JOIN enquadramentos_nr28 nr ON nr.resposta_id = pa.resposta_id
             LEFT JOIN obras o ON o.id = v.obra_id
             LEFT JOIN bases b ON b.id = v.base_id
             WHERE pa.status != 'Concluída'
               AND pa.prazo IS NOT NULL
               AND pa.prazo != ''
             ORDER BY pa.prazo ASC, pa.id DESC"
        )->fetchAll(PDO::FETCH_ASSOC);

        $hojeTs = strtotime($hoje);
        $elegiveis = [];

        foreach ($regras as $regra)
        {
            if ((int) ($regra['ativo'] ?? 0) !== 1)
            {
                continue;
            }
            if ($regraFiltroId !== null && (int) $regra['id'] !== $regraFiltroId)
            {
                continue;
            }

            $diasAnt = max(0, (int) ($regra['dias_antecedencia'] ?? 0));
            $incAtrasados = (int) ($regra['incluir_atrasados'] ?? 1) === 1;
            $regraObraId = !empty($regra['obra_id']) ? (int) $regra['obra_id'] : null;

            foreach ($planos as $p)
            {
                if ($regraObraId !== null && (int) ($p['obra_id'] ?? 0) !== $regraObraId)
                {
                    continue;
                }

                $prazoIso = substr(trim((string) $p['prazo']), 0, 10);
                $prazoTs = strtotime($prazoIso);
                if ($prazoTs === false)
                {
                    continue;
                }

                $diasRestantes = (int) round(($prazoTs - $hojeTs) / 86400);
                $dentroDaJanela = ($diasRestantes >= 0 && $diasRestantes <= $diasAnt) || ($incAtrasados && $diasRestantes < 0);
                if (!$dentroDaJanela)
                {
                    continue;
                }

                $jaEnviadoHoje = Model::query(
                    "SELECT id FROM planos_acao_lembretes_logs
                     WHERE regra_id = ? AND plano_acao_id = ? AND data_referencia = ? AND modo_envio != 'erro'
                     LIMIT 1",
                    [(int) $regra['id'], (int) $p['id'], $hoje]
                )->fetch(PDO::FETCH_ASSOC);

                $elegiveis[] = [
                    'regra' => $regra,
                    'plano' => $p,
                    'dias_restantes' => $diasRestantes,
                    'data_referencia' => $hoje,
                    'ja_enviado_hoje' => (bool) $jaEnviadoHoje
                ];
            }
        }

        return $elegiveis;
    }

    /**
     * Executa o motor de automação: envia/registra os lembretes elegíveis sem duplicar no mesmo dia.
     * Quando $forcarTeste = true, dispara imediatamente mesmo sem elegível ou já enviado hoje (para validação).
     */
    public static function processar(bool $forcarTeste = false, ?int $regraId = null): array
    {
        date_default_timezone_set('America/Sao_Paulo');
        $hoje = date('Y-m-d');
        $regras = self::listarRegras();
        $elegiveis = self::listarPendenciasElegiveis($regras, $regraId);

        $enviados = 0;
        $simulados = 0;
        $pulados = 0;
        $erros = 0;
        $detalhes = [];

        foreach ($elegiveis as $item)
        {
            if (!$forcarTeste && $item['ja_enviado_hoje'])
            {
                $pulados++;
                continue;
            }

            $res = self::despacharItem($item['regra'], $item['plano'], (int) $item['dias_restantes'], $hoje, $forcarTeste);
            $detalhes[] = $res;
            if ($res['modo_envio'] === 'smtp')
            {
                $enviados++;
            }
            elseif ($res['modo_envio'] === 'simulado')
            {
                $simulados++;
            }
            else
            {
                $erros++;
            }
        }

        // Caso seja teste manual em uma regra e não havia planos dentro da janela exata,
        // dispara um e-mail demonstrativo usando o próximo plano em aberto (ou exemplo).
        if ($forcarTeste && count($detalhes) === 0 && $regraId !== null)
        {
            $regraAlvo = null;
            foreach ($regras as $r)
            {
                if ((int) $r['id'] === $regraId)
                {
                    $regraAlvo = $r;
                    break;
                }
            }
            if ($regraAlvo)
            {
                $planoRef = Model::query(
                    "SELECT pa.*, v.obra_id, v.base_id, o.nome AS obra_nome, b.codigo AS base_codigo
                     FROM planos_acao pa
                     INNER JOIN vistorias v ON v.id = pa.vistoria_id
                     LEFT JOIN obras o ON o.id = v.obra_id
                     LEFT JOIN bases b ON b.id = v.base_id
                     WHERE pa.status != 'Concluída'
                     ORDER BY pa.prazo ASC, pa.id DESC
                     LIMIT 1"
                )->fetch(PDO::FETCH_ASSOC);

                if (!$planoRef)
                {
                    $planoRef = [
                        'id' => 0,
                        'assunto' => 'Exemplo de Plano de Ação SST (Teste da Automação)',
                        'acao_corretiva' => 'Regularizar item de segurança conforme NR aplicável e anexar evidência.',
                        'responsavel' => 'Responsável SST',
                        'empresa' => 'Obra Demo',
                        'obra_nome' => 'Todas as Obras',
                        'base_codigo' => 'SST',
                        'prazo' => date('Y-m-d', strtotime('+' . max(1, (int) $regraAlvo['dias_antecedencia']) . ' days'))
                    ];
                }
                $prazoTs = strtotime(substr((string) ($planoRef['prazo'] ?? $hoje), 0, 10));
                $diasRest = $prazoTs ? (int) round(($prazoTs - strtotime($hoje)) / 86400) : (int) $regraAlvo['dias_antecedencia'];

                $res = self::despacharItem($regraAlvo, $planoRef, $diasRest, $hoje, true);
                $detalhes[] = $res;
                if ($res['modo_envio'] === 'smtp') $enviados++;
                elseif ($res['modo_envio'] === 'simulado') $simulados++;
                else $erros++;
            }
        }

        return [
            'data_referencia' => $hoje,
            'total_elegiveis' => count($elegiveis),
            'enviados_smtp' => $enviados,
            'simulados' => $simulados,
            'pulados_duplicidade' => $pulados,
            'erros' => $erros,
            'detalhes' => $detalhes
        ];
    }

    private static function despacharItem(array $regra, array $plano, int $diasRestantes, string $hoje, bool $isTeste): array
    {
        $prefixoTeste = $isTeste ? '[TESTE] ' : '';
        $obraLabel = trim((string) (($plano['base_codigo'] ?? '') . ' · ' . ($plano['obra_nome'] ?? 'Obra')), ' ·');
        $assuntoPlano = (string) ($plano['assunto'] ?: ($plano['item_descricao_snapshot'] ?? 'Plano de Ação SST'));
        $prazoBr = !empty($plano['prazo']) ? date('d/m/Y', strtotime(substr((string) $plano['prazo'], 0, 10))) : '—';

        if ($diasRestantes < 0)
        {
            $urgenciaTxt = 'ATRASADO há ' . abs($diasRestantes) . ' dia(s)';
        }
        elseif ($diasRestantes === 0)
        {
            $urgenciaTxt = 'VENCE HOJE (' . $prazoBr . ')';
        }
        else
        {
            $urgenciaTxt = 'Vence em ' . $diasRestantes . ' dia(s) (' . $prazoBr . ')';
        }

        $assuntoEmail = $prefixoTeste . '[LeanApp SST] Lembrete de Prazo (' . $urgenciaTxt . ') — ' . $assuntoPlano;
        $corpoTexto = "LeanApp SST - Lembrete Automático de Plano de Ação\n"
            . "Situação do prazo: {$urgenciaTxt}\n"
            . "Obra / Base: {$obraLabel}\n"
            . "Assunto / Critério: {$assuntoPlano}\n"
            . "Ação Corretiva: " . ($plano['acao_corretiva'] ?? 'Não informada') . "\n"
            . "Responsável: " . ($plano['responsavel'] ?? 'Não definido') . "\n"
            . "Regra configurada: avisar a partir de " . (int) ($regra['dias_antecedencia'] ?? 0) . " dia(s) antes do prazo.\n";

        $corpoHtml = '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">'
            . '<div style="background:#08283B;color:#fff;padding:16px 20px;"><strong>LeanApp SST · Lembrete de Plano de Ação</strong></div>'
            . '<div style="padding:20px;color:#1e293b;line-height:1.5;">'
            . '<p style="margin:0 0 12px 0;">Olá <strong>' . htmlspecialchars((string) ($regra['nome_destinatario'] ?: $regra['email']), ENT_QUOTES, 'UTF-8') . '</strong>,</p>'
            . '<p style="margin:0 0 14px 0;">O seguinte Plano de Ação entrou na janela de alerta (<strong>' . htmlspecialchars($urgenciaTxt, ENT_QUOTES, 'UTF-8') . '</strong>):</p>'
            . '<table style="width:100%;border-collapse:collapse;font-size:14px;">'
            . '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;"><strong>Obra / Base</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' . htmlspecialchars($obraLabel, ENT_QUOTES, 'UTF-8') . '</td></tr>'
            . '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;"><strong>Assunto</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' . htmlspecialchars($assuntoPlano, ENT_QUOTES, 'UTF-8') . '</td></tr>'
            . '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;"><strong>Responsável</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' . htmlspecialchars((string) ($plano['responsavel'] ?? '—'), ENT_QUOTES, 'UTF-8') . '</td></tr>'
            . '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;"><strong>Prazo Final</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0;"><strong>' . htmlspecialchars($prazoBr, ENT_QUOTES, 'UTF-8') . '</strong></td></tr>'
            . '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;"><strong>Ação Corretiva</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' . htmlspecialchars((string) ($plano['acao_corretiva'] ?? '—'), ENT_QUOTES, 'UTF-8') . '</td></tr>'
            . '</table>'
            . '<p style="margin:14px 0 0 0;font-size:12px;color:#64748b;">Regra automática: iniciar avisos a partir de ' . (int) ($regra['dias_antecedencia'] ?? 0) . ' dia(s) antes do vencimento.</p>'
            . '</div></div>';

        $envio = SstMailer::enviar(
            (string) $regra['email'],
            (string) ($regra['nome_destinatario'] ?? ''),
            $assuntoEmail,
            $corpoHtml,
            $corpoTexto
        );

        Model::query(
            "INSERT INTO planos_acao_lembretes_logs
                (regra_id, plano_acao_id, email_destino, data_referencia, dias_restantes, assunto_email, corpo_resumo, modo_envio, erro_detalhe)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                (int) $regra['id'],
                (int) ($plano['id'] ?? 0),
                (string) $regra['email'],
                $hoje,
                $diasRestantes,
                $assuntoEmail,
                $corpoTexto,
                $envio['modo_envio'],
                $envio['erro']
            ]
        );

        return [
            'email' => $regra['email'],
            'plano_id' => (int) ($plano['id'] ?? 0),
            'assunto_email' => $assuntoEmail,
            'dias_restantes' => $diasRestantes,
            'modo_envio' => $envio['modo_envio'],
            'erro' => $envio['erro']
        ];
    }
}
