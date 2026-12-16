<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Cria tabela mensal do índice BTN (Bônus do Tesouro Nacional atualizado mensalmente pela TR)
 * utilizado no cálculo de multas da NR-28 (Anexo I) e semeia a série oficial 2025-2026.
 */
class CreateBtnIndicesTable extends Migration
{
    public function up()
    {
        Model::query("
            CREATE TABLE IF NOT EXISTS sst_btn_indices (
                id INT AUTO_INCREMENT PRIMARY KEY,
                competencia VARCHAR(7) NOT NULL UNIQUE,
                valor_btn DECIMAL(10,4) NOT NULL,
                tr_percent DECIMAL(8,4) DEFAULT 0,
                fonte VARCHAR(140) NULL,
                manual TINYINT DEFAULT 0,
                atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        ");

        $seed = [
            ['2025-01', 1.8229, 0.0000, 'Tabela Oficial BTN-TR'],
            ['2025-02', 1.8253, 0.1317, 'Tabela Oficial BTN-TR'],
            ['2025-03', 1.8273, 0.1096, 'Tabela Oficial BTN-TR'],
            ['2025-04', 1.8304, 0.1696, 'Tabela Oficial BTN-TR'],
            ['2025-05', 1.8335, 0.1694, 'Tabela Oficial BTN-TR'],
            ['2025-06', 1.8366, 0.1691, 'Tabela Oficial BTN-TR'],
            ['2025-07', 1.8398, 0.1742, 'Tabela Oficial BTN-TR'],
            ['2025-08', 1.8430, 0.1739, 'Tabela Oficial BTN-TR'],
            ['2025-09', 1.8460, 0.1628, 'Tabela Oficial BTN-TR'],
            ['2025-10', 1.8490, 0.1625, 'Tabela Oficial BTN-TR'],
            ['2025-11', 1.8520, 0.1622, 'Tabela Oficial BTN-TR'],
            ['2025-12', 1.8556, 0.1944, 'Tabela Oficial BTN-TR'],
            ['2026-01', 1.8588, 0.1718, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-02', 1.8610, 0.1207, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-03', 1.8642, 0.1735, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-04', 1.8673, 0.1679, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-05', 1.8704, 0.1687, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-06', 1.8736, 0.1709, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-07', 1.8768, 0.1729, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-08', 1.8800, 0.1693, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-09', 1.8832, 0.1690, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-10', 1.8862, 0.1616, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-11', 1.8885, 0.1196, 'Tabela Oficial BTN-TR / BCB SGS 7811'],
            ['2026-12', 1.8917, 0.1705, 'Tabela Oficial BTN-TR / BCB SGS 7811']
        ];

        foreach ($seed as $item)
        {
            $exists = Model::query(
                "SELECT id FROM sst_btn_indices WHERE competencia = ? LIMIT 1",
                [$item[0]]
            )->fetch(PDO::FETCH_ASSOC);

            if (!$exists)
            {
                Model::query(
                    "INSERT INTO sst_btn_indices (competencia, valor_btn, tr_percent, fonte, manual)
                     VALUES (?, ?, ?, ?, 0)",
                    [$item[0], $item[1], $item[2], $item[3]]
                );
            }
        }
    }

    public function down()
    {
        Model::query("DROP TABLE IF EXISTS sst_btn_indices");
    }
}
