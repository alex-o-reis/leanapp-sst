<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST do módulo NR's (Checklist de Segurança / Avaliação por Critério).
 * Alimenta:
 * - Dashboard Detalhado NR's (/nrs/detalhado)
 * - Dashboard Geral NR's (/nrs/geral)
 * - Matriz Inspeções de Segurança e Inspeção Orientativa (/nrs/matriz)
 */
class Nrs extends Controller
{
    /**
     * GET /nrs/detalhado?obra_id=&base_id=&ano=&competencia=&grupo_id=
     */
    public function get_detalhado()
    {
        date_default_timezone_set('America/Sao_Paulo');
        $tipoParam = (int) ($this->request->get('tipo_vistoria_id') ?? 0);
        $tipoIds = $tipoParam > 0 ? [$tipoParam] : $this->resolverTiposNrsIds();
        $tipoIdRef = $tipoParam > 0 ? $tipoParam : $this->resolverTipoComVistorias($tipoIds);
        $compExpr = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7))";

        $ano = trim((string) ($this->request->get('ano') ?? ''));
        $baseId = $this->request->get('base_id');
        $obraId = $this->request->get('obra_id');
        $grupoIdParam = (int) ($this->request->get('grupo_id') ?? 0);

        $where = [];
        $params = [];
        if (!empty($tipoIds))
        {
            $phTipos = implode(',', array_fill(0, count($tipoIds), '?'));
            $where[] = "v.tipo_vistoria_id IN ({$phTipos})";
            $params = array_merge($params, $tipoIds);
        }
        if ($ano !== '' && strtoupper($ano) !== 'TODOS')
        {
            $where[] = "substr({$compExpr}, 1, 4) = ?";
            $params[] = $ano;
        }
        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'v.base_id = ?';
            $params[] = (int) $baseId;
        }
        if ($obraId !== null && $obraId !== '')
        {
            $where[] = 'v.obra_id = ?';
            $params[] = (int) $obraId;
        }

        $sql = "SELECT v.*, {$compExpr} AS competencia, b.codigo AS base_codigo, o.nome AS obra_nome
                FROM vistorias v
                LEFT JOIN bases b ON b.id = v.base_id
                LEFT JOIN obras o ON o.id = v.obra_id";
        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY competencia ASC, v.data_vistoria ASC, v.id ASC';

        $vistorias = !empty($tipoIds) ? Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC) : [];

        // 1. Série mensal: NOTA DE SEGURANÇA
        $porMes = [];
        $vistoriaIds = [];
        $ultimoMes = null;

        foreach ($vistorias as $v)
        {
            $vistoriaIds[] = (int) $v['id'];
            $comp = $v['competencia'] ?: substr((string) $v['data_vistoria'], 0, 7);
            if (!isset($porMes[$comp]))
            {
                $porMes[$comp] = ['competencia' => $comp, 'soma' => 0.0, 'qtd' => 0];
            }
            if ($v['nota_ponderada'] !== null && $v['nota_ponderada'] !== '')
            {
                $porMes[$comp]['soma'] += (float) $v['nota_ponderada'];
                $porMes[$comp]['qtd']++;
            }
            $ultimoMes = $comp;
        }

        ksort($porMes);
        $serieMensal = [];
        foreach ($porMes as $comp => $info)
        {
            $serieMensal[] = [
                'competencia' => $comp,
                'nota_media' => $info['qtd'] > 0 ? round($info['soma'] / $info['qtd'], 2) : 0
            ];
            $ultimoMes = $comp;
        }

        $competenciasDisp = array_values(array_reverse(array_keys($porMes)));
        $mesAtivo = trim((string) ($this->request->get('competencia') ?? '')) ?: $ultimoMes;

        // Grupos do checklist de referência
        $grupos = $tipoIdRef > 0
            ? Model::query(
                "SELECT id, codigo, nome FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? AND ativo = 1 ORDER BY ordem ASC",
                [$tipoIdRef]
            )->fetchAll(PDO::FETCH_ASSOC)
            : [];

        $grupoAtivoId = $grupoIdParam > 0 ? $grupoIdParam : ($grupos ? (int) $grupos[0]['id'] : 0);
        $grupoAtivoObj = null;
        foreach ($grupos as $gr)
        {
            if ((int) $gr['id'] === $grupoAtivoId)
            {
                $grupoAtivoObj = $gr;
                break;
            }
        }
        if (!$grupoAtivoObj && !empty($grupos))
        {
            $grupoAtivoObj = $grupos[0];
            $grupoAtivoId = (int) $grupos[0]['id'];
        }
        $tipoId = $tipoIdRef;

        // 2. Nota por Grupo + 3. Ocorrências por Grupo + 4. Evolução do Grupo selecionado
        $notaPorGrupo = [];
        $ocorrenciasPorGrupo = [];
        $evolucaoGrupo = [];

        if (!empty($vistoriaIds))
        {
            $ph = implode(',', array_fill(0, count($vistoriaIds), '?'));
            $respostas = Model::query(
                "SELECT vr.*, {$compExpr} AS competencia
                 FROM vistoria_respostas vr
                 INNER JOIN vistorias v ON v.id = vr.vistoria_id
                 WHERE vr.vistoria_id IN ({$ph})",
                $vistoriaIds
            )->fetchAll(PDO::FETCH_ASSOC);

            $grupoStatsMesAtivo = [];
            $grupoEvol = [];

            foreach ($respostas as $r)
            {
                $gId = (int) ($r['grupo_id'] ?? 0);
                $gLabel = trim(($r['grupo_codigo_snapshot'] ? $r['grupo_codigo_snapshot'] . '.' : '') . ($r['grupo_nome_snapshot'] ?: 'Grupo'));
                $peso = (float) ($r['peso_snapshot'] ?: 1.0);
                $st = $r['status'];

                $obtido = 0.0;
                $aplic = 0.0;
                $isNc = false;
                if ($st === 'conforme')
                {
                    $obtido = $peso;
                    $aplic = $peso;
                }
                elseif ($st === 'parcial')
                {
                    $obtido = $peso * 0.5;
                    $aplic = $peso;
                }
                elseif ($st === 'nao_conforme' || $st === 'reincidente')
                {
                    $aplic = $peso;
                    $isNc = true;
                }

                if (!$mesAtivo || $r['competencia'] === $mesAtivo)
                {
                    if (!isset($grupoStatsMesAtivo[$gLabel]))
                    {
                        $grupoStatsMesAtivo[$gLabel] = ['obt' => 0.0, 'apl' => 0.0, 'nc' => 0];
                    }
                    $grupoStatsMesAtivo[$gLabel]['obt'] += $obtido;
                    $grupoStatsMesAtivo[$gLabel]['apl'] += $aplic;
                    if ($isNc)
                    {
                        $grupoStatsMesAtivo[$gLabel]['nc']++;
                    }
                }

                if ($this->respostaPertenceAoGrupo($r, $grupoAtivoId, $grupoAtivoObj))
                {
                    $c = $r['competencia'];
                    if (!isset($grupoEvol[$c]))
                    {
                        $grupoEvol[$c] = ['competencia' => $c, 'obt' => 0.0, 'apl' => 0.0, 'nc' => 0];
                    }
                    $grupoEvol[$c]['obt'] += $obtido;
                    $grupoEvol[$c]['apl'] += $aplic;
                    if ($isNc)
                    {
                        $grupoEvol[$c]['nc']++;
                    }
                }
            }

            foreach ($grupoStatsMesAtivo as $lbl => $st)
            {
                if ($st['apl'] > 0)
                {
                    $notaPorGrupo[] = [
                        'grupo' => $lbl,
                        'nota' => round(($st['obt'] / $st['apl']) * 100, 2)
                    ];
                }
                if ($st['nc'] > 0)
                {
                    $ocorrenciasPorGrupo[$lbl] = $st['nc'];
                }
            }

            ksort($grupoEvol);
            foreach ($grupoEvol as $c => $st)
            {
                $evolucaoGrupo[] = [
                    'competencia' => $c,
                    'nota' => $st['apl'] > 0 ? round(($st['obt'] / $st['apl']) * 100, 2) : 0,
                    'ocorrencias' => $st['nc']
                ];
            }
        }

        arsort($ocorrenciasPorGrupo);

        $anosRows = [];
        if (!empty($tipoIds))
        {
            $phTipos = implode(',', array_fill(0, count($tipoIds), '?'));
            $anosRows = Model::query(
                "SELECT DISTINCT substr({$compExpr}, 1, 4) AS ano FROM vistorias v WHERE v.tipo_vistoria_id IN ({$phTipos}) ORDER BY ano DESC",
                $tipoIds
            )->fetchAll(PDO::FETCH_COLUMN);
        }
        $anos = array_values(array_unique(array_filter(array_merge([date('Y')], $anosRows ?: []))));
        rsort($anos);

        return $this->json([
            'tipo_nrs_id' => $tipoId,
            'anos' => $anos,
            'competencias' => $competenciasDisp,
            'mes_ativo' => $mesAtivo,
            'grupo_ativo_id' => $grupoAtivoId,
            'grupos' => $grupos,
            'serie_mensal' => $serieMensal,
            'nota_por_grupo' => $notaPorGrupo,
            'ocorrencias_por_grupo' => $ocorrenciasPorGrupo,
            'evolucao_grupo' => $evolucaoGrupo
        ]);
    }

    /**
     * GET /nrs/geral?base_id=&competencia=&grupo_id=
     */
    public function get_geral()
    {
        $tipoParam = (int) ($this->request->get('tipo_vistoria_id') ?? 0);
        $tipoIds = $tipoParam > 0 ? [$tipoParam] : $this->resolverTiposNrsIds();
        $tipoId = $tipoParam > 0 ? $tipoParam : $this->resolverTipoComVistorias($tipoIds);
        $compExpr = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7))";

        $baseId = $this->request->get('base_id');
        $competencia = trim((string) ($this->request->get('competencia') ?? ''));
        $grupoIdParam = (int) ($this->request->get('grupo_id') ?? 0);

        $whereBase = [];
        $paramsBase = [];
        if (!empty($tipoIds))
        {
            $phTipos = implode(',', array_fill(0, count($tipoIds), '?'));
            $whereBase[] = "v.tipo_vistoria_id IN ({$phTipos})";
            $paramsBase = array_merge($paramsBase, $tipoIds);
        }
        if ($baseId !== null && $baseId !== '')
        {
            $whereBase[] = 'v.base_id = ?';
            $paramsBase[] = (int) $baseId;
        }

        $sqlAll = "SELECT v.*, {$compExpr} AS competencia, o.nome AS obra_nome, b.codigo AS base_codigo
                   FROM vistorias v
                   LEFT JOIN obras o ON o.id = v.obra_id
                   LEFT JOIN bases b ON b.id = v.base_id" .
                   (!empty($whereBase) ? ' WHERE ' . implode(' AND ', $whereBase) : '') .
                   ' ORDER BY competencia ASC, v.data_vistoria ASC, v.id ASC';

        $todasVistorias = !empty($tipoIds) ? Model::query($sqlAll, $paramsBase)->fetchAll(PDO::FETCH_ASSOC) : [];

        $comps = [];
        foreach ($todasVistorias as $v)
        {
            if (!empty($v['competencia']) && !in_array($v['competencia'], $comps, true))
            {
                $comps[] = $v['competencia'];
            }
        }
        rsort($comps);

        $compAtiva = $competencia !== '' ? $competencia : ($comps[0] ?? '');

        $grupos = $tipoId > 0
            ? Model::query(
                "SELECT id, codigo, nome FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? AND ativo = 1 ORDER BY ordem ASC",
                [$tipoId]
            )->fetchAll(PDO::FETCH_ASSOC)
            : [];
        $grupoAtivoId = $grupoIdParam > 0 ? $grupoIdParam : ($grupos ? (int) $grupos[0]['id'] : 0);
        $grupoAtivoObj = null;
        foreach ($grupos as $gr)
        {
            if ((int) $gr['id'] === $grupoAtivoId)
            {
                $grupoAtivoObj = $gr;
                break;
            }
        }
        if (!$grupoAtivoObj && !empty($grupos))
        {
            $grupoAtivoObj = $grupos[0];
            $grupoAtivoId = (int) $grupos[0]['id'];
        }

        // 1. Nota de Segurança por Obra + 2. Taxa de Risco (% NC) por Obra (na competência ativa)
        $porObra = [];
        $vistIdsMes = [];
        $vistIdsTodas = [];
        $ncTotalPorMes = [];

        foreach ($todasVistorias as $v)
        {
            $vid = (int) $v['id'];
            $vistIdsTodas[] = $vid;
            $c = $v['competencia'] ?: substr((string) $v['data_vistoria'], 0, 7);
            $ncV = (int) ($v['itens_nao_conformes'] ?? 0) + (int) ($v['itens_reincidentes'] ?? 0);
            $ncTotalPorMes[$c] = ($ncTotalPorMes[$c] ?? 0) + $ncV;

            if ($compAtiva === '' || $c === $compAtiva)
            {
                $vistIdsMes[] = $vid;
                $obraNome = $v['obra_nome'] ?: 'Sem Obra';
                if (!isset($porObra[$obraNome]))
                {
                    $porObra[$obraNome] = ['obra' => $obraNome, 'soma_nota' => 0.0, 'qtd' => 0, 'nc' => 0, 'resp' => 0];
                }
                if ($v['nota_ponderada'] !== null)
                {
                    $porObra[$obraNome]['soma_nota'] += (float) $v['nota_ponderada'];
                    $porObra[$obraNome]['qtd']++;
                }
                $porObra[$obraNome]['nc'] += $ncV;
                $porObra[$obraNome]['resp'] += max(0, (int) ($v['itens_respondidos'] ?? 0));
            }
        }

        $obrasGraf = [];
        foreach ($porObra as $obraNome => $st)
        {
            $obrasGraf[] = [
                'obra' => $obraNome,
                'nota' => $st['qtd'] > 0 ? round($st['soma_nota'] / $st['qtd'], 2) : 0,
                'taxa_risco' => $st['resp'] > 0 ? round(($st['nc'] / $st['resp']) * 100, 1) : 0
            ];
        }

        // 3. % Obras com Não Conformidade por Grupo (na competência ativa)
        $pctObrasNcGrupo = [];
        if (!empty($vistIdsMes))
        {
            $ph = implode(',', array_fill(0, count($vistIdsMes), '?'));
            $rowsG = Model::query(
                "SELECT vr.grupo_codigo_snapshot, vr.grupo_nome_snapshot, v.obra_id, vr.status
                 FROM vistoria_respostas vr
                 INNER JOIN vistorias v ON v.id = vr.vistoria_id
                 WHERE vr.vistoria_id IN ({$ph})",
                $vistIdsMes
            )->fetchAll(PDO::FETCH_ASSOC);

            $gMap = [];
            foreach ($rowsG as $r)
            {
                $lbl = trim(($r['grupo_codigo_snapshot'] ? $r['grupo_codigo_snapshot'] . '.' : '') . ($r['grupo_nome_snapshot'] ?: 'Grupo'));
                $oid = (int) $r['obra_id'];
                if (!isset($gMap[$lbl]))
                {
                    $gMap[$lbl] = ['obras' => [], 'obras_nc' => []];
                }
                $gMap[$lbl]['obras'][$oid] = true;
                if ($r['status'] === 'nao_conforme' || $r['status'] === 'reincidente')
                {
                    $gMap[$lbl]['obras_nc'][$oid] = true;
                }
            }

            foreach ($gMap as $lbl => $info)
            {
                $totO = count($info['obras']);
                $ncO = count($info['obras_nc']);
                if ($ncO > 0 && $totO > 0)
                {
                    $pctObrasNcGrupo[] = [
                        'grupo' => $lbl,
                        'percentual' => round(($ncO / $totO) * 100, 1)
                    ];
                }
            }
        }

        // 5. Evolução mensal do grupo selecionado (Obras Inspecionadas x % Obras com NC)
        $evolucaoGrupo = [];
        if ($grupoAtivoId > 0 && !empty($vistIdsTodas))
        {
            $phAll = implode(',', array_fill(0, count($vistIdsTodas), '?'));
            $rowsEv = Model::query(
                "SELECT {$compExpr} AS competencia, v.obra_id, vr.status, vr.grupo_id, vr.grupo_codigo_snapshot, vr.grupo_nome_snapshot
                 FROM vistoria_respostas vr
                 INNER JOIN vistorias v ON v.id = vr.vistoria_id
                 WHERE vr.vistoria_id IN ({$phAll})",
                $vistIdsTodas
            )->fetchAll(PDO::FETCH_ASSOC);

            $evMap = [];
            foreach ($rowsEv as $r)
            {
                if (!$this->respostaPertenceAoGrupo($r, $grupoAtivoId, $grupoAtivoObj))
                {
                    continue;
                }
                $c = $r['competencia'];
                $oid = (int) $r['obra_id'];
                if (!isset($evMap[$c]))
                {
                    $evMap[$c] = ['obras' => [], 'obras_nc' => []];
                }
                $evMap[$c]['obras'][$oid] = true;
                if ($r['status'] === 'nao_conforme' || $r['status'] === 'reincidente')
                {
                    $evMap[$c]['obras_nc'][$oid] = true;
                }
            }

            ksort($evMap);
            foreach ($evMap as $c => $info)
            {
                $totO = count($info['obras']);
                $ncO = count($info['obras_nc']);
                $evolucaoGrupo[] = [
                    'competencia' => $c,
                    'obras_inspecionadas' => $totO,
                    'pct_obras_nc' => $totO > 0 ? round(($ncO / $totO) * 100, 1) : 0
                ];
            }
        }

        ksort($ncTotalPorMes);
        $ncMensal = [];
        foreach ($ncTotalPorMes as $c => $tot)
        {
            $ncMensal[] = ['competencia' => $c, 'total_nc' => $tot];
        }

        return $this->json([
            'competencias' => $comps,
            'competencia_ativa' => $compAtiva,
            'grupos' => $grupos,
            'grupo_ativo_id' => $grupoAtivoId,
            'obras' => $obrasGraf,
            'pct_obras_nc_grupo' => $pctObrasNcGrupo,
            'nc_mensal' => $ncMensal,
            'evolucao_grupo' => $evolucaoGrupo
        ]);
    }

    /**
     * GET /nrs/matriz?obra_id=&tipo_vistoria_id=&competencia=&status=&grupo_id=
     * Retorna a matriz comparativa (DESCRIÇÃO x Datas das Inspeções) com notas por grupo e fotos.
     */
    public function get_matriz()
    {
        $tipoRaw = trim((string) ($this->request->get('tipo_vistoria_id') ?? ''));
        $modoTodos = ($tipoRaw === 'all');
        $tipoIdsNrs = $this->resolverTiposNrsIds();
        $tipoId = (!$modoTodos && (int) $tipoRaw > 0)
            ? (int) $tipoRaw
            : $this->resolverTipoComVistorias($tipoIdsNrs);
        $compExpr = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7))";

        $obraId = $this->request->get('obra_id');
        $competencia = trim((string) ($this->request->get('competencia') ?? ''));
        $statusFiltro = trim((string) ($this->request->get('status') ?? ''));
        $grupoIdFiltro = (int) ($this->request->get('grupo_id') ?? 0);

        if ($tipoId <= 0 && !$modoTodos)
        {
            return $this->json(['inspecoes' => [], 'grupos' => [], 'fotos' => [], 'competencias' => []]);
        }

        $where = [];
        $params = [];
        if ($modoTodos)
        {
            if (empty($tipoIdsNrs))
            {
                return $this->json(['inspecoes' => [], 'grupos' => [], 'fotos' => [], 'competencias' => []]);
            }
            $phT = implode(',', array_fill(0, count($tipoIdsNrs), '?'));
            $where[] = "v.tipo_vistoria_id IN ({$phT})";
            $params = array_merge($params, $tipoIdsNrs);
        }
        else
        {
            $where[] = 'v.tipo_vistoria_id = ?';
            $params[] = $tipoId;
        }

        if ($obraId !== null && $obraId !== '')
        {
            $where[] = 'v.obra_id = ?';
            $params[] = (int) $obraId;
        }
        if ($competencia !== '')
        {
            $where[] = "{$compExpr} = ?";
            $params[] = $competencia;
        }

        $inspecoes = Model::query(
            "SELECT v.id, v.tipo_vistoria_id, v.data_vistoria, {$compExpr} AS competencia, v.nota_ponderada, v.auditor, v.situacao,
                    o.nome AS obra_nome, b.codigo AS base_codigo, t.nome AS tipo_nome
             FROM vistorias v
             LEFT JOIN obras o ON o.id = v.obra_id
             LEFT JOIN bases b ON b.id = v.base_id
             LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id
             WHERE " . implode(' AND ', $where) . "
             ORDER BY competencia DESC, v.data_vistoria DESC, v.id DESC
             LIMIT 30",
            $params
        )->fetchAll(PDO::FETCH_ASSOC);

        $gruposRows = $tipoId > 0
            ? Model::query(
                "SELECT id, codigo, nome FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? AND ativo = 1" .
                ($grupoIdFiltro > 0 ? ' AND id = ?' : '') .
                " ORDER BY ordem ASC",
                $grupoIdFiltro > 0 ? [$tipoId, $grupoIdFiltro] : [$tipoId]
            )->fetchAll(PDO::FETCH_ASSOC)
            : [];

        $itensRows = [];
        if (!empty($gruposRows))
        {
            $gIds = array_map(function ($g) { return (int) $g['id']; }, $gruposRows);
            $phG = implode(',', array_fill(0, count($gIds), '?'));
            $itensRows = Model::query(
                "SELECT id, grupo_id, codigo, descricao, peso FROM tipos_vistoria_itens WHERE grupo_id IN ({$phG}) AND ativo = 1 ORDER BY ordem ASC",
                $gIds
            )->fetchAll(PDO::FETCH_ASSOC);
        }

        $grupoCodigoPorId = [];
        $grupoNomePorId = [];
        foreach ($gruposRows as $g)
        {
            $grupoCodigoPorId[(int) $g['id']] = mb_strtolower(trim((string) $g['codigo']), 'UTF-8');
            $grupoNomePorId[(int) $g['id']] = mb_strtolower(trim((string) $g['nome']), 'UTF-8');
        }

        $respostasMap = [];      // [item_id][vistoria_id] => cell
        $respostasCodMap = [];   // [gCod|iCod|desc][vistoria_id] => cell
        $grupoNotas = [];        // [grupo_id][vistoria_id] => nota
        $grupoNotasKey = [];     // [gCod|gNome][vistoria_id] => nota
        $fotos = [];

        if (!empty($inspecoes))
        {
            $vIds = array_map(function ($v) { return (int) $v['id']; }, $inspecoes);
            $phV = implode(',', array_fill(0, count($vIds), '?'));

            $resps = Model::query(
                "SELECT * FROM vistoria_respostas WHERE vistoria_id IN ({$phV})",
                $vIds
            )->fetchAll(PDO::FETCH_ASSOC);

            $gAccId = [];
            $gAccKey = [];
            foreach ($resps as $r)
            {
                $iid = (int) $r['item_id'];
                $vid = (int) $r['vistoria_id'];
                $gid = (int) $r['grupo_id'];
                $st = $r['status'];

                $cell = [
                    'status' => $st,
                    'observacao' => $r['observacao'] ?? ''
                ];
                $respostasMap[$iid][$vid] = $cell;

                $gCod = mb_strtolower(trim((string) ($r['grupo_codigo_snapshot'] ?? '')), 'UTF-8');
                $gNom = mb_strtolower(trim((string) ($r['grupo_nome_snapshot'] ?? '')), 'UTF-8');
                $iCod = mb_strtolower(trim((string) ($r['item_codigo_snapshot'] ?? '')), 'UTF-8');
                $iDesc = mb_strtolower(trim((string) ($r['item_descricao_snapshot'] ?? '')), 'UTF-8');
                if ($iCod !== '' || $iDesc !== '')
                {
                    $respostasCodMap[$iCod . '|' . $iDesc][$vid] = $cell;
                }

                $peso = (float) ($r['peso_snapshot'] ?: 1.0);
                if (!isset($gAccId[$gid][$vid]))
                {
                    $gAccId[$gid][$vid] = ['obt' => 0.0, 'apl' => 0.0];
                }
                $gKey = $gCod . '|' . $gNom;
                if (!isset($gAccKey[$gKey][$vid]))
                {
                    $gAccKey[$gKey][$vid] = ['obt' => 0.0, 'apl' => 0.0];
                }

                if ($st === 'conforme')
                {
                    $gAccId[$gid][$vid]['obt'] += $peso;
                    $gAccId[$gid][$vid]['apl'] += $peso;
                    $gAccKey[$gKey][$vid]['obt'] += $peso;
                    $gAccKey[$gKey][$vid]['apl'] += $peso;
                }
                elseif ($st === 'parcial')
                {
                    $gAccId[$gid][$vid]['obt'] += $peso * 0.5;
                    $gAccId[$gid][$vid]['apl'] += $peso;
                    $gAccKey[$gKey][$vid]['obt'] += $peso * 0.5;
                    $gAccKey[$gKey][$vid]['apl'] += $peso;
                }
                elseif ($st === 'nao_conforme' || $st === 'reincidente')
                {
                    $gAccId[$gid][$vid]['apl'] += $peso;
                    $gAccKey[$gKey][$vid]['apl'] += $peso;
                }
            }

            foreach ($gAccId as $gid => $vMap)
            {
                foreach ($vMap as $vid => $acc)
                {
                    $grupoNotas[$gid][$vid] = $acc['apl'] > 0 ? round(($acc['obt'] / $acc['apl']) * 100, 1) : null;
                }
            }
            foreach ($gAccKey as $gk => $vMap)
            {
                foreach ($vMap as $vid => $acc)
                {
                    $grupoNotasKey[$gk][$vid] = $acc['apl'] > 0 ? round(($acc['obt'] / $acc['apl']) * 100, 1) : null;
                }
            }

            $fotos = Model::query(
                "SELECT vf.*, vr.item_codigo_snapshot, vr.item_descricao_snapshot, v.data_vistoria, o.nome AS obra_nome
                 FROM vistoria_fotos vf
                 INNER JOIN vistoria_respostas vr ON vr.id = vf.resposta_id
                 INNER JOIN vistorias v ON v.id = vf.vistoria_id
                 LEFT JOIN obras o ON o.id = v.obra_id
                 WHERE vf.vistoria_id IN ({$phV})
                 ORDER BY vf.id DESC",
                $vIds
            )->fetchAll(PDO::FETCH_ASSOC);
        }

        // Organiza árvore Grupo -> Itens filtrada por status se solicitado
        $itensPorGrupo = [];
        foreach ($itensRows as $it)
        {
            $iid = (int) $it['id'];
            $mapaItem = $respostasMap[$iid] ?? [];
            if ($modoTodos)
            {
                $iCod = mb_strtolower(trim((string) $it['codigo']), 'UTF-8');
                $iDesc = mb_strtolower(trim((string) $it['descricao']), 'UTF-8');
                $snapMap = $respostasCodMap[$iCod . '|' . $iDesc] ?? [];
                foreach ($snapMap as $vid => $cell)
                {
                    if (!isset($mapaItem[$vid]))
                    {
                        $mapaItem[$vid] = $cell;
                    }
                }
            }

            if ($statusFiltro !== '')
            {
                $temMatch = false;
                foreach ($mapaItem as $cell)
                {
                    if ($cell['status'] === $statusFiltro)
                    {
                        $temMatch = true;
                        break;
                    }
                }
                if (!$temMatch)
                {
                    continue;
                }
            }
            $it['respostas'] = $mapaItem;
            $itensPorGrupo[(int) $it['grupo_id']][] = $it;
        }

        $gruposArvore = [];
        foreach ($gruposRows as $g)
        {
            $gid = (int) $g['id'];
            $itensDoGrupo = $itensPorGrupo[$gid] ?? [];
            if ($statusFiltro !== '' && empty($itensDoGrupo))
            {
                continue;
            }
            $notasGrupo = $grupoNotas[$gid] ?? [];
            if ($modoTodos)
            {
                $gk = ($grupoCodigoPorId[$gid] ?? '') . '|' . ($grupoNomePorId[$gid] ?? '');
                foreach (($grupoNotasKey[$gk] ?? []) as $vid => $notaVal)
                {
                    if (!isset($notasGrupo[$vid]))
                    {
                        $notasGrupo[$vid] = $notaVal;
                    }
                }
            }
            $gruposArvore[] = [
                'id' => $gid,
                'codigo' => $g['codigo'],
                'nome' => $g['nome'],
                'notas' => $notasGrupo,
                'itens' => $itensDoGrupo
            ];
        }

        if ($modoTodos)
        {
            $phT = implode(',', array_fill(0, count($tipoIdsNrs), '?'));
            $todasComps = Model::query(
                "SELECT DISTINCT {$compExpr} AS comp FROM vistorias v WHERE v.tipo_vistoria_id IN ({$phT}) AND {$compExpr} != '' ORDER BY comp DESC",
                $tipoIdsNrs
            )->fetchAll(PDO::FETCH_COLUMN);
        }
        else
        {
            $todasComps = Model::query(
                "SELECT DISTINCT {$compExpr} AS comp FROM vistorias v WHERE v.tipo_vistoria_id = ? AND {$compExpr} != '' ORDER BY comp DESC",
                [$tipoId]
            )->fetchAll(PDO::FETCH_COLUMN);
        }

        return $this->json([
            'tipo_vistoria_id' => $modoTodos ? 'all' : $tipoId,
            'competencias' => $todasComps ?: [],
            'inspecoes' => $inspecoes,
            'grupos' => $gruposArvore,
            'fotos' => $fotos
        ]);
    }

    private function resolverTiposNrsIds(): array
    {
        $rows = Model::query(
            "SELECT id FROM tipos_vistoria
             WHERE LOWER(COALESCE(codigo, '')) NOT LIKE '%alojamento%'
               AND LOWER(COALESCE(nome, '')) NOT LIKE '%alojamento%'
             ORDER BY CASE WHEN codigo = 'auditoria_padrao' THEN 0 WHEN codigo = 'avaliacao_criterio' THEN 1 ELSE 2 END, id ASC"
        )->fetchAll(PDO::FETCH_COLUMN);

        if (empty($rows))
        {
            $rows = Model::query("SELECT id FROM tipos_vistoria ORDER BY id ASC")->fetchAll(PDO::FETCH_COLUMN);
        }
        return array_values(array_filter(array_map('intval', $rows ?: [])));
    }

    private function resolverTipoComVistorias(array $candidatosIds): int
    {
        if (empty($candidatosIds))
        {
            return 0;
        }
        $ph = implode(',', array_fill(0, count($candidatosIds), '?'));
        $comVist = Model::query(
            "SELECT tipo_vistoria_id FROM vistorias WHERE tipo_vistoria_id IN ({$ph}) GROUP BY tipo_vistoria_id ORDER BY COUNT(*) DESC, MAX(id) DESC LIMIT 1",
            $candidatosIds
        )->fetchColumn();

        return $comVist ? (int) $comVist : (int) $candidatosIds[0];
    }

    private function respostaPertenceAoGrupo(array $r, int $grupoAtivoId, ?array $grupoAtivoObj): bool
    {
        if ($grupoAtivoId <= 0)
        {
            return false;
        }
        if ((int) ($r['grupo_id'] ?? 0) === $grupoAtivoId)
        {
            return true;
        }
        if (!$grupoAtivoObj)
        {
            return false;
        }
        $codSel = mb_strtolower(trim((string) ($grupoAtivoObj['codigo'] ?? '')), 'UTF-8');
        $nomSel = mb_strtolower(trim((string) ($grupoAtivoObj['nome'] ?? '')), 'UTF-8');
        $codResp = mb_strtolower(trim((string) ($r['grupo_codigo_snapshot'] ?? '')), 'UTF-8');
        $nomResp = mb_strtolower(trim((string) ($r['grupo_nome_snapshot'] ?? '')), 'UTF-8');

        return ($nomSel !== '' && $nomSel === $nomResp) || ($codSel !== '' && $codSel === $codResp);
    }
}
