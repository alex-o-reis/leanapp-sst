<?php

require_once __DIR__ . '/BtnUpdaterHelper.php';

/**
 * Nr28Helper — Cálculo indicativo de multas trabalhistas conforme NR-28 (Anexo I).
 * Cruza porte (número de empregados), tipo (Segurança vs Medicina) e grau (I1–I4),
 * multiplicando pela tabela em BTN (Bônus do Tesouro Nacional atualizado mensalmente via TR/BCB).
 */
class Nr28Helper
{
    public const BTN_PADRAO_REAIS = 1.8917;
    public const VERSAO_NORMA = 'NR-28 Atualizada 2026 (Portarias MTE nº 104 e nº 1.758/2026)';

    private const TABELA_ANEXO_I = [
        'S' => [
            '1 a 10'    => ['I1' => [630, 729],   'I2' => [1129, 1393], 'I3' => [1691, 2091], 'I4' => [2252, 2792]],
            '11 a 25'   => ['I1' => [730, 830],   'I2' => [1394, 1664], 'I3' => [2092, 2495], 'I4' => [2793, 3334]],
            '26 a 50'   => ['I1' => [831, 936],   'I2' => [1665, 1935], 'I3' => [2496, 2898], 'I4' => [3335, 3876]],
            '51 a 100'  => ['I1' => [964, 1104],  'I2' => [1936, 2200], 'I3' => [2899, 3302], 'I4' => [3877, 4418]],
            '101 a 250' => ['I1' => [1105, 1241], 'I2' => [2201, 2471], 'I3' => [3303, 3718], 'I4' => [4419, 4948]],
            '251 a 500' => ['I1' => [1242, 1374], 'I2' => [2472, 2748], 'I3' => [3719, 4121], 'I4' => [4949, 5490]],
            '501 a 1000'=> ['I1' => [1375, 1507], 'I2' => [2749, 3020], 'I3' => [4122, 4525], 'I4' => [5491, 6033]],
            '> 1000'    => ['I1' => [1508, 1646], 'I2' => [3021, 3284], 'I3' => [4526, 4929], 'I4' => [6034, 6304]],
        ],
        'M' => [
            '1 a 10'    => ['I1' => [378, 428],  'I2' => [676, 839],   'I3' => [1015, 1254], 'I4' => [1350, 1680]],
            '11 a 25'   => ['I1' => [429, 498],  'I2' => [840, 1002],  'I3' => [1255, 1500], 'I4' => [1681, 1998]],
            '26 a 50'   => ['I1' => [499, 580],  'I2' => [1003, 1166], 'I3' => [1501, 1746], 'I4' => [1999, 2320]],
            '51 a 100'  => ['I1' => [581, 662],  'I2' => [1167, 1324], 'I3' => [1747, 1986], 'I4' => [2321, 2648]],
            '101 a 250' => ['I1' => [663, 744],  'I2' => [1325, 1482], 'I3' => [1987, 2225], 'I4' => [2649, 2976]],
            '251 a 500' => ['I1' => [745, 826],  'I2' => [1483, 1646], 'I3' => [2226, 2471], 'I4' => [2977, 3297]],
            '501 a 1000'=> ['I1' => [827, 906],  'I2' => [1647, 1810], 'I3' => [2472, 2717], 'I4' => [3298, 3618]],
            '> 1000'    => ['I1' => [907, 990],  'I2' => [1811, 1973], 'I3' => [2718, 2957], 'I4' => [3619, 3782]],
        ],
    ];

    /**
     * Determina a faixa oficial de empregados conforme NR-28 Anexo I.
     */
    public static function obterFaixaEmpregados(int $totalEmpregados): string
    {
        if ($totalEmpregados <= 10) return '1 a 10';
        if ($totalEmpregados <= 25) return '11 a 25';
        if ($totalEmpregados <= 50) return '26 a 50';
        if ($totalEmpregados <= 100) return '51 a 100';
        if ($totalEmpregados <= 250) return '101 a 250';
        if ($totalEmpregados <= 500) return '251 a 500';
        if ($totalEmpregados <= 1000) return '501 a 1000';
        return '> 1000';
    }

    /**
     * Infere tipo (S/M), grau (I1-I4) e efetivo quando o enquadramento manual ainda não foi salvo.
     */
    public static function calcularMulta(array $ctx): array
    {
        $tipoRaw = strtoupper(trim((string) ($ctx['tipo_sm'] ?? '')));
        $grauRaw = strtoupper(trim((string) ($ctx['grau_i'] ?? '')));
        $normaTxt = strtoupper(trim((string) ($ctx['norma'] ?? '')));
        $descTxt = strtoupper(trim((string) (($ctx['assunto'] ?? '') . ' ' . ($ctx['item_descricao_snapshot'] ?? ''))));

        $temEnquadramento = ($tipoRaw === 'S' || $tipoRaw === 'M') && in_array($grauRaw, ['I1', 'I2', 'I3', 'I4'], true);

        if ($tipoRaw !== 'S' && $tipoRaw !== 'M')
        {
            $ehMedicina = (strpos($normaTxt, 'NR-07') !== false || strpos($normaTxt, 'NR-7') !== false)
                || preg_match('/\b(ASO|PCMSO|ATESTADO DE SA[ÚU]DE|EXAME M[ÉE]DICO|SA[ÚU]DE OCUPACIONAL|AUDIOMETRIA)\b/u', $descTxt);
            $tipoSm = $ehMedicina ? 'M' : 'S';
        }
        else
        {
            $tipoSm = $tipoRaw;
        }

        $reincidente = !empty($ctx['reincidencia_confirmada']) || (($ctx['item_status'] ?? '') === 'reincidente');

        if (!in_array($grauRaw, ['I1', 'I2', 'I3', 'I4'], true))
        {
            $peso = (float) ($ctx['peso_snapshot'] ?? 1);
            $grauI = ($peso >= 2 || $reincidente) ? 'I3' : 'I2';
        }
        else
        {
            $grauI = $grauRaw;
        }

        $empregados = (int) ($ctx['total_empregados'] ?? 0);
        if ($empregados <= 0)
        {
            $empregados = (int) ($ctx['qtd_trabalhadores'] ?? 0);
        }
        if ($empregados <= 0)
        {
            $empregados = (int) ($ctx['efetivo_proprio'] ?? 0) + (int) ($ctx['efetivo_terceiro'] ?? 0);
        }
        if ($empregados <= 0)
        {
            $empregados = (int) ($ctx['efetivo_obra'] ?? 0);
        }
        if ($empregados <= 0)
        {
            $empregados = 10; // Faixa conservadora 1 a 10 quando efetivo ainda não informado
        }

        $faixa = self::obterFaixaEmpregados($empregados);

        if ($reincidente)
        {
            $tetoBtn = ($tipoSm === 'M') ? 3782 : 6304;
            $btnMin = $tetoBtn;
            $btnMax = $tetoBtn;
        }
        else
        {
            [$btnMin, $btnMax] = self::TABELA_ANEXO_I[$tipoSm][$faixa][$grauI];
        }

        $btnInfo = BtnUpdaterHelper::obterBtnAtual(null, true);
        $btnValor = (float) ($btnInfo['valor_btn'] ?? self::BTN_PADRAO_REAIS);
        $minReais = round($btnMin * $btnValor, 2);
        $maxReais = round($btnMax * $btnValor, 2);
        $mediaReais = round((($btnMin + $btnMax) / 2) * $btnValor, 2);

        return [
            'tipo_sm' => $tipoSm,
            'grau_i' => $grauI,
            'total_empregados' => $empregados,
            'faixa_empregados' => $faixa,
            'reincidente' => $reincidente,
            'btn_min' => $btnMin,
            'btn_max' => $btnMax,
            'btn_valor' => $btnValor,
            'btn_competencia' => (string) ($btnInfo['competencia'] ?? date('Y-m')),
            'btn_tr_percent' => (float) ($btnInfo['tr_percent'] ?? 0),
            'btn_fonte' => (string) ($btnInfo['fonte'] ?? 'BCB SGS 7811 · TR Mensal'),
            'min_reais' => $minReais,
            'max_reais' => $maxReais,
            'media_reais' => $mediaReais,
            'subitem_legal' => trim((string) ($ctx['subitem_legal'] ?? $ctx['nr_subitem_legal'] ?? '')),
            'codigo_infracao' => trim((string) ($ctx['codigo_infracao'] ?? $ctx['nr_codigo_infracao'] ?? '')),
            'versao_norma' => self::VERSAO_NORMA,
            'fonte' => $temEnquadramento ? 'enquadramento' : 'estimativa'
        ];
    }
}
