<?php

require_once __DIR__ . '/../../kore/Model.php';

/**
 * BtnUpdaterHelper — Gerencia o índice mensal do BTN (Bônus do Tesouro Nacional),
 * atualizado todo mês via Taxa Referencial (TR Mensal · Banco Central SGS Série 7811).
 *
 * Programação automática:
 * - No primeiro acesso de qualquer novo mês (ou sob demanda), consulta a API oficial do BCB
 *   e calcula BTN_novo = round(BTN_anterior * (1 + TR_mensal / 100), 4).
 * - Também pode ser executado mensalmente via CLI agendado: php kore-api/cron_atualizar_btn.php
 */
class BtnUpdaterHelper
{
    public const BTN_PADRAO_VALOR = 1.8917;
    public const BTN_PADRAO_COMP = '2026-12';
    public const BCB_SGS_TR_URL = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.7811/dados/ultimos/20?formato=json';

    private static ?array $cacheAtual = null;

    /**
     * Garante existência da tabela caso alguém execute antes de rodar migrate no SQLite local.
     */
    private static function garantirTabela(): void
    {
        try
        {
            Model::query("SELECT 1 FROM sst_btn_indices LIMIT 1");
        }
        catch (Throwable $e)
        {
            Model::query("
                CREATE TABLE IF NOT EXISTS sst_btn_indices (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    competencia VARCHAR(7) NOT NULL UNIQUE,
                    valor_btn DECIMAL(10,4) NOT NULL,
                    tr_percent DECIMAL(8,4) DEFAULT 0,
                    fonte VARCHAR(140) NULL,
                    manual TINYINT DEFAULT 0,
                    atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            ");
            Model::query(
                "INSERT INTO sst_btn_indices (competencia, valor_btn, tr_percent, fonte, manual)
                 VALUES (?, ?, 0.1705, 'Tabela Oficial BTN-TR / BCB SGS 7811', 0)",
                [self::BTN_PADRAO_COMP, self::BTN_PADRAO_VALOR]
            );
        }
    }

    /**
     * Retorna o registro do BTN vigente (prioriza o mês atual; se ainda não existir, dispara
     * sincronização automática com o Banco Central ou usa o último índice consolidado).
     */
    public static function obterBtnAtual(?string $competencia = null, bool $autoSync = true): array
    {
        if ($competencia === null && self::$cacheAtual !== null && !$autoSync)
        {
            return self::$cacheAtual;
        }

        self::garantirTabela();
        $compAlvo = $competencia ?: date('Y-m');

        $row = Model::query(
            "SELECT * FROM sst_btn_indices WHERE competencia = ? LIMIT 1",
            [$compAlvo]
        )->fetch(PDO::FETCH_ASSOC);

        if (!$row && $autoSync && $competencia === null)
        {
            self::sincronizarComBancoCentral(false);
            $row = Model::query(
                "SELECT * FROM sst_btn_indices WHERE competencia = ? LIMIT 1",
                [$compAlvo]
            )->fetch(PDO::FETCH_ASSOC);
        }

        if (!$row)
        {
            $row = Model::query(
                "SELECT * FROM sst_btn_indices WHERE competencia <= ? ORDER BY competencia DESC LIMIT 1",
                [$compAlvo]
            )->fetch(PDO::FETCH_ASSOC);
        }

        if (!$row)
        {
            $row = Model::query("SELECT * FROM sst_btn_indices ORDER BY competencia DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        }

        if (!$row)
        {
            return [
                'competencia' => self::BTN_PADRAO_COMP,
                'valor_btn' => self::BTN_PADRAO_VALOR,
                'tr_percent' => 0.1705,
                'fonte' => 'Tabela Oficial BTN-TR',
                'manual' => 0,
                'atualizado_em' => date('Y-m-d H:i:s')
            ];
        }

        $res = [
            'competencia' => (string) $row['competencia'],
            'valor_btn' => round((float) $row['valor_btn'], 4),
            'tr_percent' => round((float) ($row['tr_percent'] ?? 0), 4),
            'fonte' => (string) ($row['fonte'] ?? 'BCB SGS 7811 · TR Mensal'),
            'manual' => (int) ($row['manual'] ?? 0),
            'atualizado_em' => (string) ($row['atualizado_em'] ?? '')
        ];

        if ($competencia === null)
        {
            self::$cacheAtual = $res;
        }

        return $res;
    }

    /**
     * Atalho numérico para multiplicação de multas NR-28.
     */
    public static function obterValorBtn(?string $competencia = null): float
    {
        $atual = self::obterBtnAtual($competencia, false);
        return (float) ($atual['valor_btn'] ?? self::BTN_PADRAO_VALOR);
    }

    /**
     * Consulta a API pública do Banco Central do Brasil (SGS Série 7811 — TR Mensal)
     * e calcula/grava automaticamente o BTN dos novos meses subsequentes.
     */
    public static function sincronizarComBancoCentral(bool $forcar = false): array
    {
        self::garantirTabela();
        $compHoje = date('Y-m');

        if (!$forcar)
        {
            $jaTemHoje = Model::query(
                "SELECT id FROM sst_btn_indices WHERE competencia = ? LIMIT 1",
                [$compHoje]
            )->fetch(PDO::FETCH_ASSOC);
            if ($jaTemHoje)
            {
                return [
                    'sincronizado' => false,
                    'novos_meses' => 0,
                    'mensagem' => 'BTN da competência ' . $compHoje . ' já está atualizado.',
                    'atual' => self::obterBtnAtual(null, false)
                ];
            }
        }

        $raw = self::httpGet(self::BCB_SGS_TR_URL);
        if (!$raw)
        {
            return [
                'sincronizado' => false,
                'novos_meses' => 0,
                'erro' => 'Não foi possível consultar a API do Banco Central (SGS 7811). Mantido o último índice local.',
                'atual' => self::obterBtnAtual(null, false)
            ];
        }

        $serie = json_decode($raw, true);
        if (!is_array($serie))
        {
            return [
                'sincronizado' => false,
                'novos_meses' => 0,
                'erro' => 'Resposta inválida da API do Banco Central.',
                'atual' => self::obterBtnAtual(null, false)
            ];
        }

        // Mapeia TR% por YYYY-MM em ordem cronológica
        $trPorComp = [];
        foreach ($serie as $ponto)
        {
            $dt = trim((string) ($ponto['data'] ?? ''));
            $val = (float) str_replace(',', '.', (string) ($ponto['valor'] ?? 0));
            if (preg_match('/^(\d{2})\/(\d{2})\/(\d{4})$/', $dt, $m))
            {
                $comp = $m[3] . '-' . $m[2];
                $trPorComp[$comp] = $val;
            }
        }
        ksort($trPorComp);

        $ultimo = Model::query(
            "SELECT * FROM sst_btn_indices ORDER BY competencia DESC LIMIT 1"
        )->fetch(PDO::FETCH_ASSOC);

        $ultimaComp = $ultimo ? (string) $ultimo['competencia'] : self::BTN_PADRAO_COMP;
        $btnCorrente = $ultimo ? (float) $ultimo['valor_btn'] : self::BTN_PADRAO_VALOR;

        $novos = 0;
        foreach ($trPorComp as $comp => $trPct)
        {
            if ($comp <= $ultimaComp)
            {
                // Se já existe e é o mês atual e forçou atualização não manual, mantém/atualiza TR% sem alterar base manual
                if ($forcar)
                {
                    Model::query(
                        "UPDATE sst_btn_indices SET tr_percent = ?, atualizado_em = CURRENT_TIMESTAMP WHERE competencia = ? AND manual = 0",
                        [round($trPct, 4), $comp]
                    );
                }
                continue;
            }

            $btnNovo = round($btnCorrente * (1 + ($trPct / 100)), 4);
            Model::query(
                "INSERT INTO sst_btn_indices (competencia, valor_btn, tr_percent, fonte, manual)
                 VALUES (?, ?, ?, ?, 0)",
                [$comp, $btnNovo, round($trPct, 4), 'BCB SGS 7811 · Atualização Automática']
            );
            $btnCorrente = $btnNovo;
            $ultimaComp = $comp;
            $novos++;
        }

        self::$cacheAtual = null;
        return [
            'sincronizado' => true,
            'novos_meses' => $novos,
            'mensagem' => $novos > 0
                ? ($novos . ' nova(s) competência(s) do BTN calculada(s) via TR do Banco Central!')
                : 'Base do BTN conferida com o Banco Central (SGS 7811); índice vigente mantido atualizado.',
            'atual' => self::obterBtnAtual(null, false)
        ];
    }

    /**
     * Registra ou atualiza manualmente o valor do BTN de uma competência (YYYY-MM).
     */
    public static function salvarBtnManual(string $competencia, float $valorBtn, ?float $trPercent = null, string $fonte = 'Ajuste Manual'): array
    {
        self::garantirTabela();
        if (!preg_match('/^\d{4}-\d{2}$/', $competencia) || $valorBtn <= 0)
        {
            throw new InvalidArgumentException('Competência (YYYY-MM) e valor do BTN positivo são obrigatórios.');
        }

        $valorFmt = round($valorBtn, 4);
        $trFmt = $trPercent !== null ? round($trPercent, 4) : 0;

        $ex = Model::query(
            "SELECT id FROM sst_btn_indices WHERE competencia = ? LIMIT 1",
            [$competencia]
        )->fetch(PDO::FETCH_ASSOC);

        if ($ex)
        {
            Model::query(
                "UPDATE sst_btn_indices
                 SET valor_btn = ?, tr_percent = ?, fonte = ?, manual = 1, atualizado_em = CURRENT_TIMESTAMP
                 WHERE competencia = ?",
                [$valorFmt, $trFmt, $fonte, $competencia]
            );
        }
        else
        {
            Model::query(
                "INSERT INTO sst_btn_indices (competencia, valor_btn, tr_percent, fonte, manual)
                 VALUES (?, ?, ?, ?, 1)",
                [$competencia, $valorFmt, $trFmt, $fonte]
            );
        }

        self::$cacheAtual = null;
        return self::obterBtnAtual($competencia, false);
    }

    /**
     * Lista histórico mensal do BTN em ordem decrescente de competência.
     */
    public static function listarHistorico(int $limite = 24): array
    {
        self::garantirTabela();
        $lim = max(1, min(120, $limite));
        return Model::query(
            "SELECT id, competencia, valor_btn, tr_percent, fonte, manual, atualizado_em
             FROM sst_btn_indices
             ORDER BY competencia DESC
             LIMIT {$lim}"
        )->fetchAll(PDO::FETCH_ASSOC);
    }

    private static function httpGet(string $url): ?string
    {
        if (function_exists('curl_init'))
        {
            $ch = curl_init($url);
            $opts = [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 8,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_USERAGENT => 'LeanAppSST/1.0',
                CURLOPT_SSL_VERIFYPEER => true
            ];
            if (defined('CURLSSLOPT_NATIVE_CA'))
            {
                $opts[CURLOPT_SSL_OPTIONS] = CURLSSLOPT_NATIVE_CA;
            }
            curl_setopt_array($ch, $opts);
            $res = curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($res !== false && $code >= 200 && $code < 300)
            {
                return (string) $res;
            }
        }

        $ctx = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => 8,
                'header' => "User-Agent: LeanAppSST/1.0\r\n"
            ]
        ]);
        $res = @file_get_contents($url, false, $ctx);
        return $res !== false ? $res : null;
    }
}
