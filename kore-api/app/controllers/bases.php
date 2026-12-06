<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST de Bases Operacionais (ex.: MC3, IGN).
 */
class Bases extends Controller
{
    /**
     * Lista todas as bases ou retorna uma base específica por ID.
     */
    public function get($id = null)
    {
        if ($id)
        {
            $stmt = Model::query("SELECT * FROM bases WHERE id = ? LIMIT 1", [(int) $id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row)
            {
                return $this->error('Base não encontrada.', 404);
            }
            return $this->json($row);
        }

        $apenasAtivas = $this->request->get('ativo');
        if ($apenasAtivas !== null && $apenasAtivas !== '')
        {
            $stmt = Model::query("SELECT * FROM bases WHERE ativo = ? ORDER BY codigo ASC", [(int) $apenasAtivas]);
        }
        else
        {
            $stmt = Model::query("SELECT * FROM bases ORDER BY codigo ASC");
        }

        return $this->json($stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    /**
     * Cria uma nova base operacional.
     */
    public function post()
    {
        $data = $this->request->input();
        $codigo = strtoupper(trim((string) ($data['codigo'] ?? '')));
        $nome = trim((string) ($data['nome'] ?? ''));

        if ($codigo === '' || $nome === '')
        {
            return $this->error('Informe o código e o nome da base.', 422);
        }

        $dup = Model::query("SELECT id FROM bases WHERE codigo = ? LIMIT 1", [$codigo])->fetch(PDO::FETCH_ASSOC);
        if ($dup)
        {
            return $this->error('Já existe uma base cadastrada com este código.', 409);
        }

        $ativo = isset($data['ativo']) ? (int) $data['ativo'] : 1;
        Model::query(
            "INSERT INTO bases (codigo, nome, ativo) VALUES (?, ?, ?)",
            [$codigo, $nome, $ativo]
        );

        $created = Model::query("SELECT * FROM bases WHERE codigo = ? LIMIT 1", [$codigo])->fetch(PDO::FETCH_ASSOC);
        return $this->json(['message' => 'Base cadastrada com sucesso!', 'data' => $created], 201);
    }

    /**
     * Atualiza uma base existente.
     */
    public function put($id = null)
    {
        if (!$id)
        {
            return $this->error('ID da base não informado.', 400);
        }

        $data = $this->request->input();
        $codigo = strtoupper(trim((string) ($data['codigo'] ?? '')));
        $nome = trim((string) ($data['nome'] ?? ''));
        $ativo = isset($data['ativo']) ? (int) $data['ativo'] : 1;

        if ($codigo === '' || $nome === '')
        {
            return $this->error('Informe o código e o nome da base.', 422);
        }

        Model::query(
            "UPDATE bases SET codigo = ?, nome = ?, ativo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [$codigo, $nome, $ativo, (int) $id]
        );

        $updated = Model::query("SELECT * FROM bases WHERE id = ? LIMIT 1", [(int) $id])->fetch(PDO::FETCH_ASSOC);
        return $this->json(['message' => 'Base atualizada com sucesso!', 'data' => $updated]);
    }

    /**
     * Remove uma base (bloqueia se houver obras vinculadas).
     */
    public function delete($id = null)
    {
        if (!$id)
        {
            return $this->error('ID da base não informado.', 400);
        }

        $vinc = Model::query("SELECT COUNT(*) AS total FROM obras WHERE base_id = ?", [(int) $id])->fetch(PDO::FETCH_ASSOC);
        if ((int) ($vinc['total'] ?? 0) > 0)
        {
            return $this->error('Não é possível excluir uma base que possui obras vinculadas.', 409);
        }

        Model::query("DELETE FROM bases WHERE id = ?", [(int) $id]);
        return $this->json(['message' => 'Base removida com sucesso.']);
    }
}
