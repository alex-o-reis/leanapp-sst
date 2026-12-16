<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/SstBtnIndiceTrait.php';

class SstBtnIndice extends Model
{
    use SstBtnIndiceTrait;

    protected static $table = 'sst_btn_indices';
    protected static $primary_key = 'id';
}
