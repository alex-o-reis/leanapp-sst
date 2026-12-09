<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/AcidenteAnexoTrait.php';

class AcidenteAnexo extends Model
{
    use AcidenteAnexoTrait;

    protected static $table = 'acidente_anexos';
    protected static $primary_key = 'id';
}
