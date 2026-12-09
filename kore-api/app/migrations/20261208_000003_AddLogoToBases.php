<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Adiciona coluna logo_path na tabela bases para identificação visual
 * personalizada nos relatórios e impressões PDF por empresa/base.
 */
class AddLogoToBases extends Migration
{
    public function up()
    {
        $hasLogo = true;
        try
        {
            Model::query("SELECT `logo_path` FROM `bases` LIMIT 1");
        }
        catch (Throwable $e)
        {
            $hasLogo = false;
        }

        if (!$hasLogo)
        {
            Model::query("ALTER TABLE `bases` ADD COLUMN `logo_path` VARCHAR(255) NULL;");
        }
    }

    public function down()
    {
        // SQLite legado não suporta DROP COLUMN de forma uniforme; mantendo seguro
    }
}
