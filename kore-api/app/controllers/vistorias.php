<?php

require_once __DIR__ . '/../../kore/Controller.php';
require_once __DIR__ . '/../../kore/Model.php';

/**
 * Controller REST de Vistorias em Campo.
 * Suporta listagem filtrada, criação, auto-save por item com snapshot imutável,
 * recálculo automático de nota ponderada, upload de fotos, Plano de Ação e NR-28.
 */
class Vistorias extends Controller
{
    /**
     * Lista vistorias filtradas ou retorna o detalhe completo de uma vistoria por ID.
     */
    public function get($id = null)
    {
        if ($id)
        {
            return $this->getDetalhe((int) $id);
        }

        $where = [];
        $params = [];

        $tipoId = $this->request->get('tipo_vistoria_id');
        if ($tipoId !== null && $tipoId !== '')
        {
            $where[] = 'v.tipo_vistoria_id = ?';
            $params[] = (int) $tipoId;
        }

        $baseId = $this->request->get('base_id');
        if ($baseId !== null && $baseId !== '')
        {
            $where[] = 'v.base_id = ?';
            $params[] = (int) $baseId;
        }

        $obraId = $this->request->get('obra_id');
        if ($obraId !== null && $obraId !== '')
        {
            $where[] = 'v.obra_id = ?';
            $params[] = (int) $obraId;
        }

        $situacao = $this->request->get('situacao');
        if ($situacao !== null && $situacao !== '')
        {
            if ($situacao === 'aprovada')
            {
                $where[] = 'COALESCE(v.aprovada, 0) = 1';
            }
            else
            {
                $where[] = 'v.situacao = ?';
                $params[] = $situacao;
            }
        }

        $dataInicio = $this->request->get('data_inicio');
        if ($dataInicio !== null && $dataInicio !== '')
        {
            $where[] = 'v.data_vistoria >= ?';
            $params[] = $dataInicio;
        }

        $dataFim = $this->request->get('data_fim');
        if ($dataFim !== null && $dataFim !== '')
        {
            $where[] = 'v.data_vistoria <= ?';
            $params[] = $dataFim;
        }

        $competencia = trim((string) ($this->request->get('competencia') ?? ''));
        if ($competencia !== '')
        {
            $where[] = "COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) = ?";
            $params[] = $competencia;
        }

        $busca = trim((string) $this->request->get('busca'));
        if ($busca !== '')
        {
            $where[] = '(o.nome LIKE ? OR v.auditor LIKE ? OR v.frente_local LIKE ? OR t.nome LIKE ?)';
            $like = '%' . $busca . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }

        $sql = "SELECT v.*,
                    COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) AS competencia,
                    t.nome AS tipo_nome,
                    t.codigo AS tipo_codigo,
                    b.codigo AS base_codigo,
                    b.nome AS base_nome,
                    o.nome AS obra_nome,
                    o.coordenador AS obra_coordenador,
                    o.meta_percentual AS obra_meta,
                    (SELECT COUNT(*) FROM planos_acao pa WHERE pa.vistoria_id = v.id) AS total_planos_acao,
                    (SELECT COUNT(*) FROM planos_acao pa WHERE pa.vistoria_id = v.id AND COALESCE(pa.status, '') != 'Concluída') AS planos_abertos,
                    (SELECT COUNT(*) FROM planos_acao pa WHERE pa.vistoria_id = v.id AND pa.status = 'Concluída') AS planos_concluidos
                FROM vistorias v
                LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id
                LEFT JOIN bases b ON b.id = v.base_id
                LEFT JOIN obras o ON o.id = v.obra_id";

        if (!empty($where))
        {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY v.data_vistoria DESC, v.id DESC';

        $rows = Model::query($sql, $params)->fetchAll(PDO::FETCH_ASSOC);
        return $this->json($rows);
    }

    /**
     * Cria uma nova vistoria (cabeçalho inicial) e retorna o registro criado.
     */
    public function post()
    {
        date_default_timezone_set('America/Sao_Paulo');
        $data = $this->request->input();

        $tipoId = (int) ($data['tipo_vistoria_id'] ?? 0);
        $baseId = (int) ($data['base_id'] ?? 0);
        $obraId = (int) ($data['obra_id'] ?? 0);
        $dataVistoria = trim((string) ($data['data_vistoria'] ?? date('Y-m-d')));

        if ($tipoId <= 0 || $baseId <= 0 || $obraId <= 0 || $dataVistoria === '')
        {
            return $this->error('Informe Tipo de Vistoria, Base, Obra e Data da vistoria.', 422);
        }

        $compRaw = trim((string) ($data['competencia'] ?? ''));
        $competencia = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $compRaw)
            ? $compRaw
            : substr($dataVistoria, 0, 7);
        $situacaoRaw = $data['situacao'] ?? 'em_andamento';
        $situacao = in_array($situacaoRaw, ['em_andamento', 'concluida'], true)
            ? $situacaoRaw
            : 'em_andamento';

        // Conta total de itens ativos do tipo selecionado
        $totalRow = Model::query(
            "SELECT COUNT(*) AS total FROM tipos_vistoria_itens i
             INNER JOIN tipos_vistoria_grupos g ON g.id = i.grupo_id
             WHERE g.tipo_vistoria_id = ? AND g.ativo = 1 AND i.ativo = 1",
            [$tipoId]
        )->fetch(PDO::FETCH_ASSOC);
        $totalItens = (int) ($totalRow['total'] ?? 0);

        $efetivoProprio = isset($data['efetivo_proprio']) && $data['efetivo_proprio'] !== '' ? max(0, (int) $data['efetivo_proprio']) : 0;
        $efetivoTerceiro = isset($data['efetivo_terceiro']) && $data['efetivo_terceiro'] !== '' ? max(0, (int) $data['efetivo_terceiro']) : 0;
        $qtdTrabalhadores = (isset($data['efetivo_proprio']) || isset($data['efetivo_terceiro']))
            ? ($efetivoProprio + $efetivoTerceiro)
            : (isset($data['qtd_trabalhadores']) && $data['qtd_trabalhadores'] !== '' ? (int) $data['qtd_trabalhadores'] : null);

        Model::query(
            "INSERT INTO vistorias
                (tipo_vistoria_id, base_id, obra_id, data_vistoria, competencia, auditor, etapa_obra, frente_local, turno, efetivo_proprio, efetivo_terceiro, qtd_trabalhadores, situacao, empresa_alojamento, endereco_alojamento, total_itens, observacoes_gerais)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                $tipoId,
                $baseId,
                $obraId,
                $dataVistoria,
                $competencia,
                trim((string) ($data['auditor'] ?? '')),
                trim((string) ($data['etapa_obra'] ?? '')),
                trim((string) ($data['frente_local'] ?? '')),
                trim((string) ($data['turno'] ?? '')),
                $efetivoProprio,
                $efetivoTerceiro,
                $qtdTrabalhadores,
                $situacao,
                trim((string) ($data['empresa_alojamento'] ?? '')) ?: null,
                trim((string) ($data['endereco_alojamento'] ?? '')) ?: null,
                $totalItens,
                trim((string) ($data['observacoes_gerais'] ?? ''))
            ]
        );

        $created = Model::query("SELECT * FROM vistorias ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        return $this->json([
            'message' => 'Vistoria iniciada com sucesso!',
            'data' => $created
        ], 201);
    }

    /**
     * Atualiza cabeçalho, observações gerais e situação da vistoria.
     */
    public function put($id = null)
    {
        if (!$id)
        {
            return $this->error('ID da vistoria não informado.', 400);
        }

        $vistoriaId = (int) $id;
        $existing = Model::query("SELECT * FROM vistorias WHERE id = ? LIMIT 1", [$vistoriaId])->fetch(PDO::FETCH_ASSOC);
        if (!$existing)
        {
            return $this->error('Vistoria não encontrada.', 404);
        }
        if ((int) ($existing['aprovada'] ?? 0) === 1)
        {
            return $this->error('Auditoria já aprovada e concluída. Não é possível editar; apenas excluir.', 422);
        }

        $data = $this->request->input();
        $baseId = isset($data['base_id']) ? (int) $data['base_id'] : (int) $existing['base_id'];
        $obraId = isset($data['obra_id']) ? (int) $data['obra_id'] : (int) $existing['obra_id'];
        $dataVistoria = trim((string) ($data['data_vistoria'] ?? $existing['data_vistoria']));
        $compRaw = trim((string) ($data['competencia'] ?? ($existing['competencia'] ?? '')));
        $competencia = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $compRaw)
            ? $compRaw
            : substr($dataVistoria, 0, 7);
        $situacao = in_array(($data['situacao'] ?? $existing['situacao']), ['em_andamento', 'concluida'], true)
            ? ($data['situacao'] ?? $existing['situacao'])
            : $existing['situacao'];

        $efetivoProprio = isset($data['efetivo_proprio']) && $data['efetivo_proprio'] !== ''
            ? max(0, (int) $data['efetivo_proprio'])
            : (int) ($existing['efetivo_proprio'] ?? 0);
        $efetivoTerceiro = isset($data['efetivo_terceiro']) && $data['efetivo_terceiro'] !== ''
            ? max(0, (int) $data['efetivo_terceiro'])
            : (int) ($existing['efetivo_terceiro'] ?? 0);
        $qtdTrabalhadores = (isset($data['efetivo_proprio']) || isset($data['efetivo_terceiro']))
            ? ($efetivoProprio + $efetivoTerceiro)
            : (isset($data['qtd_trabalhadores']) && $data['qtd_trabalhadores'] !== '' ? (int) $data['qtd_trabalhadores'] : $existing['qtd_trabalhadores']);

        Model::query(
            "UPDATE vistorias
             SET base_id = ?, obra_id = ?, data_vistoria = ?, competencia = ?,
                 auditor = ?, etapa_obra = ?, frente_local = ?, turno = ?,
                 efetivo_proprio = ?, efetivo_terceiro = ?, qtd_trabalhadores = ?,
                 situacao = ?, empresa_alojamento = ?, endereco_alojamento = ?,
                 observacoes_gerais = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?",
            [
                $baseId,
                $obraId,
                $dataVistoria,
                $competencia,
                trim((string) ($data['auditor'] ?? $existing['auditor'])),
                trim((string) ($data['etapa_obra'] ?? $existing['etapa_obra'])),
                trim((string) ($data['frente_local'] ?? $existing['frente_local'])),
                trim((string) ($data['turno'] ?? $existing['turno'])),
                $efetivoProprio,
                $efetivoTerceiro,
                $qtdTrabalhadores,
                $situacao,
                array_key_exists('empresa_alojamento', $data) ? (trim((string) $data['empresa_alojamento']) ?: null) : ($existing['empresa_alojamento'] ?? null),
                array_key_exists('endereco_alojamento', $data) ? (trim((string) $data['endereco_alojamento']) ?: null) : ($existing['endereco_alojamento'] ?? null),
                trim((string) ($data['observacoes_gerais'] ?? $existing['observacoes_gerais'])),
                $vistoriaId
            ]
        );

        $resumo = $this->recalcularIndicadores($vistoriaId);
        return $this->json([
            'message' => 'Vistoria salva com sucesso!',
            'resumo' => $resumo
        ]);
    }

    /**
     * POST /vistorias/responder/{id}
     * Auto-save de um item do checklist com snapshot imutável, Plano de Ação e NR-28.
     */
    public function post_responder($id = null)
    {
        if (!$id)
        {
            return $this->error('ID da vistoria não informado.', 400);
        }

        $vistoriaId = (int) $id;
        $vistoria = Model::query("SELECT * FROM vistorias WHERE id = ? LIMIT 1", [$vistoriaId])->fetch(PDO::FETCH_ASSOC);
        if (!$vistoria)
        {
            return $this->error('Vistoria não encontrada.', 404);
        }
        if ((int) ($vistoria['aprovada'] ?? 0) === 1)
        {
            return $this->error('Auditoria já aprovada e concluída. Não é possível editar respostas.', 422);
        }

        $data = $this->request->input();
        $itemId = (int) ($data['item_id'] ?? 0);
        $status = trim((string) ($data['status'] ?? ''));
        $observacao = trim((string) ($data['observacao'] ?? ''));

        $statusValidos = ['conforme', 'parcial', 'nao_conforme', 'reincidente', 'na', 'nao_verificado', 'pendente_evidencia'];
        if ($itemId <= 0 || !in_array($status, $statusValidos, true))
        {
            return $this->error('Informe item_id e um status válido.', 422);
        }

        // Busca dados atuais do item/grupo para gravar snapshot imutável (incluindo peso_grupo)
        $itemInfo = Model::query(
            "SELECT i.id AS item_id, i.codigo AS item_codigo, i.descricao AS item_descricao, i.peso,
                    g.id AS grupo_id, g.codigo AS grupo_codigo, g.nome AS grupo_nome, g.peso_grupo
             FROM tipos_vistoria_itens i
             INNER JOIN tipos_vistoria_grupos g ON g.id = i.grupo_id
             WHERE i.id = ? LIMIT 1",
            [$itemId]
        )->fetch(PDO::FETCH_ASSOC);

        $grupoPesoSnap = ($itemInfo && isset($itemInfo['peso_grupo']) && (float) $itemInfo['peso_grupo'] > 0)
            ? (float) $itemInfo['peso_grupo']
            : null;

        $existingResp = Model::query(
            "SELECT * FROM vistoria_respostas WHERE vistoria_id = ? AND item_id = ? LIMIT 1",
            [$vistoriaId, $itemId]
        )->fetch(PDO::FETCH_ASSOC);

        if ($existingResp)
        {
            $respostaId = (int) $existingResp['id'];
            Model::query(
                "UPDATE vistoria_respostas
                 SET status = ?, observacao = ?, grupo_peso_snapshot = COALESCE(grupo_peso_snapshot, ?), updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?",
                [$status, $observacao, $grupoPesoSnap, $respostaId]
            );
        }
        else
        {
            Model::query(
                "INSERT INTO vistoria_respostas
                    (vistoria_id, grupo_id, item_id, grupo_codigo_snapshot, grupo_nome_snapshot, grupo_peso_snapshot, item_codigo_snapshot, item_descricao_snapshot, peso_snapshot, status, observacao)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    $vistoriaId,
                    $itemInfo ? (int) $itemInfo['grupo_id'] : null,
                    $itemId,
                    $itemInfo['grupo_codigo'] ?? null,
                    $itemInfo['grupo_nome'] ?? null,
                    $grupoPesoSnap,
                    $itemInfo['item_codigo'] ?? null,
                    $itemInfo['item_descricao'] ?? ($data['item_descricao'] ?? ''),
                    $itemInfo ? (float) $itemInfo['peso'] : 1.00,
                    $status,
                    $observacao
                ]
            );
            $respostaId = (int) Model::query(
                "SELECT id FROM vistoria_respostas WHERE vistoria_id = ? AND item_id = ? LIMIT 1",
                [$vistoriaId, $itemId]
            )->fetch(PDO::FETCH_ASSOC)['id'];
        }

        // Salva Plano de Ação se enviado (ou se não conforme/reincidente)
        if (!empty($data['plano_acao']) && is_array($data['plano_acao']))
        {
            $pa = $data['plano_acao'];
            $paStatus = trim((string) ($pa['status'] ?? 'Aberta'));
            $paEx = Model::query("SELECT id FROM planos_acao WHERE resposta_id = ? LIMIT 1", [$respostaId])->fetch(PDO::FETCH_ASSOC);

            if ($paStatus === 'Concluída')
            {
                $evTotal = 0;
                if ($paEx)
                {
                    $evRow = Model::query(
                        "SELECT COUNT(*) AS total FROM plano_acao_evidencias WHERE plano_acao_id = ?",
                        [(int) $paEx['id']]
                    )->fetch(PDO::FETCH_ASSOC);
                    $evTotal = (int) ($evRow['total'] ?? 0);
                }
                if ($evTotal <= 0)
                {
                    return $this->error('Anexe pelo menos 1 evidência (foto ou PDF) no Plano de Ação antes de marcá-lo como Concluída.', 422);
                }
            }

            if ($paEx)
            {
                Model::query(
                    "UPDATE planos_acao
                     SET assunto = ?, responsavel = ?, empresa = ?, descricao_achado = ?, acao_corretiva = ?,
                         prazo = ?, data_conclusao = ?, status = ?, observacoes_fechamento = ?, updated_at = CURRENT_TIMESTAMP
                     WHERE resposta_id = ?",
                    [
                        trim((string) ($pa['assunto'] ?? '')),
                        trim((string) ($pa['responsavel'] ?? '')),
                        trim((string) ($pa['empresa'] ?? '')),
                        trim((string) ($pa['descricao_achado'] ?? '')),
                        trim((string) ($pa['acao_corretiva'] ?? '')),
                        trim((string) ($pa['prazo'] ?? '')) ?: null,
                        trim((string) ($pa['data_conclusao'] ?? '')) ?: null,
                        $paStatus,
                        trim((string) ($pa['observacoes_fechamento'] ?? '')),
                        $respostaId
                    ]
                );
            }
            else
            {
                Model::query(
                    "INSERT INTO planos_acao
                        (resposta_id, vistoria_id, assunto, responsavel, empresa, descricao_achado, acao_corretiva, prazo, data_conclusao, status, observacoes_fechamento)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [
                        $respostaId,
                        $vistoriaId,
                        trim((string) ($pa['assunto'] ?? ($itemInfo['item_descricao'] ?? ''))),
                        trim((string) ($pa['responsavel'] ?? '')),
                        trim((string) ($pa['empresa'] ?? '')),
                        trim((string) ($pa['descricao_achado'] ?? $observacao)),
                        trim((string) ($pa['acao_corretiva'] ?? '')),
                        trim((string) ($pa['prazo'] ?? '')) ?: null,
                        trim((string) ($pa['data_conclusao'] ?? '')) ?: null,
                        $paStatus,
                        trim((string) ($pa['observacoes_fechamento'] ?? ''))
                    ]
                );
            }
        }

        // Salva Enquadramento NR-28 se enviado
        if (!empty($data['nr28']) && is_array($data['nr28']))
        {
            $nr = $data['nr28'];
            $nrEx = Model::query("SELECT id FROM enquadramentos_nr28 WHERE resposta_id = ? LIMIT 1", [$respostaId])->fetch(PDO::FETCH_ASSOC);
            if ($nrEx)
            {
                Model::query(
                    "UPDATE enquadramentos_nr28
                     SET norma = ?, subitem_legal = ?, codigo_infracao = ?, tipo_sm = ?, grau_i = ?,
                         total_empregados = ?, reincidencia_confirmada = ?, validador = ?, data_validacao = ?, fonte_tabela = ?,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE resposta_id = ?",
                    [
                        trim((string) ($nr['norma'] ?? '')),
                        trim((string) ($nr['subitem_legal'] ?? '')),
                        trim((string) ($nr['codigo_infracao'] ?? '')),
                        trim((string) ($nr['tipo_sm'] ?? '')),
                        trim((string) ($nr['grau_i'] ?? '')),
                        isset($nr['total_empregados']) && $nr['total_empregados'] !== '' ? (int) $nr['total_empregados'] : null,
                        !empty($nr['reincidencia_confirmada']) ? 1 : 0,
                        trim((string) ($nr['validador'] ?? '')),
                        trim((string) ($nr['data_validacao'] ?? '')) ?: null,
                        trim((string) ($nr['fonte_tabela'] ?? '')),
                        $respostaId
                    ]
                );
            }
            else
            {
                Model::query(
                    "INSERT INTO enquadramentos_nr28
                        (resposta_id, vistoria_id, norma, subitem_legal, codigo_infracao, tipo_sm, grau_i, total_empregados, reincidencia_confirmada, validador, data_validacao, fonte_tabela)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [
                        $respostaId,
                        $vistoriaId,
                        trim((string) ($nr['norma'] ?? '')),
                        trim((string) ($nr['subitem_legal'] ?? '')),
                        trim((string) ($nr['codigo_infracao'] ?? '')),
                        trim((string) ($nr['tipo_sm'] ?? '')),
                        trim((string) ($nr['grau_i'] ?? '')),
                        isset($nr['total_empregados']) && $nr['total_empregados'] !== '' ? (int) $nr['total_empregados'] : null,
                        !empty($nr['reincidencia_confirmada']) ? 1 : 0,
                        trim((string) ($nr['validador'] ?? '')),
                        trim((string) ($nr['data_validacao'] ?? '')) ?: null,
                        trim((string) ($nr['fonte_tabela'] ?? ''))
                    ]
                );
            }
        }

        $resumo = $this->recalcularIndicadores($vistoriaId);
        return $this->json([
            'message' => 'Item salvo automaticamente.',
            'resposta_id' => $respostaId,
            'resumo' => $resumo
        ]);
    }

    /**
     * POST /vistorias/foto/{id}
     * Recebe imagem em Base64 JSON ou upload multipart e vincula à resposta do item.
     */
    public function post_foto($id = null)
    {
        if (!$id)
        {
            return $this->error('ID da vistoria não informado.', 400);
        }

        $vistoriaId = (int) $id;
        $vistoria = Model::query("SELECT id, aprovada FROM vistorias WHERE id = ? LIMIT 1", [$vistoriaId])->fetch(PDO::FETCH_ASSOC);
        if (!$vistoria)
        {
            return $this->error('Vistoria não encontrada.', 404);
        }
        if ((int) ($vistoria['aprovada'] ?? 0) === 1)
        {
            return $this->error('Auditoria já aprovada e concluída. Não é possível anexar evidências.', 422);
        }

        $data = $this->request->input();
        $itemId = (int) ($data['item_id'] ?? ($_POST['item_id'] ?? 0));
        $legenda = trim((string) ($data['legenda'] ?? ($_POST['legenda'] ?? '')));

        if ($itemId <= 0)
        {
            return $this->error('Informe item_id para vincular a foto.', 422);
        }

        // Garante que exista uma resposta para este item (mesmo que pendente_evidencia)
        $resp = Model::query(
            "SELECT id FROM vistoria_respostas WHERE vistoria_id = ? AND item_id = ? LIMIT 1",
            [$vistoriaId, $itemId]
        )->fetch(PDO::FETCH_ASSOC);

        if (!$resp)
        {
            Model::query(
                "INSERT INTO vistoria_respostas (vistoria_id, item_id, status, observacao) VALUES (?, ?, 'pendente_evidencia', '')",
                [$vistoriaId, $itemId]
            );
            $resp = Model::query(
                "SELECT id FROM vistoria_respostas WHERE vistoria_id = ? AND item_id = ? LIMIT 1",
                [$vistoriaId, $itemId]
            )->fetch(PDO::FETCH_ASSOC);
        }

        $respostaId = (int) $resp['id'];
        $uploadDir = __DIR__ . '/../../uploads/vistorias';
        if (!is_dir($uploadDir))
        {
            mkdir($uploadDir, 0775, true);
        }

        $savedRelPath = null;

        if (!empty($_FILES['foto']) && $_FILES['foto']['error'] === UPLOAD_ERR_OK)
        {
            $ext = strtolower(pathinfo($_FILES['foto']['name'], PATHINFO_EXTENSION) ?: 'jpg');
            if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'], true))
            {
                return $this->error('Formato de arquivo inválido. Envie imagem (JPG, PNG, WEBP, GIF) ou PDF.', 422);
            }
            $fileName = 'v' . $vistoriaId . '_i' . $itemId . '_' . uniqid() . '.' . $ext;
            move_uploaded_file($_FILES['foto']['tmp_name'], $uploadDir . '/' . $fileName);
            $savedRelPath = 'uploads/vistorias/' . $fileName;
            if ($legenda === '')
            {
                $legenda = $_FILES['foto']['name'];
            }
        }
        elseif (!empty($data['imagem_base64']))
        {
            if (preg_match('/^data:(image\/([a-zA-Z0-9]+)|application\/pdf);base64,/', $data['imagem_base64'], $matches))
            {
                $ext = ($matches[1] === 'application/pdf')
                    ? 'pdf'
                    : (strtolower($matches[2]) === 'jpeg' ? 'jpg' : strtolower($matches[2]));
                if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'], true))
                {
                    return $this->error('Formato de arquivo inválido. Envie imagem ou PDF.', 422);
                }
                $raw = base64_decode(substr($data['imagem_base64'], strpos($data['imagem_base64'], ',') + 1));
                $fileName = 'v' . $vistoriaId . '_i' . $itemId . '_' . uniqid() . '.' . $ext;
                file_put_contents($uploadDir . '/' . $fileName, $raw);
                $savedRelPath = 'uploads/vistorias/' . $fileName;
            }
        }

        if (!$savedRelPath)
        {
            return $this->error('Nenhuma imagem válida foi enviada.', 422);
        }

        Model::query(
            "INSERT INTO vistoria_fotos (resposta_id, vistoria_id, arquivo_path, legenda) VALUES (?, ?, ?, ?)",
            [$respostaId, $vistoriaId, $savedRelPath, $legenda]
        );

        $foto = Model::query("SELECT * FROM vistoria_fotos ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        return $this->json(['message' => 'Foto anexada com sucesso!', 'data' => $foto], 201);
    }

    /**
     * DELETE /vistorias/foto/{fotoId}
     * Remove uma foto anexada.
     */
    public function delete_foto($fotoId = null)
    {
        if (!$fotoId)
        {
            return $this->error('ID da foto não informado.', 400);
        }

        $foto = Model::query("SELECT * FROM vistoria_fotos WHERE id = ? LIMIT 1", [(int) $fotoId])->fetch(PDO::FETCH_ASSOC);
        if (!$foto)
        {
            return $this->error('Foto não encontrada.', 404);
        }
        $vistoria = Model::query("SELECT id, aprovada FROM vistorias WHERE id = ? LIMIT 1", [(int) $foto['vistoria_id']])->fetch(PDO::FETCH_ASSOC);
        if ($vistoria && (int) ($vistoria['aprovada'] ?? 0) === 1)
        {
            return $this->error('Auditoria já aprovada e concluída. Não é possível remover anexos.', 422);
        }

        $fullPath = __DIR__ . '/../../' . $foto['arquivo_path'];
        if (file_exists($fullPath))
        {
            @unlink($fullPath);
        }

        Model::query("DELETE FROM vistoria_fotos WHERE id = ?", [(int) $fotoId]);
        return $this->json(['message' => 'Foto removida.']);
    }

    /**
     * POST /vistorias/aprovar/{id}
     * Aprova uma auditoria concluída somente quando todos os planos de ação vinculados estiverem Concluídos.
     * Após aprovada e concluída, bloqueia edições futuras (permitindo apenas visualizar, imprimir ou excluir).
     */
    public function post_aprovar($id = null)
    {
        date_default_timezone_set('America/Sao_Paulo');

        if (!$id)
        {
            return $this->error('ID da auditoria não informado.', 400);
        }

        $vistoriaId = (int) $id;
        $vistoria = Model::query("SELECT * FROM vistorias WHERE id = ? LIMIT 1", [$vistoriaId])->fetch(PDO::FETCH_ASSOC);
        if (!$vistoria)
        {
            return $this->error('Auditoria não encontrada.', 404);
        }

        if ((int) ($vistoria['aprovada'] ?? 0) === 1)
        {
            return $this->error('Esta auditoria já foi aprovada e concluída.', 422);
        }

        if (($vistoria['situacao'] ?? '') !== 'concluida')
        {
            return $this->error('Conclua a auditoria (Situação: Concluída) antes de aprová-la.', 422);
        }

        $paRow = Model::query(
            "SELECT COUNT(*) AS total,
                    SUM(CASE WHEN COALESCE(status, '') != 'Concluída' THEN 1 ELSE 0 END) AS abertos
             FROM planos_acao
             WHERE vistoria_id = ?",
            [$vistoriaId]
        )->fetch(PDO::FETCH_ASSOC);

        $abertos = (int) ($paRow['abertos'] ?? 0);
        if ($abertos > 0)
        {
            return $this->error(
                'Não é possível aprovar esta auditoria: ainda há ' . $abertos . ' plano(s) de ação em aberto. Conclua todos os planos de ação primeiro.',
                422
            );
        }

        $agora = date('Y-m-d H:i:s');
        Model::query(
            "UPDATE vistorias
             SET aprovada = 1, aprovada_em = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?",
            [$agora, $vistoriaId]
        );

        $atualizada = Model::query("SELECT * FROM vistorias WHERE id = ? LIMIT 1", [$vistoriaId])->fetch(PDO::FETCH_ASSOC);
        return $this->json([
            'message' => 'Auditoria aprovada e concluída com sucesso! Edição bloqueada.',
            'data' => $atualizada
        ]);
    }

    /**
     * POST /vistorias/duplicar/{id}
     * Duplica uma auditoria completa puxando cabeçalho, respostas, fotos, anexos,
     * planos de ação, evidências e enquadramentos NR-28.
     */
    public function post_duplicar($id = null)
    {
        date_default_timezone_set('America/Sao_Paulo');

        if (!$id)
        {
            return $this->error('ID da auditoria não informado.', 400);
        }

        $origId = (int) $id;
        $orig = Model::query("SELECT * FROM vistorias WHERE id = ? LIMIT 1", [$origId])->fetch(PDO::FETCH_ASSOC);
        if (!$orig)
        {
            return $this->error('Auditoria original não encontrada.', 404);
        }

        // Cria o novo registro de auditoria reiniciando aprovação e liberando edição
        Model::query(
            "INSERT INTO vistorias
                (tipo_vistoria_id, base_id, obra_id, data_vistoria, competencia, auditor, etapa_obra, frente_local, turno,
                 efetivo_proprio, efetivo_terceiro, qtd_trabalhadores, situacao, aprovada, aprovada_em,
                 empresa_alojamento, endereco_alojamento, nota_ponderada, total_itens, itens_respondidos,
                 itens_conformes, itens_parciais, itens_nao_conformes, itens_reincidentes, observacoes_gerais)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'em_andamento', 0, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                (int) $orig['tipo_vistoria_id'],
                (int) $orig['base_id'],
                (int) $orig['obra_id'],
                $orig['data_vistoria'],
                $orig['competencia'] ?? substr((string) $orig['data_vistoria'], 0, 7),
                $orig['auditor'] ?? '',
                $orig['etapa_obra'] ?? '',
                $orig['frente_local'] ?? '',
                $orig['turno'] ?? '',
                (int) ($orig['efetivo_proprio'] ?? 0),
                (int) ($orig['efetivo_terceiro'] ?? 0),
                $orig['qtd_trabalhadores'] !== null ? (int) $orig['qtd_trabalhadores'] : null,
                $orig['empresa_alojamento'] ?? null,
                $orig['endereco_alojamento'] ?? null,
                $orig['nota_ponderada'],
                (int) ($orig['total_itens'] ?? 0),
                (int) ($orig['itens_respondidos'] ?? 0),
                (int) ($orig['itens_conformes'] ?? 0),
                (int) ($orig['itens_parciais'] ?? 0),
                (int) ($orig['itens_nao_conformes'] ?? 0),
                (int) ($orig['itens_reincidentes'] ?? 0),
                $orig['observacoes_gerais'] ?? ''
            ]
        );

        $novaVistoria = Model::query("SELECT * FROM vistorias ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        $novaId = (int) ($novaVistoria['id'] ?? 0);
        if ($novaId <= 0)
        {
            return $this->error('Falha ao criar cópia da auditoria.', 500);
        }

        // Copia todas as respostas preservando snapshots e mapeando oldRespId => newRespId
        $respostas = Model::query(
            "SELECT * FROM vistoria_respostas WHERE vistoria_id = ? ORDER BY id ASC",
            [$origId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $mapaRespostas = [];
        foreach ($respostas as $resp)
        {
            $oldRespId = (int) $resp['id'];
            Model::query(
                "INSERT INTO vistoria_respostas
                    (vistoria_id, grupo_id, item_id, grupo_codigo_snapshot, grupo_nome_snapshot, grupo_peso_snapshot,
                     item_codigo_snapshot, item_descricao_snapshot, peso_snapshot, status, observacao)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    $novaId,
                    $resp['grupo_id'] !== null ? (int) $resp['grupo_id'] : null,
                    $resp['item_id'] !== null ? (int) $resp['item_id'] : null,
                    $resp['grupo_codigo_snapshot'] ?? null,
                    $resp['grupo_nome_snapshot'] ?? null,
                    $resp['grupo_peso_snapshot'] ?? null,
                    $resp['item_codigo_snapshot'] ?? null,
                    $resp['item_descricao_snapshot'] ?? null,
                    $resp['peso_snapshot'] ?? 1.00,
                    $resp['status'] ?? 'nao_verificado',
                    $resp['observacao'] ?? ''
                ]
            );
            $newRespRow = Model::query(
                "SELECT id FROM vistoria_respostas WHERE vistoria_id = ? ORDER BY id DESC LIMIT 1",
                [$novaId]
            )->fetch(PDO::FETCH_ASSOC);
            if ($newRespRow)
            {
                $mapaRespostas[$oldRespId] = (int) $newRespRow['id'];
            }
        }

        // Copia todas as fotos e anexos vinculados às respostas
        $fotos = Model::query(
            "SELECT * FROM vistoria_fotos WHERE vistoria_id = ? ORDER BY id ASC",
            [$origId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $uploadDirVist = __DIR__ . '/../../uploads/vistorias';
        if (!is_dir($uploadDirVist))
        {
            mkdir($uploadDirVist, 0775, true);
        }

        foreach ($fotos as $foto)
        {
            $oldRid = (int) ($foto['resposta_id'] ?? 0);
            $newRid = $mapaRespostas[$oldRid] ?? 0;
            if ($newRid <= 0)
            {
                continue;
            }

            $novoPath = (string) ($foto['arquivo_path'] ?? '');
            if ($novoPath !== '' && strpos($novoPath, 'data:') !== 0)
            {
                $srcFull = __DIR__ . '/../../' . ltrim($novoPath, '/');
                if (file_exists($srcFull) && is_file($srcFull))
                {
                    $ext = pathinfo($srcFull, PATHINFO_EXTENSION) ?: 'jpg';
                    $newFile = 'v' . $novaId . '_r' . $newRid . '_' . uniqid() . '.' . $ext;
                    if (@copy($srcFull, $uploadDirVist . '/' . $newFile))
                    {
                        $novoPath = 'uploads/vistorias/' . $newFile;
                    }
                }
            }

            Model::query(
                "INSERT INTO vistoria_fotos (resposta_id, vistoria_id, arquivo_path, legenda) VALUES (?, ?, ?, ?)",
                [$newRid, $novaId, $novoPath, $foto['legenda'] ?? '']
            );
        }

        // Copia todos os enquadramentos NR-28 vinculados
        $nr28s = Model::query(
            "SELECT * FROM enquadramentos_nr28 WHERE vistoria_id = ? ORDER BY id ASC",
            [$origId]
        )->fetchAll(PDO::FETCH_ASSOC);

        foreach ($nr28s as $nr)
        {
            $oldRid = (int) ($nr['resposta_id'] ?? 0);
            $newRid = $mapaRespostas[$oldRid] ?? 0;
            if ($newRid <= 0)
            {
                continue;
            }
            Model::query(
                "INSERT INTO enquadramentos_nr28
                    (resposta_id, vistoria_id, norma, subitem_legal, codigo_infracao, tipo_sm, grau_i,
                     total_empregados, reincidencia_confirmada, validador, data_validacao, fonte_tabela)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    $newRid,
                    $novaId,
                    $nr['norma'] ?? '',
                    $nr['subitem_legal'] ?? '',
                    $nr['codigo_infracao'] ?? '',
                    $nr['tipo_sm'] ?? '',
                    $nr['grau_i'] ?? '',
                    $nr['total_empregados'] !== null ? (int) $nr['total_empregados'] : null,
                    (int) ($nr['reincidencia_confirmada'] ?? 0),
                    $nr['validador'] ?? '',
                    $nr['data_validacao'] ?? null,
                    $nr['fonte_tabela'] ?? ''
                ]
            );
        }

        // Copia Planos de Ação e suas respectivas evidências/anexos
        $planos = Model::query(
            "SELECT * FROM planos_acao WHERE vistoria_id = ? ORDER BY id ASC",
            [$origId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $uploadDirEv = __DIR__ . '/../../uploads/evidencias';
        if (!is_dir($uploadDirEv))
        {
            mkdir($uploadDirEv, 0775, true);
        }

        foreach ($planos as $pa)
        {
            $oldRid = (int) ($pa['resposta_id'] ?? 0);
            $newRid = $mapaRespostas[$oldRid] ?? 0;
            if ($newRid <= 0)
            {
                continue;
            }

            Model::query(
                "INSERT INTO planos_acao
                    (resposta_id, vistoria_id, assunto, responsavel, empresa, descricao_achado, acao_corretiva,
                     prazo, data_conclusao, status, observacoes_fechamento)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    $newRid,
                    $novaId,
                    $pa['assunto'] ?? '',
                    $pa['responsavel'] ?? '',
                    $pa['empresa'] ?? '',
                    $pa['descricao_achado'] ?? '',
                    $pa['acao_corretiva'] ?? '',
                    $pa['prazo'] ?? null,
                    $pa['data_conclusao'] ?? null,
                    $pa['status'] ?? 'Aberta',
                    $pa['observacoes_fechamento'] ?? ''
                ]
            );

            $newPaRow = Model::query(
                "SELECT id FROM planos_acao WHERE resposta_id = ? LIMIT 1",
                [$newRid]
            )->fetch(PDO::FETCH_ASSOC);
            $newPaId = (int) ($newPaRow['id'] ?? 0);

            if ($newPaId > 0)
            {
                $evs = Model::query(
                    "SELECT * FROM plano_acao_evidencias WHERE plano_acao_id = ? ORDER BY id ASC",
                    [(int) $pa['id']]
                )->fetchAll(PDO::FETCH_ASSOC);

                foreach ($evs as $ev)
                {
                    $evPath = (string) ($ev['arquivo_path'] ?? '');
                    if ($evPath !== '' && strpos($evPath, 'data:') !== 0)
                    {
                        $srcEvFull = __DIR__ . '/../../' . ltrim($evPath, '/');
                        if (file_exists($srcEvFull) && is_file($srcEvFull))
                        {
                            $ext = pathinfo($srcEvFull, PATHINFO_EXTENSION) ?: 'jpg';
                            $newEvFile = 'pa' . $newPaId . '_' . uniqid() . '.' . $ext;
                            if (@copy($srcEvFull, $uploadDirEv . '/' . $newEvFile))
                            {
                                $evPath = 'uploads/evidencias/' . $newEvFile;
                            }
                        }
                    }
                    Model::query(
                        "INSERT INTO plano_acao_evidencias (plano_acao_id, arquivo_path, nome_original, legenda) VALUES (?, ?, ?, ?)",
                        [$newPaId, $evPath, $ev['nome_original'] ?? null, $ev['legenda'] ?? null]
                    );
                }
            }
        }

        $this->recalcularIndicadores($novaId);
        $copiaCompleta = Model::query("SELECT * FROM vistorias WHERE id = ? LIMIT 1", [$novaId])->fetch(PDO::FETCH_ASSOC);

        return $this->json([
            'message' => 'Auditoria #' . $novaId . ' duplicada com sucesso!',
            'data' => $copiaCompleta
        ], 201);
    }

    /**
     * Exclui a vistoria e todos os dados vinculados.
     */
    public function delete($id = null)
    {
        if (!$id)
        {
            return $this->error('ID da vistoria não informado.', 400);
        }

        $vistoriaId = (int) $id;
        Model::query("DELETE FROM plano_acao_evidencias WHERE plano_acao_id IN (SELECT id FROM planos_acao WHERE vistoria_id = ?)", [$vistoriaId]);
        Model::query("DELETE FROM enquadramentos_nr28 WHERE vistoria_id = ?", [$vistoriaId]);
        Model::query("DELETE FROM planos_acao WHERE vistoria_id = ?", [$vistoriaId]);
        Model::query("DELETE FROM vistoria_fotos WHERE vistoria_id = ?", [$vistoriaId]);
        Model::query("DELETE FROM vistoria_respostas WHERE vistoria_id = ?", [$vistoriaId]);
        Model::query("DELETE FROM vistorias WHERE id = ?", [$vistoriaId]);

        return $this->json(['message' => 'Vistoria excluída com sucesso.']);
    }

    /**
     * Retorna o detalhe completo da vistoria com checklist, respostas, fotos, planos e NR-28.
     */
    private function getDetalhe(int $vistoriaId)
    {
        $vistoria = Model::query(
            "SELECT v.*,
                    COALESCE(NULLIF(v.competencia, ''), substr(v.data_vistoria, 1, 7)) AS competencia,
                    t.nome AS tipo_nome,
                    t.codigo AS tipo_codigo,
                    t.permite_nr28,
                    t.permite_plano_acao,
                    t.peso_parcial_fator,
                    b.codigo AS base_codigo,
                    b.nome AS base_nome,
                    o.nome AS obra_nome,
                    o.coordenador AS obra_coordenador,
                    o.gerente AS obra_gerente,
                    o.meta_percentual AS obra_meta
             FROM vistorias v
             LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id
             LEFT JOIN bases b ON b.id = v.base_id
             LEFT JOIN obras o ON o.id = v.obra_id
             WHERE v.id = ? LIMIT 1",
            [$vistoriaId]
        )->fetch(PDO::FETCH_ASSOC);

        if (!$vistoria)
        {
            return $this->error('Vistoria não encontrada.', 404);
        }
        if ((int) ($vistoria['aprovada'] ?? 0) === 1)
        {
            return $this->error('Auditoria já aprovada e concluída. Não é possível editar respostas.', 422);
        }

        $respostas = Model::query(
            "SELECT * FROM vistoria_respostas WHERE vistoria_id = ?",
            [$vistoriaId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $fotos = Model::query(
            "SELECT * FROM vistoria_fotos WHERE vistoria_id = ? ORDER BY id ASC",
            [$vistoriaId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $planos = Model::query(
            "SELECT * FROM planos_acao WHERE vistoria_id = ?",
            [$vistoriaId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $nr28s = Model::query(
            "SELECT * FROM enquadramentos_nr28 WHERE vistoria_id = ?",
            [$vistoriaId]
        )->fetchAll(PDO::FETCH_ASSOC);

        // Indexa fotos, planos e nr28 por resposta_id
        $fotosPorResp = [];
        foreach ($fotos as $f)
        {
            $fotosPorResp[(int) $f['resposta_id']][] = $f;
        }
        $planosAbertos = 0;
        $planosConcluidos = 0;
        $planoPorResp = [];
        foreach ($planos as $p)
        {
            $planoPorResp[(int) $p['resposta_id']] = $p;
            if (($p['status'] ?? '') === 'Concluída')
            {
                $planosConcluidos++;
            }
            else
            {
                $planosAbertos++;
            }
        }
        $vistoria['total_planos_acao'] = count($planos);
        $vistoria['planos_abertos'] = $planosAbertos;
        $vistoria['planos_concluidos'] = $planosConcluidos;
        $nrPorResp = [];
        foreach ($nr28s as $n)
        {
            $nrPorResp[(int) $n['resposta_id']] = $n;
        }

        $respostasPorItem = [];
        foreach ($respostas as $r)
        {
            $rid = (int) $r['id'];
            $r['fotos'] = $fotosPorResp[$rid] ?? [];
            $r['plano_acao'] = $planoPorResp[$rid] ?? null;
            $r['nr28'] = $nrPorResp[$rid] ?? null;
            $respostasPorItem[(int) $r['item_id']] = $r;
        }

        $vistoria['respostas'] = $respostasPorItem;
        return $this->json($vistoria);
    }

    /**
     * Recalcula nota ponderada parcial e contadores da vistoria.
     * Quando os grupos definem peso_grupo (ex.: Auditoria Padrão - aba PESO GRUPO),
     * pondera a nota obtida de cada grupo aplicável pelo seu peso_grupo; caso contrário,
     * utiliza o somatório ponderado por item (peso_snapshot).
     */
    private function recalcularIndicadores(int $vistoriaId): array
    {
        $vistoria = Model::query(
            "SELECT v.tipo_vistoria_id, t.peso_parcial_fator
             FROM vistorias v
             LEFT JOIN tipos_vistoria t ON t.id = v.tipo_vistoria_id
             WHERE v.id = ? LIMIT 1",
            [$vistoriaId]
        )->fetch(PDO::FETCH_ASSOC);

        $tipoId = (int) ($vistoria['tipo_vistoria_id'] ?? 0);
        $fatorParcial = isset($vistoria['peso_parcial_fator']) ? (float) $vistoria['peso_parcial_fator'] : 0.50;

        $usaPesoGrupoRow = Model::query(
            "SELECT COUNT(*) AS total FROM tipos_vistoria_grupos WHERE tipo_vistoria_id = ? AND COALESCE(peso_grupo, 0) > 0",
            [$tipoId]
        )->fetch(PDO::FETCH_ASSOC);
        $usaPesoGrupo = ((int) ($usaPesoGrupoRow['total'] ?? 0)) > 0;

        $respostas = Model::query(
            "SELECT vr.status, vr.peso_snapshot, vr.grupo_id, vr.grupo_codigo_snapshot, vr.grupo_nome_snapshot,
                    vr.grupo_peso_snapshot, g.peso_grupo AS grupo_peso_atual
             FROM vistoria_respostas vr
             LEFT JOIN tipos_vistoria_grupos g ON g.id = COALESCE(vr.grupo_id, (SELECT i.grupo_id FROM tipos_vistoria_itens i WHERE i.id = vr.item_id LIMIT 1))
             WHERE vr.vistoria_id = ?",
            [$vistoriaId]
        )->fetchAll(PDO::FETCH_ASSOC);

        $respondidos = 0;
        $conformes = 0;
        $parciais = 0;
        $naoConformes = 0;
        $reincidentes = 0;
        $pesoObtido = 0.0;
        $pesoAplicavel = 0.0;
        $gruposAgg = [];

        foreach ($respostas as $r)
        {
            $st = $r['status'];
            $peso = (float) ($r['peso_snapshot'] ?: 1.0);
            $gPeso = (float) ($r['grupo_peso_snapshot'] ?: ($r['grupo_peso_atual'] ?: 0));
            if ($gPeso > 0)
            {
                $usaPesoGrupo = true;
            }
            $gKey = !empty($r['grupo_id'])
                ? ('id:' . (int) $r['grupo_id'])
                : ('cod:' . ($r['grupo_codigo_snapshot'] ?: ($r['grupo_nome_snapshot'] ?: '0')));
            if (!isset($gruposAgg[$gKey]))
            {
                $gruposAgg[$gKey] = ['peso_grupo' => $gPeso, 'obtido' => 0.0, 'aplicavel' => 0.0];
            }
            elseif ($gPeso > 0 && $gruposAgg[$gKey]['peso_grupo'] <= 0)
            {
                $gruposAgg[$gKey]['peso_grupo'] = $gPeso;
            }

            $respondidos++;

            if ($st === 'conforme')
            {
                $conformes++;
                $pesoObtido += $peso;
                $pesoAplicavel += $peso;
                $gruposAgg[$gKey]['obtido'] += $peso;
                $gruposAgg[$gKey]['aplicavel'] += $peso;
            }
            elseif ($st === 'parcial')
            {
                $parciais++;
                $pesoObtido += ($peso * $fatorParcial);
                $pesoAplicavel += $peso;
                $gruposAgg[$gKey]['obtido'] += ($peso * $fatorParcial);
                $gruposAgg[$gKey]['aplicavel'] += $peso;
            }
            elseif ($st === 'nao_conforme')
            {
                $naoConformes++;
                $pesoAplicavel += $peso;
                $gruposAgg[$gKey]['aplicavel'] += $peso;
            }
            elseif ($st === 'reincidente')
            {
                $reincidentes++;
                $pesoAplicavel += $peso;
                $gruposAgg[$gKey]['aplicavel'] += $peso;
            }
        }

        if ($usaPesoGrupo)
        {
            $totalObtGrupos = 0.0;
            $totalAplGrupos = 0.0;
            foreach ($gruposAgg as $ga)
            {
                if ($ga['aplicavel'] <= 0)
                {
                    continue;
                }
                $pesoG = $ga['peso_grupo'] > 0 ? $ga['peso_grupo'] : 1.0;
                $ratioG = $ga['obtido'] / $ga['aplicavel'];
                $totalObtGrupos += ($pesoG * $ratioG);
                $totalAplGrupos += $pesoG;
            }
            $nota = $totalAplGrupos > 0 ? round(($totalObtGrupos / $totalAplGrupos) * 100, 2) : null;
        }
        else
        {
            $nota = $pesoAplicavel > 0 ? round(($pesoObtido / $pesoAplicavel) * 100, 2) : null;
        }

        Model::query(
            "UPDATE vistorias
             SET nota_ponderada = ?, itens_respondidos = ?, itens_conformes = ?,
                 itens_parciais = ?, itens_nao_conformes = ?, itens_reincidentes = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?",
            [$nota, $respondidos, $conformes, $parciais, $naoConformes, $reincidentes, $vistoriaId]
        );

        return [
            'nota_ponderada' => $nota,
            'itens_respondidos' => $respondidos,
            'itens_conformes' => $conformes,
            'itens_parciais' => $parciais,
            'itens_nao_conformes' => $naoConformes,
            'itens_reincidentes' => $reincidentes
        ];
    }
}
