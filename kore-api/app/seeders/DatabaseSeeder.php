<?php

require_once __DIR__ . '/../../kore/Seeder.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * DatabaseSeeder — Popula usuário admin, Bases, Obras iniciais
 * e os 2 Tipos de Vistoria oficiais (Avaliação por critério + Vistoria de Alojamento).
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        date_default_timezone_set('America/Sao_Paulo');
        $this->seedAdmin();
        $this->seedBasesEObras();
        $this->seedTipoVistoria(
            'avaliacao_criterio',
            'Avaliação por critério',
            'Checklist completo de segurança da obra (71 grupos e 445 critérios). Fotos, observações e planos de ação ficam vinculados ao critério.',
            __DIR__ . '/../database/seeds/avaliacao_criterio.json'
        );
        $this->seedTipoVistoria(
            'vistoria_alojamento',
            'Vistoria de Alojamento',
            'Checklist dedicado para auditoria de alojamentos (12 grupos e 70 critérios conforme NR-24).',
            __DIR__ . '/../database/seeds/vistoria_alojamento.json'
        );
    }

    /**
     * Cria ou atualiza o usuário administrador padrão do Kore.
     */
    private function seedAdmin(): void
    {
        try
        {
            $username = 'admin';
            $email = 'admin@leanapp.local';
            $password = password_hash('admin123', PASSWORD_DEFAULT);
            $token = bin2hex(random_bytes(32));

            $stmt = Model::query("SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1", [$username, $email]);
            $existing = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$existing)
            {
                Model::query(
                    "INSERT INTO users (name, username, email, password, role, token) VALUES (?, ?, ?, ?, ?, ?)",
                    ['Administrador LeanApp SST', $username, $email, $password, 'admin', $token]
                );
                echo "  -> Usuario Admin criado: [admin / admin123]\n";
            }
            else
            {
                echo "  -> Usuario Admin ja existente.\n";
            }
        }
        catch (Exception $e)
        {
            echo "  -> Aviso ao criar admin: " . $e->getMessage() . "\n";
        }
    }

    /**
     * Popula as bases iniciais (MC3 e IGN) e as obras de referência.
     */
    private function seedBasesEObras(): void
    {
        $bases = [
            ['codigo' => 'MC3', 'nome' => 'Base MC3'],
            ['codigo' => 'IGN', 'nome' => 'Base IGN']
        ];

        $baseIds = [];
        foreach ($bases as $b)
        {
            $stmt = Model::query("SELECT id FROM bases WHERE codigo = ? LIMIT 1", [$b['codigo']]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($row)
            {
                $baseIds[$b['codigo']] = (int) $row['id'];
            }
            else
            {
                Model::query("INSERT INTO bases (codigo, nome, ativo) VALUES (?, ?, 1)", [$b['codigo'], $b['nome']]);
                $stmt2 = Model::query("SELECT id FROM bases WHERE codigo = ? LIMIT 1", [$b['codigo']]);
                $baseIds[$b['codigo']] = (int) $stmt2->fetch(PDO::FETCH_ASSOC)['id'];
                echo "  -> Base criada: {$b['codigo']}\n";
            }
        }

        $obras = [
            ['base' => 'MC3', 'nome' => 'Morada do Sol', 'coordenador' => 'Carlos Alexandre Azevedo Genovez', 'gerente' => 'Gerente Morada do Sol'],
            ['base' => 'MC3', 'nome' => 'Parque Pontal', 'coordenador' => 'Carlos Alexandre Azevedo Genovez', 'gerente' => 'Gerente Parque Pontal'],
            ['base' => 'MC3', 'nome' => 'Unik Imigrantes', 'coordenador' => 'Carlos Alexandre Azevedo Genovez', 'gerente' => 'Gerente Unik Imigrantes'],
            ['base' => 'IGN', 'nome' => 'Lumy Brick', 'coordenador' => 'Coordenação IGN', 'gerente' => 'Gerente Lumy Brick']
        ];

        foreach ($obras as $o)
        {
            $baseId = $baseIds[$o['base']];
            $stmt = Model::query("SELECT id FROM obras WHERE base_id = ? AND nome = ? LIMIT 1", [$baseId, $o['nome']]);
            if (!$stmt->fetch(PDO::FETCH_ASSOC))
            {
                Model::query(
                    "INSERT INTO obras (base_id, nome, coordenador, gerente, meta_percentual, ativo) VALUES (?, ?, ?, ?, 95.00, 1)",
                    [$baseId, $o['nome'], $o['coordenador'], $o['gerente']]
                );
                echo "  -> Obra criada: {$o['nome']} ({$o['base']})\n";
            }
        }
    }

    /**
     * Popula um Tipo de Vistoria completo (grupos e itens) a partir de um JSON oficial.
     */
    private function seedTipoVistoria(string $codigo, string $nome, string $descricao, string $jsonPath): void
    {
        if (!file_exists($jsonPath))
        {
            echo "  -> Arquivo de seed nao encontrado: {$jsonPath}\n";
            return;
        }

        $stmt = Model::query("SELECT id FROM tipos_vistoria WHERE codigo = ? LIMIT 1", [$codigo]);
        $existing = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($existing)
        {
            echo "  -> Tipo de Vistoria '{$nome}' ja cadastrado (ignorando duplicacao).\n";
            return;
        }

        $sections = json_decode(file_get_contents($jsonPath), true);
        if (!is_array($sections))
        {
            echo "  -> JSON invalido em {$jsonPath}\n";
            return;
        }

        Model::query(
            "INSERT INTO tipos_vistoria (codigo, nome, descricao, permite_nr28, permite_plano_acao, peso_parcial_fator, ativo) VALUES (?, ?, ?, 1, 1, 0.50, 1)",
            [$codigo, $nome, $descricao]
        );
        $tipoId = (int) Model::query("SELECT id FROM tipos_vistoria WHERE codigo = ? LIMIT 1", [$codigo])->fetch(PDO::FETCH_ASSOC)['id'];

        $totalGrupos = 0;
        $totalItens = 0;
        foreach ($sections as $gIdx => $sec)
        {
            $gCodigo = (string) ($sec['id'] ?? sprintf('%02d', $gIdx + 1));
            $gNome = (string) ($sec['title'] ?? 'Grupo ' . ($gIdx + 1));

            Model::query(
                "INSERT INTO tipos_vistoria_grupos (tipo_vistoria_id, codigo, nome, ordem, ativo) VALUES (?, ?, ?, ?, 1)",
                [$tipoId, $gCodigo, $gNome, $gIdx + 1]
            );
            $grupoId = (int) Model::query(
                "SELECT id FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? AND codigo = ? ORDER BY id DESC LIMIT 1",
                [$tipoId, $gCodigo]
            )->fetch(PDO::FETCH_ASSOC)['id'];
            $totalGrupos++;

            $items = $sec['items'] ?? [];
            foreach ($items as $iIdx => $it)
            {
                $iCodigo = (string) ($it['id'] ?? ($gCodigo . '-' . sprintf('%03d', $iIdx + 1)));
                $iTexto = (string) ($it['text'] ?? '');
                $iPeso = (float) ($it['weight'] ?? 1);

                Model::query(
                    "INSERT INTO tipos_vistoria_itens (grupo_id, codigo, descricao, peso, ordem, ativo) VALUES (?, ?, ?, ?, ?, 1)",
                    [$grupoId, $iCodigo, $iTexto, $iPeso, $iIdx + 1]
                );
                $totalItens++;
            }
        }

        echo "  -> Tipo de Vistoria '{$nome}' populado: {$totalGrupos} grupos, {$totalItens} itens.\n";
    }
}
