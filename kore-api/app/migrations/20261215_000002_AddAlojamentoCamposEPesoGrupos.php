<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Adiciona campos específicos de Alojamento (empresa e endereço) nas vistorias
 * e define peso_grupo = 1 em todos os grupos do Check List Padrão de Alojamento.
 */
class AddAlojamentoCamposEPesoGrupos extends Migration
{
    public function up()
    {
        $this->addColumnIfMissing('vistorias', 'empresa_alojamento', 'VARCHAR(180) NULL');
        $this->addColumnIfMissing('vistorias', 'endereco_alojamento', 'VARCHAR(255) NULL');

        $tipos = Model::query(
            "SELECT id FROM tipos_vistoria WHERE codigo = 'alojamento_padrao'"
        )->fetchAll(PDO::FETCH_ASSOC);

        foreach ($tipos as $t)
        {
            Model::query(
                "UPDATE tipos_vistoria_grupos SET peso_grupo = 1 WHERE tipo_vistoria_id = ?",
                [(int) $t['id']]
            );
        }
    }

    public function down()
    {
        // SQLite legado não garante DROP COLUMN uniforme.
    }

    private function addColumnIfMissing(string $table, string $column, string $definition): void
    {
        $exists = true;
        try
        {
            Model::query("SELECT `{$column}` FROM `{$table}` LIMIT 1");
        }
        catch (Throwable $e)
        {
            $exists = false;
        }

        if (!$exists)
        {
            Model::query("ALTER TABLE `{$table}` ADD COLUMN `{$column}` {$definition};");
        }
    }
}
