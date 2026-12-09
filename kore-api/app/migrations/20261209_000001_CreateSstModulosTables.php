<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Migration dos módulos Efetivo e Incidentes do LeanApp SST.
 * Cria efetivo_mensal, incidentes e incidente_anexos compatíveis com SQLite e MySQL.
 */
class CreateSstModulosTables extends Migration
{
    public function up()
    {
        // 1. Cadastro mensal de Efetivo por Obra (Mão de obra própria e terceiros)
        Model::query("CREATE TABLE IF NOT EXISTS `efetivo_mensal` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `base_id` INT NOT NULL,
            `obra_id` INT NOT NULL,
            `competencia` VARCHAR(7) NOT NULL,
            `mo_propria` INT DEFAULT 0,
            `mo_terceiros` INT DEFAULT 0,
            `criado_por` VARCHAR(150) NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 2. Registro de Incidentes / Desvios de Campo (4 seções)
        Model::query("CREATE TABLE IF NOT EXISTS `incidentes` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `base_id` INT NOT NULL,
            `obra_id` INT NOT NULL,
            `criado_por` VARCHAR(150) NULL,
            `local_ocorrencia` VARCHAR(220) NOT NULL,
            `data_ocorrencia` VARCHAR(30) NOT NULL,
            `competencia` VARCHAR(7) NOT NULL,
            `fase_obra` VARCHAR(120) NOT NULL,
            `servico_executado` VARCHAR(255) NOT NULL,
            `descricao_ocorrencia` TEXT NULL,
            `testemunhas_entrevistadas` TEXT NULL,
            `provavel_causa` TEXT NULL,
            `medida_preventiva` TEXT NULL,
            `potencial_risco` TEXT NULL,
            `coord_gerente` VARCHAR(150) NULL,
            `mestre_obra` VARCHAR(150) NULL,
            `encarregado` VARCHAR(150) NULL,
            `representante_cipa` VARCHAR(150) NULL,
            `testemunha` VARCHAR(150) NULL,
            `tst_responsavel` VARCHAR(150) NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 3. Fotos do Local da Ocorrência (Incidentes)
        Model::query("CREATE TABLE IF NOT EXISTS `incidente_anexos` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `incidente_id` INT NOT NULL,
            `arquivo_path` VARCHAR(255) NOT NULL,
            `nome_original` VARCHAR(200) NULL,
            `legenda` VARCHAR(255) NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
    }

    public function down()
    {
        Model::query("DROP TABLE IF EXISTS `incidente_anexos`;");
        Model::query("DROP TABLE IF EXISTS `incidentes`;");
        Model::query("DROP TABLE IF EXISTS `efetivo_mensal`;");
    }
}
