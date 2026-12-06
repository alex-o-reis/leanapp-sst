<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/TiposVistoriaItenTrait.php';

class TiposVistoriaIten extends Model
{
    use TiposVistoriaItenTrait;

    protected static $table = 'tipos_vistoria_itens';
    protected static $primary_key = 'id';
}
