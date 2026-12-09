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
        $this->seedAcidenteExemplo();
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

    /**
     * Popula um registro de exemplo oficial de Acidente (IGN - Lumy Brick) caso a tabela esteja vazia.
     */
    private function seedAcidenteExemplo(): void
    {
        try
        {
            $total = (int) Model::query("SELECT COUNT(*) FROM acidentes")->fetchColumn();
            if ($total > 0)
            {
                echo "  -> Acidentes ja populados ({$total} registros).\n";
                $this->seedHhtExemplo();
                $this->seedEfetivoExemplo();
                return;
            }

            $obra = Model::query(
                "SELECT o.id, o.base_id FROM obras o WHERE o.nome LIKE '%Lumy Brick%' LIMIT 1"
            )->fetch(PDO::FETCH_ASSOC);

            if (!$obra)
            {
                return;
            }

            Model::query(
                "INSERT INTO acidentes (
                    base_id, obra_id, criado_por, data_criacao, categoria_ocorrencia,
                    data_ocorrencia, competencia, turno_ocorrencia, local_exato,
                    nome_acidentado, cargo, idade, empresa, tempo_empresa, tempo_funcao,
                    horario_entrada, horario_saida, hora_extra, total_horas_extras,
                    reincidente, fase_obra, tipo_acidente, parte_corpo, tipo_lesao,
                    causa_acoes_empregado, causa_treinamento_procedimento, causa_equipamento, causa_condicoes_ambientais,
                    descricao_acidente, recomendacoes,
                    cat_aberta, numero_cat, cid, afastamento, dias_perdidos, dias_debitados, dias_transportados,
                    investigador_nome, investigador_data,
                    responsavel_macro_nome, responsavel_macro_data
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    (int) $obra['base_id'],
                    (int) $obra['id'],
                    'EVELYN BENTO',
                    '2026-12-02 16:01:59',
                    'Acidente Típico COM Afastamento',
                    '2026-12-01 16:30:10',
                    '2026-12',
                    'Tarde',
                    'Portão 2 de entrada de material',
                    'ESDRAS PAULO DE ALMEIDA BENTO BARBOSA',
                    'AJUDANTE',
                    31,
                    'LAUSANNE EMPREENDIMENTO IMOBILIÁRIO SPE LTDA',
                    '29 DIAS',
                    '29 DIAS',
                    '07:00',
                    '16:00',
                    'Não',
                    '',
                    'Não',
                    'Acabamento',
                    'Contato com Objeto Cortante',
                    'Perna',
                    'Corte Contuso',
                    'Negligência as Instruções',
                    'Outros',
                    'Falta do Uso de EPC',
                    'Desordem',
                    "O colaborador foi utilizar um equipamento sem a devida liberação para realizar o corte de uma barra de ferro, apoiada sobre um bloco. Durante a atividade, o próprio colaborador retirou a proteção de segurança da lixadeira. No momento da operação, o disco se rompeu, fazendo com que a lixadeira travasse e enroscasse na calça do trabalhador, atingindo sua perna esquerda.\n\nAo presenciar a ocorrência, o colaborador Luiz, que estava próximo ao local, desligou imediatamente o equipamento da tomada. Em seguida, Pedro prestou os primeiros atendimentos, utilizando um pano limpo sobre o ferimento para auxiliar na contenção do sangramento.\n\nApós uma avaliação inicial, sem identificação aparente de fratura, o colaborador foi orientado e encaminhado à sala da Segurança do Trabalho para a realização dos primeiros socorros. Na ocasião, o trabalhador recusou o encaminhamento hospitalar, sendo sua recusa registrada, e foi liberado para retornar à sua residência.\n\nPosteriormente, no dia 02/12/2026, o colaborador procurou atendimento hospitalar, encontrando-se em estado estável, com afastamento médico de 07 (sete) dias, conforme atestado apresentado.\n\nObservação: O acidente ocorreu durante a utilização de equipamento sem liberação e com a retirada indevida da proteção de segurança da lixadeira, caracterizando uma situação de descumprimento dos procedimentos de segurança estabelecidos.",
                    "1. Cumprimento dos procedimentos de segurança: Reforçar junto aos colaboradores a obrigatoriedade de utilizar somente equipamentos devidamente liberados e autorizados para a execução das atividades.\n2. Proibição da retirada de proteções: Orientar e conscientizar os trabalhadores quanto à proibição de retirar, modificar ou inutilizar os dispositivos de proteção dos equipamentos.\n3. Inspeção dos equipamentos: Estabelecer a obrigatoriedade de inspeção prévia das ferramentas e acessórios antes de sua utilização.\n4. Capacitação dos colaboradores: Realizar treinamento e DDS abordando os riscos envolvidos na utilização de lixadeiras.\n5. Autorização para execução das atividades: Reforçar que atividades de corte e desbaste somente poderão ser realizadas por colaboradores capacitados e autorizados.\n6. Utilização de EPIs: Reforçar a obrigatoriedade do uso dos EPIs adequados à atividade.\n7. Condições adequadas de trabalho: Garantir que as peças a serem cortadas estejam devidamente fixadas e apoiadas em suportes apropriados.\n8. Conscientização sobre a prevenção de acidentes: Interromper a operação diante de qualquer condição insegura.\n9. Acompanhamento do colaborador: Realizar o acompanhamento do retorno ao trabalho após o período de afastamento médico.",
                    'Não',
                    '',
                    '',
                    'Sim',
                    7,
                    0,
                    0,
                    'Evelyn Grazielle de Almeida Bento',
                    '2026-12-01',
                    'Bruna Dabus Soares Fonseca',
                    '2026-12-01'
                ]
            );

            $acidenteId = (int) Model::query("SELECT id FROM acidentes ORDER BY id DESC LIMIT 1")->fetchColumn();

            Model::query(
                "INSERT INTO acidente_testemunhas (acidente_id, nome, funcao, empresa, visto) VALUES (?, ?, ?, ?, ?)",
                [$acidenteId, 'PEDRO HENRIQUE DOS SANTOS SANTANA', 'PINTOR', 'LAUSANNE EMPREENDIMENTO IMOBILIÁRIO SPE LTDA', 'PINTOR']
            );

            Model::query(
                "INSERT INTO acidente_planos_acao (acidente_id, o_que, por_que, como, quando, onde, quem) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [
                    $acidenteId,
                    'Estruturação do processo de retirada de equipamentos no almoxarifado, com acompanhamento diário, inspeções da equipe técnica de segurança e encarregados, além da realização de DSS reforçando o tema.',
                    'Garantir que apenas equipamentos inspecionados, seguros e em perfeitas condições de uso sejam liberados para operação, prevenindo acidentes de trabalho, falhas operacionais e desvios de procedimento.',
                    'No Almoxarifado: Criar checklist obrigatório de liberação e bloqueio físico/sistêmico para equipamentos sem inspeção válida. Em Campo: Realizar rondas diárias pelos encarregados e técnicos de segurança. Conscientização: Inserir o tema na pauta fixa do DSS.',
                    '2026-12-11',
                    'No Almoxarifado (retirada/devolução) e nas frentes de serviço / áreas operacionais da empresa.',
                    'Liberação: Almoxarife / Controlador de materiais. Inspeção e suporte técnico: TST. Acompanhamento e DSS: Encarregados e Supervisores de área.'
                ]
            );

            Model::query(
                "INSERT INTO acidente_participantes (acidente_id, participante, data_participacao) VALUES (?, ?, ?)",
                [$acidenteId, 'Evelyn Grazielle de Almeida Bento', '2026-12-01']
            );

            echo "  -> Acidente exemplo criado (IGN - Lumy Brick).\n";
        }
        catch (Exception $e)
        {
            echo "  -> Aviso ao popular acidente exemplo: " . $e->getMessage() . "\n";
        }

        $this->seedHhtExemplo();
        $this->seedEfetivoExemplo();
    }

    /**
     * Popula efetivo mensal de referência (IGN - Lumy Brick) caso efetivo_mensal esteja vazia.
     */
    private function seedEfetivoExemplo(): void
    {
        try
        {
            $totalEf = (int) Model::query("SELECT COUNT(*) FROM efetivo_mensal")->fetchColumn();
            if ($totalEf > 0)
            {
                return;
            }

            $obra = Model::query(
                "SELECT o.id, o.base_id FROM obras o WHERE o.nome LIKE '%Lumy Brick%' LIMIT 1"
            )->fetch(PDO::FETCH_ASSOC);

            if (!$obra)
            {
                return;
            }

            for ($m = 1; $m <= 8; $m++)
            {
                $comp = sprintf('2026-%02d', $m);
                Model::query(
                    "INSERT INTO efetivo_mensal (base_id, obra_id, competencia, mo_propria, mo_terceiros, criado_por) VALUES (?, ?, ?, ?, ?, ?)",
                    [(int) $obra['base_id'], (int) $obra['id'], $comp, 16, 30, 'EVELYN BENTO']
                );
            }

            echo "  -> Efetivo mensal 2026 populado (IGN - Lumy Brick).\n";
        }
        catch (Exception $e)
        {
            echo "  -> Aviso ao popular efetivo: " . $e->getMessage() . "\n";
        }
    }

    /**
     * Popula HHT mensal de referência para 2026 (IGN - Lumy Brick) caso acidente_hht esteja vazia.
     */
    private function seedHhtExemplo(): void
    {
        try
        {
            $totalHht = (int) Model::query("SELECT COUNT(*) FROM acidente_hht")->fetchColumn();
            if ($totalHht > 0)
            {
                return;
            }

            $obra = Model::query(
                "SELECT o.id, o.base_id FROM obras o WHERE o.nome LIKE '%Lumy Brick%' LIMIT 1"
            )->fetch(PDO::FETCH_ASSOC);

            if (!$obra)
            {
                return;
            }

            for ($m = 2; $m <= 12; $m++)
            {
                $comp = sprintf('2026-%02d', $m);
                Model::query(
                    "INSERT INTO acidente_hht (ano, competencia, base_id, obra_id, hht_propria, hht_terceiros) VALUES (?, ?, ?, ?, ?, ?)",
                    [2026, $comp, (int) $obra['base_id'], (int) $obra['id'], 35000, 35422]
                );
            }

            echo "  -> HHT mensal 2026 populado (IGN - Lumy Brick).\n";
        }
        catch (Exception $e)
        {
            echo "  -> Aviso ao popular HHT: " . $e->getMessage() . "\n";
        }
    }
}
