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

        let header = r.pageHeader(
            'Tipos de Auditoria',
            'Configure modelos de checklist personalizados com grupos, critérios e pesos.'
        );

        let toolbarRight =
            UI.button('btn-importar-json', UI.icon('bi-upload', 'me-1') + 'Importar JSON', 'btn-outline-primary btn-sm') +
            UI.button('btn-novo-tipo', UI.icon('bi-plus-lg'), 'btn-primary btn-sm', { title: 'Novo Tipo de Auditoria', 'aria-label': 'Novo Tipo de Auditoria' });

        let listCard = r.card(
            '',
            r.tableToolbar(UI.span('fw-semibold small text-muted', UI.icon('bi-ui-checks-grid', 'me-1') + 'Modelos Cadastrados'), toolbarRight) +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Nome do Tipo') +
                        UI.th('Código') +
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

        // Modal de Importação JSON
        let modalImport = UI.modal(
            'modal-importar-tipo',
            'Importar Tipo de Auditoria (JSON)',
            UI.p('Selecione um arquivo JSON exportado ou cole o conteúdo abaixo:', 'small text-muted') +
            UI.fileUpload('import-json-file', 'Arquivo JSON (opcional)', false, '.json,application/json') +
            UI.textarea('Conteúdo JSON', 'import-json-text', 8, ''),
            UI.button('btn-cancelar-import', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-confirmar-import', 'Importar Modelo', 'btn-primary')
        );

        jQuery('.conteudo-interno').html(header + UI.div('', listCard, { id: 'tipo-lista-container' }) + editorWrap + modalImport);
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
                    { codigo: '01', nome: 'GRUPO INICIAL', itens: [{ codigo: '01-001', descricao: '', peso: 1, norma_referencia: '' }] }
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
            let nome = jQuery(this).data('nome');
            SstApi.confirm(
                'Duplicar Tipo de Auditoria',
                'Criar uma cópia completa (com todos os grupos e itens) de "' + nome + '"?',
                async function()
                {
                    await SstApi.post('tiposvistoria/duplicar/' + id, {});
                    SstApi.toast('Tipo duplicado com sucesso!');
                    self.carregarTipos();
                }
            );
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

        jQuery(document).on('click.tiposView', '.btn-excluir-tipo', function()
        {
            let id = Number(jQuery(this).data('id'));
            let nome = jQuery(this).data('nome');
            SstApi.confirm(
                'Excluir Tipo de Auditoria',
                'Deseja excluir o tipo "' + nome + '"?',
                async function()
                {
                    await SstApi.del('tiposvistoria/' + id);
                    SstApi.toast('Tipo de vistoria removido.');
                    self.carregarTipos();
                }
            );
        });

        // Importação JSON
        jQuery(document).on('click.tiposView', '#btn-importar-json', function()
        {
            jQuery('#import-json-file').val('');
            jQuery('#import-json-text').val('');
            UI.showModal('modal-importar-tipo');
        });

        jQuery(document).on('change.tiposView', '#import-json-file', function()
        {
            let file = this.files && this.files[0];
            if (!file)
            {
                return;
            }
            let reader = new FileReader();
            reader.onload = function(e)
            {
                jQuery('#import-json-text').val(e.target.result);
            };
            reader.readAsText(file);
        });

        jQuery(document).on('click.tiposView', '#btn-confirmar-import', async function()
        {
            let raw = jQuery('#import-json-text').val().trim();
            if (!raw)
            {
                SstApi.toast('Cole ou selecione um arquivo JSON válido.', 'warning');
                return;
            }
            let parsed = null;
            try
            {
                parsed = JSON.parse(raw);
            }
            catch (err)
            {
                SstApi.toast('JSON inválido: ' + err.message, 'danger');
                return;
            }
            await SstApi.post('tiposvistoria/importar', parsed);
            UI.hideModal('modal-importar-tipo');
            SstApi.toast('Tipo de vistoria importado com sucesso!');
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
                itens: [{ codigo: prox + '-001', descricao: '', peso: 1, norma_referencia: '' }]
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
            let prox = String(grupo.itens.length + 1).padStart(3, '0');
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
            let recursos =
                (Number(t.permite_plano_acao) === 1 ? r.statusBadge('Plano de Ação', 'info', 'me-1') : '') +
                (Number(t.permite_nr28) === 1 ? r.statusBadge('NR-28', 'warning') : '');

            let status = Number(t.ativo) === 1
                ? r.statusBadge('Ativo', 'success')
                : r.statusBadge('Inativo', 'secondary');

            let acoes = r.tableActions(
                UI.button('', UI.icon('bi-pencil'), 'btn-outline-primary btn-sm btn-editar-tipo', { 'data-id': t.id, title: 'Editar grupos e itens' }) +
                UI.button('', UI.icon('bi-copy'), 'btn-outline-secondary btn-sm btn-duplicar-tipo', { 'data-id': t.id, 'data-nome': t.nome, title: 'Duplicar modelo' }) +
                UI.button('', UI.icon('bi-download'), 'btn-outline-success btn-sm btn-exportar-tipo', { 'data-id': t.id, title: 'Exportar JSON' }) +
                UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-excluir-tipo', { 'data-id': t.id, 'data-nome': t.nome, title: 'Excluir' })
            );

            return UI.tr(
                UI.td(UI.strong(SstApi.esc(t.nome)) + UI.br() + UI.small(SstApi.esc(t.descricao || ''), 'text-muted')) +
                UI.td(UI.code(SstApi.esc(t.codigo))) +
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

        let dadosGerais = r.card(
            UI.icon('bi-sliders', 'me-2') + (tipo.id ? 'Editar Tipo de Auditoria' : 'Novo Tipo de Auditoria'),
            UI.row(
                UI.col(5, UI.input('text', 'ed-tipo-nome', true, 'Nome do Tipo de Auditoria', tipo.nome || '')) +
                UI.col(3, UI.input('text', 'ed-tipo-codigo', false, 'Código (opcional)', tipo.codigo || '')) +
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
            UI.button('btn-voltar-lista-tipos', UI.icon('bi-arrow-left', 'me-1') + 'Voltar', 'btn-outline-secondary btn-sm') +
            UI.button('btn-salvar-tipo-completo', UI.icon('bi-check-lg', 'me-1') + 'Salvar Tipo de Auditoria', 'btn-primary btn-sm')
        );

        let gruposCard = r.card(
            UI.icon('bi-list-nested', 'me-2') + 'Grupos e Itens do Checklist',
            UI.div('', '', { id: 'ed-grupos-list' }),
            UI.button('btn-add-grupo', UI.icon('bi-plus-circle', 'me-1') + 'Adicionar Grupo / Seção', 'btn-outline-primary btn-sm'),
            'mb-4'
        );

        jQuery('#tipo-editor-container').removeClass('d-none').html(dadosGerais + gruposCard);
        this.renderGruposEditor();
    }

    renderGruposEditor()
    {
        let r = UI.getRenderer();
        let grupos = this.editandoTipo.grupos || [];

        if (!grupos.length)
        {
            jQuery('#ed-grupos-list').html(r.emptyState('bi-folder-plus', 'Nenhum grupo cadastrado', 'Clique em "Adicionar Grupo / Seção" abaixo.'));
            return;
        }

        let html = grupos.map(function(g, gIdx)
        {
            let itensHtml = (g.itens || []).map(function(it, iIdx)
            {
                return UI.row(
                    UI.col(2, UI.input('text', '', false, '', it.codigo || '', false, 'form-control-sm ed-item-codigo', null, null, null, null)) +
                    UI.col(6, UI.input('text', '', false, '', it.descricao || '', false, 'form-control-sm ed-item-desc', null, null, null, null)) +
                    UI.col(2, r.nativeSelect('', '', [
                        { value: '1', text: 'Peso 1', selected: Number(it.peso) !== 2 },
                        { value: '2', text: 'Peso 2', selected: Number(it.peso) === 2 }
                    ], false, 'form-select-sm ed-item-peso')) +
                    UI.col(1, UI.input('text', '', false, '', it.norma_referencia || '', false, 'form-control-sm ed-item-norma')) +
                    UI.col(1, UI.button('', UI.icon('bi-x-lg'), 'btn-outline-danger btn-sm w-100 btn-rem-item', { 'data-gidx': gIdx, 'data-iidx': iIdx, title: 'Remover item' })),
                    'g-2 align-items-center mb-2 ed-item-row',
                    { 'data-item-id': it.id || '' }
                );
            }).join('');

            let headerCols = UI.row(
                UI.col(2, UI.input('text', '', false, '', g.codigo || '', false, 'form-control-sm fw-bold ed-grupo-codigo')) +
                UI.col(8, UI.input('text', '', false, '', g.nome || '', false, 'form-control-sm fw-bold ed-grupo-nome')) +
                UI.col(2,
                    UI.button('', UI.icon('bi-plus-lg', 'me-1') + 'Item', 'btn-outline-primary btn-sm me-1 btn-add-item', { 'data-gidx': gIdx }) +
                    UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-rem-grupo', { 'data-gidx': gIdx, title: 'Remover grupo' }),
                    'text-end'
                ),
                'g-2 align-items-center w-100'
            );

            let cabItens = UI.row(
                UI.col(2, UI.small('Código', 'text-muted fw-semibold')) +
                UI.col(6, UI.small('Descrição do Critério', 'text-muted fw-semibold')) +
                UI.col(2, UI.small('Peso', 'text-muted fw-semibold')) +
                UI.col(1, UI.small('Norma', 'text-muted fw-semibold')) +
                UI.col(1, ''),
                'g-2 mb-1'
            );

            return UI.div(
                'card leanapp-card mb-3 ed-grupo-card',
                UI.div('card-header bg-light py-2', headerCols) +
                UI.div('card-body py-2', cabItens + itensHtml),
                { 'data-grupo-id': g.id || '' }
            );
        }).join('');

        jQuery('#ed-grupos-list').html(html);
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

            novosGrupos.push({
                id: $g.data('grupo-id') || null,
                codigo: $g.find('.ed-grupo-codigo').val() || '',
                nome: $g.find('.ed-grupo-nome').val() || '',
                itens: itens
            });
        });

        this.editandoTipo.grupos = novosGrupos;
    }
}
