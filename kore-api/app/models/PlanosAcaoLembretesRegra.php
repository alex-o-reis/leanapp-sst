<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/PlanosAcaoLembretesRegraTrait.php';

class PlanosAcaoLembretesRegra extends Model
{
    use PlanosAcaoLembretesRegraTrait;

    protected static $table = 'planos_acao_lembretes_regras';
    protected static $primary_key = 'id';
}
