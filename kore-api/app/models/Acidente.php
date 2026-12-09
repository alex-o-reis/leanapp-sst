<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/AcidenteTrait.php';

class Acidente extends Model
{
    use AcidenteTrait;

    protected static $table = 'acidentes';
    protected static $primary_key = 'id';
}
