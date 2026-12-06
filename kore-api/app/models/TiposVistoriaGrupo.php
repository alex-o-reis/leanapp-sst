<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/TiposVistoriaGrupoTrait.php';

class TiposVistoriaGrupo extends Model
{
    use TiposVistoriaGrupoTrait;

    protected static $table = 'tipos_vistoria_grupos';
    protected static $primary_key = 'id';
}
