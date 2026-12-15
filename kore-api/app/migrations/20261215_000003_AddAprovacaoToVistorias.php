<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Adiciona controle de aprovação final na tabela vistorias:
 * - aprovada = 1 somente quando todos os planos de ação vinculados estiverem Concluídos;
 * - aprovada = 1 bloqueia edições na auditoria (permitindo apenas visualizar, imprimir ou excluir).
 */
class AddAprovacaoToVistorias extends Migration
{
    public function up()
    {
        $this->addColumnIfMissing('vistorias', 'aprovada', 'TINYINT DEFAULT 0');
        $this->addColumnIfMissing('vistorias', 'aprovada_em', 'VARCHAR(30) NULL');
    }

    public function down()
    {
        // SQLite legado não garante DROP COLUMN uniforme; mantendo seguro.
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
