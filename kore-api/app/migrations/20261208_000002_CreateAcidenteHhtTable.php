<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Migration complementar para Horas-Homem Trabalhadas (HHT) e vínculo de mão de obra
 * necessários ao cálculo das Taxas de Frequência e Gravidade no Dashboard de Acidentes.
 */
class CreateAcidenteHhtTable extends Migration
{
    public function up()
    {
        Model::query("CREATE TABLE IF NOT EXISTS `acidente_hht` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `ano` INT NOT NULL,
            `competencia` VARCHAR(7) NOT NULL,
            `base_id` INT NULL,
            `obra_id` INT NULL,
            `hht_propria` INT DEFAULT 0,
            `hht_terceiros` INT DEFAULT 0,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
    }

    public function down()
    {
        Model::query("DROP TABLE IF EXISTS `acidente_hht`;");
    }
}
