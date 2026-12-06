<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/VistoriaRespostaTrait.php';

class VistoriaResposta extends Model
{
    use VistoriaRespostaTrait;

    protected static $table = 'vistoria_respostas';
    protected static $primary_key = 'id';
}
