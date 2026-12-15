<?php

/**
 * Auto-generated Trait for table `planos_acao_lembretes_logs` by Kore ModelGenerator.
 * DO NOT EDIT MANUALLY.
 */
trait PlanosAcaoLembretesLogTrait
{
    public $ID;
    public $REGRA_ID;
    public $PLANO_ACAO_ID;
    public $EMAIL_DESTINO;
    public $DATA_REFERENCIA;
    public $DIAS_RESTANTES = 0;
    public $ASSUNTO_EMAIL;
    public $CORPO_RESUMO;
    public $MODO_ENVIO = 'simulado';
    public $ERRO_DETALHE;
    public $CREATED_AT;
}
