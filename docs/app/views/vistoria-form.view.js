/**
 * VistoriaFormView — Lançamento, Edição, Retomada e Impressão de Vistorias SST.
 * Carrega dinamicamente os grupos/itens do Tipo de Auditoria selecionado,
 * faz auto-save contínuo por item, calcula nota ponderada parcial em tempo real,
 * suporta fotos, Plano de Ação, Enquadramento NR-28 e impressão limpa em PDF.
 */
class VistoriaFormView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.vistoriaId = this.params.id ? Number(this.params.id) : null;
        this.fromValidacao = window.location.hash.includes('validacao=1');
        this.returnHash = this.fromValidacao ? '#/validacao-auditorias' : '#/vistorias';
        this.vistoriaData = null;
        this.aprovada = false;
        this.competenciaEditadaManual = false;
        this.bases = [];
        this.obras = [];
        this.tipos = [];
        this.tipoAtual = null;
        this.respostas = {}; // mapa itemId -> resposta
        this.expandedGroups = {};
        this.filtroModo = 'todos'; // todos | pendentes | nc
        this.filtroBusca = '';
        this.renderShell();
        this.inicializarDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle(this.vistoriaId ? 'Auditoria #' + this.vistoriaId : 'Nova Auditoria', this.returnHash);

        let headerActions =
            r.btnBack(this.returnHash, 'Voltar') +
            r.btnPrint('btn-imprimir-vistoria', 'Imprimir / PDF') +
            UI.button('btn-aprovar-vistoria-form', UI.icon('bi-check-circle', 'me-1') + 'Aprovar Auditoria', 'btn-outline-success btn-sm d-none no-print') +
            UI.button('btn-excluir-vistoria-form', UI.icon('bi-trash', 'me-1') + 'Excluir Auditoria', 'btn-outline-danger btn-sm d-none no-print') +
            r.btnSave('btn-salvar-vistoria', 'Salvar Auditoria', 'no-print');

        let header = r.pageHeader(
            this.vistoriaId ? 'Editar / Continuar Auditoria #' + this.vistoriaId : 'Nova Auditoria em Campo',
            'Respostas salvas automaticamente item a item.',
            headerActions
        );

        let lockBanner = UI.div('alert alert-success d-none mb-4 no-print', '', { id: 'vf-aprovada-banner' });

        // Bloco 01 — Dados da Vistoria (Cabeçalho)
        let bloco01 = r.card(
            UI.icon('bi-card-heading', 'me-2') + '01 · Dados da Auditoria',
            UI.row(
                UI.col(4, r.nativeSelect('v-tipo-id', 'Tipo de Auditoria', [{ value: '', text: '-- Selecione o tipo --' }], true)) +
                UI.col(2, r.nativeSelect('v-base-id', 'Base', [{ value: '', text: '-- Base --' }], true)) +
                UI.col(2, r.nativeSelect('v-obra-id', 'Obra', [{ value: '', text: '-- Selecione a obra --' }], true)) +
                UI.col(2, UI.input('date', 'v-data', true, 'Data da Auditoria', SstApi.todayIso())) +
                UI.col(2, UI.input('month', 'v-competencia', true, 'Mês de Competência', SstApi.currentCompetencia()))
            ) +
            UI.row(
                UI.col(4, UI.input('text', 'v-auditor', false, 'Auditor / Responsável', '')) +
                UI.col(4, UI.input('text', 'v-etapa', false, 'Etapa da Obra', '')) +
                UI.col(4, UI.input('text', 'v-turno', false, 'Turno', ''))
            ) +
            UI.row(
                UI.col(2, UI.input('number', 'v-efetivo-proprio', false, 'Efetivo Próprio', '0', false, '', null, 0, null, 1)) +
                UI.col(2, UI.input('number', 'v-efetivo-terceiro', false, 'Efetivo Terceiro', '0', false, '', null, 0, null, 1)) +
                UI.col(3, r.nativeSelect('v-situacao', 'Situação da Auditoria', [
                    { value: 'em_andamento', text: 'Em andamento' },
                    { value: 'concluida', text: 'Concluída' }
                ])) +
                UI.col(5, UI.div('d-flex align-items-end justify-content-end h-100 pb-3',
                    UI.span('small text-muted', 'Auto-save pronto', { id: 'v-autosave-status' })
                ))
            ) +
            UI.div(
                'd-none',
                UI.row(
                    UI.col(5, UI.input('text', 'v-alojamento-empresa', false, 'Nome da Empresa (Alojamento)', '', false, '', 'Ex.: Nome da empresa responsável pelo alojamento')) +
                    UI.col(7, UI.input('text', 'v-alojamento-endereco', false, 'Endereço do Alojamento', '', false, '', 'Ex.: Rua, nº, bairro, cidade'))
                ),
                { id: 'v-alojamento-fields' }
            ),
            '',
            'mb-4'
        );

        // Painel Sticky de Pontuação e Filtros Rápidos
        let stickySummary = UI.div(
            'sst-sticky-summary mb-4',
            UI.div('', '', { id: 'v-resumo-painel' }) +
            UI.div(
                'd-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-3 border-top no-print',
                UI.div('flex-grow-1', UI.input('text', 'v-busca-checklist', false, '', '', false, 'form-control-sm', null, null, null, null), { style: 'max-width: 340px;' }) +
                UI.div('d-flex flex-wrap gap-1',
                    UI.button('btn-filtro-todos', 'Todos', 'btn-primary btn-sm v-filtro-modo', { 'data-modo': 'todos' }) +
                    UI.button('btn-filtro-pendentes', 'Só não respondidos', 'btn-outline-secondary btn-sm v-filtro-modo', { 'data-modo': 'pendentes' }) +
                    UI.button('btn-filtro-nc', 'Só não conformes', 'btn-outline-danger btn-sm v-filtro-modo', { 'data-modo': 'nc' }) +
                    UI.button('btn-expandir-todos', UI.icon('bi-arrows-expand', 'me-1') + 'Expandir', 'btn-outline-secondary btn-sm') +
                    UI.button('btn-recolher-todos', UI.icon('bi-arrows-collapse', 'me-1') + 'Recolher', 'btn-outline-secondary btn-sm')
                )
            )
        );

        // Bloco 02 — Checklist Dinâmico
        let bloco02 = UI.div('mb-4', '', { id: 'v-checklist-container' });

        // Bloco 03 — Observações Gerais
        let bloco03 = r.card(
            UI.icon('bi-chat-left-text', 'me-2') + '03 · Observações Gerais',
            UI.textarea('Observações da Auditoria', 'v-obs-gerais', 3, ''),
            UI.div('d-flex justify-content-end gap-2 no-print',
                UI.button('btn-salvar-concluir', UI.icon('bi-check-all', 'me-1') + 'Salvar e Concluir Auditoria', 'btn-primary btn-sm')
            ),
            'mb-4'
        );

        let printHeaderWrap = UI.div('', '', { id: 'vf-print-header-wrap' });
        let printFooterWrap = SstApi.buildPrintFooter('Auditoria SST');

        jQuery('.conteudo-interno').html(
            UI.div(
                'leanapp-has-print-header',
                printHeaderWrap + header + lockBanner + bloco01 + stickySummary + bloco02 + bloco03 + printFooterWrap
            )
        );
        jQuery('#v-busca-checklist').attr('placeholder', 'Buscar seção ou critério no checklist...');
        this.bindEvents();
        this.atualizarEstadoWorkflowForm();
        this.atualizarCabecalhoImpressao();
        SstApi.sincronizarBtnMensal(false).then(function()
        {
            jQuery('.nr-tipo').trigger('change');
        });
        SstApi.getNr28Anexo2().then(function(cat)
        {
            if (cat && cat.anexo2)
            {
                jQuery('.nr-anexo2-nr').each(function()
                {
                    let $sel = jQuery(this);
                    if ($sel.children('option').length <= 1)
                    {
                        Object.keys(cat.anexo2).forEach(function(nrKey)
                        {
                            $sel.append(jQuery('<option>', { value: nrKey, text: nrKey + ' (' + cat.anexo2[nrKey].length + ')' }));
                        });
                        if ($sel.attr('data-nr-pre'))
                        {
                            $sel.val($sel.attr('data-nr-pre')).trigger('change');
                        }
                    }
                });
            }
        });
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('.vForm');

        // Cascata Base -> Obras
        jQuery(document).on('change.vForm', '#v-base-id', function()
        {
            self.popularObrasPorBase(jQuery(this).val(), null);
        });

        // Troca de Tipo de Auditoria carrega grupos e itens dinamicamente
        jQuery(document).on('change.vForm', '#v-tipo-id', async function()
        {
            let tipoId = Number(jQuery(this).val());
            if (!tipoId)
            {
                self.tipoAtual = null;
                self.atualizarVisibilidadeAlojamento();
                self.renderChecklist();
                self.atualizarCabecalhoImpressao();
                return;
            }
            await self.carregarTipoChecklist(tipoId);
            self.atualizarCabecalhoImpressao();
        });

        jQuery(document).on('input.vForm change.vForm', '#v-competencia', function()
        {
            self.competenciaEditadaManual = true;
            self.atualizarCabecalhoImpressao();
        });

        jQuery(document).on('change.vForm', '#v-data', function()
        {
            let d = String(jQuery(this).val() || '');
            if (!self.competenciaEditadaManual && !self.vistoriaId && d.length >= 7)
            {
                jQuery('#v-competencia').val(d.substring(0, 7));
            }
        });

        // Atualiza cabeçalho de impressão ao alterar campos de cabeçalho (incluindo alojamento)
        jQuery(document).on('input.vForm change.vForm', '#v-base-id, #v-obra-id, #v-data, #v-competencia, #v-auditor, #v-efetivo-proprio, #v-efetivo-terceiro, #v-alojamento-empresa, #v-alojamento-endereco', function()
        {
            self.atualizarCabecalhoImpressao();
        });

        // Busca e filtros rápidos
        jQuery(document).on('input.vForm', '#v-busca-checklist', function()
        {
            self.filtroBusca = jQuery(this).val().trim().toLowerCase();
            self.renderChecklist();
        });

        jQuery(document).on('click.vForm', '.v-filtro-modo', function()
        {
            self.filtroModo = jQuery(this).data('modo');
            jQuery('.v-filtro-modo').removeClass('btn-primary btn-danger').addClass('btn-outline-secondary');
            jQuery(this).removeClass('btn-outline-secondary btn-outline-danger').addClass(self.filtroModo === 'nc' ? 'btn-danger' : 'btn-primary');
            self.renderChecklist();
        });

        jQuery(document).on('click.vForm', '#btn-expandir-todos', function()
        {
            if (!self.tipoAtual)
            {
                return;
            }
            (self.tipoAtual.grupos || []).forEach(function(g)
            {
                self.expandedGroups[g.id] = true;
            });
            self.renderChecklist();
        });

        jQuery(document).on('click.vForm', '#btn-recolher-todos', function()
        {
            self.expandedGroups = {};
            self.renderChecklist();
        });

        // Expandir/recolher grupo individual
        jQuery(document).on('click.vForm', '.sst-group-header', function()
        {
            let gid = Number(jQuery(this).data('gid'));
            self.expandedGroups[gid] = !self.expandedGroups[gid];
            jQuery('#sst-group-body-' + gid).toggleClass('d-none', !self.expandedGroups[gid]);
        });

        jQuery(document).on('change.vForm', '#v-situacao', function()
        {
            self.atualizarEstadoWorkflowForm();
        });

        // Clique em botão de status de um item (Auto-save!)
        jQuery(document).on('click.vForm', '.sst-status-btn', async function()
        {
            if (self.ehSomenteLeitura())
            {
                return;
            }
            let $btn = jQuery(this);
            let itemId = Number($btn.data('item-id'));
            let status = String($btn.data('status'));
            await self.salvarRespostaItem(itemId, status);
        });

        // Salvar detalhes do item (Observação, Plano de Ação e NR-28)
        jQuery(document).on('click.vForm', '.btn-salvar-detalhe-item', async function()
        {
            if (self.ehSomenteLeitura())
            {
                return;
            }
            let itemId = Number(jQuery(this).data('item-id'));
            let resp = self.respostas[itemId];
            if (!resp || !resp.status)
            {
                SstApi.toast('Selecione primeiro um status para este critério.', 'warning');
                return;
            }
            await self.salvarRespostaItem(itemId, resp.status, true);
        });

        // Filtro e seleção oficial Anexo II NR-28 (2026) por item da vistoria
        jQuery(document).on('change.vForm input.vForm', '.nr-anexo2-nr, .nr-anexo2-busca', async function()
        {
            let $row = jQuery(this).closest('.sst-item-row');
            let cat = await SstApi.getNr28Anexo2();
            let anexo2 = (cat && cat.anexo2) ? cat.anexo2 : {};
            let nrSel = String($row.find('.nr-anexo2-nr').val() || '');
            let q = String($row.find('.nr-anexo2-busca').val() || '').trim().toLowerCase();
            let $selItem = $row.find('.nr-anexo2-item');
            let chaves = nrSel && anexo2[nrSel] ? [nrSel] : Object.keys(anexo2);
            let lista = [];
            for (let k = 0; k < chaves.length; k++)
            {
                let nrKey = chaves[k];
                let arr = anexo2[nrKey] || [];
                for (let i = 0; i < arr.length; i++)
                {
                    let it = arr[i];
                    if (q && !(nrKey + ' ' + it[0] + ' ' + it[1]).toLowerCase().includes(q))
                    {
                        continue;
                    }
                    lista.push({ nr: nrKey, subitem: it[0], codigo: it[1], grau: it[2], tipo: it[3] });
                    if (lista.length >= 120) break;
                }
                if (lista.length >= 120) break;
            }
            $selItem.empty();
            if (!lista.length)
            {
                $selItem.append(jQuery('<option>', { value: '', text: 'Sem resultados no Anexo II (2026)' }));
                return;
            }
            $selItem.append(jQuery('<option>', { value: '', text: 'Selecione para preencher (' + lista.length + (lista.length >= 120 ? '+' : '') + ')...' }));
            lista.forEach(function(item)
            {
                let txt = item.nr + ' · ' + item.subitem + ' [' + item.codigo + ' · ' + item.grau + ' · ' + item.tipo + ']';
                if (txt.length > 96)
                {
                    txt = txt.substring(0, 93) + '... [' + item.codigo + ']';
                }
                $selItem.append(
                    jQuery('<option>', { value: item.codigo, text: txt })
                        .data('nr', item.nr)
                        .data('subitem', item.subitem)
                        .data('codigo', item.codigo)
                        .data('grau', item.grau)
                        .data('tipo', item.tipo)
                );
            });
        });

        jQuery(document).on('change.vForm', '.nr-anexo2-item', function()
        {
            let $opt = jQuery(this).find('option:selected');
            let cod = $opt.data('codigo');
            if (!cod) return;
            let $row = jQuery(this).closest('.sst-item-row');
            $row.find('.nr-norma').val($opt.data('nr') || '');
            $row.find('.nr-subitem').val($opt.data('subitem') || '');
            $row.find('.nr-codigo').val(cod || '');
            $row.find('.nr-tipo').val($opt.data('tipo') || 'S');
            $row.find('.nr-grau').val($opt.data('grau') || 'I2');
            $row.find('.nr-fonte').val('NR-28 Atualizada 2026 (Portarias MTE nº 104 e nº 1.758/2026)');
            $row.find('.nr-tipo').trigger('change');
        });

        jQuery(document).on('change.vForm input.vForm', '.nr-tipo, .nr-grau, .nr-empregados, .nr-reinc', function()
        {
            let $row = jQuery(this).closest('.sst-item-row');
            let empPadrao = Number(jQuery('#v-qtd-trabalhadores').val() || 10);
            let est = SstApi.calcularMultaNr28Local({
                tipo_sm: $row.find('.nr-tipo').val() || 'S',
                grau_i: $row.find('.nr-grau').val() || 'I2',
                total_empregados: $row.find('.nr-empregados').val() || empPadrao || 10,
                reincidencia_confirmada: $row.find('.nr-reinc').val() === '1'
            });
            $row.find('.nr-badge-multa-live').text(
                'Multa NR-28: R$ ' + est.media_reais.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
                ' (' + est.btn_min + '-' + est.btn_max + ' BTN × R$ ' + Number(est.btn_valor || 1.8917).toFixed(4).replace('.', ',') + ' · ' + est.faixa_empregados + ')'
            );
        });

        // Auto-save ao editar a caixa de observação de um item já avaliado
        jQuery(document).on('change.vForm', '.sst-item-obs', async function()
        {
            if (self.ehSomenteLeitura())
            {
                return;
            }
            let $row = jQuery(this).closest('.sst-item-row');
            let itemId = Number(String($row.attr('id') || '').replace('sst-item-row-', ''));
            let resp = self.respostas[itemId];
            if (!itemId || !resp || !resp.status)
            {
                return;
            }
            let novoTexto = String(jQuery(this).val() || '');
            if (novoTexto !== String(resp.observacao || ''))
            {
                await self.salvarRespostaItem(itemId, resp.status, false);
            }
        });

        // Upload de foto em um item
        jQuery(document).on('change.vForm', '.sst-foto-input', async function()
        {
            if (self.ehSomenteLeitura())
            {
                return;
            }
            let input = this;
            let itemId = Number(jQuery(input).data('item-id'));
            let file = input.files && input.files[0];
            if (!file)
            {
                return;
            }

            let ok = await self.garantirVistoriaCriada();
            if (!ok)
            {
                return;
            }

            let reader = new FileReader();
            reader.onload = async function(e)
            {
                let res = await SstApi.post('vistorias/foto/' + self.vistoriaId, {
                    item_id: itemId,
                    imagem_base64: e.target.result,
                    legenda: file.name
                });
                if (!self.respostas[itemId])
                {
                    self.respostas[itemId] = { item_id: itemId, status: 'pendente_evidencia', observacao: '', fotos: [] };
                }
                if (!Array.isArray(self.respostas[itemId].fotos))
                {
                    self.respostas[itemId].fotos = [];
                }
                self.respostas[itemId].fotos.push(res.data);
                SstApi.toast('Anexo adicionado ao critério!');
                self.atualizarItemNoDom(itemId);
            };
            reader.readAsDataURL(file);
        });

        // Remover foto/anexo
        jQuery(document).on('click.vForm', '.btn-rem-foto', async function()
        {
            if (self.ehSomenteLeitura())
            {
                return;
            }
            let fotoId = Number(jQuery(this).data('foto-id'));
            let itemId = Number(jQuery(this).data('item-id'));
            await SstApi.del('vistorias/foto/' + fotoId);
            if (self.respostas[itemId] && Array.isArray(self.respostas[itemId].fotos))
            {
                self.respostas[itemId].fotos = self.respostas[itemId].fotos.filter(function(f)
                {
                    return Number(f.id) !== fotoId;
                });
            }
            SstApi.toast('Anexo removido.');
            self.atualizarItemNoDom(itemId);
        });

        // Salvar cabeçalho / vistoria e retornar à lista de auditorias
        jQuery(document).on('click.vForm', '#btn-salvar-vistoria', async function()
        {
            if (self.ehSomenteLeitura())
            {
                SstApi.toast('Auditoria aprovada e concluída; edição bloqueada.', 'warning');
                return;
            }
            await self.salvarCabecalho(true);
        });

        jQuery(document).on('click.vForm', '#btn-salvar-concluir', async function()
        {
            if (self.ehSomenteLeitura())
            {
                SstApi.toast('Auditoria aprovada e concluída; edição bloqueada.', 'warning');
                return;
            }
            jQuery('#v-situacao').val('concluida');
            self.atualizarEstadoWorkflowForm();
            await self.salvarCabecalho(true);
        });

        jQuery(document).on('click.vForm', '#btn-aprovar-vistoria-form', function()
        {
            if (!self.vistoriaId || self.ehSomenteLeitura())
            {
                return;
            }
            let $btn = jQuery(this);
            if (String($btn.attr('data-bloqueada') || '') === '1')
            {
                let sit = String($btn.attr('data-situacao') || 'em_andamento');
                let abertos = Number($btn.attr('data-abertos') || 0);
                if (sit !== 'concluida')
                {
                    SstApi.toast('Conclua a auditoria (Situação: Concluída) e todos os planos de ação antes de aprová-la.', 'warning');
                    return;
                }
                SstApi.toast('Não é possível aprovar: ainda há ' + abertos + ' plano(s) de ação em aberto nesta auditoria. Conclua todos os planos de ação primeiro.', 'warning');
                return;
            }

            SstApi.confirm(
                'Aprovar Auditoria Realizada',
                'Deseja aprovar e concluir definitivamente a Auditoria #' + self.vistoriaId + '? Todos os planos de ação já foram concluídos. Após aprovada, a edição ficará bloqueada (somente visualizar, imprimir ou excluir).',
                async function()
                {
                    await SstApi.post('vistorias/aprovar/' + self.vistoriaId, {});
                    SstApi.toast('Auditoria aprovada e concluída! Edição bloqueada.');
                    self.aprovada = true;
                    self.atualizarEstadoWorkflowForm();
                    self.renderChecklist();
                }
            );
        });

        jQuery(document).on('click.vForm', '#btn-excluir-vistoria-form', function()
        {
            if (!self.vistoriaId || !self.fromValidacao)
            {
                return;
            }
            let executarExclusao = async function()
            {
                await SstApi.del('vistorias/' + self.vistoriaId);
                SstApi.toast('Auditoria excluída com sucesso.');
                window.location.hash = self.returnHash;
            };

            if (self.ehSomenteLeitura())
            {
                SstApi.confirmDuplo(
                    '1ª Confirmação — Excluir Auditoria Aprovada',
                    'A Auditoria #' + self.vistoriaId + ' já foi aprovada e concluída e está bloqueada para edição. Deseja realmente iniciar a exclusão?',
                    '2ª Confirmação — Exclusão Definitiva',
                    'TEM CERTEZA ABSOLUTA? Todos os dados, respostas, fotos e planos de ação desta auditoria aprovada serão excluídos permanentemente. Confirma a exclusão?',
                    executarExclusao
                );
                return;
            }

            SstApi.confirm(
                'Excluir Auditoria',
                'Deseja excluir permanentemente a Auditoria #' + self.vistoriaId + '?',
                executarExclusao
            );
        });

        // Imprimir / PDF — exibe exclusivamente itens pontuados
        jQuery(document).on('click.vForm', '#btn-imprimir-vistoria', function()
        {
            self.prepararImpressao();
            window.print();
        });

        jQuery(window).off('beforeprint.vForm').on('beforeprint.vForm', function()
        {
            if (jQuery('#vf-print-header-wrap').length)
            {
                self.prepararImpressao();
            }
        });
    }

    prepararImpressao()
    {
        let pontuados = ['conforme', 'parcial', 'nao_conforme', 'reincidente'];
        if (this.tipoAtual)
        {
            let self = this;
            (this.tipoAtual.grupos || []).forEach(function(g)
            {
                let temPontuado = (g.itens || []).some(function(it)
                {
                    let rIt = self.respostas[it.id];
                    return !!(rIt && pontuados.includes(rIt.status));
                });
                self.expandedGroups[g.id] = temPontuado;
            });
            this.renderChecklist();
        }
        this.atualizarCabecalhoImpressao();
    }

    atualizarCabecalhoImpressao()
    {
        let baseId = jQuery('#v-base-id').val() || '';
        let baseObj = this.bases.find(function(b) { return String(b.id) === String(baseId); }) || null;
        let obraId = jQuery('#v-obra-id').val() || '';
        let obraObj = this.obras.find(function(o) { return String(o.id) === String(obraId); }) || null;
        let tipoId = jQuery('#v-tipo-id').val() || '';
        let tipoObj = this.tipos.find(function(t) { return String(t.id) === String(tipoId); }) || null;

        let baseCode = baseObj ? baseObj.codigo : '';
        let obraNome = obraObj ? obraObj.nome : '';
        let subtitle = (baseCode && obraNome) ? (baseCode + ' — ' + obraNome) : (obraNome || '');

        let st = this.calcularResumo();
        let ep = Number(jQuery('#v-efetivo-proprio').val() || 0);
        let et = Number(jQuery('#v-efetivo-terceiro').val() || 0);
        let empAloj = (jQuery('#v-alojamento-empresa').val() || '').trim();
        let endAloj = (jQuery('#v-alojamento-endereco').val() || '').trim();

        let compVal = (jQuery('#v-competencia').val() || '').trim() || String(jQuery('#v-data').val() || '').substring(0, 7);
        let metaItems = [
            { label: 'Nota Ponderada', value: SstApi.formatNota(st.nota) },
            { label: 'Data da Auditoria', value: SstApi.formatDate(jQuery('#v-data').val()) },
            { label: 'Mês de Competência', value: SstApi.formatCompetencia(compVal) },
            { label: 'Auditor', value: jQuery('#v-auditor').val() || '—' },
            { label: 'Efetivo (Próp. / Terc.)', value: ep + ' próprio(s) · ' + et + ' terceiro(s)' }
        ];
        if (this.ehTipoAlojamento() || empAloj || endAloj)
        {
            metaItems.push({ label: 'Empresa (Alojamento)', value: empAloj || '—' });
            metaItems.push({ label: 'Endereço do Alojamento', value: endAloj || '—' });
        }

        let headerHtml = SstApi.buildPrintHeader({
            eyebrow: 'RELATÓRIO DE AUDITORIA / VISTORIA DE SEGURANÇA · SST',
            title: tipoObj ? tipoObj.nome.toUpperCase() : 'AUDITORIA SST',
            subtitle: subtitle + ' · NOTA: ' + SstApi.formatNota(st.nota),
            base: baseObj,
            metaItems: metaItems
        });

        let notaBadge = st.nota === null ? 'bg-secondary' : (st.nota >= 95 ? 'bg-success' : 'bg-warning text-dark');
        let notaBar = UI.div(
            'print-only d-flex align-items-center justify-content-between p-2 mb-2 border rounded bg-light',
            UI.div('small fw-bold',
                'Itens Pontuados — Conformes: ' + st.cont.conforme +
                ' | Parciais: ' + st.cont.parcial +
                ' | Não conformes: ' + st.cont.nao_conforme +
                ' | Reincidentes: ' + st.cont.reincidente
            ) +
            UI.span('badge fs-6 ' + notaBadge, 'Nota Ponderada: ' + SstApi.formatNota(st.nota))
        );

        jQuery('#vf-print-header-wrap').html(headerHtml + notaBar);
    }

    async inicializarDados()
    {
        let [tipos, bases, obras] = await Promise.all([
            SstApi.get('tiposvistoria', { ativo: 1 }),
            SstApi.get('bases', { ativo: 1 }),
            SstApi.get('obras', { ativo: 1 })
        ]);

        this.tipos = tipos || [];
        this.bases = bases || [];
        this.obras = obras || [];

        let $tipo = jQuery('#v-tipo-id').empty().append(jQuery('<option>', { value: '', text: '-- Selecione o tipo --' }));
        this.tipos.forEach(function(t)
        {
            $tipo.append(jQuery('<option>', { value: t.id, text: t.nome + ' (' + t.total_itens + ' itens)' }));
        });

        let $base = jQuery('#v-base-id').empty().append(jQuery('<option>', { value: '', text: '-- Base --' }));
        this.bases.forEach(function(b)
        {
            $base.append(jQuery('<option>', { value: b.id, text: b.codigo + ' — ' + b.nome }));
        });

        if (this.vistoriaId)
        {
            await this.carregarVistoriaExistente(this.vistoriaId);
        }
        else if (this.tipos.length > 0)
        {
            // Pré-seleciona o primeiro tipo ("Avaliação por critério") e primeira base para agilizar
            jQuery('#v-tipo-id').val(this.tipos[0].id);
            if (this.bases.length > 0)
            {
                jQuery('#v-base-id').val(this.bases[0].id);
                this.popularObrasPorBase(this.bases[0].id, null);
            }
            await this.carregarTipoChecklist(this.tipos[0].id);
        }

        this.atualizarCabecalhoImpressao();

        // Se aberto com ?print=1, aciona impressão após renderizar
        if (window.location.hash.includes('print=1'))
        {
            setTimeout(function()
            {
                jQuery('#btn-imprimir-vistoria').trigger('click');
            }, 600);
        }
    }

    popularObrasPorBase(baseId, obraSelecionada)
    {
        let $obra = jQuery('#v-obra-id').empty().append(jQuery('<option>', { value: '', text: '-- Selecione a obra --' }));
        this.obras.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
        if (obraSelecionada)
        {
            $obra.val(obraSelecionada);
        }
    }

    async carregarVistoriaExistente(id)
    {
        let v = await SstApi.get('vistorias/' + id);
        if (!v)
        {
            return;
        }
        jQuery('#v-tipo-id').val(v.tipo_vistoria_id).prop('disabled', true);
        jQuery('#v-base-id').val(v.base_id);
        this.popularObrasPorBase(v.base_id, v.obra_id);
        jQuery('#v-data').val(v.data_vistoria || SstApi.todayIso());
        jQuery('#v-competencia').val(v.competencia || String(v.data_vistoria || SstApi.todayIso()).substring(0, 7));
        this.competenciaEditadaManual = true;
        jQuery('#v-auditor').val(v.auditor || '');
        jQuery('#v-etapa').val(v.etapa_obra || '');
        jQuery('#v-turno').val(v.turno || '');
        let epVal = (v.efetivo_proprio !== null && v.efetivo_proprio !== undefined)
            ? Number(v.efetivo_proprio)
            : Number(v.qtd_trabalhadores || 0);
        let etVal = (v.efetivo_terceiro !== null && v.efetivo_terceiro !== undefined)
            ? Number(v.efetivo_terceiro)
            : 0;
        jQuery('#v-efetivo-proprio').val(epVal);
        jQuery('#v-efetivo-terceiro').val(etVal);
        jQuery('#v-situacao').val(v.situacao || 'em_andamento');
        jQuery('#v-alojamento-empresa').val(v.empresa_alojamento || '');
        jQuery('#v-alojamento-endereco').val(v.endereco_alojamento || '');
        jQuery('#v-obs-gerais').val(v.observacoes_gerais || '');

        this.vistoriaData = v;
        this.aprovada = Number(v.aprovada) === 1;
        this.respostas = v.respostas || {};
        await this.carregarTipoChecklist(v.tipo_vistoria_id);
        this.atualizarEstadoWorkflowForm();
    }

    ehSomenteLeitura()
    {
        return Boolean(this.aprovada);
    }

    contarPlanosAbertos()
    {
        let resps = Object.values(this.respostas || {});
        return resps.filter(function(r)
        {
            return r && r.plano_acao && r.plano_acao.status !== 'Concluída';
        }).length;
    }

    atualizarEstadoWorkflowForm()
    {
        let ro = this.ehSomenteLeitura();
        let $banner = jQuery('#vf-aprovada-banner');
        if (ro)
        {
            $banner.removeClass('d-none').html(
                UI.icon('bi-shield-lock-fill', 'me-2') +
                UI.strong('Auditoria Aprovada e Concluída (Somente Leitura) — ') +
                'Todos os planos de ação foram concluídos e a auditoria foi aprovada. A edição está bloqueada; apenas visualização, impressão ou exclusão (com 2 avisos) são permitidas.'
            );
            jQuery('.leanapp-page-header h1, .leanapp-page-header h2, .leanapp-page-header .h3').first().text('Auditoria #' + this.vistoriaId + ' · Aprovada (Somente Leitura)');
            SstApi.setPageTitle('Auditoria #' + this.vistoriaId + ' (Somente Leitura)', this.returnHash);
        }
        else
        {
            $banner.addClass('d-none').empty();
        }

        jQuery('#btn-salvar-vistoria, #btn-salvar-concluir').toggleClass('d-none', ro);
        jQuery('#btn-excluir-vistoria-form').toggleClass('d-none', !(ro && this.fromValidacao));

        let $btnAprovar = jQuery('#btn-aprovar-vistoria-form');
        if (!this.vistoriaId || ro)
        {
            $btnAprovar.addClass('d-none');
        }
        else
        {
            let sit = jQuery('#v-situacao').val() || 'em_andamento';
            let abertos = this.contarPlanosAbertos();
            let liberado = (sit === 'concluida' && abertos === 0);
            $btnAprovar.removeClass('d-none');
            if (liberado)
            {
                $btnAprovar
                    .removeClass('btn-outline-secondary opacity-75')
                    .addClass('btn-success')
                    .attr('data-bloqueada', '0')
                    .attr('title', 'Aprovar e concluir definitivamente (bloqueia edição)')
                    .html(UI.icon('bi-check-circle', 'me-1') + 'Aprovar Auditoria');
            }
            else
            {
                $btnAprovar
                    .removeClass('btn-success')
                    .addClass('btn-outline-secondary opacity-75')
                    .attr('data-bloqueada', '1')
                    .attr('data-situacao', sit)
                    .attr('data-abertos', String(abertos))
                    .attr('title', sit !== 'concluida'
                        ? 'Conclua a auditoria antes de aprová-la'
                        : ('Conclua os ' + abertos + ' plano(s) de ação em aberto para liberar'))
                    .html(UI.icon('bi-lock', 'me-1') + 'Aprovar Auditoria');
            }
        }

        jQuery('#v-base-id, #v-obra-id, #v-data, #v-competencia, #v-auditor, #v-etapa, #v-turno, #v-efetivo-proprio, #v-efetivo-terceiro, #v-situacao, #v-alojamento-empresa, #v-alojamento-endereco, #v-obs-gerais').prop('disabled', ro);
    }

    ehTipoAlojamento()
    {
        let tipo = this.tipoAtual;
        if (!tipo)
        {
            let tid = Number(jQuery('#v-tipo-id').val() || 0);
            tipo = this.tipos.find(function(x) { return Number(x.id) === tid; }) || null;
        }
        if (!tipo)
        {
            return false;
        }
        let cod = String(tipo.codigo || '').toLowerCase();
        let nome = String(tipo.nome || '').toLowerCase();
        return cod.includes('alojamento') || nome.includes('alojamento');
    }

    atualizarVisibilidadeAlojamento()
    {
        let mostrar = this.ehTipoAlojamento();
        jQuery('#v-alojamento-fields').toggleClass('d-none', !mostrar);
    }

    async carregarTipoChecklist(tipoId)
    {
        this.tipoAtual = await SstApi.get('tiposvistoria/' + tipoId);
        this.atualizarVisibilidadeAlojamento();
        this.expandedGroups = {};
        if (this.tipoAtual && this.tipoAtual.grupos && this.tipoAtual.grupos.length > 0)
        {
            this.expandedGroups[this.tipoAtual.grupos[0].id] = true;
        }
        this.renderResumo();
        this.renderChecklist();
    }

    /**
     * Garante que o cabeçalho da vistoria já foi criado no SQLite antes de auto-salvar um item.
     */
    async garantirVistoriaCriada()
    {
        if (this.vistoriaId)
        {
            return true;
        }
        let tipoId = Number(jQuery('#v-tipo-id').val());
        let baseId = Number(jQuery('#v-base-id').val());
        let obraId = Number(jQuery('#v-obra-id').val());
        let data = jQuery('#v-data').val();

        if (!tipoId || !baseId || !obraId || !data)
        {
            SstApi.toast('Preencha Tipo de Auditoria, Base, Obra e Data no cabeçalho antes de responder os critérios.', 'warning');
            return false;
        }

        let res = await SstApi.post('vistorias', this.coletarCabecalho());
        this.vistoriaId = Number(res.data.id);
        jQuery('#v-tipo-id').prop('disabled', true);
        SstApi.setPageTitle('Auditoria #' + this.vistoriaId, this.returnHash);
        this.atualizarEstadoWorkflowForm();
        return true;
    }

    coletarCabecalho()
    {
        let ep = Number(jQuery('#v-efetivo-proprio').val() || 0);
        let et = Number(jQuery('#v-efetivo-terceiro').val() || 0);
        let dataVist = jQuery('#v-data').val();
        let comp = (jQuery('#v-competencia').val() || '').trim() || String(dataVist || '').substring(0, 7);
        return {
            tipo_vistoria_id: Number(jQuery('#v-tipo-id').val()),
            base_id: Number(jQuery('#v-base-id').val()),
            obra_id: Number(jQuery('#v-obra-id').val()),
            data_vistoria: dataVist,
            competencia: comp,
            auditor: jQuery('#v-auditor').val(),
            etapa_obra: jQuery('#v-etapa').val(),
            turno: jQuery('#v-turno').val(),
            efetivo_proprio: ep,
            efetivo_terceiro: et,
            qtd_trabalhadores: ep + et,
            situacao: jQuery('#v-situacao').val(),
            empresa_alojamento: (jQuery('#v-alojamento-empresa').val() || '').trim(),
            endereco_alojamento: (jQuery('#v-alojamento-endereco').val() || '').trim(),
            observacoes_gerais: jQuery('#v-obs-gerais').val()
        };
    }

    async salvarCabecalho(redirecionar)
    {
        let payload = this.coletarCabecalho();
        if (!payload.tipo_vistoria_id || !payload.base_id || !payload.obra_id || !payload.data_vistoria)
        {
            SstApi.toast('Preencha Tipo de Auditoria, Base, Obra e Data.', 'warning');
            return;
        }

        if (this.vistoriaId)
        {
            await SstApi.put('vistorias/' + this.vistoriaId, payload);
        }
        else
        {
            let res = await SstApi.post('vistorias', payload);
            this.vistoriaId = Number(res.data.id);
            jQuery('#v-tipo-id').prop('disabled', true);
            this.atualizarEstadoWorkflowForm();
        }

        SstApi.toast('Auditoria salva com sucesso!');
        if (redirecionar)
        {
            window.location.hash = this.returnHash;
        }
    }

    async salvarRespostaItem(itemId, status, exibirToast = false)
    {
        let ok = await this.garantirVistoriaCriada();
        if (!ok)
        {
            return;
        }

        jQuery('#v-autosave-status').text('Salvando item...');
        let $row = jQuery('#sst-item-row-' + itemId);
        let obs = $row.find('.sst-item-obs').val() || '';
        let textoPadraoConforme = 'Item conforme norma.';

        // Ao marcar Conforme sem texto digitado, sugere "Item conforme norma." mantendo editável
        if (status === 'conforme' && !obs.trim())
        {
            obs = textoPadraoConforme;
            $row.find('.sst-item-obs').val(obs);
        }
        else if (status !== 'conforme' && obs.trim() === textoPadraoConforme)
        {
            obs = '';
            $row.find('.sst-item-obs').val('');
        }

        let payload = {
            item_id: itemId,
            status: status,
            observacao: obs
        };

        // Coleta Plano de Ação e NR-28 se visíveis/preenchidos
        if (status === 'nao_conforme' || status === 'reincidente')
        {
            payload.plano_acao = {
                assunto: $row.find('.pa-assunto').val() || $row.data('item-desc') || '',
                responsavel: $row.find('.pa-responsavel').val() || '',
                empresa: $row.find('.pa-empresa').val() || '',
                descricao_achado: obs,
                acao_corretiva: $row.find('.pa-acao').val() || '',
                prazo: $row.find('.pa-prazo').val() || '',
                data_conclusao: $row.find('.pa-conclusao').val() || '',
                status: $row.find('.pa-status').val() || 'Aberta',
                observacoes_fechamento: $row.find('.pa-obs-fech').val() || ''
            };
            payload.nr28 = {
                norma: $row.find('.nr-norma').val() || '',
                subitem_legal: $row.find('.nr-subitem').val() || '',
                codigo_infracao: $row.find('.nr-codigo').val() || '',
                tipo_sm: $row.find('.nr-tipo').val() || '',
                grau_i: $row.find('.nr-grau').val() || '',
                total_empregados: $row.find('.nr-empregados').val() || '',
                reincidencia_confirmada: $row.find('.nr-reinc').val() === '1' ? 1 : 0,
                validador: $row.find('.nr-validador').val() || '',
                data_validacao: $row.find('.nr-data-val').val() || '',
                fonte_tabela: $row.find('.nr-fonte').val() || ''
            };
        }

        await SstApi.post('vistorias/responder/' + this.vistoriaId, payload);

        let fotosAtuais = (this.respostas[itemId] && this.respostas[itemId].fotos) ? this.respostas[itemId].fotos : [];
        this.respostas[itemId] = {
            item_id: itemId,
            status: status,
            observacao: obs,
            fotos: fotosAtuais,
            plano_acao: payload.plano_acao || null,
            nr28: payload.nr28 || null
        };

        jQuery('#v-autosave-status').text('Salvo automaticamente às ' + new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' }));
        if (exibirToast)
        {
            SstApi.toast('Detalhes do critério salvos!');
        }

        this.atualizarItemNoDom(itemId);
        this.renderResumo();
        this.atualizarEstadoWorkflowForm();
    }

    /**
     * Calcula estatísticas e nota ponderada parcial em tempo real:
     * quando os grupos possuem peso_grupo (ex.: Auditoria Padrão), usa o peso de cada grupo;
     * caso contrário, usa o peso individual de cada critério.
     */
    calcularResumo()
    {
        let total = 0;
        let respondidos = 0;
        let cont = { conforme: 0, parcial: 0, nao_conforme: 0, reincidente: 0, na: 0, pendente: 0 };
        let pesoObtido = 0;
        let pesoAplicavel = 0;
        let fatorParcial = this.tipoAtual ? Number(this.tipoAtual.peso_parcial_fator || 0.5) : 0.5;

        let grupos = (this.tipoAtual && this.tipoAtual.grupos) ? this.tipoAtual.grupos : [];
        let usaPesoGrupo = grupos.some(function(g) { return Number(g.peso_grupo || 0) > 0; });
        let totalObtGrupos = 0;
        let totalAplGrupos = 0;
        let notaPorGrupo = {};
        let self = this;

        grupos.forEach(function(g)
        {
            let gObt = 0;
            let gApl = 0;
            let gPeso = Number(g.peso_grupo || 0);

            (g.itens || []).forEach(function(it)
            {
                total++;
                let r = self.respostas[it.id];
                if (!r || !r.status)
                {
                    return;
                }
                respondidos++;
                if (Number(r.grupo_peso_snapshot || 0) > 0)
                {
                    if (gPeso <= 0) gPeso = Number(r.grupo_peso_snapshot);
                    usaPesoGrupo = true;
                }
                let peso = Number(r.peso_snapshot || it.peso || 1);
                if (r.status === 'conforme')
                {
                    cont.conforme++;
                    pesoObtido += peso;
                    pesoAplicavel += peso;
                    gObt += peso;
                    gApl += peso;
                }
                else if (r.status === 'parcial')
                {
                    cont.parcial++;
                    pesoObtido += (peso * fatorParcial);
                    pesoAplicavel += peso;
                    gObt += (peso * fatorParcial);
                    gApl += peso;
                }
                else if (r.status === 'nao_conforme')
                {
                    cont.nao_conforme++;
                    pesoAplicavel += peso;
                    gApl += peso;
                }
                else if (r.status === 'reincidente')
                {
                    cont.reincidente++;
                    pesoAplicavel += peso;
                    gApl += peso;
                }
                else if (r.status === 'na')
                {
                    cont.na++;
                }
                else
                {
                    cont.pendente++;
                }
            });

            if (gApl > 0)
            {
                let ratio = gObt / gApl;
                notaPorGrupo[g.id] = { nota: ratio * 100, peso_grupo: gPeso > 0 ? gPeso : 1 };
                if (usaPesoGrupo)
                {
                    let pg = gPeso > 0 ? gPeso : 1;
                    totalObtGrupos += (pg * ratio);
                    totalAplGrupos += pg;
                }
            }
        });

        let nota = usaPesoGrupo
            ? (totalAplGrupos > 0 ? ((totalObtGrupos / totalAplGrupos) * 100) : null)
            : (pesoAplicavel > 0 ? ((pesoObtido / pesoAplicavel) * 100) : null);

        return { total: total, respondidos: respondidos, cont: cont, nota: nota, usaPesoGrupo: usaPesoGrupo, notaPorGrupo: notaPorGrupo };
    }

    renderResumo()
    {
        let r = UI.getRenderer();
        let st = this.calcularResumo();
        let pctResp = st.total > 0 ? Math.round((st.respondidos / st.total) * 100) : 0;
        let notaTone = st.nota === null ? 'secondary' : (st.nota >= 95 ? 'success' : 'warning');

        let linhaTopo = UI.div(
            'd-flex flex-wrap align-items-center justify-content-between gap-2 mb-2',
            UI.div('',
                UI.strong(st.respondidos + ' / ' + st.total + ' itens avaliados') +
                UI.span('ms-2 text-muted small', '(' + pctResp + '% preenchido)')
            ) +
            UI.div('d-flex align-items-center gap-2',
                (st.usaPesoGrupo ? r.statusBadge('Ponderada por Peso Grupo', 'info') : '') +
                UI.span('small text-muted', 'Nota ponderada parcial:') +
                r.statusBadge(SstApi.formatNota(st.nota), notaTone, 'fs-6')
            )
        );

        let chips = UI.div(
            'd-flex flex-wrap gap-2 mt-2',
            r.statusBadge('Conformes: ' + st.cont.conforme, 'success') +
            r.statusBadge('Parciais: ' + st.cont.parcial, 'warning') +
            r.statusBadge('Não conformes: ' + st.cont.nao_conforme, 'danger') +
            r.statusBadge('Reincidentes: ' + st.cont.reincidente, 'danger') +
            r.statusBadge('N/A: ' + st.cont.na, 'secondary') +
            r.statusBadge('Não verif. / Pendentes: ' + st.cont.pendente, 'info')
        );

        let ncTotal = st.cont.nao_conforme + st.cont.reincidente;
        let alertaNr = ncTotal > 0
            ? UI.div('alert alert-warning py-2 px-3 small mt-2 mb-0',
                UI.icon('bi-exclamation-triangle-fill', 'me-1') +
                ncTotal + ' item(ns) não conforme(s) ou reincidente(s) — verifique Plano de Ação e Enquadramento NR-28.')
            : '';

        jQuery('#v-resumo-painel').html(linhaTopo + r.leanProgress(pctResp, 'primary', '7px') + chips + alertaNr);

        if (st.notaPorGrupo)
        {
            jQuery('.sst-grupo-nota-badge').each(function()
            {
                let gid = jQuery(this).attr('data-gid');
                if (st.notaPorGrupo[gid])
                {
                    jQuery(this).text(SstApi.formatNota(st.notaPorGrupo[gid].nota)).removeClass('d-none');
                }
                else
                {
                    jQuery(this).text('—').addClass('d-none');
                }
            });
        }
        this.atualizarCabecalhoImpressao();
    }

    renderChecklist()
    {
        let r = UI.getRenderer();
        if (!this.tipoAtual || !this.tipoAtual.grupos)
        {
            jQuery('#v-checklist-container').html(r.card('', r.emptyState(
                'bi-ui-checks',
                'Selecione um Tipo de Auditoria',
                'Escolha o tipo no bloco 01 para carregar os grupos e critérios do checklist.'
            )));
            return;
        }

        let self = this;
        let resumoCalc = this.calcularResumo();
        let html = '';
        let gruposVisiveis = 0;

        this.tipoAtual.grupos.forEach(function(g)
        {
            let itensFiltrados = (g.itens || []).filter(function(it)
            {
                let resp = self.respostas[it.id];
                if (self.filtroModo === 'pendentes' && resp && resp.status)
                {
                    return false;
                }
                if (self.filtroModo === 'nc' && (!resp || (resp.status !== 'nao_conforme' && resp.status !== 'reincidente')))
                {
                    return false;
                }
                if (self.filtroBusca)
                {
                    let alvo = (g.codigo + ' ' + g.nome + ' ' + it.codigo + ' ' + it.descricao).toLowerCase();
                    if (!alvo.includes(self.filtroBusca))
                    {
                        return false;
                    }
                }
                return true;
            });

            if (!itensFiltrados.length)
            {
                return;
            }
            gruposVisiveis++;

            let totalGrupo = (g.itens || []).length;
            let respGrupo = (g.itens || []).filter(function(it) { return !!(self.respostas[it.id] && self.respostas[it.id].status); }).length;
            let temPontuadoGrupo = itensFiltrados.some(function(it)
            {
                let rIt = self.respostas[it.id];
                return !!(rIt && ['conforme', 'parcial', 'nao_conforme', 'reincidente'].includes(rIt.status));
            });
            let aberto = !!self.expandedGroups[g.id] || !!self.filtroBusca || self.filtroModo !== 'todos';

            let pesoG = Number(g.peso_grupo || 0);
            let badgePesoG = pesoG > 0 ? r.statusBadge('Peso ' + pesoG, 'info') : '';
            let notaGrupoInfo = resumoCalc.notaPorGrupo ? resumoCalc.notaPorGrupo[g.id] : null;
            let badgeNotaG = notaGrupoInfo
                ? UI.span('badge bg-light text-dark border sst-grupo-nota-badge', SstApi.formatNota(notaGrupoInfo.nota), { 'data-gid': g.id })
                : UI.span('badge bg-light text-dark border sst-grupo-nota-badge d-none', '—', { 'data-gid': g.id });

            let headerHtml = UI.div(
                'sst-group-header d-flex align-items-center justify-content-between gap-2',
                UI.div('',
                    r.statusBadge(SstApi.esc(g.codigo), 'navy', 'me-2') +
                    UI.strong(SstApi.esc(g.nome))
                ) +
                UI.div('d-flex align-items-center gap-2',
                    badgePesoG +
                    badgeNotaG +
                    r.statusBadge(respGrupo + ' / ' + totalGrupo, respGrupo === totalGrupo ? 'success' : 'secondary') +
                    UI.icon('bi-chevron-down', 'text-muted no-print')
                ),
                { 'data-gid': g.id }
            );

            let itensHtml = itensFiltrados.map(function(it)
            {
                return self.renderItemHtml(it);
            }).join('');

            let bodyHtml = UI.div(aberto ? '' : 'd-none', itensHtml, { id: 'sst-group-body-' + g.id });
            let groupCls = 'card leanapp-card mb-3 sst-checklist-group' + (temPontuadoGrupo ? '' : ' sst-grupo-sem-pontuados');
            html += UI.div(groupCls, headerHtml + bodyHtml, { 'data-gid': g.id });
        });

        if (!gruposVisiveis)
        {
            html = r.card('', r.emptyState('bi-search', 'Nenhum critério encontrado', 'Ajuste a busca ou o filtro rápido acima.'));
        }

        jQuery('#v-checklist-container').html(html);
        if (this.ehSomenteLeitura())
        {
            jQuery('#v-checklist-container').find('input, select, textarea, .sst-status-btn').prop('disabled', true);
        }
    }

    renderItemHtml(it)
    {
        let r = UI.getRenderer();
        let resp = this.respostas[it.id] || {};
        let stAtual = resp.status || '';
        let peso = Number(resp.peso_snapshot || it.peso || 1);

        let opcoes = [
            { key: 'conforme', label: 'Conforme' },
            { key: 'parcial', label: 'Atende parcialmente' },
            { key: 'nao_conforme', label: 'Não conforme' },
            { key: 'reincidente', label: 'Reincidente' },
            { key: 'na', label: 'N/A' },
            { key: 'nao_verificado', label: 'Não verificado' },
            { key: 'pendente_evidencia', label: 'Pendente de evidência' }
        ];

        let ro = this.ehSomenteLeitura();
        let botoesHtml = opcoes.map(function(op)
        {
            let ativoCls = stAtual === op.key ? (' active-' + op.key) : '';
            let attrs = { 'data-item-id': it.id, 'data-status': op.key };
            if (ro)
            {
                attrs.disabled = 'disabled';
            }
            return UI.button(
                '',
                op.label,
                'sst-status-btn' + ativoCls,
                attrs
            );
        }).join('');

        // Fotos e PDFs anexados
        let fotosHtml = (resp.fotos || []).map(function(f)
        {
            let fileUrl = SstApi.url(f.arquivo_path);
            let pathLower = String(f.arquivo_path || '').toLowerCase();
            let isPdf = pathLower.endsWith('.pdf') || pathLower.startsWith('data:application/pdf');
            let midiaHtml = isPdf
                ? UI.href(
                    UI.icon('bi-file-earmark-pdf-fill', 'text-danger me-1') +
                    UI.span('small fw-semibold', SstApi.esc(f.legenda || 'Documento PDF')),
                    fileUrl,
                    '_blank',
                    'sst-pdf-chip'
                )
                : UI.href(
                    UI.img(fileUrl, f.legenda || 'Evidência', 'sst-foto-thumb'),
                    fileUrl,
                    '_blank',
                    'd-inline-block'
                );

            let btnRem = ro ? '' : UI.button('', UI.icon('bi-x'), 'btn-danger btn-sm position-absolute top-0 end-0 p-0 px-1 btn-rem-foto no-print', {
                'data-foto-id': f.id,
                'data-item-id': it.id,
                title: 'Remover anexo'
            });

            return UI.div(
                'position-relative d-inline-block',
                midiaHtml + btnRem
            );
        }).join('');

        let acoesLinhaItem = ro
            ? UI.span('small text-muted', UI.icon('bi-lock-fill', 'me-1') + 'Somente leitura')
            : (
                UI.element('label', { class: 'btn btn-outline-secondary btn-sm mb-0', title: 'Capturar pela câmera' },
                    UI.icon('bi-camera', 'me-1') + 'Câmera' +
                    UI.element('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'd-none sst-foto-input', 'data-item-id': it.id })
                ) +
                UI.element('label', { class: 'btn btn-outline-secondary btn-sm mb-0', title: 'Enviar foto ou documento PDF' },
                    UI.icon('bi-paperclip', 'me-1') + 'Arquivo (Foto/PDF)' +
                    UI.element('input', { type: 'file', accept: 'image/*,.pdf', class: 'd-none sst-foto-input', 'data-item-id': it.id })
                ) +
                UI.button('', UI.icon('bi-save', 'me-1') + 'Salvar nota', 'btn-outline-primary btn-sm btn-salvar-detalhe-item', { 'data-item-id': it.id })
            );

        let obsEFoto = UI.row(
            UI.col(6, UI.input('text', '', false, '', resp.observacao || '', ro, 'form-control-sm sst-item-obs')) +
            UI.col(6, UI.div('d-flex flex-wrap align-items-center justify-content-end gap-2 no-print', acoesLinhaItem)),
            'g-2 align-items-center mt-2'
        );

        let fotosWrap = fotosHtml ? UI.div('d-flex flex-wrap gap-2 mt-2', fotosHtml) : '';

        // Bloco de Plano de Ação + NR-28 quando Não conforme ou Reincidente
        let ncBox = '';
        if (stAtual === 'nao_conforme' || stAtual === 'reincidente')
        {
            let pa = resp.plano_acao || {};
            let nr = resp.nr28 || {};
            let permitePlano = !this.tipoAtual || Number(this.tipoAtual.permite_plano_acao) === 1;
            let permiteNr = !this.tipoAtual || Number(this.tipoAtual.permite_nr28) === 1;

            let planoHtml = permitePlano ? UI.div(
                'mb-3',
                UI.h6(UI.icon('bi-clipboard2-pulse', 'me-1') + 'Plano de Ação · Item Não Conforme', 'fw-bold text-warning-emphasis mb-2') +
                UI.row(
                    UI.col(5, UI.input('text', '', false, 'Assunto', pa.assunto || it.descricao, false, 'form-control-sm pa-assunto')) +
                    UI.col(3, UI.input('text', '', false, 'Responsável', pa.responsavel || '', false, 'form-control-sm pa-responsavel')) +
                    UI.col(2, UI.input('text', '', false, 'Empresa / Empreiteira', pa.empresa || '', false, 'form-control-sm pa-empresa')) +
                    UI.col(2, r.nativeSelect('', 'Status', [
                        { value: 'Aberta', text: 'Aberta', selected: (pa.status || 'Aberta') === 'Aberta' },
                        { value: 'Em andamento', text: 'Em andamento', selected: pa.status === 'Em andamento' },
                        { value: 'Aguardando validação', text: 'Aguardando validação', selected: pa.status === 'Aguardando validação' },
                        { value: 'Concluída', text: 'Concluída', selected: pa.status === 'Concluída' }
                    ], false, 'form-select-sm pa-status'))
                ) +
                UI.row(
                    UI.col(6, UI.input('text', '', false, 'Ação Corretiva', pa.acao_corretiva || '', false, 'form-control-sm pa-acao')) +
                    UI.col(3, UI.input('date', '', false, 'Prazo', pa.prazo || '', false, 'form-control-sm pa-prazo')) +
                    UI.col(3, UI.input('date', '', false, 'Conclusão', pa.data_conclusao || '', false, 'form-control-sm pa-conclusao'))
                ) +
                UI.input('text', '', false, 'Observações / Evidência de Fechamento', pa.observacoes_fechamento || '', false, 'form-control-sm pa-obs-fech')
            ) : '';

            let nrEstLive = SstApi.calcularMultaNr28Local({
                tipo_sm: nr.tipo_sm || 'S',
                grau_i: nr.grau_i || ((peso >= 2 || stAtual === 'reincidente') ? 'I3' : 'I2'),
                total_empregados: nr.total_empregados || Number(jQuery('#v-qtd-trabalhadores').val() || 10),
                reincidencia_confirmada: Number(nr.reincidencia_confirmada) === 1 || stAtual === 'reincidente'
            });
            let nrAnexo2Cat = SstApi._nr28Anexo2Cache && SstApi._nr28Anexo2Cache.anexo2 ? SstApi._nr28Anexo2Cache.anexo2 : {};
            let nrMatch = String(nr.norma || it.norma_referencia || '').toUpperCase().match(/NR[-\s]?0*(\d+)/);
            let nrPreKey = nrMatch ? ('NR-' + Number(nrMatch[1])) : '';
            let nrOpts = [{ value: '', text: 'Todas NRs (2026)' }].concat(Object.keys(nrAnexo2Cat).map(function(k)
            {
                return { value: k, text: k + ' (' + nrAnexo2Cat[k].length + ')', selected: k === nrPreKey };
            }));

            let nrHtml = permiteNr ? UI.div(
                'pt-2 border-top',
                UI.div('d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2',
                    UI.h6(UI.icon('bi-shield-exclamation', 'me-1') + 'Enquadramento Indicativo NR-28 (Anexo I / II · 2026)', 'fw-bold text-danger mb-0') +
                    UI.span('badge bg-danger-subtle text-danger nr-badge-multa-live',
                        'Multa NR-28: R$ ' + nrEstLive.media_reais.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
                        ' (' + nrEstLive.btn_min + '-' + nrEstLive.btn_max + ' BTN × R$ ' + Number(nrEstLive.btn_valor || 1.8917).toFixed(4).replace('.', ',') + ' · ' + nrEstLive.faixa_empregados + ')'
                    )
                ) +
                (ro ? '' : UI.row(
                    UI.col(3, r.nativeSelect('', 'Consulta NR (Anexo II)', nrOpts, false, 'form-select-sm nr-anexo2-nr', { 'data-nr-pre': nrPreKey })) +
                    UI.col(3, UI.input('text', '', false, 'Filtrar subitem / código', '', false, 'form-control-sm nr-anexo2-busca')) +
                    UI.col(6, r.nativeSelect('', 'Aplicar Subitem Oficial (Port. 104 e 1.758/26)', [{ value: '', text: 'Selecione a NR ou digite para buscar...' }], false, 'form-select-sm nr-anexo2-item'))
                )) +
                UI.row(
                    UI.col(2, UI.input('text', '', false, 'Norma', nr.norma || it.norma_referencia || '', false, 'form-control-sm nr-norma')) +
                    UI.col(2, UI.input('text', '', false, 'Subitem Legal', nr.subitem_legal || '', false, 'form-control-sm nr-subitem')) +
                    UI.col(2, UI.input('text', '', false, 'Cód. Infração', nr.codigo_infracao || '', false, 'form-control-sm nr-codigo')) +
                    UI.col(2, r.nativeSelect('', 'Tipo (S/M)', [
                        { value: '', text: 'Selecione' },
                        { value: 'S', text: 'S · Segurança', selected: nr.tipo_sm === 'S' },
                        { value: 'M', text: 'M · Medicina', selected: nr.tipo_sm === 'M' }
                    ], false, 'form-select-sm nr-tipo')) +
                    UI.col(2, r.nativeSelect('', 'Grau (I1–I4)', [
                        { value: '', text: 'Selecione' },
                        { value: 'I1', text: 'I1', selected: nr.grau_i === 'I1' },
                        { value: 'I2', text: 'I2', selected: nr.grau_i === 'I2' },
                        { value: 'I3', text: 'I3', selected: nr.grau_i === 'I3' },
                        { value: 'I4', text: 'I4', selected: nr.grau_i === 'I4' }
                    ], false, 'form-select-sm nr-grau')) +
                    UI.col(2, UI.input('number', '', false, 'Empregados', nr.total_empregados || '', false, 'form-control-sm nr-empregados'))
                ) +
                UI.row(
                    UI.col(3, r.nativeSelect('', 'Reincidência formal?', [
                        { value: '0', text: 'Não', selected: Number(nr.reincidencia_confirmada) !== 1 },
                        { value: '1', text: 'Sim (teto 28.3.1.1)', selected: Number(nr.reincidencia_confirmada) === 1 }
                    ], false, 'form-select-sm nr-reinc')) +
                    UI.col(3, UI.input('text', '', false, 'Validador Técnico', nr.validador || '', false, 'form-control-sm nr-validador')) +
                    UI.col(3, UI.input('date', '', false, 'Data Validação', nr.data_validacao || '', false, 'form-control-sm nr-data-val')) +
                    UI.col(3, UI.input('text', '', false, 'Fonte / Versão', nr.fonte_tabela || 'NR-28/2026 (Port. 104 e 1.758/26)', false, 'form-control-sm nr-fonte'))
                )
            ) : '';

            if (planoHtml || nrHtml)
            {
                ncBox = UI.div(
                    'sst-nc-box',
                    planoHtml + nrHtml +
                    (ro ? '' : UI.div('text-end mt-2 no-print',
                        UI.button('', UI.icon('bi-check-lg', 'me-1') + 'Salvar Plano de Ação / NR-28', 'btn-primary btn-sm btn-salvar-detalhe-item', { 'data-item-id': it.id })
                    ))
                );
            }
        }

        let tituloItem = UI.div(
            'd-flex justify-content-between align-items-start gap-2 mb-2',
            UI.div('',
                UI.code(SstApi.esc(it.codigo), 'me-2') +
                UI.strong(SstApi.esc(it.descricao))
            ) +
            r.statusBadge('Peso ' + peso, peso >= 2 ? 'warning' : 'secondary')
        );

        let pontuado = ['conforme', 'parcial', 'nao_conforme', 'reincidente'].includes(stAtual);
        let rowCls = 'sst-item-row' + (pontuado ? ' sst-item-pontuado' : ' sst-nao-pontuado');

        let rowHtml = UI.div(
            rowCls,
            tituloItem +
            UI.div('d-flex flex-wrap gap-1', botoesHtml) +
            obsEFoto +
            fotosWrap +
            ncBox,
            { id: 'sst-item-row-' + it.id, 'data-item-desc': it.descricao }
        );

        return rowHtml;
    }

    atualizarItemNoDom(itemId)
    {
        if (!this.tipoAtual)
        {
            return;
        }
        let itemEncontrado = null;
        let grupoEncontrado = null;
        (this.tipoAtual.grupos || []).forEach(function(g)
        {
            (g.itens || []).forEach(function(it)
            {
                if (Number(it.id) === Number(itemId))
                {
                    itemEncontrado = it;
                    grupoEncontrado = g;
                }
            });
        });

        if (itemEncontrado)
        {
            jQuery('#sst-item-row-' + itemId).replaceWith(this.renderItemHtml(itemEncontrado));
            if (this.ehSomenteLeitura())
            {
                jQuery('#sst-item-row-' + itemId).find('input, select, textarea, .sst-status-btn').prop('disabled', true);
            }
        }

        if (grupoEncontrado)
        {
            let self = this;
            let temPontuado = (grupoEncontrado.itens || []).some(function(it)
            {
                let rIt = self.respostas[it.id];
                return !!(rIt && ['conforme', 'parcial', 'nao_conforme', 'reincidente'].includes(rIt.status));
            });
            jQuery('.sst-checklist-group[data-gid="' + grupoEncontrado.id + '"]').toggleClass('sst-grupo-sem-pontuados', !temPontuado);
        }
    }
}
