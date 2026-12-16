<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST do módulo de Acidentes de Trabalho.
 * Suporta listagem filtrada, detalhe completo (15 seções), criação, atualização,
 * exclusão, upload de fotos/anexos e agregações para o Dashboard de Acidentes.
 */
class Acidentes extends Controller
{
    /**
     * Lista acidentes com filtros opcionais ou retorna o detalhe completo de um acidente por ID.
     */
    public function get($id = null)
    {
        if ($id)
        {
            return $this->getDetalhe((int) $id);
        }

        $where = [];
        $params = [];

        $baseId = $this->request->get('base_id');
        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'a.base_id = ?';
            $params[] = (int) $baseId;
        }

        $obraId = $this->request->get('obra_id');
        if ($obraId !== null && $obraId !== '')
        {
            $where[] = 'a.obra_id = ?';
            $params[] = (int) $obraId;
        }

        $categoria = $this->request->get('categoria');
        if ($categoria !== null && $categoria !== '')
        {
            $where[] = 'a.categoria_ocorrencia = ?';
            $params[] = $categoria;
        }

        $competencia = $this->request->get('competencia');
        if ($competencia !== null && $competencia !== '')
        {
            $where[] = 'a.competencia = ?';
            $params[] = $competencia;
        }

        $catAberta = $this->request->get('cat_aberta');
        if ($catAberta !== null && $catAberta !== '')
        {
            $where[] = 'a.cat_aberta = ?';
            $params[] = $catAberta;
        }

        $busca = trim((string) $this->request->get('busca'));
        if ($busca !== '')
        {
            $where[] = '(a.nome_acidentado LIKE ? OR a.empresa LIKE ? OR o.nome LIKE ? OR a.categoria_ocorrencia LIKE ?)';
            $like = '%' . $busca . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }

        $sql = "SELECT a.*,
                    b.codigo AS base_codigo,
                    b.nome AS base_nome,
                    o.nome AS obra_nome
                FROM acidentes a
                LEFT JOIN bases b ON b.id = a.base_id
                LEFT JOIN obras o ON o.id = a.obra_id";

        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY a.data_ocorrencia DESC, a.id DESC';

        $rows = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);
        return $this->json($rows);
    }

    /**
     * GET /acidentes/dashboard
     * Retorna Pirâmide de Bird, Cruz Verde da Segurança (diária + histórico 12 meses),
     * séries mensais de Taxa de Frequência e Taxa de Gravidade, e gráficos por obra.
     */
    public function get_dashboard()
    {
        date_default_timezone_set('America/Sao_Paulo');
        $ano = (int) ($this->request->get('ano') ?: date('Y'));
        if ($ano < 2000 || $ano > 2100)
        {
            $ano = (int) date('Y');
        }

        $baseId = $this->request->get('base_id');
        $obraId = $this->request->get('obra_id');
        $mesFiltro = $this->request->get('mes');
        $escala = (int) ($this->request->get('escala') ?: 200000);
        if (!in_array($escala, [200000, 1000000], true))
        {
            $escala = 200000;
        }
        $categoriaTf = trim((string) ($this->request->get('categoria_tf') ?: 'geral'));

        $where = ["substr(a.data_ocorrencia, 1, 4) = ?"];
        $params = [(string) $ano];

        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'a.base_id = ?';
            $params[] = (int) $baseId;
        }

        if ($obraId !== null && $obraId !== '')
        {
            $where[] = 'a.obra_id = ?';
            $params[] = (int) $obraId;
        }

        $sql = "SELECT a.*, b.codigo AS base_codigo, o.nome AS obra_nome
                FROM acidentes a
                LEFT JOIN bases b ON b.id = a.base_id
                LEFT JOIN obras o ON o.id = a.obra_id
                WHERE " . implode(' AND ', $where) . "
                ORDER BY a.data_ocorrencia ASC, a.id ASC";

        $rows = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);

        // Desvios de campo reais (não conformes / reincidentes nas vistorias do ano)
        $whereDesvios = ["substr(v.data_vistoria, 1, 4) = ?", "vr.status IN ('nao_conforme', 'reincidente')"];
        $paramsDesvios = [(string) $ano];
        if ($baseId !== null && $baseId !== '')
        {
            $whereDesvios[] = 'v.base_id = ?';
            $paramsDesvios[] = (int) $baseId;
        }
        if ($obraId !== null && $obraId !== '')
        {
            $whereDesvios[] = 'v.obra_id = ?';
            $paramsDesvios[] = (int) $obraId;
        }
        $desviosVistorias = (int) Model::query(
            "SELECT COUNT(*)
             FROM vistoria_respostas vr
             INNER JOIN vistorias v ON v.id = vr.vistoria_id
             WHERE " . implode(' AND ', $whereDesvios),
            $paramsDesvios
        )->fetchColumn();

        $whereInc = ["substr(i.data_ocorrencia, 1, 4) = ?"];
        $paramsInc = [(string) $ano];
        if ($baseId !== null && $baseId !== '')
        {
            $whereInc[] = 'i.base_id = ?';
            $paramsInc[] = (int) $baseId;
        }
        if ($obraId !== null && $obraId !== '')
        {
            $whereInc[] = 'i.obra_id = ?';
            $paramsInc[] = (int) $obraId;
        }
        $totalIncidentes = 0;
        try
        {
            $totalIncidentes = (int) Model::query(
                "SELECT COUNT(*) FROM incidentes i WHERE " . implode(' AND ', $whereInc),
                $paramsInc
            )->fetchColumn();
        }
        catch (Throwable $e)
        {
            $totalIncidentes = 0;
        }
        $desviosCampo = $desviosVistorias + $totalIncidentes;

        // HHT cadastrado no ano
        $whereHht = ["ano = ?"];
        $paramsHht = [$ano];
        if ($baseId !== null && $baseId !== '')
        {
            $whereHht[] = '(base_id = ? OR base_id IS NULL OR base_id = 0)';
            $paramsHht[] = (int) $baseId;
        }
        if ($obraId !== null && $obraId !== '')
        {
            $whereHht[] = '(obra_id = ? OR obra_id IS NULL OR obra_id = 0)';
            $paramsHht[] = (int) $obraId;
        }
        $hhtRows = Model::query(
            "SELECT competencia, SUM(hht_propria) AS propria, SUM(hht_terceiros) AS terceiros
             FROM acidente_hht
             WHERE " . implode(' AND ', $whereHht) . "
             GROUP BY competencia",
            $paramsHht
        )->fetchAll(PDO::FETCH_ASSOC);

        $hhtPorComp = [];
        foreach ($hhtRows as $hr)
        {
            $hhtPorComp[$hr['competencia']] = [
                'propria' => (int) ($hr['propria'] ?? 0),
                'terceiros' => (int) ($hr['terceiros'] ?? 0)
            ];
        }

        // Inicializa estruturas mensais (1..12) e obras
        $mesesData = [];
        for ($m = 1; $m <= 12; $m++)
        {
            $comp = sprintf('%04d-%02d', $ano, $m);
            $mesesData[$m] = [
                'mes' => $m,
                'competencia' => $comp,
                'total' => 0,
                'com_afastamento' => 0,
                'sem_afastamento' => 0,
                'menor_15' => 0,
                'maior_15' => 0,
                'dias_perdidos' => 0,
                'pior_status' => 'sem_acidente',
                'pior_prio' => 0
            ];
        }

        $total = 0;
        $comAfastamento = 0;
        $semAfastamento = 0;
        $diasPerdidosTotal = 0;
        $catsAbertas = 0;

        $piramide = [
            'fatal' => 0,
            'severo' => 0,
            'maior_15' => 0,
            'menor_igual_15' => 0,
            'sem_afastamento' => 0,
            'primeiros_socorros' => 0,
            'desvios_campo' => $desviosCampo
        ];

        $porObra = [];
        $eventosPorMesDia = [];
        $ultimoMesComAcidente = null;

        foreach ($rows as $r)
        {
            $total++;
            $dp = (int) ($r['dias_perdidos'] ?? 0);
            $diasPerdidosTotal += $dp;

            if (mb_strtolower(trim((string) ($r['cat_aberta'] ?? '')), 'UTF-8') === 'sim')
            {
                $catsAbertas++;
            }

            $classif = $this->classificarAcidente($r);
            $statusCruz = $classif['cruz_status'];
            $prioCruz = $classif['cruz_prio'];
            $isComAfast = $classif['com_afastamento'];

            if ($isComAfast)
            {
                $comAfastamento++;
            }
            else
            {
                $semAfastamento++;
            }

            $piramide[$classif['bird_key']]++;

            // Obra
            $obraNome = trim((string) ($r['obra_nome'] ?? 'Sem Obra'));
            if (!isset($porObra[$obraNome]))
            {
                $porObra[$obraNome] = [
                    'obra' => $obraNome,
                    'ocorrencias' => 0,
                    'dias_perdidos' => 0,
                    'com_afastamento' => 0,
                    'sem_afastamento' => 0
                ];
            }
            $porObra[$obraNome]['ocorrencias']++;
            $porObra[$obraNome]['dias_perdidos'] += $dp;
            if ($isComAfast)
            {
                $porObra[$obraNome]['com_afastamento']++;
            }
            else
            {
                $porObra[$obraNome]['sem_afastamento']++;
            }

            // Data (mês e dia)
            $dataStr = substr((string) ($r['data_ocorrencia'] ?? ''), 0, 10);
            $partes = explode('-', $dataStr);
            if (count($partes) === 3)
            {
                $m = (int) $partes[1];
                $d = (int) $partes[2];
                if ($m >= 1 && $m <= 12)
                {
                    $ultimoMesComAcidente = $m;
                    $mesesData[$m]['total']++;
                    $mesesData[$m]['dias_perdidos'] += $dp;
                    if ($isComAfast)
                    {
                        $mesesData[$m]['com_afastamento']++;
                        if ($dp > 15)
                        {
                            $mesesData[$m]['maior_15']++;
                        }
                        else
                        {
                            $mesesData[$m]['menor_15']++;
                        }
                    }
                    else
                    {
                        $mesesData[$m]['sem_afastamento']++;
                    }

                    if ($prioCruz > $mesesData[$m]['pior_prio'])
                    {
                        $mesesData[$m]['pior_prio'] = $prioCruz;
                        $mesesData[$m]['pior_status'] = $statusCruz;
                    }

                    if ($d >= 1 && $d <= 31)
                    {
                        $curPrio = $eventosPorMesDia[$m][$d]['prio'] ?? -1;
                        if ($prioCruz > $curPrio)
                        {
                            $eventosPorMesDia[$m][$d] = ['status' => $statusCruz, 'prio' => $prioCruz];
                        }
                    }
                }
            }
        }

        // Define mês ativo da Cruz Verde
        $mesCruz = ($mesFiltro !== null && $mesFiltro !== '')
            ? max(1, min(12, (int) $mesFiltro))
            : ($ultimoMesComAcidente ?: (int) date('n'));

        $diasNoMes = cal_days_in_month(CAL_GREGORIAN, $mesCruz, $ano);
        $diasCruz = [];
        for ($d = 1; $d <= 31; $d++)
        {
            if ($d > $diasNoMes)
            {
                $diasCruz[$d] = 'nd';
            }
            else
            {
                $diasCruz[$d] = $eventosPorMesDia[$mesCruz][$d]['status'] ?? 'sem_acidente';
            }
        }

        $historicoCruz = [];
        $nomesMesesCurto = [1 => 'JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
        for ($m = 1; $m <= 12; $m++)
        {
            $historicoCruz[] = [
                'mes' => $m,
                'sigla' => $nomesMesesCurto[$m],
                'status' => $mesesData[$m]['pior_status'],
                'total' => $mesesData[$m]['total']
            ];
        }

        // Séries mensais para Taxa de Frequência e Taxa de Gravidade
        $fornecedor = trim((string) ($this->request->get('fornecedor') ?: 'total'));
        $serieMensal = [];
        $acumuladoDias = 0;
        $somaTf = 0.0;
        $mesesComHht = 0;

        for ($m = 1; $m <= 12; $m++)
        {
            $md = $mesesData[$m];
            $comp = $md['competencia'];
            $hhtInfo = $hhtPorComp[$comp] ?? ['propria' => 0, 'terceiros' => 0];
            if ($fornecedor === 'propria')
            {
                $hht = $hhtInfo['propria'];
            }
            elseif ($fornecedor === 'terceiros')
            {
                $hht = $hhtInfo['terceiros'];
            }
            else
            {
                $hht = $hhtInfo['propria'] + $hhtInfo['terceiros'];
            }

            $acumuladoDias += $md['dias_perdidos'];

            $qtdTf = $md['total'];
            if ($categoriaTf === 'sem_afastamento')
            {
                $qtdTf = $md['sem_afastamento'];
            }
            elseif ($categoriaTf === 'menor_15')
            {
                $qtdTf = $md['menor_15'];
            }
            elseif ($categoriaTf === 'maior_15')
            {
                $qtdTf = $md['maior_15'];
            }

            $tfTotal = $hht > 0 ? round(($qtdTf * $escala) / $hht, 2) : 0.0;
            $tfComAfast = $hht > 0 ? round(($md['com_afastamento'] * $escala) / $hht, 2) : 0.0;
            $tfSemAfast = $hht > 0 ? round(($md['sem_afastamento'] * $escala) / $hht, 2) : 0.0;
            $tg = $hht > 0 ? round(($md['dias_perdidos'] * $escala) / $hht, 2) : 0.0;

            if ($hht > 0)
            {
                $somaTf += $tfTotal;
                $mesesComHht++;
            }

            $serieMensal[] = [
                'mes' => $m,
                'label' => ucfirst(strtolower($nomesMesesCurto[$m])) . '/' . substr((string) $ano, 2, 2),
                'competencia' => $comp,
                'total' => $md['total'],
                'dias_perdidos_mes' => $md['dias_perdidos'],
                'dias_perdidos_acumulado' => $acumuladoDias,
                'hht' => $hht,
                'tf_total' => $tfTotal,
                'tf_com_afastamento' => $tfComAfast,
                'tf_sem_afastamento' => $tfSemAfast,
                'taxa_gravidade' => $tg
            ];
        }

        $anosRows = Model::query(
            "SELECT DISTINCT substr(data_ocorrencia, 1, 4) AS ano FROM acidentes WHERE data_ocorrencia != '' ORDER BY ano DESC"
        )->fetchAll(PDO::FETCH_COLUMN);
        $anos = array_values(array_unique(array_merge([(string) date('Y'), (string) $ano], $anosRows ?: [])));
        rsort($anos);

        $dimensoes = $this->agregarDimensoesOcorrencias($rows);

        return $this->json([
            'ano' => $ano,
            'mes_cruz' => $mesCruz,
            'escala' => $escala,
            'anos' => $anos,
            'hht_configurado' => $mesesComHht > 0,
            'tf_media' => $mesesComHht > 0 ? round($somaTf / $mesesComHht, 2) : 0.0,
            'kpis' => [
                'total' => $total,
                'com_afastamento' => $comAfastamento,
                'sem_afastamento' => $semAfastamento,
                'dias_perdidos' => $diasPerdidosTotal,
                'cats_abertas' => $catsAbertas,
                'desvios_campo' => $desviosCampo
            ],
            'piramide_bird' => $piramide,
            'cruz_verde' => [
                'ano' => $ano,
                'mes' => $mesCruz,
                'mes_sigla' => $nomesMesesCurto[$mesCruz],
                'dias' => $diasCruz,
                'historico' => $historicoCruz
            ],
            'serie_mensal' => $serieMensal,
            'por_obra' => array_values($porObra),
            'ocorrencias_por_dimensao' => $dimensoes
        ]);
    }

    /**
     * GET /acidentes/hht?ano=2026&base_id=&obra_id=
     * Lista o HHT mensal configurado para o ano.
     */
    public function get_hht()
    {
        $ano = (int) ($this->request->get('ano') ?: date('Y'));
        $baseId = (int) ($this->request->get('base_id') ?: 0);
        $obraId = (int) ($this->request->get('obra_id') ?: 0);

        $rows = Model::query(
            "SELECT * FROM acidente_hht
             WHERE ano = ?
               AND (base_id = ? OR (base_id IS NULL AND ? = 0))
               AND (obra_id = ? OR (obra_id IS NULL AND ? = 0))
             ORDER BY competencia ASC",
            [$ano, $baseId, $baseId, $obraId, $obraId]
        )->fetchAll(PDO::FETCH_ASSOC);

        return $this->json($rows);
    }

    /**
     * POST /acidentes/hht
     * Salva os valores mensais de HHT (própria e terceiros) de um ano.
     */
    public function post_hht()
    {
        $data = $this->request->input();
        $ano = (int) ($data['ano'] ?? date('Y'));
        $baseId = (int) ($data['base_id'] ?? 0);
        $obraId = (int) ($data['obra_id'] ?? 0);
        $meses = $data['meses'] ?? [];

        if (!is_array($meses))
        {
            return $this->error('Lista de meses inválida.', 422);
        }

        foreach ($meses as $m)
        {
            $comp = trim((string) ($m['competencia'] ?? ''));
            if ($comp === '')
            {
                continue;
            }
            $propria = max(0, (int) ($m['hht_propria'] ?? 0));
            $terceiros = max(0, (int) ($m['hht_terceiros'] ?? 0));

            $exist = Model::query(
                "SELECT id FROM acidente_hht
                 WHERE ano = ? AND competencia = ?
                   AND (base_id = ? OR (base_id IS NULL AND ? = 0))
                   AND (obra_id = ? OR (obra_id IS NULL AND ? = 0))
                 LIMIT 1",
                [$ano, $comp, $baseId, $baseId, $obraId, $obraId]
            )->fetch(PDO::FETCH_ASSOC);

            if ($exist)
            {
                Model::query(
                    "UPDATE acidente_hht SET hht_propria = ?, hht_terceiros = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                    [$propria, $terceiros, (int) $exist['id']]
                );
            }
            else
            {
                Model::query(
                    "INSERT INTO acidente_hht (ano, competencia, base_id, obra_id, hht_propria, hht_terceiros) VALUES (?, ?, ?, ?, ?, ?)",
                    [$ano, $comp, $baseId, $obraId, $propria, $terceiros]
                );
            }
        }

        return $this->json(['message' => 'HHT atualizado com sucesso!']);
    }

    /**
     * Classifica um registro de acidente para os níveis da Pirâmide de Bird e Cruz Verde.
     */
    private function classificarAcidente(array $r): array
    {
        $cat = mb_strtolower(trim((string) ($r['categoria_ocorrencia'] ?? '')), 'UTF-8');
        $afast = mb_strtolower(trim((string) ($r['afastamento'] ?? '')), 'UTF-8');
        $dp = (int) ($r['dias_perdidos'] ?? 0);

        if (strpos($cat, 'fatal') !== false)
        {
            return ['bird_key' => 'fatal', 'cruz_status' => 'severo_fatal', 'cruz_prio' => 6, 'com_afastamento' => true];
        }
        if (strpos($cat, 'severo') !== false)
        {
            return ['bird_key' => 'severo', 'cruz_status' => 'severo_fatal', 'cruz_prio' => 6, 'com_afastamento' => true];
        }

        $isComAfast = ($afast === 'sim') || (strpos($cat, 'com afastamento') !== false) || ($dp > 0);
        if ($isComAfast)
        {
            if ($dp > 15)
            {
                return ['bird_key' => 'maior_15', 'cruz_status' => 'maior_15', 'cruz_prio' => 5, 'com_afastamento' => true];
            }
            return ['bird_key' => 'menor_igual_15', 'cruz_status' => 'ate_15', 'cruz_prio' => 4, 'com_afastamento' => true];
        }

        if (strpos($cat, 'primeiro') !== false || strpos($cat, 'socorro') !== false)
        {
            return ['bird_key' => 'primeiros_socorros', 'cruz_status' => 'prim_socorros', 'cruz_prio' => 2, 'com_afastamento' => false];
        }
        if (strpos($cat, 'quase') !== false || strpos($cat, 'incidente') !== false)
        {
            return ['bird_key' => 'primeiros_socorros', 'cruz_status' => 'incidente', 'cruz_prio' => 1, 'com_afastamento' => false];
        }

        return ['bird_key' => 'sem_afastamento', 'cruz_status' => 'sem_afastamento', 'cruz_prio' => 3, 'com_afastamento' => false];
    }

    /**
     * Agrega todas as dimensões selecionáveis do card Ocorrências (Obra, Categoria, Cargo, Idade, Horário, Empresa, Fase, Tipo, Parte do Corpo e Tipo de Lesão).
     */
    private function agregarDimensoesOcorrencias(array $rows): array
    {
        $mapas = [
            'obra' => [],
            'categoria_ocorrencia' => [],
            'cargo' => [],
            'idade' => [],
            'horario' => [],
            'empresa' => [],
            'fase_obra' => [],
            'tipo_acidente' => [],
            'tipo_lesao' => []
        ];
        $parteCorpo = [
            'cabeca' => 0,
            'face' => 0,
            'tronco' => 0,
            'm_superiores' => 0,
            'maos' => 0,
            'm_inferiores' => 0,
            'pes' => 0,
            'nao_definido' => 0
        ];

        $inc = function(string $dim, string $val) use (&$mapas): void
        {
            $lbl = trim($val) !== '' ? trim($val) : 'Não definido';
            $mapas[$dim][$lbl] = ($mapas[$dim][$lbl] ?? 0) + 1;
        };

        foreach ($rows as $r)
        {
            $inc('obra', (string) ($r['obra_nome'] ?? ''));
            $inc('categoria_ocorrencia', (string) ($r['categoria_ocorrencia'] ?? ''));
            $inc('cargo', (string) ($r['cargo'] ?? ''));
            $inc('idade', $this->classificarFaixaEtaria($r['idade'] ?? ''));
            $inc('horario', $this->classificarHorario((string) ($r['data_ocorrencia'] ?? ''), (string) ($r['turno_ocorrencia'] ?? '')));
            $inc('empresa', (string) ($r['empresa'] ?? ''));
            $inc('fase_obra', (string) ($r['fase_obra'] ?? ''));
            $inc('tipo_acidente', (string) ($r['tipo_acidente'] ?? ''));
            $inc('tipo_lesao', (string) ($r['tipo_lesao'] ?? ''));

            $zona = $this->classificarParteCorpo((string) ($r['parte_corpo'] ?? ''));
            $parteCorpo[$zona] = ($parteCorpo[$zona] ?? 0) + 1;
        }

        $res = [];
        foreach ($mapas as $dim => $counts)
        {
            $lista = [];
            foreach ($counts as $label => $qtd)
            {
                $lista[] = ['label' => $label, 'count' => $qtd];
            }
            usort($lista, function($a, $b)
            {
                if ($b['count'] !== $a['count'])
                {
                    return $b['count'] <=> $a['count'];
                }
                return strcmp($a['label'], $b['label']);
            });
            $res[$dim] = $lista;
        }
        $res['parte_corpo'] = $parteCorpo;

        return $res;
    }

    private function classificarFaixaEtaria($idadeRaw): string
    {
        $num = (int) preg_replace('/\D+/', '', (string) $idadeRaw);
        if ($num <= 0)
        {
            return 'Não definido';
        }
        if ($num <= 20)
        {
            return 'Até 20 anos';
        }
        if ($num <= 25)
        {
            return '21 a 25 anos';
        }
        if ($num <= 30)
        {
            return '26 a 30 anos';
        }
        if ($num <= 40)
        {
            return '31 a 40 anos';
        }
        if ($num <= 50)
        {
            return '41 a 50 anos';
        }
        if ($num <= 60)
        {
            return '51 a 60 anos';
        }
        return 'Acima de 60 anos';
    }

    private function classificarHorario(string $dataOcorrencia, string $turno): string
    {
        if (preg_match('/\b(\d{2}):(\d{2})/', $dataOcorrencia, $m))
        {
            $h = (int) $m[1];
            if ($h < 6)
            {
                return 'Madrugada (00h–05h)';
            }
            if ($h < 12)
            {
                return 'Manhã (06h–11h)';
            }
            if ($h < 18)
            {
                return 'Tarde (12h–17h)';
            }
            return 'Noite (18h–23h)';
        }
        $t = trim($turno);
        return $t !== '' ? $t : 'Não definido';
    }

    private function classificarParteCorpo(string $parte): string
    {
        $raw = mb_strtolower(trim($parte), 'UTF-8');
        $s = strtr($raw, [
            'á' => 'a', 'à' => 'a', 'ã' => 'a', 'â' => 'a',
            'é' => 'e', 'ê' => 'e',
            'í' => 'i',
            'ó' => 'o', 'ô' => 'o', 'õ' => 'o',
            'ú' => 'u', 'ü' => 'u',
            'ç' => 'c'
        ]);
        if ($s === '' || $s === 'nao definido' || $s === 'n/d' || $s === '-')
        {
            return 'nao_definido';
        }
        if (preg_match('/(dedo do pe|halux|pes|\bpe\b|calcanhar|tornozelo|plantar)/', $s))
        {
            return 'pes';
        }
        if (preg_match('/(mao|maos|dedo|punho|palma|polegar|indicador|quirolo)/', $s))
        {
            return 'maos';
        }
        if (preg_match('/(face|rosto|olho|olhos|boca|nariz|orelha|mandibula|queixo|bochecha|testa|visao|ocular)/', $s))
        {
            return 'face';
        }
        if (preg_match('/(cabeca|cranio|couro cabeludo|pescoco|nuca|cervical)/', $s))
        {
            return 'cabeca';
        }
        if (preg_match('/(tronco|torax|peito|costas|coluna|lombar|abdomen|barriga|quadril|bacia|costela|dorsal)/', $s))
        {
            return 'tronco';
        }
        if (preg_match('/(ombro|braco|antebraco|cotovelo|axila|membro superior|superiores)/', $s))
        {
            return 'm_superiores';
        }
        if (preg_match('/(coxa|joelho|perna|panturrilha|canela|membro inferior|inferiores)/', $s))
        {
            return 'm_inferiores';
        }
        return 'nao_definido';
    }

    /**
     * Cria um novo registro completo de acidente com listas filhas.
     */
    public function post()
    {
        date_default_timezone_set('America/Sao_Paulo');
        $data = $this->request->input();

        $erro = $this->validarCamposObrigatorios($data);
        if ($erro !== null)
        {
            return $this->error($erro, 422);
        }

        $campos = $this->extrairCamposPrincipais($data, true);
        $colunas = array_keys($campos);
        $placeholders = implode(', ', array_fill(0, count($colunas), '?'));

        Model::query(
            'INSERT INTO acidentes (' . implode(', ', $colunas) . ') VALUES (' . $placeholders . ')',
            array_values($campos)
        );

        $created = Model::query("SELECT id FROM acidentes ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        $acidenteId = (int) ($created['id'] ?? 0);

        $this->sincronizarListasFilhas($acidenteId, $data);

        return $this->json([
            'message' => 'Acidente registrado com sucesso!',
            'data' => $this->montarDetalhe($acidenteId)
        ], 201);
    }

    /**
     * Atualiza um registro existente de acidente e suas listas filhas.
     */
    public function put($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do acidente não informado.', 400);
        }

        $acidenteId = (int) $id;
        $existe = Model::query("SELECT id FROM acidentes WHERE id = ? LIMIT 1", [$acidenteId])->fetch(PDO::FETCH_ASSOC);
        if (!$existe)
        {
            return $this->error('Acidente não encontrado.', 404);
        }

        $data = $this->request->input();
        $erro = $this->validarCamposObrigatorios($data);
        if ($erro !== null)
        {
            return $this->error($erro, 422);
        }

        $campos = $this->extrairCamposPrincipais($data, false);
        $sets = [];
        $valores = [];
        foreach ($campos as $col => $val)
        {
            $sets[] = "{$col} = ?";
            $valores[] = $val;
        }
        $sets[] = 'updated_at = CURRENT_TIMESTAMP';
        $valores[] = $acidenteId;

        Model::query(
            'UPDATE acidentes SET ' . implode(', ', $sets) . ' WHERE id = ?',
            $valores
        );

        $this->sincronizarListasFilhas($acidenteId, $data);

        return $this->json([
            'message' => 'Registro de acidente atualizado com sucesso!',
            'data' => $this->montarDetalhe($acidenteId)
        ]);
    }

    /**
     * POST /acidentes/anexo/{id}
     * Faz upload de foto ou documento anexo (imagem/PDF) para o acidente.
     */
    public function post_anexo($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do acidente não informado.', 400);
        }

        $acidenteId = (int) $id;
        $existe = Model::query("SELECT id FROM acidentes WHERE id = ? LIMIT 1", [$acidenteId])->fetch(PDO::FETCH_ASSOC);
        if (!$existe)
        {
            return $this->error('Acidente não encontrado.', 404);
        }

        $data = $this->request->input();
        $tipo = in_array(($data['tipo'] ?? 'foto'), ['foto', 'anexo'], true) ? $data['tipo'] : 'foto';
        $legenda = trim((string) ($data['legenda'] ?? ''));
        $nomeOriginal = trim((string) ($data['nome_original'] ?? ''));

        $uploadDir = __DIR__ . '/../../uploads/acidentes';
        if (!is_dir($uploadDir))
        {
            mkdir($uploadDir, 0775, true);
        }

        $savedRelPath = null;

        if (!empty($_FILES['arquivo']) && $_FILES['arquivo']['error'] === UPLOAD_ERR_OK)
        {
            $nomeOriginal = $nomeOriginal ?: basename($_FILES['arquivo']['name']);
            $ext = strtolower(pathinfo($_FILES['arquivo']['name'], PATHINFO_EXTENSION) ?: 'jpg');
            if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'], true))
            {
                return $this->error('Formato de arquivo inválido (aceito: JPG, PNG, WEBP, GIF ou PDF).', 422);
            }
            $fileName = 'a' . $acidenteId . '_' . uniqid() . '.' . $ext;
            move_uploaded_file($_FILES['arquivo']['tmp_name'], $uploadDir . '/' . $fileName);
            $savedRelPath = 'uploads/acidentes/' . $fileName;
        }
        elseif (!empty($data['arquivo_base64']))
        {
            if (preg_match('/^data:(image|application)\/(jpeg|jpg|png|webp|gif|pdf);base64,/i', $data['arquivo_base64'], $matches))
            {
                $ext = strtolower($matches[2]) === 'jpeg' ? 'jpg' : strtolower($matches[2]);
                $raw = base64_decode(substr($data['arquivo_base64'], strpos($data['arquivo_base64'], ',') + 1));
                $fileName = 'a' . $acidenteId . '_' . uniqid() . '.' . $ext;
                file_put_contents($uploadDir . '/' . $fileName, $raw);
                $savedRelPath = 'uploads/acidentes/' . $fileName;
            }
        }

        if (!$savedRelPath)
        {
            return $this->error('Nenhum arquivo válido foi enviado.', 422);
        }

        Model::query(
            "INSERT INTO acidente_anexos (acidente_id, tipo, arquivo_path, nome_original, legenda) VALUES (?, ?, ?, ?, ?)",
            [$acidenteId, $tipo, $savedRelPath, $nomeOriginal, $legenda]
        );

        $anexo = Model::query("SELECT * FROM acidente_anexos ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        return $this->json(['message' => 'Arquivo anexado com sucesso!', 'data' => $anexo], 201);
    }

    /**
     * DELETE /acidentes/anexo/{anexoId}
     * Remove um anexo ou foto do acidente.
     */
    public function delete_anexo($anexoId = null)
    {
        if (!$anexoId)
        {
            return $this->error('ID do anexo não informado.', 400);
        }

        $anexo = Model::query("SELECT * FROM acidente_anexos WHERE id = ? LIMIT 1", [(int) $anexoId])->fetch(PDO::FETCH_ASSOC);
        if (!$anexo)
        {
            return $this->error('Anexo não encontrado.', 404);
        }

        $fullPath = __DIR__ . '/../../' . $anexo['arquivo_path'];
        if (file_exists($fullPath))
        {
            @unlink($fullPath);
        }

        Model::query("DELETE FROM acidente_anexos WHERE id = ?", [(int) $anexoId]);
        return $this->json(['message' => 'Anexo removido com sucesso.']);
    }

    /**
     * Exclui um acidente e todos os registros relacionados.
     */
    public function delete($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do acidente não informado.', 400);
        }

        $acidenteId = (int) $id;
        $anexos = Model::query("SELECT arquivo_path FROM acidente_anexos WHERE acidente_id = ?", [$acidenteId])->fetchAll(PDO::FETCH_ASSOC);
        foreach ($anexos as $ax)
        {
            $fullPath = __DIR__ . '/../../' . $ax['arquivo_path'];
            if (file_exists($fullPath))
            {
                @unlink($fullPath);
            }
        }

        Model::query("DELETE FROM acidente_anexos WHERE acidente_id = ?", [$acidenteId]);
        Model::query("DELETE FROM acidente_participantes WHERE acidente_id = ?", [$acidenteId]);
        Model::query("DELETE FROM acidente_planos_acao WHERE acidente_id = ?", [$acidenteId]);
        Model::query("DELETE FROM acidente_testemunhas WHERE acidente_id = ?", [$acidenteId]);
        Model::query("DELETE FROM acidentes WHERE id = ?", [$acidenteId]);

        return $this->json(['message' => 'Acidente excluído com sucesso.']);
    }

    private function getDetalhe(int $acidenteId)
    {
        $detalhe = $this->montarDetalhe($acidenteId);
        if (!$detalhe)
        {
            return $this->error('Acidente não encontrado.', 404);
        }
        return $this->json($detalhe);
    }

    private function montarDetalhe(int $acidenteId): ?array
    {
        $acidente = Model::query(
            "SELECT a.*, b.codigo AS base_codigo, b.nome AS base_nome, o.nome AS obra_nome
             FROM acidentes a
             LEFT JOIN bases b ON b.id = a.base_id
             LEFT JOIN obras o ON o.id = a.obra_id
             WHERE a.id = ? LIMIT 1",
            [$acidenteId]
        )->fetch(PDO::FETCH_ASSOC);

        if (!$acidente)
        {
            return null;
        }

        $acidente['testemunhas'] = Model::query(
            "SELECT * FROM acidente_testemunhas WHERE acidente_id = ? ORDER BY id ASC",
            [$acidenteId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $acidente['planos_acao'] = Model::query(
            "SELECT * FROM acidente_planos_acao WHERE acidente_id = ? ORDER BY id ASC",
            [$acidenteId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $acidente['participantes'] = Model::query(
            "SELECT * FROM acidente_participantes WHERE acidente_id = ? ORDER BY id ASC",
            [$acidenteId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $acidente['anexos'] = Model::query(
            "SELECT * FROM acidente_anexos WHERE acidente_id = ? ORDER BY id ASC",
            [$acidenteId]
        )->fetchAll(PDO::FETCH_ASSOC);

        return $acidente;
    }

    private function validarCamposObrigatorios(array $data): ?string
    {
        $baseId = (int) ($data['base_id'] ?? 0);
        $obraId = (int) ($data['obra_id'] ?? 0);
        $categoria = trim((string) ($data['categoria_ocorrencia'] ?? ''));
        $dataOcorrencia = trim((string) ($data['data_ocorrencia'] ?? ''));
        $nome = trim((string) ($data['nome_acidentado'] ?? ''));

        if ($baseId <= 0 || $obraId <= 0)
        {
            return 'Selecione a Base e a Obra da ocorrência.';
        }
        if ($categoria === '')
        {
            return 'Informe a Categoria da Ocorrência.';
        }
        if ($dataOcorrencia === '')
        {
            return 'Informe a Data da Ocorrência.';
        }
        if ($nome === '')
        {
            return 'Informe o Nome do Acidentado.';
        }

        return null;
    }

    private function extrairCamposPrincipais(array $data, bool $isCreate): array
    {
        date_default_timezone_set('America/Sao_Paulo');
        $dataOcorrencia = trim((string) ($data['data_ocorrencia'] ?? date('Y-m-d')));
        $competencia = substr($dataOcorrencia, 0, 7);

        $campos = [
            'base_id' => (int) ($data['base_id'] ?? 0),
            'obra_id' => (int) ($data['obra_id'] ?? 0),
            'criado_por' => trim((string) ($data['criado_por'] ?? '')),
            'categoria_ocorrencia' => trim((string) ($data['categoria_ocorrencia'] ?? '')),
            'data_ocorrencia' => $dataOcorrencia,
            'competencia' => $competencia,
            'turno_ocorrencia' => trim((string) ($data['turno_ocorrencia'] ?? '')),
            'local_exato' => trim((string) ($data['local_exato'] ?? '')),
            'nome_acidentado' => trim((string) ($data['nome_acidentado'] ?? '')),
            'cargo' => trim((string) ($data['cargo'] ?? '')),
            'idade' => isset($data['idade']) && $data['idade'] !== '' ? (int) $data['idade'] : null,
            'empresa' => trim((string) ($data['empresa'] ?? '')),
            'tempo_empresa' => trim((string) ($data['tempo_empresa'] ?? '')),
            'tempo_funcao' => trim((string) ($data['tempo_funcao'] ?? '')),
            'horario_entrada' => trim((string) ($data['horario_entrada'] ?? '')),
            'horario_saida' => trim((string) ($data['horario_saida'] ?? '')),
            'hora_extra' => trim((string) ($data['hora_extra'] ?? 'Não')) ?: 'Não',
            'total_horas_extras' => trim((string) ($data['total_horas_extras'] ?? '')),
            'reincidente' => trim((string) ($data['reincidente'] ?? 'Não')) ?: 'Não',
            'fase_obra' => trim((string) ($data['fase_obra'] ?? '')),
            'tipo_acidente' => trim((string) ($data['tipo_acidente'] ?? '')),
            'parte_corpo' => trim((string) ($data['parte_corpo'] ?? '')),
            'tipo_lesao' => trim((string) ($data['tipo_lesao'] ?? '')),
            'causa_acoes_empregado' => trim((string) ($data['causa_acoes_empregado'] ?? '')),
            'causa_treinamento_procedimento' => trim((string) ($data['causa_treinamento_procedimento'] ?? '')),
            'causa_equipamento' => trim((string) ($data['causa_equipamento'] ?? '')),
            'causa_condicoes_ambientais' => trim((string) ($data['causa_condicoes_ambientais'] ?? '')),
            'descricao_acidente' => (string) ($data['descricao_acidente'] ?? ''),
            'recomendacoes' => (string) ($data['recomendacoes'] ?? ''),
            'cat_aberta' => trim((string) ($data['cat_aberta'] ?? 'Não')) ?: 'Não',
            'numero_cat' => trim((string) ($data['numero_cat'] ?? '')),
            'cid' => trim((string) ($data['cid'] ?? '')),
            'afastamento' => trim((string) ($data['afastamento'] ?? 'Não')) ?: 'Não',
            'dias_perdidos' => isset($data['dias_perdidos']) && $data['dias_perdidos'] !== '' ? (int) $data['dias_perdidos'] : 0,
            'dias_debitados' => isset($data['dias_debitados']) && $data['dias_debitados'] !== '' ? (int) $data['dias_debitados'] : 0,
            'dias_transportados' => isset($data['dias_transportados']) && $data['dias_transportados'] !== '' ? (int) $data['dias_transportados'] : 0,
            'investigador_nome' => trim((string) ($data['investigador_nome'] ?? '')),
            'investigador_data' => trim((string) ($data['investigador_data'] ?? '')),
            'lider_imediato_nome' => trim((string) ($data['lider_imediato_nome'] ?? '')),
            'lider_imediato_data' => trim((string) ($data['lider_imediato_data'] ?? '')),
            'responsavel_macro_nome' => trim((string) ($data['responsavel_macro_nome'] ?? '')),
            'responsavel_macro_data' => trim((string) ($data['responsavel_macro_data'] ?? '')),
            'representante_cipa_nome' => trim((string) ($data['representante_cipa_nome'] ?? '')),
            'representante_cipa_data' => trim((string) ($data['representante_cipa_data'] ?? ''))
        ];

        if ($isCreate)
        {
            $campos['data_criacao'] = trim((string) ($data['data_criacao'] ?? date('Y-m-d H:i:s')));
        }

        return $campos;
    }

    private function sincronizarListasFilhas(int $acidenteId, array $data): void
    {
        if (array_key_exists('testemunhas', $data) && is_array($data['testemunhas']))
        {
            Model::query("DELETE FROM acidente_testemunhas WHERE acidente_id = ?", [$acidenteId]);
            foreach ($data['testemunhas'] as $t)
            {
                $nome = trim((string) ($t['nome'] ?? ''));
                if ($nome === '')
                {
                    continue;
                }
                Model::query(
                    "INSERT INTO acidente_testemunhas (acidente_id, nome, funcao, empresa, visto) VALUES (?, ?, ?, ?, ?)",
                    [
                        $acidenteId,
                        $nome,
                        trim((string) ($t['funcao'] ?? '')),
                        trim((string) ($t['empresa'] ?? '')),
                        trim((string) ($t['visto'] ?? ''))
                    ]
                );
            }
        }

        if (array_key_exists('planos_acao', $data) && is_array($data['planos_acao']))
        {
            Model::query("DELETE FROM acidente_planos_acao WHERE acidente_id = ?", [$acidenteId]);
            foreach ($data['planos_acao'] as $p)
            {
                $oQue = trim((string) ($p['o_que'] ?? ''));
                if ($oQue === '')
                {
                    continue;
                }
                Model::query(
                    "INSERT INTO acidente_planos_acao
                        (acidente_id, o_que, por_que, como, quando, onde, quem, acao_concluida, acao_eficaz, quem_verificou)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [
                        $acidenteId,
                        $oQue,
                        trim((string) ($p['por_que'] ?? '')),
                        trim((string) ($p['como'] ?? '')),
                        trim((string) ($p['quando'] ?? '')),
                        trim((string) ($p['onde'] ?? '')),
                        trim((string) ($p['quem'] ?? '')),
                        trim((string) ($p['acao_concluida'] ?? '')),
                        trim((string) ($p['acao_eficaz'] ?? '')),
                        trim((string) ($p['quem_verificou'] ?? ''))
                    ]
                );
            }
        }

        if (array_key_exists('participantes', $data) && is_array($data['participantes']))
        {
            Model::query("DELETE FROM acidente_participantes WHERE acidente_id = ?", [$acidenteId]);
            foreach ($data['participantes'] as $part)
            {
                $nome = trim((string) ($part['participante'] ?? ''));
                if ($nome === '')
                {
                    continue;
                }
                Model::query(
                    "INSERT INTO acidente_participantes (acidente_id, participante, data_participacao) VALUES (?, ?, ?)",
                    [
                        $acidenteId,
                        $nome,
                        trim((string) ($part['data_participacao'] ?? ''))
                    ]
                );
            }
        }
    }
}
