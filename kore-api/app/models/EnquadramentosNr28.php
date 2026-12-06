<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/EnquadramentosNr28Trait.php';

class EnquadramentosNr28 extends Model
{
    use EnquadramentosNr28Trait;

    protected static $table = 'enquadramentos_nr28';
    protected static $primary_key = 'id';
}
