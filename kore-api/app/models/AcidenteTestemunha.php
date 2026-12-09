<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/AcidenteTestemunhaTrait.php';

class AcidenteTestemunha extends Model
{
    use AcidenteTestemunhaTrait;

    protected static $table = 'acidente_testemunhas';
    protected static $primary_key = 'id';
}
