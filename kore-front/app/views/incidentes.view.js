/**
 * IncidentesView — Lista de Incidentes agrupada por Mês/Ano no padrão visual
 * do Portal GescorpGO (colunas: INCIDENTES, DATA, FASE DA OBRA, LOCAL e FORMULÁRIO).
 */
class IncidentesView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.incidentes = [];
        this.obrasTodas = [];
        this.collapsedGroups = {};
        this.renderShell();
        this.carregarDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Lista de incidentes', '#/incidentes');

        let header = r.pageHeader('Lista de incidentes', '');

        let toolbarLeft =
            r.nativeSelect('inc-f-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('inc-f-obra', '', [{ value: '', text: 'Obras' }], false, 'form-select-sm w-auto') +
            UI.input('text', 'inc-f-busca', false, '', '', false, 'form-control-sm w-auto') +
            UI.button('btn-inc-filtrar', UI.icon('bi-search'), 'btn-outline-primary btn-sm', { title: 'Buscar' }) +
            UI.button('btn-inc-limpar', UI.icon('bi-x-lg'), 'btn-outline-secondary btn-sm', { title: 'Limpar filtros' });

        let toolbarRight = UI.href(
            UI.icon('bi-plus-lg', 'me-1') + 'Registrar incidente',
            '#/incidente-form',
            '_self',
            'btn btn-primary btn-sm'
        );

        let tabela = UI.div(
            'table-responsive',
            UI.table(
                UI.thead(UI.tr(
                    UI.th('INCIDENTES') +
                    UI.th('DATA', 'text-center') +
                    UI.th('FASE DA OBRA') +
                    UI.th('LOCAL') +
                    UI.th('OBRA') +
                    UI.th('FORMULÁRIO', 'text-center')
                )) +
                UI.tbody('', '', { id: 'inc-lista-tbody' }),
                'table table-bordered table-sm align-middle mb-0 acid-list-table'
            )
        );

        jQuery('.conteudo-interno').html(header + r.card('', r.tableToolbar(toolbarLeft, toolbarRight) + tabela));
        jQuery('#inc-f-busca').attr('placeholder', 'Buscar serviço / local...').css('min-width', '210px');
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.incList').on('change.incList', '#inc-f-base, #inc-f-obra', function()
        {
            if (this.id === 'inc-f-base')
            {
                self.filtrarComboObras(jQuery(this).val());
            }
            self.carregarIncidentes();
        });

        jQuery(document).off('click.incList').on('click.incList', '#btn-inc-filtrar', function()
        {
            self.carregarIncidentes();
        });

        jQuery(document).on('keypress.incList', '#inc-f-busca', function(e)
        {
            if (e.which === 13)
            {
                self.carregarIncidentes();
            }
        });

        jQuery(document).on('click.incList', '#btn-inc-limpar', function()
        {
            jQuery('#inc-f-base, #inc-f-obra').val('');
            jQuery('#inc-f-busca').val('');
            self.filtrarComboObras('');
            self.carregarIncidentes();
        });

        jQuery(document).on('click.incList', '.acid-group-row', function()
        {
            let comp = jQuery(this).attr('data-comp') || '';
            self.collapsedGroups[comp] = !self.collapsedGroups[comp];
            self.renderTabela();
        });

        jQuery(document).on('click.incList', '.btn-del-incidente', function()
        {
            let id = Number(jQuery(this).attr('data-id'));
            SstApi.confirm('Excluir Incidente', 'Deseja excluir este registro de incidente?', async function()
            {
                await SstApi.del('incidentes/' + id);
                SstApi.toast('Incidente excluído.');
                self.carregarIncidentes();
            });
        });
    }

    async carregarDados()
    {
        try
        {
            let [bases, obras] = await Promise.all([
                SstApi.get('bases', { ativo: 1 }),
                SstApi.get('obras', { ativo: 1 })
            ]);
            this.obrasTodas = obras || [];

            let $base = jQuery('#inc-f-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
            (bases || []).forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
            });

            this.filtrarComboObras('');
            await this.carregarIncidentes();
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    filtrarComboObras(baseId)
    {
        let $obra = jQuery('#inc-f-obra').empty().append(jQuery('<option>', { value: '', text: 'Obras' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
    }

    async carregarIncidentes()
    {
        try
        {
            this.incidentes = await SstApi.get('incidentes', {
                base_id: jQuery('#inc-f-base').val() || '',
                obra_id: jQuery('#inc-f-obra').val() || '',
                busca: jQuery('#inc-f-busca').val() || ''
            }) || [];
            this.renderTabela();
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    formatarDataCurta(iso)
    {
        if (!iso)
        {
            return '—';
        }
        let p = String(iso).substring(0, 10).split('-');
        if (p.length !== 3)
        {
            return iso;
        }
        let meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
        let mIdx = Math.max(0, Math.min(11, Number(p[1]) - 1));
        return p[2] + '-' + meses[mIdx] + '-' + p[0].substring(2, 4);
    }

    formatarCompetenciaTitulo(comp)
    {
        if (!comp || !comp.includes('-'))
        {
            return 'SEM DATA';
        }
        let p = comp.split('-');
        let meses = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
        let mIdx = Math.max(0, Math.min(11, Number(p[1]) - 1));
        return meses[mIdx] + '/' + p[0];
    }

    renderTabela()
    {
        let self = this;
        let r = UI.getRenderer();
        let $tb = jQuery('#inc-lista-tbody').empty();

        if (!this.incidentes.length)
        {
            $tb.html(UI.tr(UI.td(
                r.emptyState(
                    'bi-shield-exclamation',
                    'Nenhum incidente registrado',
                    '',
                    UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Registrar incidente', '#/incidente-form', '_self', 'btn btn-outline-primary btn-sm')
                ),
                'text-center bg-white',
                { colspan: 6 }
            )));
            return;
        }

        let grupos = [];
        let mapa = {};
        this.incidentes.forEach(function(it)
        {
            let comp = it.competencia || String(it.data_ocorrencia || '').substring(0, 7) || 'SEM_DATA';
            if (!mapa[comp])
            {
                mapa[comp] = { comp: comp, itens: [] };
                grupos.push(mapa[comp]);
            }
            mapa[comp].itens.push(it);
        });

        let html = '';
        grupos.forEach(function(g)
        {
            let isCollapsed = !!self.collapsedGroups[g.comp];
            let chevron = isCollapsed ? 'bi-caret-right-fill' : 'bi-caret-down-fill';
            html += UI.tr(
                UI.td(
                    UI.div('d-flex align-items-center justify-content-between',
                        UI.span('', self.formatarCompetenciaTitulo(g.comp) + ' (' + g.itens.length + ')') +
                        UI.icon(chevron)
                    ),
                    '',
                    { colspan: 6 }
                ),
                'acid-group-row',
                { 'data-comp': g.comp }
            );

            if (!isCollapsed)
            {
                g.itens.forEach(function(it)
                {
                    let acoes = r.tableActions(
                        UI.href(UI.icon('bi-pencil'), '#/incidente-form/' + it.id, '_self', 'btn btn-outline-dark btn-sm border-0', {}, { title: 'Abrir formulário do incidente' }) +
                        UI.button('', UI.icon('bi-trash'), 'btn btn-outline-danger btn-sm border-0 btn-del-incidente', { 'data-id': it.id, title: 'Excluir incidente' })
                    );

                    html += UI.tr(
                        UI.td(SstApi.esc(it.servico_executado || '—'), 'fw-medium') +
                        UI.td(self.formatarDataCurta(it.data_ocorrencia), 'text-center text-nowrap') +
                        UI.td(SstApi.esc(it.fase_obra || '—')) +
                        UI.td(SstApi.esc(it.local_ocorrencia || '—')) +
                        UI.td(SstApi.esc(it.obra_nome || '—')) +
                        UI.td(acoes, 'text-center'),
                        'acid-data-row'
                    );
                });
            }
        });

        $tb.html(html);
    }
}
