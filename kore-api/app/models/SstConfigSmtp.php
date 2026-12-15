<?php

require_once __DIR__ . '/../../kore/Model.php';
require_once __DIR__ . '/../traits/SstConfigSmtpTrait.php';

class SstConfigSmtp extends Model
{
    use SstConfigSmtpTrait;

    protected static $table = 'sst_config_smtp';
    protected static $primary_key = 'id';
}
