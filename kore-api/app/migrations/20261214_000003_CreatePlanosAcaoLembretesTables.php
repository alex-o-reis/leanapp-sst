<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Cria tabelas para automação de lembretes por e-mail de Planos de Ação
 * e configuração opcional de servidor SMTP do LeanApp SST.
 */
class CreatePlanosAcaoLembretesTables extends Migration
{
    public function up()
    {
        Model::query("
            CREATE TABLE IF NOT EXISTS planos_acao_lembretes_regras (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nome_destinatario VARCHAR(150) NULL,
                email VARCHAR(200) NOT NULL,
                obra_id INT NULL,
                dias_antecedencia INT NOT NULL DEFAULT 5,
                incluir_atrasados TINYINT DEFAULT 1,
                ativo TINYINT DEFAULT 1,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        ");

        Model::query("
            CREATE TABLE IF NOT EXISTS planos_acao_lembretes_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                regra_id INT NULL,
                plano_acao_id INT NOT NULL,
                email_destino VARCHAR(200) NOT NULL,
                data_referencia VARCHAR(10) NOT NULL,
                dias_restantes INT NOT NULL DEFAULT 0,
                assunto_email VARCHAR(255) NOT NULL,
                corpo_resumo TEXT NULL,
                modo_envio VARCHAR(30) DEFAULT 'simulado',
                erro_detalhe TEXT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        ");

        Model::query("
            CREATE TABLE IF NOT EXISTS sst_config_smtp (
                id INT AUTO_INCREMENT PRIMARY KEY,
                ativo TINYINT DEFAULT 0,
                smtp_host VARCHAR(180) NULL,
                smtp_port INT DEFAULT 587,
                smtp_seguranca VARCHAR(20) DEFAULT 'tls',
                smtp_usuario VARCHAR(180) NULL,
                smtp_senha VARCHAR(255) NULL,
                remetente_email VARCHAR(180) NULL,
                remetente_nome VARCHAR(150) DEFAULT 'LeanApp SST',
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        ");
    }

    public function down()
    {
        Model::query("DROP TABLE IF EXISTS planos_acao_lembretes_logs");
        Model::query("DROP TABLE IF EXISTS planos_acao_lembretes_regras");
        Model::query("DROP TABLE IF EXISTS sst_config_smtp");
    }
}
