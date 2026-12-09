<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/EfetivoMensalTrait.php';

class EfetivoMensal extends Model
{
    use EfetivoMensalTrait;

    protected static $table = 'efetivo_mensal';
    protected static $primary_key = 'id';
}
