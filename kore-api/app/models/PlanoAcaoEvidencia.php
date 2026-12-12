<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/PlanoAcaoEvidenciaTrait.php';

class PlanoAcaoEvidencia extends Model
{
    use PlanoAcaoEvidenciaTrait;

    protected static $table = 'plano_acao_evidencias';
    protected static $primary_key = 'id';
}
