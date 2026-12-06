<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/VistoriaFotoTrait.php';

class VistoriaFoto extends Model
{
    use VistoriaFotoTrait;

    protected static $table = 'vistoria_fotos';
    protected static $primary_key = 'id';
}
