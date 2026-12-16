<?php
/**
 * Script agendado mensal para atualização automática do BTN (Bônus do Tesouro Nacional)
 * via Taxa Referencial (BCB SGS 7811).
 *
 * Agendamento sugerido (dia 1 de cada mês às 06:00):
 *   Linux Cron:  0 6 1 * * php /caminho/kore-api/cron_atualizar_btn.php
 *   Windows:     schtasks /Create /SC MONTHLY /D 1 /TN "LeanAppSST_AtualizarBTN" /TR "php c:\Projetos\leanapp\leanapp-sst\kore-api\cron_atualizar_btn.php" /ST 06:00
 */

date_default_timezone_set('America/Sao_Paulo');
if (file_exists(__DIR__ . '/app/config/database.php'))
{
    require_once __DIR__ . '/app/config/database.php';
}
require_once __DIR__ . '/kore/Kore.php';
require_once __DIR__ . '/app/helpers/BtnUpdaterHelper.php';

$resultado = BtnUpdaterHelper::sincronizarComBancoCentral(true);
echo json_encode($resultado, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . PHP_EOL;
