<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/TiposVistoriaTrait.php';

class TiposVistoria extends Model
{
    use TiposVistoriaTrait;

    protected static $table = 'tipos_vistoria';
    protected static $primary_key = 'id';
}
