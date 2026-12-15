<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Adiciona coluna eh_padrao em tipos_vistoria e garante os 2 checklists padrão
 * ("Auditoria Padrão" e "Check List Padrão de Alojamento") disponíveis para duplicação.
 */
class AddPadraoToTiposVistoria extends Migration
{
    public function up()
    {
        $hasCol = true;
        try
        {
            Model::query("SELECT `eh_padrao` FROM `tipos_vistoria` LIMIT 1");
        }
        catch (Throwable $e)
        {
            $hasCol = false;
        }

        if (!$hasCol)
        {
            Model::query("ALTER TABLE `tipos_vistoria` ADD COLUMN `eh_padrao` TINYINT DEFAULT 0;");
        }

        // Remove rascunho antigo de importação parcial caso não tenha vistorias vinculadas
        $oldTmp = Model::query("SELECT id FROM tipos_vistoria WHERE codigo = 'check_list_relat_orios' LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        if ($oldTmp)
        {
            $uso = Model::query("SELECT COUNT(*) AS total FROM vistorias WHERE tipo_vistoria_id = ?", [(int) $oldTmp['id']])->fetch(PDO::FETCH_ASSOC);
            if ((int) ($uso['total'] ?? 0) === 0)
            {
                Model::query("DELETE FROM tipos_vistoria_itens WHERE grupo_id IN (SELECT id FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ?)", [(int) $oldTmp['id']]);
                Model::query("DELETE FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ?", [(int) $oldTmp['id']]);
                Model::query("DELETE FROM tipos_vistoria WHERE id = ?", [(int) $oldTmp['id']]);
            }
        }

        $this->garantirModeloPadrao(
            'auditoria_padrao',
            'Auditoria Padrão',
            'Checklist padrão completo de segurança da obra (93 grupos e 742 critérios). Duplique para criar sua auditoria personalizada.',
            __DIR__ . '/../data/auditoria_padrao.json'
        );

        $this->garantirModeloPadrao(
            'alojamento_padrao',
            'Check List Padrão de Alojamento',
            'Checklist padrão dedicado para auditoria de alojamentos (12 grupos e 133 critérios). Duplique para criar sua auditoria personalizada.',
            __DIR__ . '/../data/alojamento_padrao.json'
        );
    }

    public function down()
    {
        // SQLite não garante DROP COLUMN uniforme em versões antigas; mantendo seguro.
    }

    private function garantirModeloPadrao(string $codigo, string $nome, string $descricao, string $jsonPath): void
    {
        $ex = Model::query("SELECT id FROM tipos_vistoria WHERE codigo = ? LIMIT 1", [$codigo])->fetch(PDO::FETCH_ASSOC);
        if ($ex)
        {
            Model::query("UPDATE tipos_vistoria SET eh_padrao = 1, ativo = 1 WHERE id = ?", [(int) $ex['id']]);
            return;
        }

        if (!file_exists($jsonPath))
        {
            return;
        }

        $sections = json_decode(file_get_contents($jsonPath), true);
        if (!is_array($sections) || empty($sections))
        {
            return;
        }

        Model::query(
            "INSERT INTO tipos_vistoria (codigo, nome, descricao, permite_nr28, permite_plano_acao, peso_parcial_fator, eh_padrao, ativo)
             VALUES (?, ?, ?, 1, 1, 0.50, 1, 1)",
            [$codigo, $nome, $descricao]
        );
        $tipoId = (int) Model::query("SELECT id FROM tipos_vistoria WHERE codigo = ? LIMIT 1", [$codigo])->fetch(PDO::FETCH_ASSOC)['id'];

        foreach ($sections as $gIdx => $sec)
        {
            $gCod = trim((string) ($sec['id'] ?? sprintf('%02d', $gIdx + 1)));
            $gNom = trim((string) ($sec['title'] ?? ('Grupo ' . ($gIdx + 1))));

            Model::query(
                "INSERT INTO tipos_vistoria_grupos (tipo_vistoria_id, codigo, nome, ordem, ativo) VALUES (?, ?, ?, ?, 1)",
                [$tipoId, $gCod, $gNom, $gIdx + 1]
            );
            $gid = (int) Model::query("SELECT id FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? ORDER BY id DESC LIMIT 1", [$tipoId])->fetch(PDO::FETCH_ASSOC)['id'];

            foreach (($sec['items'] ?? []) as $iIdx => $it)
            {
                $iCod = trim((string) ($it['id'] ?? ($gCod . '-' . sprintf('%02d', $iIdx + 1))));
                $iDesc = trim((string) ($it['text'] ?? ''));
                $peso = (float) ($it['weight'] ?? 1);
                if ($iDesc === '')
                {
                    continue;
                }
                Model::query(
                    "INSERT INTO tipos_vistoria_itens (grupo_id, codigo, descricao, peso, ordem, ativo) VALUES (?, ?, ?, ?, ?, 1)",
                    [$gid, $iCod, $iDesc, $peso > 0 ? $peso : 1.00, $iIdx + 1]
                );
            }
        }
    }
}
