<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/IncidenteAnexoTrait.php';

class IncidenteAnexo extends Model
{
    use IncidenteAnexoTrait;

    protected static $table = 'incidente_anexos';
    protected static $primary_key = 'id';
}
