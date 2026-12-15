<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/PlanosAcaoLembretesLogTrait.php';

class PlanosAcaoLembretesLog extends Model
{
    use PlanosAcaoLembretesLogTrait;

    protected static $table = 'planos_acao_lembretes_logs';
    protected static $primary_key = 'id';
}
