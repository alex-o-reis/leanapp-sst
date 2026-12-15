<?php

require_once __DIR__ . '/../../kore/Migration.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Adiciona suporte a Peso do Grupo (peso_grupo) nos checklists de auditoria
 * e snapshot imutável (grupo_peso_snapshot) nas respostas das vistorias,
 * aplicando os pesos sugeridos da aba PESO GRUPO na Auditoria Padrão.
 */
class AddPesoGrupoToTiposERespostas extends Migration
{
    public function up()
    {
        $this->addColumnIfMissing('tipos_vistoria_grupos', 'peso_grupo', 'DECIMAL(10,2) NULL');
        $this->addColumnIfMissing('vistoria_respostas', 'grupo_peso_snapshot', 'DECIMAL(10,2) NULL');

        $jsonPath = __DIR__ . '/../data/auditoria_padrao.json';
        if (!file_exists($jsonPath))
        {
            return;
        }

        $secs = json_decode((string) file_get_contents($jsonPath), true);
        if (!is_array($secs))
        {
            return;
        }

        $mapPesos = [];
        foreach ($secs as $sec)
        {
            $nome = $this->normalizarNome((string) ($sec['title'] ?? ''));
            $peso = isset($sec['peso_grupo']) ? (float) $sec['peso_grupo'] : 0.0;
            if ($nome !== '' && $peso > 0)
            {
                $mapPesos[$nome] = $peso;
            }
        }

        if (empty($mapPesos))
        {
            return;
        }

        // Atualiza os grupos da Auditoria Padrão (e modelos derivados que ainda estejam sem peso_grupo)
        $tipos = Model::query(
            "SELECT id FROM tipos_vistoria WHERE codigo = 'auditoria_padrao' OR eh_padrao = 1"
        )->fetchAll(PDO::FETCH_ASSOC);

        foreach ($tipos as $t)
        {
            $tipoId = (int) $t['id'];
            $tRow = Model::query("SELECT codigo FROM tipos_vistoria WHERE id = ? LIMIT 1", [$tipoId])->fetch(PDO::FETCH_ASSOC);
            if (($tRow['codigo'] ?? '') !== 'auditoria_padrao')
            {
                continue;
            }

            $grupos = Model::query(
                "SELECT id, nome FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ?",
                [$tipoId]
            )->fetchAll(PDO::FETCH_ASSOC);

            foreach ($grupos as $g)
            {
                $k = $this->normalizarNome((string) ($g['nome'] ?? ''));
                if (isset($mapPesos[$k]))
                {
                    Model::query(
                        "UPDATE tipos_vistoria_grupos SET peso_grupo = ? WHERE id = ?",
                        [$mapPesos[$k], (int) $g['id']]
                    );
                }
            }
        }
    }

    public function down()
    {
        // SQLite legado não garante DROP COLUMN uniforme.
    }

    private function normalizarNome(string $s): string
    {
        $s = mb_strtoupper(trim($s), 'UTF-8');
        return (string) preg_replace('/\s+/', ' ', $s);
    }

    private function addColumnIfMissing(string $table, string $column, string $definition): void
    {
        $exists = true;
        try
        {
            Model::query("SELECT `{$column}` FROM `{$table}` LIMIT 1");
        }
        catch (Throwable $e)
        {
            $exists = false;
        }

        if (!$exists)
        {
            Model::query("ALTER TABLE `{$table}` ADD COLUMN `{$column}` {$definition};");
        }
    }
}
