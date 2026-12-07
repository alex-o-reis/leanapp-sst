/**
 * VistoriasView — Listagem em DataTable de todas as Vistorias com filtros completos:
 * Tipo de Vistoria, Base, Obra, Período (data início/fim) e Situação (Em andamento / Concluídas).
 */
class VistoriasView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.dtVistorias = null;
        this.obrasTodas = [];
        this.renderShell();
        this.carregarFiltrosEListar();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Auditorias', '#/vistorias');

        let header = r.pageHeader(
            'Auditorias',
            'Consulte, filtre e gerencie auditorias de campo.'
        );

        let toolbarLeft =
            r.nativeSelect('vf-tipo', '', [{ value: '', text: 'Tipos de Auditoria' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('vf-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('vf-obra', '', [{ value: '', text: 'Obras' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('vf-situacao', '', [
                { value: '', text: 'Situações' },
                { value: 'em_andamento', text: 'Em andamento' },
                { value: 'concluida', text: 'Concluídas' }
            ], false, 'form-select-sm w-auto') +
            UI.input('date', 'vf-data-inicio', false, '', '', false, 'form-control-sm w-auto') +
            UI.input('date', 'vf-data-fim', false, '', '', false, 'form-control-sm w-auto') +
            UI.button('btn-vf-filtrar', UI.icon('bi-search'), 'btn-outline-primary btn-sm', { title: 'Aplicar filtros' }) +
            UI.button('btn-vf-limpar', UI.icon('bi-x-lg'), 'btn-outline-secondary btn-sm', { title: 'Limpar filtros' });

        let toolbarRight = UI.href(
            UI.icon('bi-plus-lg'),
            '#/vistoria-form',
            '_self',
            'btn btn-primary btn-sm',
            {},
            { title: 'Nova Auditoria', 'aria-label': 'Nova Auditoria' }
        );

        let tabelaCard = r.card(
            '',
            r.tableToolbar(toolbarLeft, toolbarRight) +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Data') +
                        UI.th('Tipo de Auditoria') +
                        UI.th('Base / Obra') +
                        UI.th('Auditor') +
                        UI.th('Progresso') +
                        UI.th('Nota') +
                        UI.th('Situação') +
                        UI.th('Ações', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'vistorias-tbody' }),
                    'table table-hover align-middle w-100',
                    { id: 'dt-vistorias' }
                )
            )
        );

        jQuery('.conteudo-interno').html(header + tabelaCard);
        jQuery('#vf-data-inicio').attr('title', 'Período — De');
        jQuery('#vf-data-fim').attr('title', 'Período — Até');
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('.vistoriasView');

        // Cascata Base -> Obra nos filtros
        jQuery(document).on('change.vistoriasView', '#vf-base', function()
        {
            self.popularSelectObras(jQuery(this).val());
            self.carregarVistorias();
        });

        jQuery(document).on('change.vistoriasView', '#vf-tipo, #vf-obra, #vf-situacao', function()
        {
            self.carregarVistorias();
        });

        jQuery(document).on('click.vistoriasView', '#btn-vf-filtrar', function()
        {
            self.carregarVistorias();
        });

        jQuery(document).on('click.vistoriasView', '#btn-vf-limpar', function()
        {
            jQuery('#vf-tipo, #vf-base, #vf-obra, #vf-situacao, #vf-data-inicio, #vf-data-fim').val('');
            self.popularSelectObras('');
            self.carregarVistorias();
        });

        jQuery(document).on('click.vistoriasView', '.btn-excluir-vistoria', function()
        {
            let id = Number(jQuery(this).data('id'));
            SstApi.confirm(
                'Excluir Auditoria',
                'Deseja excluir permanentemente esta auditoria e todas as suas respostas e fotos?',
                async function()
                {
                    await SstApi.del('vistorias/' + id);
                    SstApi.toast('Auditoria excluída com sucesso.');
                    self.carregarVistorias();
                }
            );
        });
    }

    popularSelectObras(baseId)
    {
        let $obra = jQuery('#vf-obra').empty().append(jQuery('<option>', { value: '', text: 'Obras' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
    }

    async carregarFiltrosEListar()
    {
        let [tipos, bases, obras] = await Promise.all([
            SstApi.get('tiposvistoria'),
            SstApi.get('bases'),
            SstApi.get('obras')
        ]);

        this.obrasTodas = obras || [];

        let $tipo = jQuery('#vf-tipo').empty().append(jQuery('<option>', { value: '', text: 'Tipos de Auditoria' }));
        (tipos || []).forEach(function(t)
        {
            $tipo.append(jQuery('<option>', { value: t.id, text: t.nome }));
        });

        let $base = jQuery('#vf-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
        (bases || []).forEach(function(b)
        {
            $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
        });

        this.popularSelectObras('');
        await this.carregarVistorias();
    }

    async carregarVistorias()
    {
        let r = UI.getRenderer();
        let params = {
            tipo_vistoria_id: jQuery('#vf-tipo').val() || '',
            base_id: jQuery('#vf-base').val() || '',
            obra_id: jQuery('#vf-obra').val() || '',
            situacao: jQuery('#vf-situacao').val() || '',
            data_inicio: jQuery('#vf-data-inicio').val() || '',
            data_fim: jQuery('#vf-data-fim').val() || ''
        };

        let lista = await SstApi.get('vistorias', params) || [];

        if (this.dtVistorias)
        {
            this.dtVistorias.destroy();
            this.dtVistorias = null;
        }

        let rowsHtml = lista.map(function(v)
        {
            let sitBadge = v.situacao === 'concluida'
                ? r.statusBadge('Concluída', 'success')
                : r.statusBadge('Em andamento', 'warning');

            let notaTone = 'secondary';
            if (v.nota_ponderada !== null && v.nota_ponderada !== '')
            {
                notaTone = Number(v.nota_ponderada) >= Number(v.obra_meta || 95) ? 'success' : 'warning';
            }

            let progressoTxt = (v.itens_respondidos || 0) + ' / ' + (v.total_itens || 0);

            let acoes = r.tableActions(
                UI.href(UI.icon('bi-pencil-square'), '#/vistoria-form/' + v.id, '_self', 'btn btn-outline-primary btn-sm', {}, { title: 'Abrir / Continuar' }) +
                UI.href(UI.icon('bi-printer'), '#/vistoria-form/' + v.id + '?print=1', '_self', 'btn btn-outline-secondary btn-sm', {}, { title: 'Imprimir / PDF' }) +
                UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-excluir-vistoria', { 'data-id': v.id, title: 'Excluir' })
            );

            return UI.tr(
                UI.td(SstApi.formatDate(v.data_vistoria)) +
                UI.td(UI.strong(SstApi.esc(v.tipo_nome || '—'))) +
                UI.td(r.statusBadge(SstApi.esc(v.base_codigo || '—'), 'navy', 'me-1') + SstApi.esc(v.obra_nome || '—')) +
                UI.td(SstApi.esc(v.auditor || '—')) +
                UI.td(UI.small(progressoTxt, 'text-muted fw-semibold')) +
                UI.td(r.statusBadge(SstApi.formatNota(v.nota_ponderada), notaTone)) +
                UI.td(sitBadge) +
                UI.td(acoes, 'text-end')
            );
        }).join('');

        jQuery('#vistorias-tbody').html(rowsHtml);
        if (typeof DataTable !== 'undefined')
        {
            this.dtVistorias = new DataTable('#dt-vistorias', {
                order: [[0, 'desc']],
                pageLength: 10,
                language: { url: 'https://cdn.datatables.net/plug-ins/2.1.8/i18n/pt-BR.json' }
            });
        }
    }
}
