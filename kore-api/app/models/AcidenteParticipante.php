<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/AcidenteParticipanteTrait.php';

class AcidenteParticipante extends Model
{
    use AcidenteParticipanteTrait;

    protected static $table = 'acidente_participantes';
    protected static $primary_key = 'id';
}
