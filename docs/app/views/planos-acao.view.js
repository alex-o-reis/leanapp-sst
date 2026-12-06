/**
 * PlanosAcaoView — Central consolidada de Planos de Ação de todas as vistorias.
 */
class PlanosAcaoView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.planos = [];
        this.dtPlanos = null;
        this.renderShell();
        this.carregarFiltrosEPlanos();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Planos de Ação', '#/planos-acao');

        let header = r.pageHeader(
            'Central de Planos de Ação',
            'Acompanhe e dê baixa nas não conformidades e reincidências registradas nas vistorias.'
        );

        let filtros = r.card(
            UI.icon('bi-funnel', 'me-2') + 'Filtros',
            UI.row(
                UI.col(3, r.nativeSelect('pa-filtro-base', 'Base', [{ value: '', text: 'Todas' }])) +
                UI.col(3, r.nativeSelect('pa-filtro-obra', 'Obra', [{ value: '', text: 'Todas' }])) +
                UI.col(3, r.nativeSelect('pa-filtro-status', 'Status', [
                    { value: '', text: 'Todos' },
                    { value: 'Aberta', text: 'Aberta' },
                    { value: 'Em andamento', text: 'Em andamento' },
                    { value: 'Aguardando validação', text: 'Aguardando validação' },
                    { value: 'Concluída', text: 'Concluída' }
                ])) +
                UI.col(3, r.nativeSelect('pa-filtro-atrasados', 'Prazo', [
                    { value: '', text: 'Todos os prazos' },
                    { value: '1', text: 'Somente atrasados' }
                ]))
            ),
            '',
            'mb-4'
        );

        let tabelaCard = r.card(
            UI.icon('bi-list-check', 'me-2') + 'Não Conformidades e Ações Corretivas',
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Obra / Base') +
                        UI.th('Assunto / Critério') +
                        UI.th('Responsável') +
                        UI.th('Prazo') +
                        UI.th('Status') +
                        UI.th('Ações', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'pa-tbody' }),
                    'table table-hover align-middle w-100',
                    { id: 'dt-planos-acao' }
                )
            )
        );

        let modalEditar = UI.modal(
            'modal-editar-pa',
            'Atualizar Plano de Ação',
            UI.hidden('pa-edit-id', '') +
            UI.input('text', 'pa-edit-assunto', true, 'Assunto', '') +
            UI.row(
                UI.col(6, UI.input('text', 'pa-edit-responsavel', false, 'Responsável', '')) +
                UI.col(6, r.nativeSelect('pa-edit-status', 'Status', [
                    { value: 'Aberta', text: 'Aberta' },
                    { value: 'Em andamento', text: 'Em andamento' },
                    { value: 'Aguardando validação', text: 'Aguardando validação' },
                    { value: 'Concluída', text: 'Concluída' }
                ]))
            ) +
            UI.textarea('Ação Corretiva', 'pa-edit-acao', 2, '') +
            UI.row(
                UI.col(6, UI.input('date', 'pa-edit-prazo', false, 'Prazo', '')) +
                UI.col(6, UI.input('date', 'pa-edit-conclusao', false, 'Data de Conclusão', ''))
            ) +
            UI.textarea('Observações / Evidência de Fechamento', 'pa-edit-obs', 2, ''),
            UI.button('btn-fechar-pa', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-salvar-pa', 'Salvar Alterações', 'btn-primary')
        );

        jQuery('.conteudo-interno').html(header + filtros + tabelaCard + modalEditar);
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('.paView');

        jQuery(document).on(
            'change.paView',
            '#pa-filtro-base, #pa-filtro-obra, #pa-filtro-status, #pa-filtro-atrasados',
            function()
            {
                self.carregarPlanos();
            }
        );

        jQuery(document).on('click.paView', '.btn-editar-pa', function()
        {
            let id = Number(jQuery(this).data('id'));
            let pa = self.planos.find(function(x) { return Number(x.id) === id; });
            if (!pa)
            {
                return;
            }
            jQuery('#pa-edit-id').val(pa.id);
            jQuery('#pa-edit-assunto').val(pa.assunto || '');
            jQuery('#pa-edit-responsavel').val(pa.responsavel || '');
            jQuery('#pa-edit-status').val(pa.status || 'Aberta');
            jQuery('#pa-edit-acao').val(pa.acao_corretiva || '');
            jQuery('#pa-edit-prazo').val(pa.prazo || '');
            jQuery('#pa-edit-conclusao').val(pa.data_conclusao || '');
            jQuery('#pa-edit-obs').val(pa.observacoes_fechamento || '');
            UI.showModal('modal-editar-pa');
        });

        jQuery(document).on('click.paView', '#btn-salvar-pa', async function()
        {
            let id = jQuery('#pa-edit-id').val();
            await SstApi.put('planosacao/' + id, {
                assunto: jQuery('#pa-edit-assunto').val(),
                responsavel: jQuery('#pa-edit-responsavel').val(),
                status: jQuery('#pa-edit-status').val(),
                acao_corretiva: jQuery('#pa-edit-acao').val(),
                prazo: jQuery('#pa-edit-prazo').val(),
                data_conclusao: jQuery('#pa-edit-conclusao').val(),
                observacoes_fechamento: jQuery('#pa-edit-obs').val()
            });
            UI.hideModal('modal-editar-pa');
            SstApi.toast('Plano de ação atualizado!');
            self.carregarPlanos();
        });
    }

    async carregarFiltrosEPlanos()
    {
        let [bases, obras] = await Promise.all([
            SstApi.get('bases'),
            SstApi.get('obras')
        ]);

        let $b = jQuery('#pa-filtro-base').empty().append(jQuery('<option>', { value: '', text: 'Todas' }));
        (bases || []).forEach(function(x)
        {
            $b.append(jQuery('<option>', { value: x.id, text: x.codigo + ' — ' + x.nome }));
        });

        let $o = jQuery('#pa-filtro-obra').empty().append(jQuery('<option>', { value: '', text: 'Todas' }));
        (obras || []).forEach(function(x)
        {
            $o.append(jQuery('<option>', { value: x.id, text: x.nome }));
        });

        await this.carregarPlanos();
    }

    async carregarPlanos()
    {
        let r = UI.getRenderer();
        let params = {
            base_id: jQuery('#pa-filtro-base').val() || '',
            obra_id: jQuery('#pa-filtro-obra').val() || '',
            status: jQuery('#pa-filtro-status').val() || '',
            atrasados: jQuery('#pa-filtro-atrasados').val() || ''
        };

        this.planos = await SstApi.get('planosacao', params) || [];

        if (this.dtPlanos)
        {
            this.dtPlanos.destroy();
            this.dtPlanos = null;
        }

        let hoje = SstApi.todayIso();
        let rowsHtml = this.planos.map(function(p)
        {
            let tone = 'warning';
            if (p.status === 'Concluída')
            {
                tone = 'success';
            }
            else if (p.prazo && p.prazo < hoje)
            {
                tone = 'danger';
            }
            else if (p.status === 'Aguardando validação')
            {
                tone = 'info';
            }

            let acoes =
                UI.button('', UI.icon('bi-pencil-square'), 'btn-outline-primary btn-sm me-1 btn-editar-pa', { 'data-id': p.id, title: 'Atualizar Plano' }) +
                UI.href(UI.icon('bi-box-arrow-up-right'), '#/vistoria-form/' + p.vistoria_id, '_self', 'btn btn-outline-secondary btn-sm', {}, { title: 'Abrir Vistoria' });

            return UI.tr(
                UI.td(UI.strong(SstApi.esc(p.obra_nome || '—')) + UI.br() + UI.small(SstApi.esc(p.base_codigo || ''), 'text-muted')) +
                UI.td(UI.strong(SstApi.esc(p.assunto || p.item_descricao_snapshot || '—')) + UI.br() + UI.small(SstApi.esc(p.acao_corretiva || 'Sem ação definida'), 'text-muted')) +
                UI.td(SstApi.esc(p.responsavel || '—')) +
                UI.td(SstApi.formatDate(p.prazo)) +
                UI.td(r.statusBadge(SstApi.esc(p.status || 'Aberta'), tone)) +
                UI.td(acoes, 'text-end')
            );
        }).join('');

        jQuery('#pa-tbody').html(rowsHtml);
        if (typeof DataTable !== 'undefined')
        {
            this.dtPlanos = new DataTable('#dt-planos-acao', {
                pageLength: 10,
                language: { url: 'https://cdn.datatables.net/plug-ins/2.1.8/i18n/pt-BR.json' }
            });
        }
    }
}
