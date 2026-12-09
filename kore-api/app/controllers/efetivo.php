<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST de Cadastro de Efetivo Mensal por Obra.
 * Consolida último período, mão de obra própria e terceiros por obra,
 * e permite editar a série mensal completa de cada obra.
 */
class Efetivo extends Controller
{
    /**
     * GET /efetivo ou GET /efetivo/{obraId}
     */
    public function get($obraId = null)
    {
        if ($obraId)
        {
            return $this->getDetalheObra((int) $obraId);
        }

        $baseId = $this->request->get('base_id');
        $filterObraId = $this->request->get('obra_id');

        $where = ['o.ativo = 1'];
        $params = [];

        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'o.base_id = ?';
            $params[] = (int) $baseId;
        }
        if ($filterObraId !== null && $filterObraId !== '')
        {
            $where[] = 'o.id = ?';
            $params[] = (int) $filterObraId;
        }

        $obras = Model::query(
            "SELECT o.id AS obra_id, o.base_id, o.nome AS obra_nome, b.codigo AS base_codigo, b.nome AS base_nome
             FROM obras o
             LEFT JOIN bases b ON b.id = o.base_id
             WHERE " . implode(' AND ', $where) . "
             ORDER BY b.codigo ASC, o.nome ASC",
            $params
        )->fetchAll(PDO::FETCH_ASSOC);

        $registros = Model::query(
            "SELECT * FROM efetivo_mensal ORDER BY obra_id ASC, competencia DESC, id DESC"
        )->fetchAll(PDO::FETCH_ASSOC);

        $porObra = [];
        foreach ($registros as $r)
        {
            $oid = (int) $r['obra_id'];
            if (!isset($porObra[$oid]))
            {
                $porObra[$oid] = [
                    'ult_periodo' => $r['competencia'],
                    'mo_propria' => (int) ($r['mo_propria'] ?? 0),
                    'mo_terceiros' => (int) ($r['mo_terceiros'] ?? 0),
                    'criado_por' => $r['criado_por'] ?? '',
                    'updated_at' => $r['updated_at'] ?? '',
                    'total_meses' => 0
                ];
            }
            $porObra[$oid]['total_meses']++;
        }

        $resultado = [];
        foreach ($obras as $o)
        {
            $oid = (int) $o['obra_id'];
            $info = $porObra[$oid] ?? null;
            $resultado[] = [
                'obra_id' => $oid,
                'base_id' => (int) $o['base_id'],
                'base_codigo' => $o['base_codigo'],
                'base_nome' => $o['base_nome'],
                'obra_nome' => $o['obra_nome'],
                'ult_periodo' => $info ? $info['ult_periodo'] : '',
                'mo_propria' => $info ? $info['mo_propria'] : 0,
                'mo_terceiros' => $info ? $info['mo_terceiros'] : 0,
                'total_meses' => $info ? $info['total_meses'] : 0,
                'criado_por' => $info ? $info['criado_por'] : '',
                'updated_at' => $info ? $info['updated_at'] : ''
            ];
        }

        return $this->json($resultado);
    }

    /**
     * POST /efetivo ou PUT /efetivo/{obraId}
     * Salva a grade mensal de efetivo (próprio + terceiros) de uma obra.
     */
    public function post()
    {
        return $this->salvarGrade();
    }

    public function put($obraId = null)
    {
        return $this->salvarGrade($obraId ? (int) $obraId : null);
    }

    /**
     * DELETE /efetivo/{obraId}
     * Remove todos os lançamentos de efetivo de uma obra.
     */
    public function delete($obraId = null)
    {
        if (!$obraId)
        {
            return $this->error('ID da obra não informado.', 400);
        }

        Model::query("DELETE FROM efetivo_mensal WHERE obra_id = ?", [(int) $obraId]);
        return $this->json(['message' => 'Lançamentos de efetivo removidos com sucesso.']);
    }

    private function getDetalheObra(int $obraId)
    {
        $obra = Model::query(
            "SELECT o.*, b.codigo AS base_codigo, b.nome AS base_nome, b.logo_path AS base_logo_path
             FROM obras o
             LEFT JOIN bases b ON b.id = o.base_id
             WHERE o.id = ? LIMIT 1",
            [$obraId]
        )->fetch(PDO::FETCH_ASSOC);

        if (!$obra)
        {
            return $this->error('Obra não encontrada.', 404);
        }

        $meses = Model::query(
            "SELECT * FROM efetivo_mensal WHERE obra_id = ? ORDER BY competencia ASC, id ASC",
            [$obraId]
        )->fetchAll(PDO::FETCH_ASSOC);

        return $this->json([
            'obra' => $obra,
            'meses' => $meses
        ]);
    }

    private function salvarGrade(?int $obraIdParam = null)
    {
        date_default_timezone_set('America/Sao_Paulo');
        $data = $this->request->input();
        $obraId = $obraIdParam ?: (int) ($data['obra_id'] ?? 0);
        $criadoPor = trim((string) ($data['criado_por'] ?? ''));
        $meses = $data['meses'] ?? [];

        if ($obraId <= 0)
        {
            return $this->error('Selecione a obra.', 422);
        }

        $obra = Model::query("SELECT id, base_id FROM obras WHERE id = ? LIMIT 1", [$obraId])->fetch(PDO::FETCH_ASSOC);
        if (!$obra)
        {
            return $this->error('Obra não encontrada.', 404);
        }

        if (!is_array($meses))
        {
            return $this->error('Lista de períodos inválida.', 422);
        }

        Model::query("DELETE FROM efetivo_mensal WHERE obra_id = ?", [$obraId]);

        $baseId = (int) $obra['base_id'];
        foreach ($meses as $m)
        {
            $comp = trim((string) ($m['competencia'] ?? ''));
            if ($comp === '')
            {
                continue;
            }
            $propria = max(0, (int) ($m['mo_propria'] ?? 0));
            $terceiros = max(0, (int) ($m['mo_terceiros'] ?? 0));

            Model::query(
                "INSERT INTO efetivo_mensal (base_id, obra_id, competencia, mo_propria, mo_terceiros, criado_por) VALUES (?, ?, ?, ?, ?, ?)",
                [$baseId, $obraId, substr($comp, 0, 7), $propria, $terceiros, $criadoPor]
            );
        }

        return $this->json([
            'message' => 'Efetivo atualizado com sucesso!',
            'data' => $this->montarDetalheData($obraId)
        ]);
    }

    private function montarDetalheData(int $obraId): array
    {
        return Model::query(
            "SELECT * FROM efetivo_mensal WHERE obra_id = ? ORDER BY competencia ASC",
            [$obraId]
        )->fetchAll(PDO::FETCH_ASSOC);
    }
}
