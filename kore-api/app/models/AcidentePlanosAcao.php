<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/AcidentePlanosAcaoTrait.php';

class AcidentePlanosAcao extends Model
{
    use AcidentePlanosAcaoTrait;

    protected static $table = 'acidente_planos_acao';
    protected static $primary_key = 'id';
}
