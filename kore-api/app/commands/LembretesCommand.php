<?php

require_once __DIR__ . '/../helpers/SstLembretesHelper.php';

/**
 * Comando CLI para execução agendada (Task Scheduler / Cron) da automação de lembretes.
 * Uso: php kore-api/kore.php lembretes
 */
class LembretesCommand extends Command
{
    protected string $description = "Processa e envia lembretes por e-mail dos Planos de Ação próximos do prazo";

    public function handle(): void
    {
        $this->info("Processando regras de lembretes dos Planos de Ação...");
        $res = SstLembretesHelper::processar(false, null);
        $this->info(sprintf(
            "Data: %s | Elegíveis: %d | Enviados (SMTP): %d | Simulados: %d | Já enviados hoje: %d | Erros: %d",
            $res['data_referencia'],
            $res['total_elegiveis'],
            $res['enviados_smtp'],
            $res['simulados'],
            $res['pulados_duplicidade'],
            $res['erros']
        ));
    }
}
