<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Migration de melhorias de Auditoria, Obras e Planos de Ação:
 * - Separa efetivo_proprio e efetivo_terceiro em vistorias;
 * - Adiciona empresa em obras e planos_acao para agrupamento de reprovados;
 * - Cria tabela plano_acao_evidencias para exigência de evidência no fechamento.
 */
class AddAuditoriaEfetivoAndPlanoEvidencias extends Migration
{
    public function up()
    {
        $this->addColumnIfMissing('vistorias', 'efetivo_proprio', 'INT DEFAULT 0');
        $this->addColumnIfMissing('vistorias', 'efetivo_terceiro', 'INT DEFAULT 0');
        $this->addColumnIfMissing('obras', 'empresa', 'VARCHAR(180) NULL');
        $this->addColumnIfMissing('planos_acao', 'empresa', 'VARCHAR(180) NULL');

        Model::query("CREATE TABLE IF NOT EXISTS `plano_acao_evidencias` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `plano_acao_id` INT NOT NULL,
            `arquivo_path` VARCHAR(255) NOT NULL,
            `nome_original` VARCHAR(200) NULL,
            `legenda` VARCHAR(255) NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // Backfill seguro para vistorias já existentes sem efetivo separado:
        // assume inicialmente qtd_trabalhadores em efetivo_proprio quando ambos estão zerados.
        Model::query(
            "UPDATE vistorias
             SET efetivo_proprio = COALESCE(qtd_trabalhadores, 0)
             WHERE COALESCE(efetivo_proprio, 0) = 0
               AND COALESCE(efetivo_terceiro, 0) = 0
               AND COALESCE(qtd_trabalhadores, 0) > 0"
        );
    }

    public function down()
    {
        // SQLite não garante DROP COLUMN uniforme em versões antigas; mantendo seguro.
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
