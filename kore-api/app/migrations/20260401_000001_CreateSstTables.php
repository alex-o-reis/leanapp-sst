<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Migration principal do módulo LeanApp SST.
 * Cria todas as tabelas de Bases, Obras, Tipos de Vistoria dinâmicos,
 * Vistorias, Respostas com Snapshot, Fotos, Planos de Ação e NR-28.
 */
class CreateSstTables extends Migration
{
    public function up()
    {
        // 1. Bases operacionais (ex.: MC3, IGN)
        Model::query("CREATE TABLE IF NOT EXISTS `bases` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `codigo` VARCHAR(30) NOT NULL UNIQUE,
            `nome` VARCHAR(120) NOT NULL,
            `ativo` TINYINT DEFAULT 1,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 2. Obras vinculadas às bases
        Model::query("CREATE TABLE IF NOT EXISTS `obras` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `base_id` INT NOT NULL,
            `nome` VARCHAR(160) NOT NULL,
            `coordenador` VARCHAR(150) NULL,
            `gerente` VARCHAR(150) NULL,
            `meta_percentual` DECIMAL(5,2) DEFAULT 95.00,
            `ativo` TINYINT DEFAULT 1,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 3. Tipos de Vistoria (modelos dinâmicos configuráveis pelo usuário)
        Model::query("CREATE TABLE IF NOT EXISTS `tipos_vistoria` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `codigo` VARCHAR(60) NOT NULL UNIQUE,
            `nome` VARCHAR(160) NOT NULL,
            `descricao` TEXT NULL,
            `permite_nr28` TINYINT DEFAULT 1,
            `permite_plano_acao` TINYINT DEFAULT 1,
            `peso_parcial_fator` DECIMAL(4,2) DEFAULT 0.50,
            `ativo` TINYINT DEFAULT 1,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 4. Grupos/Seções pertencentes a um Tipo de Vistoria
        Model::query("CREATE TABLE IF NOT EXISTS `tipos_vistoria_grupos` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `tipo_vistoria_id` INT NOT NULL,
            `codigo` VARCHAR(30) NOT NULL,
            `nome` VARCHAR(220) NOT NULL,
            `ordem` INT DEFAULT 0,
            `ativo` TINYINT DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 5. Itens/Critérios pertencentes a um Grupo
        Model::query("CREATE TABLE IF NOT EXISTS `tipos_vistoria_itens` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `grupo_id` INT NOT NULL,
            `codigo` VARCHAR(40) NOT NULL,
            `descricao` TEXT NOT NULL,
            `peso` DECIMAL(4,2) DEFAULT 1.00,
            `norma_referencia` VARCHAR(120) NULL,
            `ordem` INT DEFAULT 0,
            `ativo` TINYINT DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 6. Vistorias lançadas em campo
        Model::query("CREATE TABLE IF NOT EXISTS `vistorias` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `tipo_vistoria_id` INT NOT NULL,
            `base_id` INT NOT NULL,
            `obra_id` INT NOT NULL,
            `data_vistoria` VARCHAR(20) NOT NULL,
            `competencia` VARCHAR(7) NOT NULL,
            `auditor` VARCHAR(150) NULL,
            `etapa_obra` VARCHAR(150) NULL,
            `frente_local` VARCHAR(180) NULL,
            `turno` VARCHAR(60) NULL,
            `qtd_trabalhadores` INT NULL,
            `situacao` VARCHAR(30) DEFAULT 'em_andamento',
            `nota_ponderada` DECIMAL(6,2) NULL,
            `total_itens` INT DEFAULT 0,
            `itens_respondidos` INT DEFAULT 0,
            `itens_conformes` INT DEFAULT 0,
            `itens_parciais` INT DEFAULT 0,
            `itens_nao_conformes` INT DEFAULT 0,
            `itens_reincidentes` INT DEFAULT 0,
            `observacoes_gerais` TEXT NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 7. Respostas por item da vistoria (com snapshot imutável do critério e peso)
        Model::query("CREATE TABLE IF NOT EXISTS `vistoria_respostas` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `vistoria_id` INT NOT NULL,
            `grupo_id` INT NULL,
            `item_id` INT NULL,
            `grupo_codigo_snapshot` VARCHAR(30) NULL,
            `grupo_nome_snapshot` VARCHAR(220) NULL,
            `item_codigo_snapshot` VARCHAR(40) NULL,
            `item_descricao_snapshot` TEXT NULL,
            `peso_snapshot` DECIMAL(4,2) DEFAULT 1.00,
            `status` VARCHAR(40) NOT NULL,
            `observacao` TEXT NULL,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 8. Fotos de evidência vinculadas a uma resposta
        Model::query("CREATE TABLE IF NOT EXISTS `vistoria_fotos` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `resposta_id` INT NOT NULL,
            `vistoria_id` INT NOT NULL,
            `arquivo_path` VARCHAR(255) NOT NULL,
            `legenda` VARCHAR(255) NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 9. Planos de Ação vinculados a respostas não conformes/reincidentes
        Model::query("CREATE TABLE IF NOT EXISTS `planos_acao` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `resposta_id` INT NOT NULL UNIQUE,
            `vistoria_id` INT NOT NULL,
            `assunto` VARCHAR(255) NULL,
            `responsavel` VARCHAR(150) NULL,
            `descricao_achado` TEXT NULL,
            `acao_corretiva` TEXT NULL,
            `prazo` VARCHAR(20) NULL,
            `data_conclusao` VARCHAR(20) NULL,
            `status` VARCHAR(40) DEFAULT 'Aberta',
            `observacoes_fechamento` TEXT NULL,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

        // 10. Enquadramento indicativo NR-28 vinculado a respostas não conformes/reincidentes
        Model::query("CREATE TABLE IF NOT EXISTS `enquadramentos_nr28` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `resposta_id` INT NOT NULL UNIQUE,
            `vistoria_id` INT NOT NULL,
            `norma` VARCHAR(80) NULL,
            `subitem_legal` VARCHAR(120) NULL,
            `codigo_infracao` VARCHAR(80) NULL,
            `tipo_sm` VARCHAR(10) NULL,
            `grau_i` VARCHAR(10) NULL,
            `total_empregados` INT NULL,
            `reincidencia_confirmada` TINYINT DEFAULT 0,
            `validador` VARCHAR(150) NULL,
            `data_validacao` VARCHAR(20) NULL,
            `fonte_tabela` VARCHAR(160) NULL,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
    }

    public function down()
    {
        Model::query("DROP TABLE IF EXISTS `enquadramentos_nr28`;");
        Model::query("DROP TABLE IF EXISTS `planos_acao`;");
        Model::query("DROP TABLE IF EXISTS `vistoria_fotos`;");
        Model::query("DROP TABLE IF EXISTS `vistoria_respostas`;");
        Model::query("DROP TABLE IF EXISTS `vistorias`;");
        Model::query("DROP TABLE IF EXISTS `tipos_vistoria_itens`;");
        Model::query("DROP TABLE IF EXISTS `tipos_vistoria_grupos`;");
        Model::query("DROP TABLE IF EXISTS `tipos_vistoria`;");
        Model::query("DROP TABLE IF EXISTS `obras`;");
        Model::query("DROP TABLE IF EXISTS `bases`;");
    }
}
