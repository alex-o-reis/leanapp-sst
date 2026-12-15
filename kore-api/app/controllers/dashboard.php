<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST do Dashboard (Visão Geral de Auditorias SST).
 * Calcula KPIs, desempenho por obra e média por coordenador filtráveis por competência, base e tipo.
 */
class Dashboard extends Controller
{
    public function get()
    {
        date_default_timezone_set('America/Sao_Paulo');

        $competencia = trim((string) $this->request->get('competencia'));
        $baseId = $this->request->get('base_id');
        $tipoId = $this->request->get('tipo_vistoria_id');

        $where = [];
        $params = [];

        if ($competencia !== '')
        {
            $where[] = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) = ?";
            $params[] = $competencia;
        }
        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'v.base_id = ?';
            $params[] = (int) $baseId;
        }
        if ($tipoId !== null && $tipoId !== '')
        {
            $where[] = 'v.tipo_vistoria_id = ?';
            $params[] = (int) $tipoId;
        }

        $sql = "SELECT v.*,
                    o.nome AS obra_nome,
                    o.empresa AS obra_empresa,
                    o.coordenador AS obra_coordenador,
                    o.gerente AS obra_gerente,
                    o.meta_percentual AS obra_meta,
                    b.codigo AS base_codigo,
                    b.nome AS base_nome,
                    t.nome AS tipo_nome
                FROM vistorias v
                LEFT JOIN obras o ON o.id = v.obra_id
                LEFT JOIN bases b ON b.id = v.base_id
                LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id";

        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY v.data_vistoria DESC, v.id DESC';

        $vistorias = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);

        // Agrupa desempenho por obra (média das notas ponderadas da obra no filtro)
        $porObra = [];
        foreach ($vistorias as $v)
        {
            $oid = (int) $v['obra_id'];
            if (!isset($porObra[$oid]))
            {
                $porObra[$oid] = [
                    'obra_id' => $oid,
                    'obra_nome' => $v['obra_nome'],
                    'base_codigo' => $v['base_codigo'],
                    'coordenador' => $v['obra_coordenador'] ?: 'Sem coordenador',
                    'gerente' => $v['obra_gerente'] ?: '—',
                    'meta_percentual' => (float) ($v['obra_meta'] ?: 95.0),
                    'notas' => [],
                    'total_vistorias' => 0,
                    'ultima_data' => $v['data_vistoria'],
                    'ultimo_auditor' => $v['auditor'] ?: '—'
                ];
            }
            $porObra[$oid]['total_vistorias']++;
            if ($v['nota_ponderada'] !== null && $v['nota_ponderada'] !== '')
            {
                $porObra[$oid]['notas'][] = (float) $v['nota_ponderada'];
            }
        }

        $desempenhoObras = [];
        $somaNotas = 0.0;
        $obrasComNota = 0;
        $obrasNaMeta = 0;
        $porCoordenador = [];

        foreach ($porObra as $ob)
        {
            $media = count($ob['notas']) > 0 ? round(array_sum($ob['notas']) / count($ob['notas']), 1) : null;
            $naMeta = ($media !== null && $media >= $ob['meta_percentual']);

            if ($media !== null)
            {
                $somaNotas += $media;
                $obrasComNota++;
                if ($naMeta)
                {
                    $obrasNaMeta++;
                }

                $coord = $ob['coordenador'];
                if (!isset($porCoordenador[$coord]))
                {
                    $porCoordenador[$coord] = ['coordenador' => $coord, 'notas' => [], 'obras' => []];
                }
                $porCoordenador[$coord]['notas'][] = $media;
                $porCoordenador[$coord]['obras'][] = $ob['obra_nome'];
            }

            $desempenhoObras[] = [
                'obra_id' => $ob['obra_id'],
                'obra_nome' => $ob['obra_nome'],
                'base_codigo' => $ob['base_codigo'],
                'coordenador' => $ob['coordenador'],
                'gerente' => $ob['gerente'],
                'meta_percentual' => $ob['meta_percentual'],
                'media_nota' => $media,
                'na_meta' => $naMeta,
                'total_vistorias' => $ob['total_vistorias'],
                'ultima_data' => $ob['ultima_data'],
                'ultimo_auditor' => $ob['ultimo_auditor']
            ];
        }

        $mediaCoordenadores = [];
        foreach ($porCoordenador as $c)
        {
            $mediaCoordenadores[] = [
                'coordenador' => $c['coordenador'],
                'media_nota' => round(array_sum($c['notas']) / count($c['notas']), 1),
                'total_obras' => count($c['obras']),
                'obras' => $c['obras']
            ];
        }

        // Planos de ação abertos (respeitando filtro de base, competência e tipo quando informados)
        $paSql = "SELECT COUNT(*) AS total FROM planos_acao pa INNER JOIN vistorias v ON v.id = pa.vistoria_id WHERE pa.status != 'Concluída'";
        $paParams = [];
        if ($baseId !== null && $baseId !== '')
        {
            $paSql .= ' AND v.base_id = ?';
            $paParams[] = (int) $baseId;
        }
        if ($competencia !== '')
        {
            $paSql .= " AND COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) = ?";
            $paParams[] = $competencia;
        }
        if ($tipoId !== null && $tipoId !== '')
        {
            $paSql .= ' AND v.tipo_vistoria_id = ?';
            $paParams[] = (int) $tipoId;
        }
        $planosAbertos = (int) (Model::query($paSql, $paParams)->fetch(PDO::FETCH_ASSOC)['total'] ?? 0);

        // Competências disponíveis para o filtro
        $compRows = Model::query(
            "SELECT DISTINCT COALESCE(NULLIF(competencia, ''), substr(data_vistoria, 1, 7)) AS competencia
             FROM vistorias
             ORDER BY competencia DESC"
        )->fetchAll(PDO::FETCH_ASSOC);
        $competencias = array_values(array_filter(array_map(function ($r)
        {
            return $r['competencia'];
        }, $compRows)));

        // Indicador: somatório de itens reprovados (nao_conforme + reincidente)
        // agrupado por Obra, Empresa e Coordenador dentro dos mesmos filtros.
        $repWhere = ["vr.status IN ('nao_conforme', 'reincidente')"];
        $repParams = [];
        if ($competencia !== '')
        {
            $repWhere[] = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) = ?";
            $repParams[] = $competencia;
        }
        if ($baseId !== null && $baseId !== '')
        {
            $repWhere[] = 'v.base_id = ?';
            $repParams[] = (int) $baseId;
        }
        if ($tipoId !== null && $tipoId !== '')
        {
            $repWhere[] = 'v.tipo_vistoria_id = ?';
            $repParams[] = (int) $tipoId;
        }
        $repWhereSql = implode(' AND ', $repWhere);

        $reprovadosPorObra = Model::query(
            "SELECT o.id AS obra_id,
                    COALESCE(NULLIF(o.nome, ''), 'Obra sem nome') AS nome,
                    COALESCE(NULLIF(b.codigo, ''), '') AS base_codigo,
                    COALESCE(NULLIF(o.coordenador, ''), 'Sem coordenador') AS coordenador,
                    SUM(CASE WHEN vr.status = 'nao_conforme' THEN 1 ELSE 0 END) AS nao_conformes,
                    SUM(CASE WHEN vr.status = 'reincidente' THEN 1 ELSE 0 END) AS reincidentes,
                    COUNT(*) AS total_reprovados
             FROM vistoria_respostas vr
             INNER JOIN vistorias v ON v.id = vr.vistoria_id
             LEFT JOIN obras o ON o.id = v.obra_id
             LEFT JOIN bases b ON b.id = v.base_id
             WHERE {$repWhereSql}
             GROUP BY o.id, o.nome, b.codigo, o.coordenador
             ORDER BY total_reprovados DESC, nome ASC",
            $repParams
        )->fetchAll(PDO::FETCH_ASSOC);

        $reprovadosPorEmpresa = Model::query(
            "SELECT COALESCE(NULLIF(pa.empresa, ''), NULLIF(o.empresa, ''), NULLIF(b.nome, ''), NULLIF(b.codigo, ''), 'Não informada') AS nome,
                    SUM(CASE WHEN vr.status = 'nao_conforme' THEN 1 ELSE 0 END) AS nao_conformes,
                    SUM(CASE WHEN vr.status = 'reincidente' THEN 1 ELSE 0 END) AS reincidentes,
                    COUNT(*) AS total_reprovados
             FROM vistoria_respostas vr
             INNER JOIN vistorias v ON v.id = vr.vistoria_id
             LEFT JOIN obras o ON o.id = v.obra_id
             LEFT JOIN bases b ON b.id = v.base_id
             LEFT JOIN planos_acao pa ON pa.resposta_id = vr.id
             WHERE {$repWhereSql}
             GROUP BY COALESCE(NULLIF(pa.empresa, ''), NULLIF(o.empresa, ''), NULLIF(b.nome, ''), NULLIF(b.codigo, ''), 'Não informada')
             ORDER BY total_reprovados DESC, nome ASC",
            $repParams
        )->fetchAll(PDO::FETCH_ASSOC);

        $reprovadosPorCoordenador = Model::query(
            "SELECT COALESCE(NULLIF(o.coordenador, ''), 'Sem coordenador') AS nome,
                    SUM(CASE WHEN vr.status = 'nao_conforme' THEN 1 ELSE 0 END) AS nao_conformes,
                    SUM(CASE WHEN vr.status = 'reincidente' THEN 1 ELSE 0 END) AS reincidentes,
                    COUNT(*) AS total_reprovados
             FROM vistoria_respostas vr
             INNER JOIN vistorias v ON v.id = vr.vistoria_id
             LEFT JOIN obras o ON o.id = v.obra_id
             WHERE {$repWhereSql}
             GROUP BY COALESCE(NULLIF(o.coordenador, ''), 'Sem coordenador')
             ORDER BY total_reprovados DESC, nome ASC",
            $repParams
        )->fetchAll(PDO::FETCH_ASSOC);

        $totalReprovados = 0;
        foreach ($reprovadosPorObra as $rowRep)
        {
            $totalReprovados += (int) ($rowRep['total_reprovados'] ?? 0);
        }

        return $this->json([
            'kpis' => [
                'media_mes' => $obrasComNota > 0 ? round($somaNotas / $obrasComNota, 1) : null,
                'obras_na_meta' => $obrasNaMeta,
                'obras_auditadas' => count($desempenhoObras),
                'total_vistorias' => count($vistorias),
                'planos_abertos' => $planosAbertos,
                'total_reprovados' => $totalReprovados,
                'meta_mensal' => 95.0
            ],
            'desempenho_obras' => $desempenhoObras,
            'media_coordenadores' => $mediaCoordenadores,
            'reprovados_por_obra' => $reprovadosPorObra,
            'reprovados_por_empresa' => $reprovadosPorEmpresa,
            'reprovados_por_coordenador' => $reprovadosPorCoordenador,
            'competencias' => $competencias
        ]);
    }
}
