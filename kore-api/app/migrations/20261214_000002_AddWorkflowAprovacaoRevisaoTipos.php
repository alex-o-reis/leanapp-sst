<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Adiciona controle de ciclo de vida nos Modelos de Auditoria:
 * - Modelos padrão (eh_padrao=1): somente duplicáveis/visualizáveis;
 * - Duplicados/novos (aprovado=0): editáveis, excluíveis e aprováveis;
 * - Aprovados (aprovado=1): bloqueados para edição/exclusão, geram revisões (versao_revisao).
 */
class AddWorkflowAprovacaoRevisaoTipos extends Migration
{
    public function up()
    {
        $this->addColumnIfMissing('tipos_vistoria', 'aprovado', 'TINYINT DEFAULT 0');
        $this->addColumnIfMissing('tipos_vistoria', 'aprovado_em', 'VARCHAR(30) NULL');
        $this->addColumnIfMissing('tipos_vistoria', 'origem_tipo_id', 'INT NULL');
        $this->addColumnIfMissing('tipos_vistoria', 'versao_revisao', 'INT DEFAULT 0');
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
