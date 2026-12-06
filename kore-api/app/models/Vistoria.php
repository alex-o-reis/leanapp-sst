<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/VistoriaTrait.php';

class Vistoria extends Model
{
    use VistoriaTrait;

    protected static $table = 'vistorias';
    protected static $primary_key = 'id';
}
