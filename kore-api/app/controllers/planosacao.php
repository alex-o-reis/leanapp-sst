<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../helpers/Nr28Helper.php';
require_once __DIR__ . '/../helpers/BtnUpdaterHelper.php';
require_once __DIR__ . '/../helpers/SstLembretesHelper.php';

/**
 * Controller REST da Central de Planos de Ação.
 * Consolida todas as não conformidades/reincidências de todas as obras e vistorias.
 */
class Planosacao extends Controller
{
    /**
     * Lista planos de ação com filtros por base, obra, status, responsável e atrasados.
     */
    public function get($id = null)
    {
        date_default_timezone_set('America/Sao_Paulo');

        if ($id)
        {
            $row = Model::query(
                "SELECT pa.*, v.data_vistoria,
                        COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) AS vistoria_competencia,
                        v.base_id, v.obra_id, v.auditor,
                        v.nota_ponderada AS vistoria_nota, v.situacao AS vistoria_situacao,
                        COALESCE(v.aprovada, 0) AS vistoria_aprovada,
                        v.qtd_trabalhadores, v.efetivo_proprio, v.efetivo_terceiro,
                        o.nome AS obra_nome, o.empresa AS obra_empresa, b.codigo AS base_codigo, b.nome AS base_nome, t.nome AS tipo_nome,
                        COALESCE(NULLIF(pa.empresa, ''), NULLIF(o.empresa, ''), b.nome, b.codigo) AS empresa_exibicao,
                        vr.item_codigo_snapshot, vr.item_descricao_snapshot, vr.status AS item_status, vr.peso_snapshot,
                        tvi.norma_referencia,
                        nr.norma AS nr_norma, nr.subitem_legal AS nr_subitem_legal, nr.codigo_infracao AS nr_codigo_infracao,
                        nr.tipo_sm, nr.grau_i, nr.total_empregados, nr.reincidencia_confirmada
                 FROM planos_acao pa
                 INNER JOIN vistorias v ON v.id = pa.vistoria_id
                 INNER JOIN vistoria_respostas vr ON vr.id = pa.resposta_id
                 LEFT JOIN tipos_vistoria_itens tvi ON tvi.id = vr.item_id
                 LEFT JOIN enquadramentos_nr28 nr ON nr.resposta_id = pa.resposta_id
                 LEFT JOIN obras o ON o.id = v.obra_id
                 LEFT JOIN bases b ON b.id = v.base_id
                 LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id
                 WHERE pa.id = ? LIMIT 1",
                [(int) $id]
            )->fetch(PDO::FETCH_ASSOC);

            if (!$row)
            {
                return $this->error('Plano de ação não encontrado.', 404);
            }

            $row['efetivo_obra'] = $this->obterEfetivoObra((int) ($row['obra_id'] ?? 0));
            $row['norma'] = $row['nr_norma'] ?: ($row['norma_referencia'] ?? '');
            $row['multa_nr28'] = Nr28Helper::calcularMulta($row);

            $evidencias = Model::query(
                "SELECT * FROM plano_acao_evidencias WHERE plano_acao_id = ? ORDER BY id DESC",
                [(int) $id]
            )->fetchAll(PDO::FETCH_ASSOC);

            $row['evidencias'] = $evidencias;
            $row['qtd_evidencias'] = count($evidencias);
            return $this->json($row);
        }

        $where = [];
        $params = [];

        $baseId = $this->request->get('base_id');
        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'v.base_id = ?';
            $params[] = (int) $baseId;
        }

        $obraId = $this->request->get('obra_id');
        if ($obraId !== null && $obraId !== '')
        {
            $where[] = 'v.obra_id = ?';
            $params[] = (int) $obraId;
        }

        $status = $this->request->get('status');
        if ($status !== null && $status !== '')
        {
            $where[] = 'pa.status = ?';
            $params[] = $status;
        }

        $responsavel = trim((string) $this->request->get('responsavel'));
        if ($responsavel !== '')
        {
            $where[] = 'pa.responsavel LIKE ?';
            $params[] = '%' . $responsavel . '%';
        }

        $atrasados = $this->request->get('atrasados');
        if ($atrasados === '1')
        {
            $hoje = date('Y-m-d');
            $where[] = "pa.status != 'Concluída' AND pa.prazo IS NOT NULL AND pa.prazo != '' AND pa.prazo < ?";
            $params[] = $hoje;
        }

        $competencia = trim((string) ($this->request->get('competencia') ?? ''));
        if ($competencia !== '')
        {
            $where[] = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) = ?";
            $params[] = $competencia;
        }

        $sql = "SELECT pa.*,
                    v.data_vistoria,
                    COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) AS vistoria_competencia,
                    v.base_id,
                    v.obra_id,
                    v.auditor,
                    v.nota_ponderada AS vistoria_nota,
                    v.situacao AS vistoria_situacao,
                    COALESCE(v.aprovada, 0) AS vistoria_aprovada,
                    v.qtd_trabalhadores,
                    v.efetivo_proprio,
                    v.efetivo_terceiro,
                    o.nome AS obra_nome,
                    o.empresa AS obra_empresa,
                    b.codigo AS base_codigo,
                    b.nome AS base_nome,
                    COALESCE(NULLIF(pa.empresa, ''), NULLIF(o.empresa, ''), b.nome, b.codigo) AS empresa_exibicao,
                    t.nome AS tipo_nome,
                    vr.item_codigo_snapshot,
                    vr.item_descricao_snapshot,
                    vr.status AS item_status,
                    vr.peso_snapshot,
                    tvi.norma_referencia,
                    nr.norma AS nr_norma,
                    nr.subitem_legal AS nr_subitem_legal,
                    nr.codigo_infracao AS nr_codigo_infracao,
                    nr.tipo_sm,
                    nr.grau_i,
                    nr.total_empregados,
                    nr.reincidencia_confirmada
                FROM planos_acao pa
                INNER JOIN vistorias v ON v.id = pa.vistoria_id
                INNER JOIN vistoria_respostas vr ON vr.id = pa.resposta_id
                LEFT JOIN tipos_vistoria_itens tvi ON tvi.id = vr.item_id
                LEFT JOIN enquadramentos_nr28 nr ON nr.resposta_id = pa.resposta_id
                LEFT JOIN obras o ON o.id = v.obra_id
                LEFT JOIN bases b ON b.id = v.base_id
                LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id";

        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= " ORDER BY CASE WHEN pa.status = 'Concluída' THEN 1 ELSE 0 END ASC, pa.prazo ASC, pa.id DESC";

        $rows = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);

        if (!empty($rows))
        {
            $ids = array_map(static function($r) { return (int) $r['id']; }, $rows);
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $evs = Model::query(
                "SELECT * FROM plano_acao_evidencias WHERE plano_acao_id IN ({$placeholders}) ORDER BY id DESC",
                $ids
            )->fetchAll(PDO::FETCH_ASSOC);

            $byPa = [];
            foreach ($evs as $ev)
            {
                $byPa[(int) $ev['plano_acao_id']][] = $ev;
            }

            $efetivoCache = [];
            foreach ($rows as &$r)
            {
                $list = $byPa[(int) $r['id']] ?? [];
                $r['evidencias'] = $list;
                $r['qtd_evidencias'] = count($list);

                $oid = (int) ($r['obra_id'] ?? 0);
                if (!isset($efetivoCache[$oid]))
                {
                    $efetivoCache[$oid] = $this->obterEfetivoObra($oid);
                }
                $r['efetivo_obra'] = $efetivoCache[$oid];
                $r['norma'] = $r['nr_norma'] ?: ($r['norma_referencia'] ?? '');
                $r['multa_nr28'] = Nr28Helper::calcularMulta($r);
            }
            unset($r);
        }

        return $this->json($rows);
    }

    /**
     * Atualiza andamento, responsável, empresa, prazo, data de conclusão ou observação de fechamento.
     * Exige pelo menos 1 evidência anexada para encerrar como Concluída.
     */
    public function put($id = null)
    {
        date_default_timezone_set('America/Sao_Paulo');

        if (!$id)
        {
            return $this->error('ID do plano de ação não informado.', 400);
        }

        $planoId = (int) $id;
        $existing = Model::query("SELECT * FROM planos_acao WHERE id = ? LIMIT 1", [$planoId])->fetch(PDO::FETCH_ASSOC);
        if (!$existing)
        {
            return $this->error('Plano de ação não encontrado.', 404);
        }
        $vLock = Model::query("SELECT COALESCE(aprovada, 0) AS aprovada FROM vistorias WHERE id = ? LIMIT 1", [(int) $existing['vistoria_id']])->fetch(PDO::FETCH_ASSOC);
        if ($vLock && (int) $vLock['aprovada'] === 1)
        {
            return $this->error('A auditoria vinculada já está aprovada e concluída; não é possível editar este plano de ação.', 422);
        }

        $data = $this->request->input();
        $novoStatus = trim((string) ($data['status'] ?? $existing['status']));
        $dataConclusao = trim((string) ($data['data_conclusao'] ?? ($existing['data_conclusao'] ?? ''))) ?: null;

        if ($novoStatus === 'Concluída')
        {
            $evCount = Model::query(
                "SELECT COUNT(*) AS total FROM plano_acao_evidencias WHERE plano_acao_id = ?",
                [$planoId]
            )->fetch(PDO::FETCH_ASSOC);

            if ((int) ($evCount['total'] ?? 0) <= 0)
            {
                return $this->error('Anexe pelo menos 1 evidência (foto ou PDF) para concluir o Plano de Ação.', 422);
            }

            if (!$dataConclusao)
            {
                $dataConclusao = date('Y-m-d');
            }
        }

        Model::query(
            "UPDATE planos_acao
             SET assunto = ?, responsavel = ?, empresa = ?, descricao_achado = ?, acao_corretiva = ?,
                 prazo = ?, data_conclusao = ?, status = ?, observacoes_fechamento = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?",
            [
                trim((string) ($data['assunto'] ?? $existing['assunto'])),
                trim((string) ($data['responsavel'] ?? $existing['responsavel'])),
                trim((string) ($data['empresa'] ?? ($existing['empresa'] ?? ''))),
                trim((string) ($data['descricao_achado'] ?? $existing['descricao_achado'])),
                trim((string) ($data['acao_corretiva'] ?? $existing['acao_corretiva'])),
                trim((string) ($data['prazo'] ?? ($existing['prazo'] ?? ''))) ?: null,
                $dataConclusao,
                $novoStatus,
                trim((string) ($data['observacoes_fechamento'] ?? $existing['observacoes_fechamento'])),
                $planoId
            ]
        );

        // Permite atualizar o enquadramento NR-28 diretamente a partir do Plano de Ação
        if (!empty($data['nr28']) && is_array($data['nr28']))
        {
            $nr = $data['nr28'];
            $respostaId = (int) $existing['resposta_id'];
            $vistoriaId = (int) $existing['vistoria_id'];
            $nrEx = Model::query("SELECT id FROM enquadramentos_nr28 WHERE resposta_id = ? LIMIT 1", [$respostaId])->fetch(PDO::FETCH_ASSOC);
            $empNr = isset($nr['total_empregados']) && $nr['total_empregados'] !== '' ? (int) $nr['total_empregados'] : null;

            if ($nrEx)
            {
                Model::query(
                    "UPDATE enquadramentos_nr28
                     SET norma = ?, subitem_legal = ?, codigo_infracao = ?, tipo_sm = ?, grau_i = ?, total_empregados = ?, reincidencia_confirmada = ?, fonte_tabela = ?, updated_at = CURRENT_TIMESTAMP
                     WHERE resposta_id = ?",
                    [
                        trim((string) ($nr['norma'] ?? '')),
                        trim((string) ($nr['subitem_legal'] ?? '')),
                        trim((string) ($nr['codigo_infracao'] ?? '')),
                        trim((string) ($nr['tipo_sm'] ?? '')),
                        trim((string) ($nr['grau_i'] ?? '')),
                        $empNr,
                        !empty($nr['reincidencia_confirmada']) ? 1 : 0,
                        trim((string) ($nr['fonte_tabela'] ?? Nr28Helper::VERSAO_NORMA)),
                        $respostaId
                    ]
                );
            }
            else
            {
                Model::query(
                    "INSERT INTO enquadramentos_nr28
                        (resposta_id, vistoria_id, norma, subitem_legal, codigo_infracao, tipo_sm, grau_i, total_empregados, reincidencia_confirmada, fonte_tabela)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [
                        $respostaId,
                        $vistoriaId,
                        trim((string) ($nr['norma'] ?? '')),
                        trim((string) ($nr['subitem_legal'] ?? '')),
                        trim((string) ($nr['codigo_infracao'] ?? '')),
                        trim((string) ($nr['tipo_sm'] ?? '')),
                        trim((string) ($nr['grau_i'] ?? '')),
                        $empNr,
                        !empty($nr['reincidencia_confirmada']) ? 1 : 0,
                        trim((string) ($nr['fonte_tabela'] ?? Nr28Helper::VERSAO_NORMA))
                    ]
                );
            }
        }

        $updated = Model::query("SELECT * FROM planos_acao WHERE id = ? LIMIT 1", [$planoId])->fetch(PDO::FETCH_ASSOC);
        $evidencias = Model::query("SELECT * FROM plano_acao_evidencias WHERE plano_acao_id = ? ORDER BY id DESC", [$planoId])->fetchAll(PDO::FETCH_ASSOC);
        $updated['evidencias'] = $evidencias;
        $updated['qtd_evidencias'] = count($evidencias);

        return $this->json(['message' => 'Plano de ação atualizado com sucesso!', 'data' => $updated]);
    }

    /**
     * POST /planosacao/evidencia/{id}
     * Faz upload de foto ou PDF como evidência de cumprimento do Plano de Ação.
     */
    public function post_evidencia($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do plano de ação não informado.', 400);
        }

        $planoId = (int) $id;
        $existing = Model::query("SELECT id, vistoria_id FROM planos_acao WHERE id = ? LIMIT 1", [$planoId])->fetch(PDO::FETCH_ASSOC);
        if (!$existing)
        {
            return $this->error('Plano de ação não encontrado.', 404);
        }
        $vLock = Model::query("SELECT COALESCE(aprovada, 0) AS aprovada FROM vistorias WHERE id = ? LIMIT 1", [(int) $existing['vistoria_id']])->fetch(PDO::FETCH_ASSOC);
        if ($vLock && (int) $vLock['aprovada'] === 1)
        {
            return $this->error('A auditoria vinculada já está aprovada e concluída; não é possível anexar evidências.', 422);
        }

        $data = $this->request->input();
        $legenda = trim((string) ($data['legenda'] ?? ($_POST['legenda'] ?? '')));

        $uploadDir = __DIR__ . '/../../uploads/planos_acao';
        if (!is_dir($uploadDir))
        {
            mkdir($uploadDir, 0775, true);
        }

        $savedRelPath = null;
        $nomeOriginal = null;
        $fileKey = !empty($_FILES['arquivo']) ? 'arquivo' : (!empty($_FILES['foto']) ? 'foto' : null);

        if ($fileKey && $_FILES[$fileKey]['error'] === UPLOAD_ERR_OK)
        {
            $nomeOriginal = $_FILES[$fileKey]['name'];
            $ext = strtolower(pathinfo($nomeOriginal, PATHINFO_EXTENSION) ?: 'jpg');
            if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'], true))
            {
                return $this->error('Formato inválido. Envie foto (JPG, PNG, WEBP, GIF) ou PDF.', 422);
            }
            $fileName = 'pa_' . $planoId . '_' . uniqid() . '.' . $ext;
            move_uploaded_file($_FILES[$fileKey]['tmp_name'], $uploadDir . '/' . $fileName);
            $savedRelPath = 'uploads/planos_acao/' . $fileName;
            if ($legenda === '')
            {
                $legenda = $nomeOriginal;
            }
        }
        elseif (!empty($data['arquivo_base64']))
        {
            if (preg_match('/^data:(image\/([a-zA-Z0-9]+)|application\/pdf);base64,/', $data['arquivo_base64'], $matches))
            {
                $ext = ($matches[1] === 'application/pdf')
                    ? 'pdf'
                    : (strtolower($matches[2]) === 'jpeg' ? 'jpg' : strtolower($matches[2]));
                if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'], true))
                {
                    return $this->error('Formato inválido. Envie foto ou PDF.', 422);
                }
                $raw = base64_decode(substr($data['arquivo_base64'], strpos($data['arquivo_base64'], ',') + 1));
                $fileName = 'pa_' . $planoId . '_' . uniqid() . '.' . $ext;
                file_put_contents($uploadDir . '/' . $fileName, $raw);
                $savedRelPath = 'uploads/planos_acao/' . $fileName;
                $nomeOriginal = trim((string) ($data['nome_original'] ?? $fileName));
            }
        }

        if (!$savedRelPath)
        {
            return $this->error('Nenhum arquivo ou imagem válida enviada.', 422);
        }

        Model::query(
            "INSERT INTO plano_acao_evidencias (plano_acao_id, arquivo_path, nome_original, legenda) VALUES (?, ?, ?, ?)",
            [$planoId, $savedRelPath, $nomeOriginal, $legenda]
        );

        $evidencias = Model::query(
            "SELECT * FROM plano_acao_evidencias WHERE plano_acao_id = ? ORDER BY id DESC",
            [$planoId]
        )->fetchAll(PDO::FETCH_ASSOC);

        return $this->json([
            'message' => 'Evidência anexada ao Plano de Ação!',
            'evidencia' => $evidencias[0] ?? null,
            'evidencias' => $evidencias,
            'qtd_evidencias' => count($evidencias)
        ], 201);
    }

    /**
     * DELETE /planosacao/evidencia/{evidenciaId}
     * Remove uma evidência; se zerar evidências de plano Concluída, retorna para Em Andamento.
     */
    public function delete_evidencia($evidenciaId = null)
    {
        if (!$evidenciaId)
        {
            return $this->error('ID da evidência não informado.', 400);
        }

        $ev = Model::query("SELECT * FROM plano_acao_evidencias WHERE id = ? LIMIT 1", [(int) $evidenciaId])->fetch(PDO::FETCH_ASSOC);
        if (!$ev)
        {
            return $this->error('Evidência não encontrada.', 404);
        }

        $planoId = (int) $ev['plano_acao_id'];
        $vLock = Model::query(
            "SELECT COALESCE(v.aprovada, 0) AS aprovada
             FROM planos_acao pa
             INNER JOIN vistorias v ON v.id = pa.vistoria_id
             WHERE pa.id = ? LIMIT 1",
            [$planoId]
        )->fetch(PDO::FETCH_ASSOC);
        if ($vLock && (int) $vLock['aprovada'] === 1)
        {
            return $this->error('A auditoria vinculada já está aprovada e concluída; não é possível remover evidências.', 422);
        }
        $absPath = __DIR__ . '/../../' . ltrim($ev['arquivo_path'], '/');
        if (file_exists($absPath) && is_file($absPath))
        {
            @unlink($absPath);
        }

        Model::query("DELETE FROM plano_acao_evidencias WHERE id = ?", [(int) $evidenciaId]);

        $evidencias = Model::query(
            "SELECT * FROM plano_acao_evidencias WHERE plano_acao_id = ? ORDER BY id DESC",
            [$planoId]
        )->fetchAll(PDO::FETCH_ASSOC);

        if (count($evidencias) === 0)
        {
            Model::query(
                "UPDATE planos_acao SET status = 'Em Andamento', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'Concluída'",
                [$planoId]
            );
        }

        return $this->json([
            'message' => 'Evidência removida.',
            'evidencias' => $evidencias,
            'qtd_evidencias' => count($evidencias)
        ]);
    }

    /**
     * Busca o efetivo mensal mais recente cadastrado para a obra (próprio + terceiros).
     */
    private function obterEfetivoObra(int $obraId): int
    {
        if ($obraId <= 0)
        {
            return 0;
        }
        try
        {
            $row = Model::query(
                "SELECT (COALESCE(mo_propria, 0) + COALESCE(mo_terceiros, 0)) AS total
                 FROM efetivo_mensal
                 WHERE obra_id = ?
                 ORDER BY competencia DESC, id DESC
                 LIMIT 1",
                [$obraId]
            )->fetch(PDO::FETCH_ASSOC);
            return (int) ($row['total'] ?? 0);
        }
        catch (Throwable $e)
        {
            return 0;
        }
    }

    /**
     * GET /planosacao/lembretes
     * Retorna regras cadastradas, planos elegíveis hoje, histórico de envios e status SMTP.
     */
    public function get_lembretes()
    {
        $regras = SstLembretesHelper::listarRegras();
        $elegiveis = SstLembretesHelper::listarPendenciasElegiveis($regras);
        $logs = SstLembretesHelper::listarLogs(60);
        $smtp = SstMailer::obterConfigSmtp(true);

        return $this->json([
            'regras' => $regras,
            'elegiveis' => $elegiveis,
            'logs' => $logs,
            'smtp' => $smtp
        ]);
    }

    /**
     * POST /planosacao/lembrete
     * Cadastra uma ou mais regras de e-mail (aceita múltiplos e-mails separados por vírgula ou ponto-e-vírgula).
     */
    public function post_lembrete()
    {
        $data = $this->request->input();
        $rawEmails = (string) ($data['email'] ?? '');
        $partes = preg_split('/[,;\s]+/', trim($rawEmails), -1, PREG_SPLIT_NO_EMPTY);
        $emails = [];
        foreach ($partes as $p)
        {
            $p = strtolower(trim($p));
            if (filter_var($p, FILTER_VALIDATE_EMAIL))
            {
                $emails[] = $p;
            }
        }
        $emails = array_values(array_unique($emails));

        if (empty($emails))
        {
            return $this->error('Informe pelo menos um e-mail válido.', 422);
        }

        $nome = trim((string) ($data['nome_destinatario'] ?? ''));
        $obraId = !empty($data['obra_id']) ? (int) $data['obra_id'] : null;
        $dias = max(0, min(365, (int) ($data['dias_antecedencia'] ?? 5)));
        $incAtrasados = isset($data['incluir_atrasados']) ? (!empty($data['incluir_atrasados']) ? 1 : 0) : 1;
        $ativo = isset($data['ativo']) ? (!empty($data['ativo']) ? 1 : 0) : 1;

        foreach ($emails as $email)
        {
            Model::query(
                "INSERT INTO planos_acao_lembretes_regras
                    (nome_destinatario, email, obra_id, dias_antecedencia, incluir_atrasados, ativo)
                 VALUES (?, ?, ?, ?, ?, ?)",
                [$nome !== '' ? $nome : null, $email, $obraId, $dias, $incAtrasados, $ativo]
            );
        }

        $regras = SstLembretesHelper::listarRegras();
        $elegiveis = SstLembretesHelper::listarPendenciasElegiveis($regras);

        return $this->json([
            'message' => count($emails) . ' regra(s) de lembrete cadastrada(s) com sucesso!',
            'regras' => $regras,
            'elegiveis' => $elegiveis
        ], 201);
    }

    /**
     * PUT /planosacao/lembrete/{id}
     * Atualiza status (ativo/pausado) ou parâmetros de uma regra de lembrete.
     */
    public function put_lembrete($id = null)
    {
        if (!$id)
        {
            return $this->error('ID da regra não informado.', 400);
        }

        $regraId = (int) $id;
        $existing = Model::query("SELECT * FROM planos_acao_lembretes_regras WHERE id = ? LIMIT 1", [$regraId])->fetch(PDO::FETCH_ASSOC);
        if (!$existing)
        {
            return $this->error('Regra não encontrada.', 404);
        }

        $data = $this->request->input();
        $email = array_key_exists('email', $data) ? strtolower(trim((string) $data['email'])) : (string) $existing['email'];
        if (!filter_var($email, FILTER_VALIDATE_EMAIL))
        {
            return $this->error('E-mail inválido.', 422);
        }

        $nome = array_key_exists('nome_destinatario', $data) ? trim((string) $data['nome_destinatario']) : (string) ($existing['nome_destinatario'] ?? '');
        $obraId = array_key_exists('obra_id', $data) ? (!empty($data['obra_id']) ? (int) $data['obra_id'] : null) : ($existing['obra_id'] ? (int) $existing['obra_id'] : null);
        $dias = array_key_exists('dias_antecedencia', $data) ? max(0, min(365, (int) $data['dias_antecedencia'])) : (int) $existing['dias_antecedencia'];
        $incAtrasados = array_key_exists('incluir_atrasados', $data) ? (!empty($data['incluir_atrasados']) ? 1 : 0) : (int) $existing['incluir_atrasados'];
        $ativo = array_key_exists('ativo', $data) ? (!empty($data['ativo']) ? 1 : 0) : (int) $existing['ativo'];

        Model::query(
            "UPDATE planos_acao_lembretes_regras
             SET nome_destinatario = ?, email = ?, obra_id = ?, dias_antecedencia = ?, incluir_atrasados = ?, ativo = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?",
            [$nome !== '' ? $nome : null, $email, $obraId, $dias, $incAtrasados, $ativo, $regraId]
        );

        return $this->json([
            'message' => 'Regra atualizada com sucesso!',
            'regras' => SstLembretesHelper::listarRegras()
        ]);
    }

    /**
     * DELETE /planosacao/lembrete/{id}
     * Remove uma regra de envio de lembrete.
     */
    public function delete_lembrete($id = null)
    {
        if (!$id)
        {
            return $this->error('ID da regra não informado.', 400);
        }
        Model::query("DELETE FROM planos_acao_lembretes_regras WHERE id = ?", [(int) $id]);
        return $this->json([
            'message' => 'Regra removida com sucesso.',
            'regras' => SstLembretesHelper::listarRegras()
        ]);
    }

    /**
     * POST /planosacao/processarlembretes
     * Executa o motor automático (ou envio de teste direcionado a uma regra).
     */
    public function post_processarlembretes()
    {
        $data = $this->request->input();
        $forcarTeste = !empty($data['forcar_teste']);
        $regraId = !empty($data['regra_id']) ? (int) $data['regra_id'] : null;

        $res = SstLembretesHelper::processar($forcarTeste, $regraId);
        $res['logs'] = SstLembretesHelper::listarLogs(60);
        $res['elegiveis'] = SstLembretesHelper::listarPendenciasElegiveis();

        return $this->json($res);
    }

    /**
     * GET /planosacao/smtpconfig
     */
    public function get_smtpconfig()
    {
        return $this->json(SstMailer::obterConfigSmtp(true));
    }

    /**
     * POST /planosacao/smtpconfig
     * Salva parâmetros SMTP locais (preserva senha anterior se campo vier vazio).
     */
    public function post_smtpconfig()
    {
        $data = $this->request->input();
        $atual = Model::query("SELECT * FROM sst_config_smtp WHERE id = 1 LIMIT 1")->fetch(PDO::FETCH_ASSOC);

        $ativo = !empty($data['ativo']) ? 1 : 0;
        $host = trim((string) ($data['smtp_host'] ?? ''));
        $port = max(1, (int) ($data['smtp_port'] ?? 587));
        $seg  = strtolower(trim((string) ($data['smtp_seguranca'] ?? 'tls')));
        if (!in_array($seg, ['tls', 'ssl', 'none'], true))
        {
            $seg = 'tls';
        }
        $user = trim((string) ($data['smtp_usuario'] ?? ''));
        $passInput = (string) ($data['smtp_senha'] ?? '');
        $pass = ($passInput !== '') ? $passInput : ($atual['smtp_senha'] ?? '');
        $fromEmail = trim((string) ($data['remetente_email'] ?? $user));
        $fromName  = trim((string) ($data['remetente_nome'] ?? 'LeanApp SST')) ?: 'LeanApp SST';

        if ($atual)
        {
            Model::query(
                "UPDATE sst_config_smtp
                 SET ativo = ?, smtp_host = ?, smtp_port = ?, smtp_seguranca = ?, smtp_usuario = ?, smtp_senha = ?,
                     remetente_email = ?, remetente_nome = ?, updated_at = CURRENT_TIMESTAMP
                 WHERE id = 1",
                [$ativo, $host, $port, $seg, $user, $pass, $fromEmail, $fromName]
            );
        }
        else
        {
            Model::query(
                "INSERT INTO sst_config_smtp
                    (id, ativo, smtp_host, smtp_port, smtp_seguranca, smtp_usuario, smtp_senha, remetente_email, remetente_nome)
                 VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)",
                [$ativo, $host, $port, $seg, $user, $pass, $fromEmail, $fromName]
            );
        }

        return $this->json([
            'message' => 'Configuração SMTP salva com sucesso!',
            'smtp' => SstMailer::obterConfigSmtp(true)
        ]);
    }

    /**
     * POST /planosacao/testarsmtp
     * Envia um e-mail real de teste utilizando as configurações SMTP salvas.
     */
    public function post_testarsmtp()
    {
        $data = $this->request->input();
        $destino = strtolower(trim((string) ($data['email_teste'] ?? '')));
        if (!filter_var($destino, FILTER_VALIDATE_EMAIL))
        {
            return $this->error('Informe um e-mail de destino válido para testar o SMTP.', 422);
        }

        $assunto = '[LeanApp SST] Teste de Servidor SMTP';
        $html = '<p>Conexão SMTP do <strong>LeanApp SST</strong> validada com sucesso em PHP (' . date('d/m/Y H:i:s') . ').</p>';
        $res = SstMailer::enviar($destino, '', $assunto, $html, strip_tags($html), true);

        if (!$res['ok'])
        {
            return $this->error($res['erro'] ?: 'Falha no envio de teste SMTP.', 500);
        }

        return $this->json([
            'message' => 'E-mail de teste SMTP enviado com sucesso para ' . $destino . '!',
            'modo_envio' => $res['modo_envio']
        ]);
    }

    /**
     * GET /planosacao/btn
     * Retorna o índice vigente do BTN (Bônus do Tesouro Nacional), disparando
     * sincronização automática mensal com a API do Banco Central se virou o mês.
     */
    public function get_btn()
    {
        $atual = BtnUpdaterHelper::obterBtnAtual(null, true);
        $historico = BtnUpdaterHelper::listarHistorico(24);
        return $this->json([
            'atual' => $atual,
            'historico' => $historico,
            'agendamento' => [
                'ativo' => true,
                'periodicidade' => 'Mensal (dia 1 de cada mês)',
                'fonte_api' => 'Banco Central do Brasil · SGS Série 7811 (TR Mensal)',
                'comando_cron' => 'php kore-api/cron_atualizar_btn.php'
            ]
        ]);
    }

    /**
     * POST /planosacao/btnsincronizar
     * Atualiza manualmente ou sincroniza imediatamente o BTN mensal via Banco Central (SGS 7811).
     */
    public function post_btnsincronizar()
    {
        $data = $this->request->input();
        $modo = trim((string) ($data['modo'] ?? 'auto'));

        if ($modo === 'manual')
        {
            $comp = trim((string) ($data['competencia'] ?? date('Y-m')));
            $valor = (float) str_replace(',', '.', (string) ($data['valor_btn'] ?? 0));
            $tr = isset($data['tr_percent']) ? (float) str_replace(',', '.', (string) $data['tr_percent']) : null;
            if (!preg_match('/^\d{4}-\d{2}$/', $comp) || $valor <= 0)
            {
                return $this->error('Informe competência (AAAA-MM) e valor do BTN positivo.', 422);
            }
            $atual = BtnUpdaterHelper::salvarBtnManual($comp, $valor, $tr, 'Ajuste Manual do Engenheiro');
            return $this->json([
                'message' => 'BTN da competência ' . $comp . ' atualizado para R$ ' . number_format($atual['valor_btn'], 4, ',', '.'),
                'atual' => $atual,
                'historico' => BtnUpdaterHelper::listarHistorico(24)
            ]);
        }

        $res = BtnUpdaterHelper::sincronizarComBancoCentral(true);
        return $this->json([
            'message' => $res['mensagem'] ?? ($res['erro'] ?? 'Sincronização executada.'),
            'sincronizado' => $res['sincronizado'] ?? false,
            'novos_meses' => $res['novos_meses'] ?? 0,
            'atual' => $res['atual'] ?? BtnUpdaterHelper::obterBtnAtual(null, false),
            'historico' => BtnUpdaterHelper::listarHistorico(24)
        ]);
    }
}
