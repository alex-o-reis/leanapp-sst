<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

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
                "SELECT pa.*, v.data_vistoria, o.nome AS obra_nome, b.codigo AS base_codigo, t.nome AS tipo_nome,
                        vr.item_codigo_snapshot, vr.item_descricao_snapshot, vr.status AS item_status
                 FROM planos_acao pa
                 INNER JOIN vistorias v ON v.id = pa.vistoria_id
                 INNER JOIN vistoria_respostas vr ON vr.id = pa.resposta_id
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

        $sql = "SELECT pa.*,
                    v.data_vistoria,
                    v.base_id,
                    v.obra_id,
                    o.nome AS obra_nome,
                    b.codigo AS base_codigo,
                    t.nome AS tipo_nome,
                    vr.item_codigo_snapshot,
                    vr.item_descricao_snapshot,
                    vr.status AS item_status
                FROM planos_acao pa
                INNER JOIN vistorias v ON v.id = pa.vistoria_id
                INNER JOIN vistoria_respostas vr ON vr.id = pa.resposta_id
                LEFT JOIN obras o ON o.id = v.obra_id
                LEFT JOIN bases b ON b.id = v.base_id
                LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id";

        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= " ORDER BY CASE WHEN pa.status = 'Concluída' THEN 1 ELSE 0 END ASC, pa.prazo ASC, pa.id DESC";

        $rows = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);
        return $this->json($rows);
    }

    /**
     * Atualiza andamento, responsável, prazo, data de conclusão ou evidência de fechamento.
     */
    public function put($id = null)
    {
        if (!$id)
        {
            return $this->error('ID do plano de ação não informado.', 400);
        }

        $existing = Model::query("SELECT * FROM planos_acao WHERE id = ? LIMIT 1", [(int) $id])->fetch(PDO::FETCH_ASSOC);
        if (!$existing)
        {
            return $this->error('Plano de ação não encontrado.', 404);
        }

        $data = $this->request->input();
        Model::query(
            "UPDATE planos_acao
             SET assunto = ?, responsavel = ?, descricao_achado = ?, acao_corretiva = ?,
                 prazo = ?, data_conclusao = ?, status = ?, observacoes_fechamento = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?",
            [
                trim((string) ($data['assunto'] ?? $existing['assunto'])),
                trim((string) ($data['responsavel'] ?? $existing['responsavel'])),
                trim((string) ($data['descricao_achado'] ?? $existing['descricao_achado'])),
                trim((string) ($data['acao_corretiva'] ?? $existing['acao_corretiva'])),
                trim((string) ($data['prazo'] ?? ($existing['prazo'] ?? ''))) ?: null,
                trim((string) ($data['data_conclusao'] ?? ($existing['data_conclusao'] ?? ''))) ?: null,
                trim((string) ($data['status'] ?? $existing['status'])),
                trim((string) ($data['observacoes_fechamento'] ?? $existing['observacoes_fechamento'])),
                (int) $id
            ]
        );

        $updated = Model::query("SELECT * FROM planos_acao WHERE id = ? LIMIT 1", [(int) $id])->fetch(PDO::FETCH_ASSOC);
        return $this->json(['message' => 'Plano de ação atualizado com sucesso!', 'data' => $updated]);
    }
}
