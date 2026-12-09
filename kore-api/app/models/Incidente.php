<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/IncidenteTrait.php';

class Incidente extends Model
{
    use IncidenteTrait;

    protected static $table = 'incidentes';
    protected static $primary_key = 'id';
}
