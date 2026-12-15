<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST do módulo Alojamento.
 * Consolida as vistorias do tipo 'vistoria_alojamento' para o Dashboard Alojamento
 * (Avaliação de Alojamento + Principais Não Conformidades por Grupo com drill-down)
 * e para a tela Gerar PDF.
 */
class Alojamento extends Controller
{
    /**
     * GET /alojamento/dashboard?base_id=&obra_id=&competencia=&grupo_id=
     */
    public function get_dashboard()
    {
        $tipoIds = $this->resolverTiposAlojamentoIds();
        $tipoIdRef = $tipoIds[0] ?? 0;
        $compExpr = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7))";

        $where = [];
        $params = [];
        if (!empty($tipoIds))
        {
            $phTipos = implode(',', array_fill(0, count($tipoIds), '?'));
            $where[] = "v.tipo_vistoria_id IN ({$phTipos})";
            $params = array_merge($params, $tipoIds);
        }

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

        $competencia = trim((string) ($this->request->get('competencia') ?? ''));
        if ($competencia !== '')
        {
            $where[] = "{$compExpr} = ?";
            $params[] = $competencia;
        }

        $sql = "SELECT v.*, {$compExpr} AS competencia_efetiva, b.codigo AS base_codigo, o.nome AS obra_nome
                FROM vistorias v
                LEFT JOIN bases b ON b.id = v.base_id
                LEFT JOIN obras o ON o.id = v.obra_id";
        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY competencia_efetiva ASC, v.data_vistoria ASC, v.id ASC';

        $vistorias = !empty($tipoIds) ? Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC) : [];

        $totalInspecoes = count($vistorias);
        $somaNotas = 0.0;
        $qtdComNota = 0;
        $totalNc = 0;
        $avaliacoes = [];
        $vistoriaIds = [];

        foreach ($vistorias as $v)
        {
            $vistoriaIds[] = (int) $v['id'];
            $nota = $v['nota_ponderada'] !== null ? (float) $v['nota_ponderada'] : null;
            if ($nota !== null)
            {
                $somaNotas += $nota;
                $qtdComNota++;
            }
            $nc = (int) ($v['itens_nao_conformes'] ?? 0) + (int) ($v['itens_reincidentes'] ?? 0);
            $totalNc += $nc;

            $avaliacoes[] = [
                'id' => (int) $v['id'],
                'data_vistoria' => $v['data_vistoria'],
                'competencia' => $v['competencia_efetiva'] ?: $v['competencia'],
                'obra_nome' => $v['obra_nome'],
                'frente_local' => $v['empresa_alojamento'] ?: ($v['frente_local'] ?: 'Alojamento'),
                'nota_ponderada' => $nota,
                'nao_conformes' => $nc
            ];
        }

        // Principais Não Conformidades por Grupo
        $ncPorGrupo = [];
        $detalhesNc = [];
        $grupoFiltro = trim((string) ($this->request->get('grupo') ?? ''));

        if (!empty($vistoriaIds))
        {
            $placeholders = implode(',', array_fill(0, count($vistoriaIds), '?'));
            $respRows = Model::query(
                "SELECT vr.*, v.data_vistoria, v.frente_local, o.nome AS obra_nome
                 FROM vistoria_respostas vr
                 INNER JOIN vistorias v ON v.id = vr.vistoria_id
                 LEFT JOIN obras o ON o.id = v.obra_id
                 WHERE vr.vistoria_id IN ({$placeholders})
                   AND vr.status IN ('nao_conforme', 'reincidente')
                 ORDER BY v.data_vistoria DESC, vr.id DESC",
                $vistoriaIds
            )->fetchAll(PDO::FETCH_ASSOC);

            foreach ($respRows as $r)
            {
                $gNome = trim((string) ($r['grupo_nome_snapshot'] ?: 'Sem Grupo'));
                $gCod = trim((string) ($r['grupo_codigo_snapshot'] ?? ''));
                $label = $gCod ? ($gCod . ' · ' . $gNome) : $gNome;
                $ncPorGrupo[$label] = ($ncPorGrupo[$label] ?? 0) + 1;

                if ($grupoFiltro === '' || $grupoFiltro === $label)
                {
                    $detalhesNc[] = [
                        'vistoria_id' => (int) $r['vistoria_id'],
                        'data_vistoria' => $r['data_vistoria'],
                        'obra_nome' => $r['obra_nome'],
                        'local' => $r['frente_local'] ?: 'Alojamento',
                        'grupo' => $label,
                        'item_codigo' => $r['item_codigo_snapshot'],
                        'item_descricao' => $r['item_descricao_snapshot'],
                        'status' => $r['status'],
                        'observacao' => $r['observacao']
                    ];
                }
            }
        }

        arsort($ncPorGrupo);

        $comps = [];
        if (!empty($tipoIds))
        {
            $phTipos = implode(',', array_fill(0, count($tipoIds), '?'));
            $comps = Model::query(
                "SELECT DISTINCT {$compExpr} AS comp FROM vistorias v WHERE v.tipo_vistoria_id IN ({$phTipos}) AND {$compExpr} != '' ORDER BY comp DESC",
                $tipoIds
            )->fetchAll(PDO::FETCH_COLUMN);
        }

        $gruposLista = $tipoIdRef > 0
            ? Model::query(
                "SELECT id, codigo, nome FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? AND ativo = 1 ORDER BY ordem ASC",
                [$tipoIdRef]
            )->fetchAll(PDO::FETCH_ASSOC)
            : [];

        return $this->json([
            'tipo_alojamento_id' => $tipoIdRef,
            'kpis' => [
                'total_inspecoes' => $totalInspecoes,
                'media_nota' => $qtdComNota > 0 ? round($somaNotas / $qtdComNota, 2) : null,
                'total_nao_conformes' => $totalNc,
                'grupos_com_nc' => count($ncPorGrupo)
            ],
            'competencias' => $comps ?: [],
            'grupos_lista' => $gruposLista ?: [],
            'avaliacoes' => $avaliacoes,
            'nc_por_grupo' => $ncPorGrupo,
            'detalhes_nc' => array_slice($detalhesNc, 0, 60)
        ]);
    }

    /**
     * GET /alojamento/relatorio?base_id=&obra_id=&competencia=&situacao=
     * Retorna lista de inspeções de alojamento e seus detalhes completos para Gerar PDF.
     */
    public function get_relatorio()
    {
        $tipoIds = $this->resolverTiposAlojamentoIds();
        $tipoIdRef = $tipoIds[0] ?? 0;

        if (empty($tipoIds))
        {
            return $this->json(['tipo_alojamento_id' => 0, 'competencias' => [], 'inspecoes' => []]);
        }

        $compExpr = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7))";
        $phTipos = implode(',', array_fill(0, count($tipoIds), '?'));
        $where = ["v.tipo_vistoria_id IN ({$phTipos})"];
        $params = $tipoIds;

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
        $competencia = trim((string) ($this->request->get('competencia') ?? ''));
        if ($competencia !== '')
        {
            $where[] = "{$compExpr} = ?";
            $params[] = $competencia;
        }
        $situacao = $this->request->get('situacao');
        if ($situacao !== null && $situacao !== '')
        {
            if ($situacao === 'aprovada')
            {
                $where[] = 'COALESCE(v.aprovada, 0) = 1';
            }
            else
            {
                $where[] = 'v.situacao = ?';
                $params[] = $situacao;
            }
        }

        $rows = Model::query(
            "SELECT v.*, {$compExpr} AS competencia,
                    b.codigo AS base_codigo, b.nome AS base_nome, b.logo_path AS base_logo_path,
                    o.nome AS obra_nome, t.nome AS tipo_nome
             FROM vistorias v
             LEFT JOIN bases b ON b.id = v.base_id
             LEFT JOIN obras o ON o.id = v.obra_id
             LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id
             WHERE " . implode(' AND ', $where) . "
             ORDER BY competencia DESC, v.data_vistoria DESC, v.id DESC",
            $params
        )->fetchAll(PDO::FETCH_ASSOC);

        $comps = Model::query(
            "SELECT DISTINCT {$compExpr} AS comp FROM vistorias v WHERE v.tipo_vistoria_id IN ({$phTipos}) AND {$compExpr} != '' ORDER BY comp DESC",
            $tipoIds
        )->fetchAll(PDO::FETCH_COLUMN);

        return $this->json([
            'tipo_alojamento_id' => $tipoIdRef,
            'competencias' => $comps ?: [],
            'inspecoes' => $rows
        ]);
    }

    private function resolverTiposAlojamentoIds(): array
    {
        $rows = Model::query(
            "SELECT id, codigo, nome FROM tipos_vistoria
             WHERE LOWER(COALESCE(codigo, '')) LIKE '%alojamento%'
                OR LOWER(COALESCE(nome, '')) LIKE '%alojamento%'
             ORDER BY CASE WHEN codigo = 'alojamento_padrao' THEN 0 WHEN codigo = 'vistoria_alojamento' THEN 1 ELSE 2 END, id ASC"
        )->fetchAll(PDO::FETCH_COLUMN);

        return array_values(array_filter(array_map('intval', $rows ?: [])));
    }
}
