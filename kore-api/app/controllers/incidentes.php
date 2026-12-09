<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST do módulo de Incidentes (Desvios / Quase Acidentes).
 * Suporta listagem filtrada, detalhe completo (4 seções), CRUD, fotos do local
 * e agregações para o Dashboard de Incidentes.
 */
class Incidentes extends Controller
{
    /**
     * GET /incidentes ou GET /incidentes/{id}
     */
    public function get($id = null)
    {
        if ($id)
        {
            $det = $this->montarDetalhe((int) $id);
            if (!$det)
            {
                return $this->error('Incidente não encontrado.', 404);
            }
            return $this->json($det);
        }

        $where = [];
        $params = [];

        $baseId = $this->request->get('base_id');
        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'i.base_id = ?';
            $params[] = (int) $baseId;
        }

        $obraId = $this->request->get('obra_id');
        if ($obraId !== null && $obraId !== '')
        {
            $where[] = 'i.obra_id = ?';
            $params[] = (int) $obraId;
        }

        $fase = $this->request->get('fase_obra');
        if ($fase !== null && $fase !== '')
        {
            $where[] = 'i.fase_obra = ?';
            $params[] = $fase;
        }

        $busca = trim((string) $this->request->get('busca'));
        if ($busca !== '')
        {
            $where[] = '(i.servico_executado LIKE ? OR i.local_ocorrencia LIKE ? OR i.fase_obra LIKE ? OR o.nome LIKE ?)';
            $like = '%' . $busca . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }

        $sql = "SELECT i.*, b.codigo AS base_codigo, b.nome AS base_nome, o.nome AS obra_nome
                FROM incidentes i
                LEFT JOIN bases b ON b.id = i.base_id
                LEFT JOIN obras o ON o.id = i.obra_id";
        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY i.data_ocorrencia DESC, i.id DESC';

        $rows = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);
        return $this->json($rows);
    }

    /**
     * GET /incidentes/dashboard?ano=&base_id=&obra_id=
     * Retorna KPIs e os 3 gráficos do GescorpGO:
     * Quantidade por Obra, Quantidade por Mês e Quantidade por Fase de Obra.
     */
    public function get_dashboard()
    {
        date_default_timezone_set('America/Sao_Paulo');
        $ano = trim((string) ($this->request->get('ano') ?? ''));
        $baseId = $this->request->get('base_id');
        $obraId = $this->request->get('obra_id');

        $where = [];
        $params = [];

        if ($ano !== '' && strtoupper($ano) !== 'TODOS')
        {
            $where[] = 'substr(i.data_ocorrencia, 1, 4) = ?';
            $params[] = $ano;
        }
        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'i.base_id = ?';
            $params[] = (int) $baseId;
        }
        if ($obraId !== null && $obraId !== '')
        {
            $where[] = 'i.obra_id = ?';
            $params[] = (int) $obraId;
        }

        $sql = "SELECT i.*, b.codigo AS base_codigo, o.nome AS obra_nome
                FROM incidentes i
                LEFT JOIN bases b ON b.id = i.base_id
                LEFT JOIN obras o ON o.id = i.obra_id";
        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY i.data_ocorrencia ASC, i.id ASC';

        $rows = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);

        $porObra = [];
        $porMes = [];
        $porFase = [];

        foreach ($rows as $r)
        {
            $obraNome = trim((string) ($r['obra_nome'] ?? 'Sem Obra')) ?: 'Sem Obra';
            $porObra[$obraNome] = ($porObra[$obraNome] ?? 0) + 1;

            $comp = trim((string) ($r['competencia'] ?? substr((string) ($r['data_ocorrencia'] ?? ''), 0, 7)));
            if ($comp !== '')
            {
                $porMes[$comp] = ($porMes[$comp] ?? 0) + 1;
            }

            $fase = trim((string) ($r['fase_obra'] ?? 'Não informada')) ?: 'Não informada';
            $porFase[$fase] = ($porFase[$fase] ?? 0) + 1;
        }

        $anosRows = Model::query(
            "SELECT DISTINCT substr(data_ocorrencia, 1, 4) AS ano FROM incidentes WHERE data_ocorrencia != '' ORDER BY ano DESC"
        )->fetchAll(PDO::FETCH_COLUMN);
        $anos = array_values(array_unique(array_merge([date('Y')], $anosRows ?: [])));
        rsort($anos);

        return $this->json([
            'total' => count($rows),
            'obras_atingidas' => count($porObra),
            'fases_distintas' => count($porFase),
            'anos' => $anos,
            'por_obra' => $porObra,
            'por_mes' => $porMes,
            'por_fase' => $porFase
        ]);
    }

    /**
     * POST /incidentes
     */
    public function post()
    {
        date_default_timezone_set('America/Sao_Paulo');
        $data = $this->request->input();
        $erro = $this->validar($data);
        if ($erro !== null)
        {
            return $this->error($erro, 422);
        }

        $campos = $this->extrairCampos($data);
        $cols = array_keys($campos);
        $place = implode(', ', array_fill(0, count($cols), '?'));

        Model::query(
            'INSERT INTO incidentes (' . implode(', ', $cols) . ') VALUES (' . $place . ')',
            array_values($campos)
        );

        $id = (int) Model::query("SELECT id FROM incidentes ORDER BY id DESC LIMIT 1")->fetchColumn();
        return $this->json(['message' => 'Incidente registrado com sucesso!', 'data' => $this->montarDetalhe($id)], 201);
    }

    /**
     * PUT /incidentes/{id}
     */
    public function put($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do incidente não informado.', 400);
        }
        $incId = (int) $id;
        $exist = Model::query("SELECT id FROM incidentes WHERE id = ? LIMIT 1", [$incId])->fetch(PDO::FETCH_ASSOC);
        if (!$exist)
        {
            return $this->error('Incidente não encontrado.', 404);
        }

        $data = $this->request->input();
        $erro = $this->validar($data);
        if ($erro !== null)
        {
            return $this->error($erro, 422);
        }

        $campos = $this->extrairCampos($data);
        $sets = [];
        $vals = [];
        foreach ($campos as $c => $v)
        {
            $sets[] = "{$c} = ?";
            $vals[] = $v;
        }
        $sets[] = 'updated_at = CURRENT_TIMESTAMP';
        $vals[] = $incId;

        Model::query('UPDATE incidentes SET ' . implode(', ', $sets) . ' WHERE id = ?', $vals);
        return $this->json(['message' => 'Incidente atualizado com sucesso!', 'data' => $this->montarDetalhe($incId)]);
    }

    /**
     * POST /incidentes/anexo/{id}
     */
    public function post_anexo($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do incidente não informado.', 400);
        }
        $incId = (int) $id;
        $exist = Model::query("SELECT id FROM incidentes WHERE id = ? LIMIT 1", [$incId])->fetch(PDO::FETCH_ASSOC);
        if (!$exist)
        {
            return $this->error('Incidente não encontrado.', 404);
        }

        $data = $this->request->input();
        $legenda = trim((string) ($data['legenda'] ?? ''));
        $nomeOriginal = trim((string) ($data['nome_original'] ?? ''));

        $uploadDir = __DIR__ . '/../../uploads/incidentes';
        if (!is_dir($uploadDir))
        {
            mkdir($uploadDir, 0775, true);
        }

        $savedRelPath = null;
        if (!empty($data['arquivo_base64']))
        {
            if (preg_match('/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i', $data['arquivo_base64'], $matches))
            {
                $ext = strtolower($matches[1]) === 'jpeg' ? 'jpg' : strtolower($matches[1]);
                $raw = base64_decode(substr($data['arquivo_base64'], strpos($data['arquivo_base64'], ',') + 1));
                $fileName = 'inc' . $incId . '_' . uniqid() . '.' . $ext;
                file_put_contents($uploadDir . '/' . $fileName, $raw);
                $savedRelPath = 'uploads/incidentes/' . $fileName;
            }
        }

        if (!$savedRelPath)
        {
            return $this->error('Nenhuma imagem válida foi enviada.', 422);
        }

        Model::query(
            "INSERT INTO incidente_anexos (incidente_id, arquivo_path, nome_original, legenda) VALUES (?, ?, ?, ?)",
            [$incId, $savedRelPath, $nomeOriginal, $legenda]
        );

        $anexo = Model::query("SELECT * FROM incidente_anexos ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        return $this->json(['message' => 'Foto anexada com sucesso!', 'data' => $anexo], 201);
    }

    /**
     * DELETE /incidentes/anexo/{anexoId}
     */
    public function delete_anexo($anexoId = null)
    {
        if (!$anexoId)
        {
            return $this->error('ID do anexo não informado.', 400);
        }

        $anexo = Model::query("SELECT * FROM incidente_anexos WHERE id = ? LIMIT 1", [(int) $anexoId])->fetch(PDO::FETCH_ASSOC);
        if (!$anexo)
        {
            return $this->error('Foto não encontrada.', 404);
        }

        $fullPath = __DIR__ . '/../../' . $anexo['arquivo_path'];
        if (file_exists($fullPath))
        {
            @unlink($fullPath);
        }

        Model::query("DELETE FROM incidente_anexos WHERE id = ?", [(int) $anexoId]);
        return $this->json(['message' => 'Foto removida.']);
    }

    /**
     * DELETE /incidentes/{id}
     */
    public function delete($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do incidente não informado.', 400);
        }
        $incId = (int) $id;
        $anexos = Model::query("SELECT arquivo_path FROM incidente_anexos WHERE incidente_id = ?", [$incId])->fetchAll(PDO::FETCH_ASSOC);
        foreach ($anexos as $ax)
        {
            $fullPath = __DIR__ . '/../../' . $ax['arquivo_path'];
            if (file_exists($fullPath))
            {
                @unlink($fullPath);
            }
        }
        Model::query("DELETE FROM incidente_anexos WHERE incidente_id = ?", [$incId]);
        Model::query("DELETE FROM incidentes WHERE id = ?", [$incId]);
        return $this->json(['message' => 'Incidente excluído com sucesso.']);
    }

    private function montarDetalhe(int $incId): ?array
    {
        $row = Model::query(
            "SELECT i.*, b.codigo AS base_codigo, b.nome AS base_nome, o.nome AS obra_nome
             FROM incidentes i
             LEFT JOIN bases b ON b.id = i.base_id
             LEFT JOIN obras o ON o.id = i.obra_id
             WHERE i.id = ? LIMIT 1",
            [$incId]
        )->fetch(PDO::FETCH_ASSOC);

        if (!$row)
        {
            return null;
        }

        $row['anexos'] = Model::query(
            "SELECT * FROM incidente_anexos WHERE incidente_id = ? ORDER BY id ASC",
            [$incId]
        )->fetchAll(PDO::FETCH_ASSOC);

        return $row;
    }

    private function validar(array $data): ?string
    {
        if ((int) ($data['base_id'] ?? 0) <= 0 || (int) ($data['obra_id'] ?? 0) <= 0)
        {
            return 'Selecione a Base e a Obra.';
        }
        if (trim((string) ($data['local_ocorrencia'] ?? '')) === '')
        {
            return 'Informe o Local da Ocorrência.';
        }
        if (trim((string) ($data['data_ocorrencia'] ?? '')) === '')
        {
            return 'Informe a Data da Ocorrência.';
        }
        if (trim((string) ($data['fase_obra'] ?? '')) === '')
        {
            return 'Informe a Fase da Obra.';
        }
        if (trim((string) ($data['servico_executado'] ?? '')) === '')
        {
            return 'Informe o Serviço Executado.';
        }
        return null;
    }

    private function extrairCampos(array $data): array
    {
        $dataOc = trim((string) ($data['data_ocorrencia'] ?? date('Y-m-d')));
        return [
            'base_id' => (int) ($data['base_id'] ?? 0),
            'obra_id' => (int) ($data['obra_id'] ?? 0),
            'criado_por' => trim((string) ($data['criado_por'] ?? '')),
            'local_ocorrencia' => trim((string) ($data['local_ocorrencia'] ?? '')),
            'data_ocorrencia' => $dataOc,
            'competencia' => substr($dataOc, 0, 7),
            'fase_obra' => trim((string) ($data['fase_obra'] ?? '')),
            'servico_executado' => trim((string) ($data['servico_executado'] ?? '')),
            'descricao_ocorrencia' => (string) ($data['descricao_ocorrencia'] ?? ''),
            'testemunhas_entrevistadas' => (string) ($data['testemunhas_entrevistadas'] ?? ''),
            'provavel_causa' => (string) ($data['provavel_causa'] ?? ''),
            'medida_preventiva' => (string) ($data['medida_preventiva'] ?? ''),
            'potencial_risco' => (string) ($data['potencial_risco'] ?? ''),
            'coord_gerente' => trim((string) ($data['coord_gerente'] ?? '')),
            'mestre_obra' => trim((string) ($data['mestre_obra'] ?? '')),
            'encarregado' => trim((string) ($data['encarregado'] ?? '')),
            'representante_cipa' => trim((string) ($data['representante_cipa'] ?? '')),
            'testemunha' => trim((string) ($data['testemunha'] ?? '')),
            'tst_responsavel' => trim((string) ($data['tst_responsavel'] ?? ''))
        ];
    }
}
