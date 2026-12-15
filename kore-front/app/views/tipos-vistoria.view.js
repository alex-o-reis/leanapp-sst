/**
 * TiposVistoriaView — Cadastro e personalização dinâmica de Tipos de Auditoria,
 * seus Grupos/Seções e Itens/Critérios, com Duplicação e Importar/Exportar JSON.
 */
class TiposVistoriaView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.tipos = [];
        this.dtTipos = null;
        this.editandoTipo = null;
        this.renderShell();
        this.carregarTipos();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Tipos de Auditoria', '#/tipos-vistoria');

        let header = r.pageHeader('Tipos de Auditoria', '');

        let toolbarRight =
            UI.button('btn-importar-json', UI.icon('bi-file-earmark-arrow-up', 'me-1') + 'Importar Excel / JSON', 'btn-outline-primary btn-sm') +
            UI.button('btn-novo-tipo', UI.icon('bi-plus-lg'), 'btn-primary btn-sm', { title: 'Novo Tipo de Auditoria', 'aria-label': 'Novo Tipo de Auditoria' });

        let listCard = r.card(
            '',
            r.tableToolbar(UI.span('fw-semibold small text-muted', UI.icon('bi-ui-checks-grid', 'me-1') + 'Modelos Cadastrados'), toolbarRight) +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Nome do Tipo') +
                        UI.th('Grupos') +
                        UI.th('Itens') +
                        UI.th('Recursos') +
                        UI.th('Status') +
                        UI.th('Ações', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'tipos-tbody' }),
                    'table table-hover align-middle w-100',
                    { id: 'dt-tipos-vistoria' }
                )
            ),
            '',
            'mb-3',
            ''
        );

        let editorWrap = UI.div('d-none', '', { id: 'tipo-editor-container' });

        // Modal de Importação Excel (.xlsx/.xls/.csv) ou JSON
        let modalImport = UI.modal(
            'modal-importar-tipo',
            'Importar Tipo de Auditoria (Excel ou JSON)',
            UI.div('alert alert-info py-2 px-3 small mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2',
                UI.span('', UI.icon('bi-file-earmark-spreadsheet', 'me-1') + 'Aceita qualquer planilha Excel (.xlsx, .xls, .csv) ou arquivo JSON.') +
                UI.button('btn-baixar-modelo-excel', UI.icon('bi-download', 'me-1') + 'Baixar Modelo Excel', 'btn-outline-primary btn-sm')
            ) +
            UI.fileUpload(
                'import-json-file',
                'Arquivo Excel (.xlsx, .xls, .csv) ou JSON (.json)',
                false,
                '.xlsx,.xls,.xlsm,.ods,.csv,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv'
            ) +
            UI.div('d-none border rounded p-3 mb-3 bg-light',
                UI.row(
                    UI.col(6, UI.input('text', 'import-excel-nome', true, 'Nome do Tipo de Auditoria', '')) +
                    UI.col(6, r.nativeSelect('import-excel-sheet', 'Aba / Planilha a Importar', [
                        { value: '__ALL__', text: 'Todas as abas (cada aba ou coluna Grupo)' }
                    ]))
                ) +
                UI.input('text', 'import-excel-desc', false, 'Descrição do Tipo (opcional)', '') +
                UI.div('small fw-semibold text-primary', '', { id: 'import-excel-preview' }),
                { id: 'import-excel-config-wrap' }
            ) +
            UI.div('',
                UI.textarea('Ou cole o conteúdo JSON diretamente', 'import-json-text', 6, ''),
                { id: 'import-json-text-wrap' }
            ),
            UI.button('btn-cancelar-import', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-confirmar-import', 'Importar Modelo', 'btn-primary')
        );

        let modalMoverItem = UI.modal(
            'modal-mover-item',
            UI.icon('bi-arrow-left-right', 'me-2 text-primary') + 'Mover Critério(s) entre Grupos',
            UI.div('alert alert-light border py-2 px-3 small mb-3', '', { id: 'mover-item-resumo' }) +
            r.nativeSelect('mover-grupo-destino', 'Grupo / Seção de Destino', [], true) +
            r.nativeSelect('mover-posicao-destino', 'Posição no Grupo de Destino', [
                { value: 'fim', text: 'No final do grupo' },
                { value: 'inicio', text: 'No início do grupo' }
            ]),
            UI.button('btn-cancelar-mover', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-confirmar-mover-modal', UI.icon('bi-check2', 'me-1') + 'Mover Agora', 'btn-primary')
        );

        let modalDuplicar = UI.modal(
            'modal-duplicar-tipo',
            UI.icon('bi-copy', 'me-2 text-primary') + 'Criar Nova Auditoria a partir do Modelo',
            UI.hidden('dup-origem-id', '') +
            UI.div('alert alert-info py-2 px-3 small mb-3',
                'Todos os grupos e critérios serão copiados para que você personalize sua nova vistoria sem alterar o modelo padrão.'
            ) +
            UI.input('text', 'dup-tipo-nome', true, 'Nome da Nova Auditoria / Vistoria', ''),
            UI.button('btn-cancelar-dup', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-confirmar-duplicar', UI.icon('bi-copy', 'me-1') + 'Duplicar e Editar', 'btn-primary')
        );

        jQuery('.conteudo-interno').html(header + UI.div('', listCard, { id: 'tipo-lista-container' }) + editorWrap + modalImport + modalMoverItem + modalDuplicar);
        jQuery('#modal-importar-tipo .modal-dialog').addClass('modal-lg');
        this.workbookImport = null;
        this.payloadExcelImport = null;
        this.itensParaMover = [];
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('.tiposView');

        jQuery(document).on('click.tiposView', '#btn-novo-tipo', function()
        {
            self.abrirEditor({
                id: null,
                nome: '',
                codigo: '',
                descricao: '',
                permite_nr28: 1,
                permite_plano_acao: 1,
                peso_parcial_fator: 0.5,
                ativo: 1,
                grupos: [
                    { codigo: '01', nome: 'GRUPO INICIAL', itens: [{ codigo: '01-01', descricao: '', peso: 1, norma_referencia: '' }] }
                ]
            });
        });

        jQuery(document).on('click.tiposView', '.btn-editar-tipo', async function()
        {
            let id = Number(jQuery(this).data('id'));
            let completo = await SstApi.get('tiposvistoria/' + id);
            self.abrirEditor(completo);
        });

        jQuery(document).on('click.tiposView', '.btn-duplicar-tipo', function()
        {
            let id = Number(jQuery(this).data('id'));
            let nome = String(jQuery(this).data('nome') || '');
            jQuery('#dup-origem-id').val(id);
            jQuery('#dup-tipo-nome').val(nome ? (nome + ' — Minha Cópia') : 'Nova Auditoria');
            UI.showModal('modal-duplicar-tipo');
        });

        jQuery(document).on('click.tiposView', '#btn-confirmar-duplicar', async function()
        {
            let id = Number(jQuery('#dup-origem-id').val());
            let nome = (jQuery('#dup-tipo-nome').val() || '').trim();
            if (!nome)
            {
                SstApi.toast('Informe o nome da nova auditoria.', 'warning');
                return;
            }
            let res = await SstApi.post('tiposvistoria/duplicar/' + id, { nome: nome });
            UI.hideModal('modal-duplicar-tipo');
            SstApi.toast('Nova auditoria criada! Você já pode personalizá-la.');
            await self.carregarTipos();
            if (res && res.data)
            {
                self.abrirEditor(res.data);
            }
        });

        jQuery(document).on('click.tiposView', '.btn-exportar-tipo', async function()
        {
            let id = Number(jQuery(this).data('id'));
            let json = await SstApi.get('tiposvistoria/exportar/' + id);
            let blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
            let url = URL.createObjectURL(blob);
            let a = document.createElement('a');
            a.href = url;
            a.download = (json.codigo || 'tipo_vistoria') + '.json';
            a.click();
            URL.revokeObjectURL(url);
            SstApi.toast('JSON exportado!');
        });

        jQuery(document).on('click.tiposView', '.btn-exportar-excel', async function()
        {
            if (typeof XLSX === 'undefined')
            {
                SstApi.toast('Biblioteca Excel (XLSX) ainda carregando ou indisponível.', 'warning');
                return;
            }
            let id = Number(jQuery(this).data('id'));
            let tipo = await SstApi.get('tiposvistoria/exportar/' + id);
            self.exportarParaExcel(tipo);
        });

        jQuery(document).on('click.tiposView', '.btn-excluir-tipo', function()
        {
            let id = Number(jQuery(this).data('id'));
            let nome = String(jQuery(this).data('nome') || '');
            let precisaDuplaConfirmacao = Number(jQuery(this).data('aprovado')) === 1 || Number(jQuery(this).data('revisao') || 0) > 0;

            let executarExclusao = async function()
            {
                await SstApi.del('tiposvistoria/' + id);
                SstApi.toast('Tipo de vistoria removido.');
                self.carregarTipos();
            };

            if (!precisaDuplaConfirmacao)
            {
                SstApi.confirm(
                    'Excluir Tipo de Auditoria',
                    'Deseja excluir o tipo "' + nome + '"?',
                    executarExclusao
                );
                return;
            }

            // Auditorias aprovadas ou revisadas exigem 2 pop-ups sequenciais para confirmação definitiva
            SstApi.confirm(
                '1ª Confirmação — Excluir Auditoria',
                'A auditoria "' + nome + '" já foi aprovada/revisada. Deseja realmente iniciar a exclusão?',
                function()
                {
                    let $m1 = jQuery('#leanapp-global-confirm-modal');
                    let disparou = false;
                    let fallbackTimer = null;
                    let abrirSegundoPopup = function()
                    {
                        if (disparou)
                        {
                            return;
                        }
                        disparou = true;
                        if (fallbackTimer)
                        {
                            clearTimeout(fallbackTimer);
                        }
                        jQuery('.modal-backdrop').remove();
                        jQuery('body').removeClass('modal-open').css('padding-right', '');
                        SstApi.confirm(
                            '2ª Confirmação — Exclusão Definitiva',
                            'TEM CERTEZA ABSOLUTA? A auditoria "' + nome + '" será excluída permanentemente e não poderá ser recuperada. Confirma a exclusão?',
                            executarExclusao
                        );
                    };

                    if ($m1.length && $m1.hasClass('show'))
                    {
                        $m1.one('hidden.bs.modal', abrirSegundoPopup);
                        fallbackTimer = setTimeout(abrirSegundoPopup, 400);
                    }
                    else
                    {
                        fallbackTimer = setTimeout(abrirSegundoPopup, 200);
                    }
                }
            );
        });

        // Importação Excel ou JSON
        jQuery(document).on('click.tiposView', '#btn-importar-json', function()
        {
            self.workbookImport = null;
            self.payloadExcelImport = null;
            jQuery('#import-json-file').val('');
            jQuery('#import-json-text').val('');
            jQuery('#import-excel-nome').val('');
            jQuery('#import-excel-desc').val('');
            jQuery('#import-excel-preview').empty();
            jQuery('#import-excel-config-wrap').addClass('d-none');
            jQuery('#import-json-text-wrap').removeClass('d-none');
            UI.showModal('modal-importar-tipo');
        });

        jQuery(document).on('click.tiposView', '#btn-baixar-modelo-excel', function()
        {
            self.baixarModeloExcel();
        });

        jQuery(document).on('change.tiposView', '#import-json-file', function()
        {
            let file = this.files && this.files[0];
            if (!file)
            {
                return;
            }

            let ext = String(file.name.split('.').pop() || '').toLowerCase();
            if (ext === 'json')
            {
                self.workbookImport = null;
                self.payloadExcelImport = null;
                jQuery('#import-excel-config-wrap').addClass('d-none');
                jQuery('#import-json-text-wrap').removeClass('d-none');
                let reader = new FileReader();
                reader.onload = function(e)
                {
                    jQuery('#import-json-text').val(e.target.result);
                };
                reader.readAsText(file, 'UTF-8');
                return;
            }

            if (typeof XLSX === 'undefined')
            {
                SstApi.toast('Biblioteca Excel (XLSX) indisponível no momento.', 'danger');
                return;
            }

            let baseNome = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
            let reader = new FileReader();
            reader.onload = function(e)
            {
                try
                {
                    let data = new Uint8Array(e.target.result);
                    let wb = XLSX.read(data, { type: 'array' });
                    self.workbookImport = wb;
                    jQuery('#import-excel-config-wrap').removeClass('d-none');
                    jQuery('#import-json-text-wrap').addClass('d-none');
                    self.popularAbasExcelImport(wb, baseNome);
                    self.processarWorkbookExcel();
                }
                catch (err)
                {
                    SstApi.toast('Não foi possível ler a planilha Excel: ' + err.message, 'danger');
                }
            };
            reader.readAsArrayBuffer(file);
        });

        jQuery(document).on('change.tiposView', '#import-excel-sheet', function()
        {
            self.processarWorkbookExcel();
        });

        jQuery(document).on('input.tiposView', '#import-excel-nome, #import-excel-desc', function()
        {
            if (self.payloadExcelImport)
            {
                self.payloadExcelImport.nome = (jQuery('#import-excel-nome').val() || '').trim();
                self.payloadExcelImport.descricao = (jQuery('#import-excel-desc').val() || '').trim();
            }
        });

        jQuery(document).on('click.tiposView', '#btn-confirmar-import', async function()
        {
            let parsed = null;
            if (self.workbookImport)
            {
                self.processarWorkbookExcel();
                parsed = self.payloadExcelImport;
                if (!parsed || !parsed.nome || !Array.isArray(parsed.grupos) || !parsed.grupos.length)
                {
                    SstApi.toast('Informe o Nome do Tipo e verifique se a planilha possui ao menos 1 critério válido.', 'warning');
                    return;
                }
            }
            else
            {
                let raw = jQuery('#import-json-text').val().trim();
                if (!raw)
                {
                    SstApi.toast('Selecione uma planilha Excel (.xlsx/.xls/.csv) ou cole um JSON válido.', 'warning');
                    return;
                }
                try
                {
                    parsed = JSON.parse(raw);
                }
                catch (err)
                {
                    SstApi.toast('JSON inválido: ' + err.message, 'danger');
                    return;
                }
            }

            await SstApi.post('tiposvistoria/importar', parsed);
            UI.hideModal('modal-importar-tipo');
            SstApi.toast('Tipo de auditoria importado com sucesso!');
            self.carregarTipos();
        });

        // Eventos do Editor de Grupos e Itens
        jQuery(document).on('click.tiposView', '#btn-voltar-lista-tipos', function()
        {
            jQuery('#tipo-editor-container').addClass('d-none').empty();
            jQuery('#tipo-lista-container').removeClass('d-none');
        });

        jQuery(document).on('click.tiposView', '#btn-add-grupo', function()
        {
            self.sincronizarEstadoDoDom();
            let prox = String(self.editandoTipo.grupos.length + 1).padStart(2, '0');
            self.editandoTipo.grupos.push({
                codigo: prox,
                nome: 'NOVO GRUPO ' + prox,
                itens: [{ codigo: prox + '-01', descricao: '', peso: 1, norma_referencia: '' }]
            });
            self.renderGruposEditor();
        });

        jQuery(document).on('click.tiposView', '.btn-rem-grupo', function()
        {
            let gIdx = Number(jQuery(this).data('gidx'));
            self.sincronizarEstadoDoDom();
            self.editandoTipo.grupos.splice(gIdx, 1);
            self.renderGruposEditor();
        });

        jQuery(document).on('click.tiposView', '.btn-add-item', function()
        {
            let gIdx = Number(jQuery(this).data('gidx'));
            self.sincronizarEstadoDoDom();
            let grupo = self.editandoTipo.grupos[gIdx];
            let prox = String(grupo.itens.length + 1).padStart(2, '0');
            grupo.itens.push({
                codigo: (grupo.codigo || '01') + '-' + prox,
                descricao: '',
                peso: 1,
                norma_referencia: ''
            });
            self.renderGruposEditor();
        });

        jQuery(document).on('click.tiposView', '.btn-rem-item', function()
        {
            let gIdx = Number(jQuery(this).data('gidx'));
            let iIdx = Number(jQuery(this).data('iidx'));
            self.sincronizarEstadoDoDom();
            self.editandoTipo.grupos[gIdx].itens.splice(iIdx, 1);
            self.renderGruposEditor();
        });

        // Recalcula códigos sequenciais travados ao alterar código do grupo
        jQuery(document).on('input.tiposView', '.ed-grupo-codigo', function()
        {
            self.reordenarCodigosSequenciais();
        });

        // Marcar / desmarcar todos os itens dentro de um grupo
        jQuery(document).on('change.tiposView', '.ed-grupo-check-all', function()
        {
            let marcado = jQuery(this).is(':checked');
            let $card = jQuery(this).closest('.ed-grupo-card');
            $card.find('.ed-item-check').prop('checked', marcado);
            $card.find('.ed-item-row').toggleClass('sst-item-selected', marcado);
            self.atualizarBarraMovimentacao();
        });

        // Seleção por clique (checkbox ou clique no código travado) para mover ou excluir itens
        jQuery(document).on('change.tiposView', '.ed-item-check', function()
        {
            jQuery(this).closest('.ed-item-row').toggleClass('sst-item-selected', jQuery(this).is(':checked'));
            self.atualizarBarraMovimentacao();
        });

        jQuery(document).on('click.tiposView', '.ed-item-codigo', function()
        {
            let $chk = jQuery(this).closest('.ed-item-row').find('.ed-item-check');
            $chk.prop('checked', !$chk.is(':checked')).trigger('change');
        });

        jQuery(document).on('click.tiposView', '#btn-limpar-selecao', function()
        {
            jQuery('#ed-grupos-list .ed-item-check, #ed-grupos-list .ed-grupo-check-all')
                .prop('checked', false)
                .prop('indeterminate', false);
            jQuery('#ed-grupos-list .ed-item-row').removeClass('sst-item-selected');
            self.atualizarBarraMovimentacao();
        });

        jQuery(document).on('click.tiposView', '#btn-excluir-selecionados', function()
        {
            let $selecionados = jQuery('#ed-grupos-list .ed-item-row').filter(function()
            {
                return jQuery(this).find('.ed-item-check').is(':checked');
            });
            let qtd = $selecionados.length;
            if (qtd <= 0)
            {
                return;
            }
            SstApi.confirm(
                'Excluir Critérios Selecionados',
                'Deseja remover permanentemente os ' + qtd + ' critério(s) selecionado(s) deste modelo?',
                function()
                {
                    $selecionados.remove();
                    jQuery('#ed-grupos-list .ed-grupo-check-all').prop('checked', false).prop('indeterminate', false);
                    self.reordenarCodigosSequenciais();
                    self.sincronizarEstadoDoDom();
                    self.atualizarBarraMovimentacao();
                    SstApi.toast(qtd + ' critério(s) removido(s)!');
                }
            );
        });

        jQuery(document).on('click.tiposView', '#btn-executar-mover', function()
        {
            let destIdx = Number(jQuery('#ed-move-destino').val());
            let pos = jQuery('#ed-move-posicao').val() || 'fim';
            let selecionados = jQuery('#ed-grupos-list .ed-item-row').filter(function()
            {
                return jQuery(this).find('.ed-item-check').is(':checked');
            }).toArray();
            self.moverElementosParaGrupo(selecionados, destIdx, pos);
        });

        jQuery(document).on('click.tiposView', '.btn-mover-item', function()
        {
            let $row = jQuery(this).closest('.ed-item-row');
            if (!$row.length) return;
            self.itensParaMover = [$row[0]];
            let cod = $row.find('.ed-item-codigo').val() || '';
            let desc = $row.find('.ed-item-desc').val() || '(Sem descrição)';
            jQuery('#mover-item-resumo').html(UI.code(SstApi.esc(cod), 'me-2') + UI.strong(SstApi.esc(desc)));
            self.popularOpcoesGrupos('#mover-grupo-destino', Number($row.closest('.ed-itens-wrap').attr('data-gidx')));
            UI.showModal('modal-mover-item');
        });

        jQuery(document).on('click.tiposView', '#btn-confirmar-mover-modal', function()
        {
            let destIdx = Number(jQuery('#mover-grupo-destino').val());
            let pos = jQuery('#mover-posicao-destino').val() || 'fim';
            if (self.itensParaMover && self.itensParaMover.length)
            {
                self.moverElementosParaGrupo(self.itensParaMover, destIdx, pos);
                self.itensParaMover = [];
            }
            UI.hideModal('modal-mover-item');
        });

        // Drag and Drop de itens dentro do grupo e entre grupos
        jQuery(document).on('dragstart.tiposView', '.ed-drag-handle', function(e)
        {
            let $row = jQuery(this).closest('.ed-item-row');
            if (!$row.length) return;
            self.draggedItemEl = $row[0];
            $row.addClass('sst-dragging-item');
            let dt = e.originalEvent && e.originalEvent.dataTransfer;
            if (dt)
            {
                dt.effectAllowed = 'move';
                dt.setData('text/plain', 'ed-item');
                if (typeof dt.setDragImage === 'function')
                {
                    dt.setDragImage(self.draggedItemEl, 18, 18);
                }
            }
        });

        jQuery(document).on('dragover.tiposView', '.ed-grupo-card', function(e)
        {
            if (!self.draggedItemEl) return;
            e.preventDefault();
            let wrap = jQuery(this).find('.ed-itens-wrap')[0];
            if (!wrap) return;

            jQuery('.ed-itens-wrap').not(wrap).removeClass('sst-drop-target');
            jQuery(wrap).addClass('sst-drop-target');

            let mouseY = (e.originalEvent && e.originalEvent.clientY !== undefined) ? e.originalEvent.clientY : e.clientY;
            let siblings = Array.from(wrap.querySelectorAll('.ed-item-row:not(.sst-dragging-item)'));
            let afterEl = null;
            for (let i = 0; i < siblings.length; i++)
            {
                let rect = siblings[i].getBoundingClientRect();
                if (mouseY < rect.top + (rect.height / 2))
                {
                    afterEl = siblings[i];
                    break;
                }
            }

            if (afterEl)
            {
                if (self.draggedItemEl.nextElementSibling !== afterEl || self.draggedItemEl.parentElement !== wrap)
                {
                    wrap.insertBefore(self.draggedItemEl, afterEl);
                    self.reordenarCodigosSequenciais();
                }
            }
            else if (self.draggedItemEl.parentElement !== wrap || self.draggedItemEl.nextElementSibling !== null)
            {
                wrap.appendChild(self.draggedItemEl);
                self.reordenarCodigosSequenciais();
            }
        });

        jQuery(document).on('drop.tiposView', '.ed-grupo-card', function(e)
        {
            if (!self.draggedItemEl) return;
            e.preventDefault();
            jQuery('.ed-item-row').removeClass('sst-dragging-item');
            jQuery('.ed-itens-wrap').removeClass('sst-drop-target');
            self.draggedItemEl = null;
            self.reordenarCodigosSequenciais();
            self.sincronizarEstadoDoDom();
        });

        jQuery(document).on('dragend.tiposView', '.ed-drag-handle', function()
        {
            jQuery('.ed-item-row').removeClass('sst-dragging-item');
            jQuery('.ed-itens-wrap').removeClass('sst-drop-target');
            self.draggedItemEl = null;
            self.reordenarCodigosSequenciais();
            self.sincronizarEstadoDoDom();
        });

        jQuery(document).on('click.tiposView', '#btn-salvar-tipo-completo', async function()
        {
            self.sincronizarEstadoDoDom();
            if (!self.editandoTipo.nome.trim())
            {
                SstApi.toast('Informe o nome do tipo de auditoria.', 'warning');
                return;
            }
            if (self.editandoTipo.id)
            {
                await SstApi.put('tiposvistoria/' + self.editandoTipo.id, self.editandoTipo);
            }
            else
            {
                await SstApi.post('tiposvistoria', self.editandoTipo);
            }
            SstApi.toast('Tipo de vistoria salvo com sucesso!');
            jQuery('#tipo-editor-container').addClass('d-none').empty();
            jQuery('#tipo-lista-container').removeClass('d-none');
            self.carregarTipos();
        });

        jQuery(document).on('click.tiposView', '.btn-aprovar-tipo', function()
        {
            let id = Number(jQuery(this).data('id'));
            let nome = String(jQuery(this).data('nome') || '');
            self.aprovarModelo(id, nome, false);
        });

        jQuery(document).on('click.tiposView', '#btn-aprovar-no-editor', async function()
        {
            if (!self.editandoTipo || !self.editandoTipo.id)
            {
                return;
            }
            self.sincronizarEstadoDoDom();
            await SstApi.put('tiposvistoria/' + self.editandoTipo.id, self.editandoTipo);
            self.aprovarModelo(Number(self.editandoTipo.id), self.editandoTipo.nome || '', true);
        });

        jQuery(document).on('click.tiposView', '.btn-revisar-tipo', function()
        {
            let id = Number(jQuery(this).data('id'));
            let nome = String(jQuery(this).data('nome') || '');
            self.revisarModelo(id, nome);
        });

        jQuery(document).on('click.tiposView', '#btn-revisar-no-editor', function()
        {
            if (self.editandoTipo && self.editandoTipo.id)
            {
                self.revisarModelo(Number(self.editandoTipo.id), self.editandoTipo.nome || '');
            }
        });

        jQuery(document).on('click.tiposView', '#btn-duplicar-no-editor', function()
        {
            if (!self.editandoTipo || !self.editandoTipo.id)
            {
                return;
            }
            jQuery('#dup-origem-id').val(self.editandoTipo.id);
            jQuery('#dup-tipo-nome').val((self.editandoTipo.nome || 'Auditoria') + ' — Minha Cópia');
            UI.showModal('modal-duplicar-tipo');
        });
    }

    aprovarModelo(id, nome, voltarParaLista = false)
    {
        let self = this;
        SstApi.confirm(
            'Aprovar Auditoria',
            'Deseja aprovar "' + nome + '"? Após aprovada, ela não poderá mais ser editada diretamente — somente revisada.',
            async function()
            {
                await SstApi.post('tiposvistoria/aprovar/' + id, {});
                SstApi.toast('Auditoria aprovada! Agora somente revisões poderão ser criadas.');
                if (voltarParaLista)
                {
                    jQuery('#tipo-editor-container').addClass('d-none').empty();
                    jQuery('#tipo-lista-container').removeClass('d-none');
                }
                self.carregarTipos();
            }
        );
    }

    revisarModelo(id, nome)
    {
        let self = this;
        SstApi.confirm(
            'Criar Revisão de Auditoria',
            'Gerar uma nova revisão editável a partir de "' + nome + '"?',
            async function()
            {
                let res = await SstApi.post('tiposvistoria/revisar/' + id, {});
                SstApi.toast('Revisão criada! Edite, aprove ou exclua quando desejar.');
                await self.carregarTipos();
                if (res && res.data)
                {
                    self.abrirEditor(res.data);
                }
            }
        );
    }

    async carregarTipos()
    {
        let r = UI.getRenderer();
        this.tipos = await SstApi.get('tiposvistoria') || [];

        if (this.dtTipos)
        {
            this.dtTipos.destroy();
            this.dtTipos = null;
        }

        let rowsHtml = this.tipos.map(function(t)
        {
            let ehPadrao = Number(t.eh_padrao) === 1;
            let ehAprovado = Number(t.aprovado) === 1;
            let revNum = Number(t.versao_revisao || 0);
            let podeEditar = !ehPadrao && !ehAprovado;
            let podeExcluir = !ehPadrao;

            let badgesNome =
                (ehPadrao ? r.statusBadge('Padrão', 'primary', 'ms-2') : '') +
                (revNum > 0 ? r.statusBadge('Rev. ' + String(revNum).padStart(2, '0'), 'info', 'ms-1') : '');

            let recursos =
                (Number(t.permite_plano_acao) === 1 ? r.statusBadge('Plano de Ação', 'info', 'me-1') : '') +
                (Number(t.permite_nr28) === 1 ? r.statusBadge('NR-28', 'warning') : '');

            let status = Number(t.ativo) !== 1
                ? r.statusBadge('Inativo', 'secondary')
                : (ehPadrao
                    ? r.statusBadge('Padrão Fixo', 'primary')
                    : (ehAprovado
                        ? r.statusBadge('Aprovada', 'success')
                        : r.statusBadge('Em Edição', 'warning')));

            let btnEditarOuVer = podeEditar
                ? UI.button('', UI.icon('bi-pencil'), 'btn-outline-primary btn-sm btn-editar-tipo', { 'data-id': t.id, title: 'Editar grupos e itens' })
                : UI.button('', UI.icon('bi-eye'), 'btn-outline-secondary btn-sm btn-editar-tipo', { 'data-id': t.id, title: 'Visualizar checklist (somente leitura)' });

            let btnAprovar = podeEditar
                ? UI.button('', UI.icon('bi-check-circle', 'me-1') + 'Aprovar', 'btn-outline-success btn-sm btn-aprovar-tipo', { 'data-id': t.id, 'data-nome': t.nome, title: 'Aprovar auditoria (bloqueia edição direta)' })
                : '';

            let btnRevisar = (!ehPadrao && ehAprovado)
                ? UI.button('', UI.icon('bi-arrow-repeat', 'me-1') + 'Revisar', 'btn-outline-warning btn-sm btn-revisar-tipo', { 'data-id': t.id, 'data-nome': t.nome, title: 'Criar nova revisão editável desta auditoria' })
                : '';

            let btnDuplicar = ehPadrao
                ? UI.button('', UI.icon('bi-copy', 'me-1') + 'Duplicar', 'btn-outline-primary btn-sm btn-duplicar-tipo', { 'data-id': t.id, 'data-nome': t.nome, title: 'Duplicar modelo padrão para criar sua auditoria' })
                : UI.button('', UI.icon('bi-copy'), 'btn-outline-secondary btn-sm btn-duplicar-tipo', { 'data-id': t.id, 'data-nome': t.nome, title: 'Duplicar modelo' });

            let btnExcluir = podeExcluir
                ? UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-excluir-tipo', {
                    'data-id': t.id,
                    'data-nome': t.nome,
                    'data-aprovado': ehAprovado ? '1' : '0',
                    'data-revisao': String(revNum),
                    title: (ehAprovado || revNum > 0) ? 'Excluir auditoria / revisão (confirmação dupla)' : 'Excluir rascunho'
                })
                : '';

            let acoes = r.tableActions(
                btnEditarOuVer +
                btnAprovar +
                btnRevisar +
                btnDuplicar +
                UI.button('', UI.icon('bi-file-earmark-excel'), 'btn-outline-success btn-sm btn-exportar-excel', { 'data-id': t.id, title: 'Exportar Excel (.xlsx)' }) +
                UI.button('', UI.icon('bi-filetype-json'), 'btn-outline-secondary btn-sm btn-exportar-tipo', { 'data-id': t.id, title: 'Exportar JSON' }) +
                btnExcluir
            );

            return UI.tr(
                UI.td(UI.strong(SstApi.esc(t.nome)) + badgesNome + UI.br() + UI.small(SstApi.esc(t.descricao || ''), 'text-muted')) +
                UI.td(r.statusBadge(String(t.total_grupos || 0), 'navy')) +
                UI.td(r.statusBadge(String(t.total_itens || 0), 'primary')) +
                UI.td(recursos || '—') +
                UI.td(status) +
                UI.td(acoes, 'text-end')
            );
        }).join('');

        jQuery('#tipos-tbody').html(rowsHtml);
        if (typeof DataTable !== 'undefined')
        {
            this.dtTipos = new DataTable('#dt-tipos-vistoria', {
                pageLength: 10,
                language: { url: 'https://cdn.datatables.net/plug-ins/2.1.8/i18n/pt-BR.json' }
            });
        }
    }

    abrirEditor(tipo)
    {
        let r = UI.getRenderer();
        this.editandoTipo = JSON.parse(JSON.stringify(tipo));
        jQuery('#tipo-lista-container').addClass('d-none');

        let ehPadrao = Number(tipo.eh_padrao) === 1;
        let ehAprovado = Number(tipo.aprovado) === 1;
        this.somenteLeituraEditor = ehPadrao || ehAprovado;

        let avisoLeitura = '';
        if (ehPadrao)
        {
            avisoLeitura = UI.div('alert alert-info py-2 px-3 small mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2',
                UI.span('', UI.icon('bi-lock-fill', 'me-1') + 'Auditoria Padrão (somente leitura) — não pode ser editada nem excluída. Duplique para criar sua própria vistoria.') +
                UI.button('btn-duplicar-no-editor', UI.icon('bi-copy', 'me-1') + 'Duplicar Modelo', 'btn-primary btn-sm')
            );
        }
        else if (ehAprovado)
        {
            avisoLeitura = UI.div('alert alert-success py-2 px-3 small mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2',
                UI.span('', UI.icon('bi-shield-check', 'me-1') + 'Auditoria Aprovada (somente leitura) — bloqueada para edição direta. Crie uma Revisão para fazer ajustes.') +
                UI.button('btn-revisar-no-editor', UI.icon('bi-arrow-repeat', 'me-1') + 'Criar Revisão', 'btn-warning btn-sm')
            );
        }

        let tituloCard = ehPadrao
            ? 'Visualizar Auditoria Padrão'
            : (ehAprovado ? 'Visualizar Auditoria Aprovada' : (tipo.id ? 'Editar Tipo de Auditoria' : 'Novo Tipo de Auditoria'));

        let acoesTopo = UI.button('btn-voltar-lista-tipos', UI.icon('bi-arrow-left', 'me-1') + 'Voltar', 'btn-outline-secondary btn-sm');
        if (!this.somenteLeituraEditor)
        {
            acoesTopo += UI.button('btn-salvar-tipo-completo', UI.icon('bi-check-lg', 'me-1') + 'Salvar Alterações', 'btn-primary btn-sm');
            if (tipo.id)
            {
                acoesTopo += UI.button('btn-aprovar-no-editor', UI.icon('bi-check-circle', 'me-1') + 'Aprovar Auditoria', 'btn-success btn-sm');
            }
        }

        let dadosGerais = r.card(
            UI.icon('bi-sliders', 'me-2') + tituloCard,
            avisoLeitura +
            UI.hidden('ed-tipo-codigo', tipo.codigo || '') +
            UI.row(
                UI.col(8, UI.input('text', 'ed-tipo-nome', true, 'Nome do Tipo de Auditoria', tipo.nome || '')) +
                UI.col(2, UI.input('number', 'ed-tipo-fator', false, 'Fator Parcial', tipo.peso_parcial_fator || 0.5, false, '', null, 0, 1, 0.1)) +
                UI.col(2, r.nativeSelect('ed-tipo-ativo', 'Situação', [
                    { value: '1', text: 'Ativo', selected: Number(tipo.ativo) !== 0 },
                    { value: '0', text: 'Inativo', selected: Number(tipo.ativo) === 0 }
                ]))
            ) +
            UI.textarea('Descrição / Orientações de preenchimento', 'ed-tipo-descricao', 2, tipo.descricao || '') +
            UI.row(
                UI.col(4, UI.switch('ed-tipo-plano', Number(tipo.permite_plano_acao) === 1, 'Habilitar Plano de Ação em Não Conformes')) +
                UI.col(4, UI.switch('ed-tipo-nr28', Number(tipo.permite_nr28) === 1, 'Habilitar Enquadramento NR-28'))
            ),
            '',
            'mb-4',
            acoesTopo
        );

        let moveBar = UI.div(
            'd-none alert alert-success py-2 px-3 mb-3 ed-move-sticky shadow-sm',
            UI.div('d-flex flex-wrap align-items-center justify-content-between gap-2',
                UI.div('d-flex align-items-center gap-2',
                    UI.icon('bi-check2-square', 'fs-5') +
                    UI.element('strong', { id: 'ed-move-count' }, '0 item(ns) selecionado(s)')
                ) +
                UI.div('d-flex flex-wrap align-items-center gap-2',
                    r.nativeSelect('ed-move-destino', '', [], false, 'form-select-sm w-auto') +
                    r.nativeSelect('ed-move-posicao', '', [
                        { value: 'fim', text: 'No final do grupo' },
                        { value: 'inicio', text: 'No início do grupo' }
                    ], false, 'form-select-sm w-auto') +
                    UI.button('btn-executar-mover', UI.icon('bi-arrow-left-right', 'me-1') + 'Mover Selecionados', 'btn-primary btn-sm') +
                    UI.button('btn-excluir-selecionados', UI.icon('bi-trash', 'me-1') + 'Excluir Selecionados', 'btn-danger btn-sm') +
                    UI.button('btn-limpar-selecao', 'Limpar', 'btn-outline-secondary btn-sm')
                )
            ),
            { id: 'ed-move-bar' }
        );

        let footerGrupos = this.somenteLeituraEditor
            ? ''
            : UI.button('btn-add-grupo', UI.icon('bi-plus-circle', 'me-1') + 'Adicionar Grupo / Seção', 'btn-outline-primary btn-sm');

        let gruposCard = r.card(
            UI.icon('bi-list-nested', 'me-2') + 'Grupos e Itens do Checklist',
            moveBar + UI.div('', '', { id: 'ed-grupos-list' }),
            footerGrupos,
            'mb-4'
        );

        jQuery('#tipo-editor-container').removeClass('d-none').html(dadosGerais + gruposCard);
        this.renderGruposEditor();
        if (this.somenteLeituraEditor)
        {
            jQuery('#tipo-editor-container input, #tipo-editor-container select, #tipo-editor-container textarea').prop('disabled', true);
        }
    }

    renderGruposEditor()
    {
        let r = UI.getRenderer();
        let grupos = this.editandoTipo.grupos || [];
        let ro = !!this.somenteLeituraEditor;

        if (!grupos.length)
        {
            jQuery('#ed-grupos-list').html(r.emptyState('bi-folder-plus', 'Nenhum grupo cadastrado', ro ? '' : 'Clique em "Adicionar Grupo / Seção" abaixo.'));
            return;
        }

        let html = grupos.map(function(g, gIdx)
        {
            let gCodRaw = String(g.codigo || '').trim();
            let gCod = gCodRaw ? (/^\d+$/.test(gCodRaw) ? gCodRaw.padStart(2, '0') : gCodRaw) : String(gIdx + 1).padStart(2, '0');

            let itensHtml = (g.itens || []).map(function(it, iIdx)
            {
                let seqCod = gCod + '-' + String(iIdx + 1).padStart(2, '0');
                let controlesEsq = ro
                    ? UI.element('input', {
                        type: 'text',
                        value: seqCod,
                        readonly: 'readonly',
                        class: 'form-control form-control-sm ed-item-codigo font-monospace fw-semibold'
                    })
                    : (
                        UI.element('input', {
                            type: 'checkbox',
                            class: 'form-check-input mt-0 ed-item-check',
                            title: 'Selecionar item para mover ou excluir em lote'
                        }) +
                        UI.element('span', {
                            class: 'ed-drag-handle text-muted px-1',
                            draggable: 'true',
                            title: 'Arraste para reordenar ou mover entre grupos'
                        }, UI.icon('bi-grip-vertical')) +
                        UI.element('input', {
                            type: 'text',
                            value: seqCod,
                            readonly: 'readonly',
                            tabindex: '-1',
                            class: 'form-control form-control-sm ed-item-codigo font-monospace fw-semibold',
                            title: 'Clique para selecionar ou arraste pela alça · Código sequencial travado'
                        })
                    );

                let acoesItem = ro ? '' : UI.div('d-flex gap-1',
                    UI.button('', UI.icon('bi-arrow-left-right'), 'btn-outline-primary btn-sm flex-fill btn-mover-item', { title: 'Mover item para outro grupo' }) +
                    UI.button('', UI.icon('bi-x-lg'), 'btn-outline-danger btn-sm flex-fill btn-rem-item', { 'data-gidx': gIdx, 'data-iidx': iIdx, title: 'Remover item' })
                );

                return UI.row(
                    UI.col(2, UI.div('d-flex align-items-center gap-1', controlesEsq)) +
                    UI.col(6, UI.input('text', '', false, '', it.descricao || '', false, 'form-control-sm ed-item-desc', null, null, null, null)) +
                    UI.col(2, r.nativeSelect('', '', [
                        { value: '1', text: 'Peso 1', selected: Number(it.peso) !== 2 },
                        { value: '2', text: 'Peso 2', selected: Number(it.peso) === 2 }
                    ], false, 'form-select-sm ed-item-peso')) +
                    UI.col(1, UI.input('text', '', false, '', it.norma_referencia || '', false, 'form-control-sm ed-item-norma')) +
                    UI.col(1, acoesItem),
                    'g-2 align-items-center mb-2 ed-item-row',
                    { 'data-item-id': it.id || '' }
                );
            }).join('');

            let pesoGrupoVal = (g.peso_grupo !== undefined && g.peso_grupo !== null && Number(g.peso_grupo) > 0)
                ? String(Number(g.peso_grupo))
                : '';
            let pesoGrupoBox = UI.div(
                'input-group input-group-sm',
                UI.span('input-group-text fw-semibold', 'Peso Grupo') +
                UI.element('input', {
                    type: 'number',
                    min: '0',
                    step: '1',
                    value: pesoGrupoVal,
                    placeholder: '—',
                    class: 'form-control ed-grupo-peso fw-bold text-center',
                    title: 'Peso sugerido do grupo no cálculo da nota da auditoria'
                })
            );

            let headerCols = UI.row(
                UI.col(2, UI.input('text', '', false, '', gCod, false, 'form-control-sm fw-bold ed-grupo-codigo')) +
                UI.col(6, UI.input('text', '', false, '', g.nome || '', false, 'form-control-sm fw-bold ed-grupo-nome')) +
                UI.col(2, pesoGrupoBox) +
                UI.col(2, ro ? '' : (
                    UI.button('', UI.icon('bi-plus-lg', 'me-1') + 'Item', 'btn-outline-primary btn-sm me-1 btn-add-item', { 'data-gidx': gIdx }) +
                    UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-rem-grupo', { 'data-gidx': gIdx, title: 'Remover grupo' })
                ), 'text-end'),
                'g-2 align-items-center w-100'
            );

            let cabCol1 = ro
                ? UI.small('Ordem / Código', 'text-muted fw-semibold')
                : UI.div('d-flex align-items-center gap-2',
                    UI.element('input', {
                        type: 'checkbox',
                        class: 'form-check-input mt-0 ed-grupo-check-all',
                        title: 'Marcar ou desmarcar todos os itens deste grupo'
                    }) +
                    UI.small('Marcar todos / Código', 'text-muted fw-semibold')
                );

            let cabItens = UI.row(
                UI.col(2, cabCol1) +
                UI.col(6, UI.small(ro ? 'Descrição do Critério' : 'Descrição do Critério (arraste pela alça para organizar)', 'text-muted fw-semibold')) +
                UI.col(2, UI.small('Peso', 'text-muted fw-semibold')) +
                UI.col(1, UI.small('Norma', 'text-muted fw-semibold')) +
                UI.col(1, ''),
                'g-2 mb-1 align-items-center'
            );

            return UI.div(
                'card leanapp-card mb-3 ed-grupo-card',
                UI.div('card-header bg-light py-2', headerCols) +
                UI.div('card-body py-2', cabItens + UI.div('ed-itens-wrap', itensHtml, { 'data-gidx': gIdx, style: 'min-height: 44px;' })),
                { 'data-grupo-id': g.id || '' }
            );
        }).join('');

        jQuery('#ed-grupos-list').html(html);
        this.reordenarCodigosSequenciais();
        this.atualizarBarraMovimentacao();
        if (ro)
        {
            jQuery('#ed-grupos-list input, #ed-grupos-list select').prop('disabled', true);
        }
    }

    popularOpcoesGrupos(selector, excluirIdx = null)
    {
        let $sel = jQuery(selector);
        if (!$sel.length) return;
        let atual = $sel.val();
        let firstOther = null;
        $sel.empty();
        jQuery('#ed-grupos-list .ed-grupo-card').each(function(idx)
        {
            let cod = String(jQuery(this).find('.ed-grupo-codigo').val() || String(idx + 1).padStart(2, '0')).trim();
            let nome = String(jQuery(this).find('.ed-grupo-nome').val() || ('Grupo ' + cod)).trim();
            if (excluirIdx !== null && idx !== excluirIdx && firstOther === null)
            {
                firstOther = String(idx);
            }
            $sel.append(jQuery('<option>', {
                value: String(idx),
                text: cod + ' — ' + nome
            }));
        });
        if (atual && $sel.find('option[value="' + atual + '"]').length && (excluirIdx === null || Number(atual) !== excluirIdx))
        {
            $sel.val(atual);
        }
        else if (firstOther !== null)
        {
            $sel.val(firstOther);
        }
    }

    atualizarBarraMovimentacao()
    {
        jQuery('#ed-grupos-list .ed-grupo-card').each(function()
        {
            let $card = jQuery(this);
            let total = $card.find('.ed-item-check').length;
            let marc = $card.find('.ed-item-check:checked').length;
            let $master = $card.find('.ed-grupo-check-all');
            $master
                .prop('checked', total > 0 && marc === total)
                .prop('indeterminate', marc > 0 && marc < total);
        });

        let qtd = jQuery('#ed-grupos-list .ed-item-check:checked').length;
        if (qtd <= 0)
        {
            jQuery('#ed-move-bar').addClass('d-none');
            return;
        }
        jQuery('#ed-move-count').text(qtd + ' item(ns) selecionado(s)');
        this.popularOpcoesGrupos('#ed-move-destino');
        jQuery('#ed-move-bar').removeClass('d-none');
    }

    moverElementosParaGrupo(elementos, destIdx, posicao)
    {
        if (!Array.isArray(elementos) || !elementos.length)
        {
            return;
        }
        let $destCard = jQuery('#ed-grupos-list .ed-grupo-card').eq(destIdx);
        let wrap = $destCard.find('.ed-itens-wrap')[0];
        if (!wrap)
        {
            SstApi.toast('Grupo de destino não encontrado.', 'warning');
            return;
        }

        let lista = posicao === 'inicio' ? elementos.slice().reverse() : elementos;
        lista.forEach(function(el)
        {
            if (posicao === 'inicio' && wrap.firstElementChild)
            {
                wrap.insertBefore(el, wrap.firstElementChild);
            }
            else
            {
                wrap.appendChild(el);
            }
            jQuery(el).find('.ed-item-check').prop('checked', false);
            jQuery(el).removeClass('sst-item-selected');
        });

        this.reordenarCodigosSequenciais();
        this.sincronizarEstadoDoDom();
        this.atualizarBarraMovimentacao();
        let gCod = $destCard.find('.ed-grupo-codigo').val() || '';
        SstApi.toast(elementos.length + ' item(ns) movido(s) para o grupo ' + gCod + '!');
    }

    /**
     * Reatribui códigos sequenciais travados (ex.: 01-01, 01-02 / 02-01, 02-02)
     * e índices de remoção conforme a posição atual no DOM após arrastar.
     */
    reordenarCodigosSequenciais()
    {
        jQuery('#ed-grupos-list .ed-grupo-card').each(function(gIdx)
        {
            let $g = jQuery(this);
            let gCodRaw = String($g.find('.ed-grupo-codigo').val() || '').trim();
            let gCod = gCodRaw ? (/^\d+$/.test(gCodRaw) ? gCodRaw.padStart(2, '0') : gCodRaw) : String(gIdx + 1).padStart(2, '0');

            $g.find('.btn-add-item, .btn-rem-grupo, .ed-itens-wrap').attr('data-gidx', gIdx).data('gidx', gIdx);

            $g.find('.ed-item-row').each(function(iIdx)
            {
                let $row = jQuery(this);
                let seqCod = gCod + '-' + String(iIdx + 1).padStart(2, '0');
                $row.find('.ed-item-codigo').val(seqCod);
                $row.find('.btn-rem-item')
                    .attr('data-gidx', gIdx).data('gidx', gIdx)
                    .attr('data-iidx', iIdx).data('iidx', iIdx);
            });
        });
    }

    /**
     * Lê os inputs atuais do DOM do editor para o objeto em memória antes de salvar ou re-renderizar.
     */
    sincronizarEstadoDoDom()
    {
        if (!this.editandoTipo)
        {
            return;
        }
        this.reordenarCodigosSequenciais();
        this.editandoTipo.nome = jQuery('#ed-tipo-nome').val() || '';
        this.editandoTipo.codigo = jQuery('#ed-tipo-codigo').val() || '';
        this.editandoTipo.descricao = jQuery('#ed-tipo-descricao').val() || '';
        this.editandoTipo.peso_parcial_fator = Number(jQuery('#ed-tipo-fator').val() || 0.5);
        this.editandoTipo.ativo = Number(jQuery('#ed-tipo-ativo').val() || 1);
        this.editandoTipo.permite_plano_acao = jQuery('#ed-tipo-plano').is(':checked') ? 1 : 0;
        this.editandoTipo.permite_nr28 = jQuery('#ed-tipo-nr28').is(':checked') ? 1 : 0;

        let novosGrupos = [];
        jQuery('#ed-grupos-list .ed-grupo-card').each(function()
        {
            let $g = jQuery(this);
            let itens = [];
            $g.find('.ed-item-row').each(function()
            {
                let $i = jQuery(this);
                itens.push({
                    id: $i.data('item-id') || null,
                    codigo: $i.find('.ed-item-codigo').val() || '',
                    descricao: $i.find('.ed-item-desc').val() || '',
                    peso: Number($i.find('.ed-item-peso').val() || 1),
                    norma_referencia: $i.find('.ed-item-norma').val() || ''
                });
            });

            let pesoGrupoNum = Number($g.find('.ed-grupo-peso').val() || 0);
            novosGrupos.push({
                id: $g.data('grupo-id') || null,
                codigo: $g.find('.ed-grupo-codigo').val() || '',
                nome: $g.find('.ed-grupo-nome').val() || '',
                peso_grupo: pesoGrupoNum > 0 ? pesoGrupoNum : null,
                itens: itens
            });
        });

        this.editandoTipo.grupos = novosGrupos;
    }

    normalizarChaveExcel(str)
    {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();
    }

    exportarParaExcel(tipo)
    {
        let linhas = [
            ['Grupo Código', 'Grupo Nome', 'Peso Grupo', 'Item Código', 'Descrição do Critério', 'Peso', 'Norma de Referência']
        ];

        (tipo.grupos || []).forEach(function(g)
        {
            let itens = Array.isArray(g.itens) && g.itens.length ? g.itens : [{}];
            let pesoGrupo = (g.peso_grupo && Number(g.peso_grupo) > 0) ? Number(g.peso_grupo) : '';
            itens.forEach(function(it)
            {
                linhas.push([
                    g.codigo || '',
                    g.nome || '',
                    pesoGrupo,
                    it.codigo || '',
                    it.descricao || '',
                    it.peso !== undefined && it.peso !== null ? Number(it.peso) : 1,
                    it.norma_referencia || ''
                ]);
            });
        });

        let wsItens = XLSX.utils.aoa_to_sheet(linhas);
        wsItens['!cols'] = [
            { wch: 14 },
            { wch: 32 },
            { wch: 12 },
            { wch: 14 },
            { wch: 68 },
            { wch: 8 },
            { wch: 22 }
        ];

        let cfgRows = [
            ['Campo', 'Valor'],
            ['nome', tipo.nome || ''],
            ['codigo', tipo.codigo || ''],
            ['descricao', tipo.descricao || ''],
            ['permite_nr28', Number(tipo.permite_nr28 !== undefined ? tipo.permite_nr28 : 1)],
            ['permite_plano_acao', Number(tipo.permite_plano_acao !== undefined ? tipo.permite_plano_acao : 1)],
            ['peso_parcial_fator', Number(tipo.peso_parcial_fator !== undefined ? tipo.peso_parcial_fator : 0.5)]
        ];
        let wsConfig = XLSX.utils.aoa_to_sheet(cfgRows);
        wsConfig['!cols'] = [{ wch: 22 }, { wch: 52 }];

        let wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, wsItens, 'Itens Checklist');
        XLSX.utils.book_append_sheet(wb, wsConfig, 'Configuração');

        let fileName = (tipo.codigo || 'tipo_auditoria') + '.xlsx';
        XLSX.writeFile(wb, fileName);
        SstApi.toast('Planilha Excel exportada (' + fileName + ')!');
    }

    baixarModeloExcel()
    {
        this.exportarParaExcel({
            nome: 'Checklist Modelo SST',
            codigo: 'modelo_checklist_sst',
            descricao: 'Modelo padrão de planilha Excel para importação no LeanApp SST',
            permite_nr28: 1,
            permite_plano_acao: 1,
            peso_parcial_fator: 0.5,
            grupos: [
                {
                    codigo: '01',
                    nome: 'DOCUMENTAÇÃO E INTEGRAÇÃO',
                    itens: [
                        { codigo: '01-001', descricao: 'ASO e treinamentos dos trabalhadores estão vigentes em obra?', peso: 2, norma_referencia: 'NR-07 / NR-18' },
                        { codigo: '01-002', descricao: 'Ficha de entrega de EPI devidamente assinada e atualizada?', peso: 1, norma_referencia: 'NR-06' }
                    ]
                },
                {
                    codigo: '02',
                    nome: 'TRABALHO EM ALTURA',
                    itens: [
                        { codigo: '02-001', descricao: 'Uso de cinto paraquedista com talabarte duplo ancorado em ponto resistente?', peso: 2, norma_referencia: 'NR-35' }
                    ]
                }
            ]
        });
    }

    popularAbasExcelImport(wb, baseNome)
    {
        let self = this;
        let cfgNome = baseNome || 'Modelo Importado';
        let cfgDesc = '';
        let cfgMeta = { permite_nr28: 1, permite_plano_acao: 1, peso_parcial_fator: 0.5 };
        let checklistSheets = [];

        (wb.SheetNames || []).forEach(function(shName)
        {
            let norm = self.normalizarChaveExcel(shName);
            if (norm === 'configuracao' || norm === 'config' || norm === 'metadata')
            {
                let rows = XLSX.utils.sheet_to_json(wb.Sheets[shName], { header: 1, defval: '' });
                rows.forEach(function(rw)
                {
                    let k = self.normalizarChaveExcel(rw[0]);
                    let v = rw[1];
                    if (k === 'nome' && String(v || '').trim()) cfgNome = String(v).trim();
                    if (k === 'descricao' && String(v || '').trim()) cfgDesc = String(v).trim();
                    if (k === 'permite nr28' && v !== '') cfgMeta.permite_nr28 = Number(v) ? 1 : 0;
                    if (k === 'permite plano acao' && v !== '') cfgMeta.permite_plano_acao = Number(v) ? 1 : 0;
                    if (k === 'peso parcial fator' && v !== '') cfgMeta.peso_parcial_fator = Number(String(v).replace(',', '.')) || 0.5;
                });
            }
            else if (norm !== 'instrucoes' && norm !== 'ajuda')
            {
                checklistSheets.push(shName);
            }
        });

        this.excelMetaImport = cfgMeta;
        jQuery('#import-excel-nome').val(cfgNome);
        jQuery('#import-excel-desc').val(cfgDesc);

        let $sel = jQuery('#import-excel-sheet').empty();
        if (checklistSheets.length > 1)
        {
            $sel.append(jQuery('<option>', {
                value: '__ALL__',
                text: 'Todas as abas de checklist (' + checklistSheets.length + ')'
            }));
        }
        checklistSheets.forEach(function(s)
        {
            $sel.append(jQuery('<option>', { value: s, text: s }));
        });
    }

    processarWorkbookExcel()
    {
        let wb = this.workbookImport;
        if (!wb)
        {
            return;
        }

        let self = this;
        let selSheet = jQuery('#import-excel-sheet').val() || '__ALL__';
        let targetSheets = selSheet === '__ALL__'
            ? (wb.SheetNames || []).filter(function(s)
            {
                let norm = self.normalizarChaveExcel(s);
                return norm !== 'configuracao' && norm !== 'config' && norm !== 'metadata' && norm !== 'instrucoes' && norm !== 'ajuda';
            })
            : [selSheet];

        let gruposMap = {};
        let gruposLista = [];
        let totalItens = 0;

        let garantirGrupo = function(cod, nome)
        {
            let gNome = String(nome || '').trim() || 'GERAL';
            let gCod = String(cod || '').trim();
            let key = self.normalizarChaveExcel(gCod + '|' + gNome) || gNome;
            if (!gruposMap[key])
            {
                let obj = {
                    codigo: gCod || String(gruposLista.length + 1).padStart(2, '0'),
                    nome: gNome,
                    itens: []
                };
                gruposMap[key] = obj;
                gruposLista.push(obj);
            }
            return gruposMap[key];
        };

        targetSheets.forEach(function(shName, shIdx)
        {
            let ws = wb.Sheets[shName];
            if (!ws) return;
            let rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
            if (!rows || !rows.length) return;

            // Detecta linha de cabeçalho nas primeiras 10 linhas
            let headerIdx = -1;
            let bestScore = 0;
            let scanMax = Math.min(rows.length, 10);
            for (let i = 0; i < scanMax; i++)
            {
                let rowNorm = (rows[i] || []).map(function(c) { return self.normalizarChaveExcel(c); });
                let score = 0;
                rowNorm.forEach(function(cell)
                {
                    if (/^(grupo|grupo nome|grupo codigo|cod grupo|secao|tema|capitulo|categoria|codigo|cod|item|item codigo|cod item|descricao|descricao do criterio|criterio|pergunta|requisito|verificacao|peso|pontuacao|norma|norma de referencia|referencia)$/.test(cell))
                    {
                        score++;
                    }
                });
                if (score > bestScore)
                {
                    bestScore = score;
                    headerIdx = i;
                }
            }

            let colGrupoCod = -1;
            let colGrupoNome = -1;
            let colPesoGrupo = -1;
            let colItemCod = -1;
            let colDesc = -1;
            let colPeso = -1;
            let colNorma = -1;

            if (headerIdx >= 0 && bestScore >= 1)
            {
                let hRow = (rows[headerIdx] || []).map(function(c) { return self.normalizarChaveExcel(c); });
                hRow.forEach(function(cell, idx)
                {
                    if (!cell) return;
                    if (colGrupoCod === -1 && /^(grupo codigo|cod grupo|codigo grupo|grupo cod)$/.test(cell)) colGrupoCod = idx;
                    else if (colGrupoNome === -1 && /^(grupo|grupo nome|nome do grupo|secao|tema|capitulo|categoria|modulo|area)$/.test(cell)) colGrupoNome = idx;
                    else if (colPesoGrupo === -1 && /^(peso grupo|peso do grupo|peso sugerido|grupo peso)$/.test(cell)) colPesoGrupo = idx;
                    else if (colItemCod === -1 && /^(item codigo|cod item|codigo item|codigo|cod|numero|num|id)$/.test(cell)) colItemCod = idx;
                    else if (colDesc === -1 && /(descricao|criterio|pergunta|requisito|verificacao|checklist|assunto|texto|item avaliado|^item$)/.test(cell)) colDesc = idx;
                    else if (colPeso === -1 && /(peso|pontuacao|pontos|fator)/.test(cell)) colPeso = idx;
                    else if (colNorma === -1 && /(norma|referencia|base legal|nr)/.test(cell)) colNorma = idx;
                });
            }

            let startRow = headerIdx >= 0 ? (headerIdx + 1) : 0;

            // Se não encontrou coluna de descrição pelo nome, escolhe a coluna com texto mais longo
            if (colDesc === -1)
            {
                let colLens = {};
                let colCounts = {};
                let limitSample = Math.min(rows.length, startRow + 40);
                for (let r = startRow; r < limitSample; r++)
                {
                    (rows[r] || []).forEach(function(val, cIdx)
                    {
                        if (cIdx === colGrupoCod || cIdx === colGrupoNome || cIdx === colItemCod || cIdx === colPeso || cIdx === colNorma) return;
                        let txt = String(val || '').trim();
                        if (txt && isNaN(Number(txt.replace(',', '.'))))
                        {
                            colLens[cIdx] = (colLens[cIdx] || 0) + txt.length;
                            colCounts[cIdx] = (colCounts[cIdx] || 0) + 1;
                        }
                    });
                }
                let bestAvg = 0;
                Object.keys(colLens).forEach(function(k)
                {
                    let avg = colLens[k] / (colCounts[k] || 1);
                    if (avg > bestAvg)
                    {
                        bestAvg = avg;
                        colDesc = Number(k);
                    }
                });
            }

            if (colDesc === -1) return;

            let grupoAtualCod = String(shIdx + 1).padStart(2, '0');
            let grupoAtualNome = shName || ('GRUPO ' + grupoAtualCod);

            for (let r = startRow; r < rows.length; r++)
            {
                let rw = rows[r] || [];
                let nonEmpty = rw.filter(function(c) { return String(c || '').trim() !== ''; });
                if (!nonEmpty.length) continue;

                let desc = String(rw[colDesc] || '').trim();
                let gNomeCell = colGrupoNome >= 0 ? String(rw[colGrupoNome] || '').trim() : '';
                let gCodCell = colGrupoCod >= 0 ? String(rw[colGrupoCod] || '').trim() : '';

                // Suporta linha separadora de grupo (uma única célula preenchida antes dos itens)
                if (colGrupoNome === -1 && nonEmpty.length === 1 && !desc && String(rw[0] || '').trim())
                {
                    let secTxt = String(rw[0]).trim();
                    let mSec = secTxt.match(/^(\d+(?:\.\d+)?)\s*[-–·.]\s*(.+)$/);
                    grupoAtualCod = mSec ? mSec[1] : String(gruposLista.length + 1).padStart(2, '0');
                    grupoAtualNome = mSec ? mSec[2].trim() : secTxt;
                    continue;
                }

                if (!desc) continue;

                // Ignora linha repetida de cabeçalho
                let descNorm = self.normalizarChaveExcel(desc);
                if (descNorm === 'descricao' || descNorm === 'descricao do criterio' || descNorm === 'criterio') continue;

                let gNomeFinal = gNomeCell || grupoAtualNome;
                let gCodFinal = gCodCell || (gNomeCell ? '' : grupoAtualCod);
                let grp = garantirGrupo(gCodFinal, gNomeFinal);
                if (colPesoGrupo >= 0)
                {
                    let pgNum = parseFloat(String(rw[colPesoGrupo] || '').replace(',', '.').replace(/[^\d.]/g, ''));
                    if (pgNum > 0 && !grp.peso_grupo) grp.peso_grupo = pgNum;
                }

                let itemCod = colItemCod >= 0 ? String(rw[colItemCod] || '').trim() : '';
                if (!itemCod)
                {
                    itemCod = grp.codigo + '-' + String(grp.itens.length + 1).padStart(3, '0');
                }

                let pesoRaw = colPeso >= 0 ? String(rw[colPeso] || '').replace(',', '.') : '1';
                let pesoNum = parseFloat(pesoRaw.replace(/[^\d.]/g, ''));
                if (!pesoNum || pesoNum <= 0) pesoNum = 1;

                let norma = colNorma >= 0 ? String(rw[colNorma] || '').trim() : '';

                grp.itens.push({
                    codigo: itemCod,
                    descricao: desc,
                    peso: pesoNum,
                    norma_referencia: norma
                });
                totalItens++;
            }
        });

        let meta = this.excelMetaImport || { permite_nr28: 1, permite_plano_acao: 1, peso_parcial_fator: 0.5 };
        this.payloadExcelImport = {
            nome: (jQuery('#import-excel-nome').val() || '').trim(),
            descricao: (jQuery('#import-excel-desc').val() || '').trim(),
            permite_nr28: meta.permite_nr28,
            permite_plano_acao: meta.permite_plano_acao,
            peso_parcial_fator: meta.peso_parcial_fator,
            grupos: gruposLista.filter(function(g) { return g.itens && g.itens.length > 0; })
        };

        if (totalItens > 0)
        {
            jQuery('#import-excel-preview')
                .removeClass('text-danger')
                .addClass('text-success')
                .html(UI.icon('bi-check-circle-fill', 'me-1') +
                    'Leitura concluída: ' + this.payloadExcelImport.grupos.length + ' grupo(s) e ' + totalItens + ' critério(s) detectado(s).');
        }
        else
        {
            jQuery('#import-excel-preview')
                .removeClass('text-success')
                .addClass('text-danger')
                .html(UI.icon('bi-exclamation-triangle-fill', 'me-1') +
                    'Nenhum critério foi identificado nessa aba. Verifique se há uma coluna de descrição/critérios ou baixe o modelo.');
        }
    }
}
