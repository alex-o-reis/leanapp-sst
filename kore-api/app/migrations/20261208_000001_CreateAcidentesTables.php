<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Migration do módulo de Acidentes de Trabalho.
 * Cria as tabelas principais do registro completo (15 seções),
 * testemunhas, planos de ação (5W2H + verificação), participantes e anexos/fotos.
 */
class CreateAcidentesTables extends Migration
{
    public function up()
    {
        // 1. Registro principal de Acidentes / Incidentes
        Model::query("CREATE TABLE IF NOT EXISTS `acidentes` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `base_id` INT NOT NULL,
            `obra_id` INT NOT NULL,
            `criado_por` VARCHAR(150) NULL,
            `data_criacao` VARCHAR(30) NULL,
            `categoria_ocorrencia` VARCHAR(120) NOT NULL,
            `data_ocorrencia` VARCHAR(30) NOT NULL,
            `competencia` VARCHAR(7) NOT NULL,
            `turno_ocorrencia` VARCHAR(40) NULL,
            `local_exato` VARCHAR(220) NULL,
            `nome_acidentado` VARCHAR(180) NOT NULL,
            `cargo` VARCHAR(120) NULL,
            `idade` INT NULL,
            `empresa` VARCHAR(200) NULL,
            `tempo_empresa` VARCHAR(80) NULL,
            `tempo_funcao` VARCHAR(80) NULL,
            `horario_entrada` VARCHAR(20) NULL,
            `horario_saida` VARCHAR(20) NULL,
            `hora_extra` VARCHAR(10) DEFAULT 'Não',
            `total_horas_extras` VARCHAR(40) NULL,
            `reincidente` VARCHAR(10) DEFAULT 'Não',
            `fase_obra` VARCHAR(120) NULL,
            `tipo_acidente` VARCHAR(200) NULL,
            `parte_corpo` VARCHAR(160) NULL,
            `tipo_lesao` VARCHAR(160) NULL,
            `causa_acoes_empregado` VARCHAR(255) NULL,
            `causa_treinamento_procedimento` VARCHAR(255) NULL,
            `causa_equipamento` VARCHAR(255) NULL,
            `causa_condicoes_ambientais` VARCHAR(255) NULL,
            `descricao_acidente` TEXT NULL,
            `recomendacoes` TEXT NULL,
            `cat_aberta` VARCHAR(10) DEFAULT 'Não',
            `numero_cat` VARCHAR(60) NULL,
            `cid` VARCHAR(40) NULL,
            `afastamento` VARCHAR(10) DEFAULT 'Não',
            `dias_perdidos` INT DEFAULT 0,
            `dias_debitados` INT DEFAULT 0,
            `dias_transportados` INT DEFAULT 0,
            `investigador_nome` VARCHAR(150) NULL,
            `investigador_data` VARCHAR(20) NULL,
            `lider_imediato_nome` VARCHAR(150) NULL,
            `lider_imediato_data` VARCHAR(20) NULL,
            `responsavel_macro_nome` VARCHAR(150) NULL,
            `responsavel_macro_data` VARCHAR(20) NULL,
            `representante_cipa_nome` VARCHAR(150) NULL,
            `representante_cipa_data` VARCHAR(20) NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 2. Testemunhas da ocorrência (Seção 6)
        Model::query("CREATE TABLE IF NOT EXISTS `acidente_testemunhas` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `acidente_id` INT NOT NULL,
            `nome` VARCHAR(160) NOT NULL,
            `funcao` VARCHAR(120) NULL,
            `empresa` VARCHAR(200) NULL,
            `visto` VARCHAR(120) NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 3. Plano de Ação 5W2H e Verificação de Implantação (Seções 10 e 12)
        Model::query("CREATE TABLE IF NOT EXISTS `acidente_planos_acao` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `acidente_id` INT NOT NULL,
            `o_que` TEXT NOT NULL,
            `por_que` TEXT NULL,
            `como` TEXT NULL,
            `quando` VARCHAR(30) NULL,
            `onde` VARCHAR(220) NULL,
            `quem` TEXT NULL,
            `acao_concluida` VARCHAR(20) NULL,
            `acao_eficaz` VARCHAR(20) NULL,
            `quem_verificou` VARCHAR(160) NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 4. Participantes da investigação (Seção 14)
        Model::query("CREATE TABLE IF NOT EXISTS `acidente_participantes` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `acidente_id` INT NOT NULL,
            `participante` VARCHAR(160) NOT NULL,
            `data_participacao` VARCHAR(20) NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 5. Registro Fotográfico e Anexos (Seção 15)
        Model::query("CREATE TABLE IF NOT EXISTS `acidente_anexos` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `acidente_id` INT NOT NULL,
            `tipo` VARCHAR(20) DEFAULT 'foto',
            `arquivo_path` VARCHAR(255) NOT NULL,
            `nome_original` VARCHAR(200) NULL,
            `legenda` VARCHAR(255) NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
    }

    public function down()
    {
        Model::query("DROP TABLE IF EXISTS `acidente_anexos`;");
        Model::query("DROP TABLE IF EXISTS `acidente_participantes`;");
        Model::query("DROP TABLE IF EXISTS `acidente_planos_acao`;");
        Model::query("DROP TABLE IF EXISTS `acidente_testemunhas`;");
        Model::query("DROP TABLE IF EXISTS `acidentes`;");
    }
}
