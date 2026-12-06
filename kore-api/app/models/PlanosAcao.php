<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/PlanosAcaoTrait.php';

class PlanosAcao extends Model
{
    use PlanosAcaoTrait;

    protected static $table = 'planos_acao';
    protected static $primary_key = 'id';
}
