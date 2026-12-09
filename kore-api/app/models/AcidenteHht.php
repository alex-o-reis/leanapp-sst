<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/AcidenteHhtTrait.php';

class AcidenteHht extends Model
{
    use AcidenteHhtTrait;

    protected static $table = 'acidente_hht';
    protected static $primary_key = 'id';
}
