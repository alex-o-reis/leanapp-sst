<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST de Tipos de Vistoria dinâmicos.
 * Gerencia tipos, seus grupos/seções, itens/critérios, duplicação e importação/exportação JSON.
 */
class Tiposvistoria extends Controller
{
    /**
     * Lista todos os tipos de vistoria (com contagem de grupos e itens)
     * ou retorna um tipo completo com seus grupos e itens quando $id é fornecido.
     */
    public function get($id = null)
    {
        if ($id)
        {
            $tipo = $this->carregarTipoCompleto((int) $id);
            if (!$tipo)
            {
                return $this->error('Tipo de vistoria não encontrado.', 404);
            }
            return $this->json($tipo);
        }

        $sql = "SELECT t.*,
                    (SELECT COUNT(*) FROM tipos_vistoria_grupos g WHERE g.tipo_vistoria_id = t.id AND g.ativo = 1) AS total_grupos,
                    (SELECT COUNT(*) FROM tipos_vistoria_itens i
                     INNER JOIN tipos_vistoria_grupos g ON g.id = i.grupo_id
                     WHERE g.tipo_vistoria_id = t.id AND g.ativo = 1 AND i.ativo = 1) AS total_itens
                FROM tipos_vistoria t";

        $ativo = $this->request->get('ativo');
        $params = [];
        if ($ativo !== null && $ativo !== '')
        {
            $sql .= ' WHERE t.ativo = ?';
            $params[] = (int) $ativo;
        }
        $sql .= ' ORDER BY COALESCE(t.eh_padrao, 0) DESC, t.id ASC';

        $rows = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);
        return $this->json($rows);
    }

    /**
     * Cria um novo Tipo de Vistoria (opcionalmente já com grupos e itens).
     */
    public function post()
    {
        $data = $this->request->input();
        $nome = trim((string) ($data['nome'] ?? ''));
        if ($nome === '')
        {
            return $this->error('Informe o nome do tipo de vistoria.', 422);
        }

        $codigo = trim((string) ($data['codigo'] ?? ''));
        if ($codigo === '')
        {
            $codigo = $this->gerarSlug($nome);
        }

        $codigo = $this->garantirCodigoUnico($codigo);
        $descricao = trim((string) ($data['descricao'] ?? ''));
        $permiteNr28 = isset($data['permite_nr28']) ? (int) $data['permite_nr28'] : 1;
        $permitePlano = isset($data['permite_plano_acao']) ? (int) $data['permite_plano_acao'] : 1;
        $pesoParcial = isset($data['peso_parcial_fator']) ? (float) $data['peso_parcial_fator'] : 0.50;
        $ativo = isset($data['ativo']) ? (int) $data['ativo'] : 1;

        Model::query(
            "INSERT INTO tipos_vistoria (codigo, nome, descricao, permite_nr28, permite_plano_acao, peso_parcial_fator, ativo)
             VALUES (?, ?, ?, ?, ?, ?, ?)",
            [$codigo, $nome, $descricao, $permiteNr28, $permitePlano, $pesoParcial, $ativo]
        );

        $tipoId = (int) Model::query("SELECT id FROM tipos_vistoria WHERE codigo = ? LIMIT 1", [$codigo])->fetch(PDO::FETCH_ASSOC)['id'];

        if (!empty($data['grupos']) && is_array($data['grupos']))
        {
            $this->salvarEstruturaGrupos($tipoId, $data['grupos']);
        }

        return $this->json([
            'message' => 'Tipo de vistoria criado com sucesso!',
            'data' => $this->carregarTipoCompleto($tipoId)
        ], 201);
    }

    /**
     * Atualiza dados do Tipo de Vistoria e sincroniza grupos/itens quando enviados.
     */
    public function put($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do tipo de vistoria não informado.', 400);
        }

        $tipoId = (int) $id;
        $existing = Model::query("SELECT * FROM tipos_vistoria WHERE id = ? LIMIT 1", [$tipoId])->fetch(PDO::FETCH_ASSOC);
        if (!$existing)
        {
            return $this->error('Tipo de vistoria não encontrado.', 404);
        }

        $data = $this->request->input();
        $nome = trim((string) ($data['nome'] ?? $existing['nome']));
        $descricao = trim((string) ($data['descricao'] ?? $existing['descricao']));
        $permiteNr28 = isset($data['permite_nr28']) ? (int) $data['permite_nr28'] : (int) $existing['permite_nr28'];
        $permitePlano = isset($data['permite_plano_acao']) ? (int) $data['permite_plano_acao'] : (int) $existing['permite_plano_acao'];
        $pesoParcial = isset($data['peso_parcial_fator']) ? (float) $data['peso_parcial_fator'] : (float) $existing['peso_parcial_fator'];
        $ativo = isset($data['ativo']) ? (int) $data['ativo'] : (int) $existing['ativo'];

        Model::query(
            "UPDATE tipos_vistoria
             SET nome = ?, descricao = ?, permite_nr28 = ?, permite_plano_acao = ?, peso_parcial_fator = ?, ativo = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?",
            [$nome, $descricao, $permiteNr28, $permitePlano, $pesoParcial, $ativo, $tipoId]
        );

        // Se o payload trouxe a estrutura completa de grupos/itens, sincroniza
        if (isset($data['grupos']) && is_array($data['grupos']))
        {
            $this->sincronizarEstruturaGrupos($tipoId, $data['grupos']);
        }

        return $this->json([
            'message' => 'Tipo de vistoria atualizado com sucesso!',
            'data' => $this->carregarTipoCompleto($tipoId)
        ]);
    }

    /**
     * Exclui um tipo de vistoria (caso não possua vistorias vinculadas).
     */
    public function delete($id = null)
    {
        if (!$id)
        {
            return $this->error('ID não informado.', 400);
        }

        $tipoId = (int) $id;
        $existing = Model::query("SELECT id, eh_padrao FROM tipos_vistoria WHERE id = ? LIMIT 1", [$tipoId])->fetch(PDO::FETCH_ASSOC);
        if (!$existing)
        {
            return $this->error('Tipo de vistoria não encontrado.', 404);
        }
        if ((int) ($existing['eh_padrao'] ?? 0) === 1)
        {
            return $this->error('Modelos padrão não podem ser excluídos. Duplique este modelo para criar sua própria vistoria.', 409);
        }

        $vinc = Model::query("SELECT COUNT(*) AS total FROM vistorias WHERE tipo_vistoria_id = ?", [$tipoId])->fetch(PDO::FETCH_ASSOC);
        if ((int) ($vinc['total'] ?? 0) > 0)
        {
            return $this->error('Este tipo já possui vistorias lançadas. Inative-o em vez de excluir.', 409);
        }

        Model::query(
            "DELETE FROM tipos_vistoria_itens WHERE grupo_id IN (SELECT id FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ?)",
            [$tipoId]
        );
        Model::query("DELETE FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ?", [$tipoId]);
        Model::query("DELETE FROM tipos_vistoria WHERE id = ?", [$tipoId]);

        return $this->json(['message' => 'Tipo de vistoria removido com sucesso.']);
    }

    /**
     * POST /tiposvistoria/duplicar/{id}
     * Cria uma cópia completa (grupos e itens) de um tipo de vistoria existente.
     */
    public function post_duplicar($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do tipo de vistoria não informado.', 400);
        }

        $origem = $this->carregarTipoCompleto((int) $id);
        if (!$origem)
        {
            return $this->error('Tipo de vistoria de origem não encontrado.', 404);
        }

        $data = $this->request->input();
        $nomeInf = trim((string) ($data['nome'] ?? ''));
        $novoNome = $nomeInf !== '' ? $nomeInf : ($origem['nome'] . ' (Cópia)');
        $novoCodigo = $this->garantirCodigoUnico($this->gerarSlug($novoNome));

        Model::query(
            "INSERT INTO tipos_vistoria (codigo, nome, descricao, permite_nr28, permite_plano_acao, peso_parcial_fator, eh_padrao, ativo)
             VALUES (?, ?, ?, ?, ?, ?, 0, 1)",
            [
                $novoCodigo,
                $novoNome,
                $origem['descricao'],
                (int) $origem['permite_nr28'],
                (int) $origem['permite_plano_acao'],
                (float) $origem['peso_parcial_fator']
            ]
        );

        $novoId = (int) Model::query("SELECT id FROM tipos_vistoria WHERE codigo = ? LIMIT 1", [$novoCodigo])->fetch(PDO::FETCH_ASSOC)['id'];
        $this->salvarEstruturaGrupos($novoId, $origem['grupos']);

        return $this->json([
            'message' => 'Tipo de vistoria duplicado com sucesso!',
            'data' => $this->carregarTipoCompleto($novoId)
        ], 201);
    }

    /**
     * GET /tiposvistoria/exportar/{id}
     * Exporta um tipo de vistoria completo em formato JSON limpo para reuso/compartilhamento.
     */
    public function get_exportar($id = null)
    {
        if (!$id)
        {
            return $this->error('ID não informado.', 400);
        }

        $tipo = $this->carregarTipoCompleto((int) $id);
        if (!$tipo)
        {
            return $this->error('Tipo de vistoria não encontrado.', 404);
        }

        $export = [
            'schema_version' => '1.0',
            'nome' => $tipo['nome'],
            'codigo' => $tipo['codigo'],
            'descricao' => $tipo['descricao'],
            'permite_nr28' => (int) $tipo['permite_nr28'],
            'permite_plano_acao' => (int) $tipo['permite_plano_acao'],
            'peso_parcial_fator' => (float) $tipo['peso_parcial_fator'],
            'grupos' => array_map(function ($g)
            {
                return [
                    'codigo' => $g['codigo'],
                    'nome' => $g['nome'],
                    'itens' => array_map(function ($it)
                    {
                        return [
                            'codigo' => $it['codigo'],
                            'descricao' => $it['descricao'],
                            'peso' => (float) $it['peso'],
                            'norma_referencia' => $it['norma_referencia']
                        ];
                    }, $g['itens'])
                ];
            }, $tipo['grupos'])
        ];

        return $this->json($export);
    }

    /**
     * POST /tiposvistoria/importar
     * Importa um Tipo de Vistoria completo a partir de um payload JSON.
     */
    public function post_importar()
    {
        $data = $this->request->input();
        $nome = trim((string) ($data['nome'] ?? ''));
        $grupos = $data['grupos'] ?? [];

        if ($nome === '' || !is_array($grupos) || empty($grupos))
        {
            return $this->error('JSON inválido: informe "nome" e pelo menos um grupo em "grupos".', 422);
        }

        $codigo = $this->garantirCodigoUnico(trim((string) ($data['codigo'] ?? $this->gerarSlug($nome))));

        Model::query(
            "INSERT INTO tipos_vistoria (codigo, nome, descricao, permite_nr28, permite_plano_acao, peso_parcial_fator, ativo)
             VALUES (?, ?, ?, ?, ?, ?, 1)",
            [
                $codigo,
                $nome,
                trim((string) ($data['descricao'] ?? '')),
                isset($data['permite_nr28']) ? (int) $data['permite_nr28'] : 1,
                isset($data['permite_plano_acao']) ? (int) $data['permite_plano_acao'] : 1,
                isset($data['peso_parcial_fator']) ? (float) $data['peso_parcial_fator'] : 0.50
            ]
        );

        $novoId = (int) Model::query("SELECT id FROM tipos_vistoria WHERE codigo = ? LIMIT 1", [$codigo])->fetch(PDO::FETCH_ASSOC)['id'];
        $this->salvarEstruturaGrupos($novoId, $grupos);

        return $this->json([
            'message' => 'Tipo de vistoria importado com sucesso!',
            'data' => $this->carregarTipoCompleto($novoId)
        ], 201);
    }

    /**
     * Carrega um Tipo de Vistoria com todos os seus grupos e itens ordenados.
     */
    private function carregarTipoCompleto(int $tipoId): ?array
    {
        $tipo = Model::query("SELECT * FROM tipos_vistoria WHERE id = ? LIMIT 1", [$tipoId])->fetch(PDO::FETCH_ASSOC);
        if (!$tipo)
        {
            return null;
        }

        $grupos = Model::query(
            "SELECT * FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? AND ativo = 1 ORDER BY ordem ASC, id ASC",
            [$tipoId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $itensTodos = Model::query(
            "SELECT i.* FROM tipos_vistoria_itens i
             INNER JOIN tipos_vistoria_grupos g ON g.id = i.grupo_id
             WHERE g.tipo_vistoria_id = ? AND i.ativo = 1
             ORDER BY i.ordem ASC, i.id ASC",
            [$tipoId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $itensPorGrupo = [];
        foreach ($itensTodos as $it)
        {
            $gid = (int) $it['grupo_id'];
            if (!isset($itensPorGrupo[$gid]))
            {
                $itensPorGrupo[$gid] = [];
            }
            $itensPorGrupo[$gid][] = $it;
        }

        foreach ($grupos as &$g)
        {
            $gid = (int) $g['id'];
            $g['itens'] = $itensPorGrupo[$gid] ?? [];
        }
        unset($g);

        $tipo['grupos'] = $grupos;
        return $tipo;
    }

    /**
     * Insere grupos e itens novos vinculados a um tipo de vistoria.
     */
    private function salvarEstruturaGrupos(int $tipoId, array $grupos): void
    {
        foreach ($grupos as $gIdx => $g)
        {
            $gCodigo = trim((string) ($g['codigo'] ?? sprintf('%02d', $gIdx + 1)));
            $gNome = trim((string) ($g['nome'] ?? 'Grupo ' . ($gIdx + 1)));
            if ($gNome === '')
            {
                continue;
            }

            Model::query(
                "INSERT INTO tipos_vistoria_grupos (tipo_vistoria_id, codigo, nome, ordem, ativo) VALUES (?, ?, ?, ?, 1)",
                [$tipoId, $gCodigo, $gNome, $gIdx + 1]
            );
            $grupoId = (int) Model::query(
                "SELECT id FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? ORDER BY id DESC LIMIT 1",
                [$tipoId]
            )->fetch(PDO::FETCH_ASSOC)['id'];

            $itens = $g['itens'] ?? [];
            foreach ($itens as $iIdx => $it)
            {
                $desc = trim((string) ($it['descricao'] ?? ''));
                if ($desc === '')
                {
                    continue;
                }
                $iCodigo = trim((string) ($it['codigo'] ?? ($gCodigo . '-' . sprintf('%03d', $iIdx + 1))));
                $peso = isset($it['peso']) && (float) $it['peso'] > 0 ? (float) $it['peso'] : 1.00;
                $norma = trim((string) ($it['norma_referencia'] ?? ''));

                Model::query(
                    "INSERT INTO tipos_vistoria_itens (grupo_id, codigo, descricao, peso, norma_referencia, ordem, ativo)
                     VALUES (?, ?, ?, ?, ?, ?, 1)",
                    [$grupoId, $iCodigo, $desc, $peso, $norma ?: null, $iIdx + 1]
                );
            }
        }
    }

    /**
     * Sincroniza grupos e itens de um tipo existente preservando IDs quando informados
     * (inclusive quando um item muda de grupo via drag-and-drop) e desativando removidos.
     */
    private function sincronizarEstruturaGrupos(int $tipoId, array $grupos): void
    {
        $gruposMantidos = [];
        $todosItensMantidos = [];

        foreach ($grupos as $gIdx => $g)
        {
            $gNome = trim((string) ($g['nome'] ?? ''));
            if ($gNome === '')
            {
                continue;
            }
            $gCodigo = trim((string) ($g['codigo'] ?? sprintf('%02d', $gIdx + 1)));
            $grupoId = !empty($g['id']) ? (int) $g['id'] : 0;

            if ($grupoId > 0)
            {
                Model::query(
                    "UPDATE tipos_vistoria_grupos SET codigo = ?, nome = ?, ordem = ?, ativo = 1 WHERE id = ? AND tipo_vistoria_id = ?",
                    [$gCodigo, $gNome, $gIdx + 1, $grupoId, $tipoId]
                );
            }
            else
            {
                Model::query(
                    "INSERT INTO tipos_vistoria_grupos (tipo_vistoria_id, codigo, nome, ordem, ativo) VALUES (?, ?, ?, ?, 1)",
                    [$tipoId, $gCodigo, $gNome, $gIdx + 1]
                );
                $grupoId = (int) Model::query(
                    "SELECT id FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? ORDER BY id DESC LIMIT 1",
                    [$tipoId]
                )->fetch(PDO::FETCH_ASSOC)['id'];
            }

            $gruposMantidos[] = $grupoId;
            $itens = $g['itens'] ?? [];

            foreach ($itens as $iIdx => $it)
            {
                $desc = trim((string) ($it['descricao'] ?? ''));
                if ($desc === '')
                {
                    continue;
                }
                $iCodigo = trim((string) ($it['codigo'] ?? ($gCodigo . '-' . sprintf('%02d', $iIdx + 1))));
                $peso = isset($it['peso']) && (float) $it['peso'] > 0 ? (float) $it['peso'] : 1.00;
                $norma = trim((string) ($it['norma_referencia'] ?? ''));
                $itemId = !empty($it['id']) ? (int) $it['id'] : 0;

                if ($itemId > 0)
                {
                    $pertence = Model::query(
                        "SELECT i.id FROM tipos_vistoria_itens i
                         INNER JOIN tipos_vistoria_grupos g ON g.id = i.grupo_id
                         WHERE i.id = ? AND g.tipo_vistoria_id = ? LIMIT 1",
                        [$itemId, $tipoId]
                    )->fetch(PDO::FETCH_ASSOC);

                    if ($pertence)
                    {
                        Model::query(
                            "UPDATE tipos_vistoria_itens
                             SET grupo_id = ?, codigo = ?, descricao = ?, peso = ?, norma_referencia = ?, ordem = ?, ativo = 1
                             WHERE id = ?",
                            [$grupoId, $iCodigo, $desc, $peso, $norma ?: null, $iIdx + 1, $itemId]
                        );
                    }
                    else
                    {
                        $itemId = 0;
                    }
                }

                if ($itemId <= 0)
                {
                    Model::query(
                        "INSERT INTO tipos_vistoria_itens (grupo_id, codigo, descricao, peso, norma_referencia, ordem, ativo)
                         VALUES (?, ?, ?, ?, ?, ?, 1)",
                        [$grupoId, $iCodigo, $desc, $peso, $norma ?: null, $iIdx + 1]
                    );
                    $itemId = (int) Model::query(
                        "SELECT id FROM tipos_vistoria_itens WHERE grupo_id = ? ORDER BY id DESC LIMIT 1",
                        [$grupoId]
                    )->fetch(PDO::FETCH_ASSOC)['id'];
                }

                $todosItensMantidos[] = $itemId;
            }
        }

        // Desativa itens do tipo que não permaneceram em nenhum grupo (após movimentações entre grupos)
        if (empty($todosItensMantidos))
        {
            Model::query(
                "UPDATE tipos_vistoria_itens
                 SET ativo = 0
                 WHERE grupo_id IN (SELECT id FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ?)",
                [$tipoId]
            );
        }
        else
        {
            $placeholders = implode(',', array_fill(0, count($todosItensMantidos), '?'));
            Model::query(
                "UPDATE tipos_vistoria_itens
                 SET ativo = 0
                 WHERE grupo_id IN (SELECT id FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ?)
                   AND id NOT IN ({$placeholders})",
                array_merge([$tipoId], $todosItensMantidos)
            );
        }

        // Desativa grupos removidos
        if (empty($gruposMantidos))
        {
            Model::query("UPDATE tipos_vistoria_grupos SET ativo = 0 WHERE tipo_vistoria_id = ?", [$tipoId]);
        }
        else
        {
            $placeholders = implode(',', array_fill(0, count($gruposMantidos), '?'));
            Model::query(
                "UPDATE tipos_vistoria_grupos SET ativo = 0 WHERE tipo_vistoria_id = ? AND id NOT IN ({$placeholders})",
                array_merge([$tipoId], $gruposMantidos)
            );
        }
    }

    private function gerarSlug(string $texto): string
    {
        $slug = strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '_', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $texto) ?: $texto), '_'));
        return $slug ?: 'tipo_vistoria';
    }

    private function garantirCodigoUnico(string $codigo): string
    {
        $base = $codigo;
        $i = 1;
        while (Model::query("SELECT id FROM tipos_vistoria WHERE codigo = ? LIMIT 1", [$codigo])->fetch(PDO::FETCH_ASSOC))
        {
            $i++;
            $codigo = $base . '_' . $i;
        }
        return $codigo;
    }
}
