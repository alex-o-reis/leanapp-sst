/**
 * AcidentesView — Lista de Acidentes agrupada por Mês/Ano no padrão visual
 * da tabela de referência (colunas: ACIDENTES, DATA, DIAS PERDIDOS, CATEGORIA,
 * OBRA, EMPRESA, CAT e FORMULÁRIO com ícone de lápis).
 */
class AcidentesView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.acidentes = [];
        this.obrasTodas = [];
        this.collapsedGroups = {};
        this.renderShell();
        this.carregarDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Lista de acidentes', '#/acidentes');

        let header = r.pageHeader('Lista de acidentes', '');

        let toolbarLeft =
            r.nativeSelect('acid-f-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('acid-f-obra', '', [{ value: '', text: 'Obras' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('acid-f-categoria', '', [
                { value: '', text: 'Categorias' },
                { value: 'Acidente Típico COM Afastamento', text: 'Acidente Típico COM Afastamento' },
                { value: 'Acidente Típico SEM Afastamento', text: 'Acidente Típico SEM Afastamento' },
                { value: 'Acidente de Trajeto', text: 'Acidente de Trajeto' },
                { value: 'Doença Ocupacional', text: 'Doença Ocupacional' },
                { value: 'Quase Acidente / Incidente', text: 'Quase Acidente / Incidente' }
            ], false, 'form-select-sm w-auto') +
            r.nativeSelect('acid-f-cat', '', [
                { value: '', text: 'CAT' },
                { value: 'Não', text: 'NÃO ABERTA' },
                { value: 'Sim', text: 'ABERTA' }
            ], false, 'form-select-sm w-auto') +
            UI.input('text', 'acid-f-busca', false, '', '', false, 'form-control-sm w-auto') +
            UI.button('btn-acid-filtrar', UI.icon('bi-search'), 'btn-outline-primary btn-sm', { title: 'Aplicar filtros' }) +
            UI.button('btn-acid-limpar', UI.icon('bi-x-lg'), 'btn-outline-secondary btn-sm', { title: 'Limpar filtros' });

        let toolbarRight = UI.href(
            UI.icon('bi-plus-lg', 'me-1') + 'Registrar acidente',
            '#/acidente-form',
            '_self',
            'btn btn-primary btn-sm',
            {},
            { title: 'Registrar acidente' }
        );

        let tabela = UI.div(
            'table-responsive',
            UI.table(
                UI.thead(UI.tr(
                    UI.th('ACIDENTES') +
                    UI.th('DATA', 'text-center') +
                    UI.th('DIAS PERDIDOS', 'text-center') +
                    UI.th('CATEGORIA') +
                    UI.th('OBRA') +
                    UI.th('EMPRESA') +
                    UI.th('CAT', 'text-center') +
                    UI.th('FORMULÁRIO', 'text-center')
                )) +
                UI.tbody('', '', { id: 'acid-lista-tbody' }),
                'table table-bordered table-sm align-middle mb-0 acid-list-table',
                { id: 'tabela-acidentes' }
            )
        );

        let cardLista = r.card(
            '',
            r.tableToolbar(toolbarLeft, toolbarRight) +
            UI.div('', tabela, { id: 'acid-lista-container' })
        );

        jQuery('.conteudo-interno').html(header + cardLista);
        jQuery('#acid-f-busca').attr('placeholder', 'Buscar acidentado / empresa...').css('min-width', '220px');
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.acidList').on(
            'change.acidList',
            '#acid-f-base, #acid-f-obra, #acid-f-categoria, #acid-f-cat',
            function()
            {
                if (this.id === 'acid-f-base')
                {
                    self.filtrarComboObras(jQuery(this).val());
                }
                self.carregarAcidentes();
            }
        );

        jQuery(document).off('click.acidList').on('click.acidList', '#btn-acid-filtrar', function()
        {
            self.carregarAcidentes();
        });

        jQuery(document).on('keypress.acidList', '#acid-f-busca', function(e)
        {
            if (e.which === 13)
            {
                self.carregarAcidentes();
            }
        });

        jQuery(document).on('click.acidList', '#btn-acid-limpar', function()
        {
            jQuery('#acid-f-base, #acid-f-obra, #acid-f-categoria, #acid-f-cat').val('');
            jQuery('#acid-f-busca').val('');
            self.filtrarComboObras('');
            self.carregarAcidentes();
        });

        // Recolher/expandir grupo mensal ao clicar na linha do mês
        jQuery(document).on('click.acidList', '.acid-group-row', function()
        {
            let comp = jQuery(this).attr('data-comp') || '';
            self.collapsedGroups[comp] = !self.collapsedGroups[comp];
            self.renderTabela();
        });

        // Excluir acidente
        jQuery(document).on('click.acidList', '.btn-del-acidente', function()
        {
            let id = Number(jQuery(this).attr('data-id'));
            let nome = jQuery(this).attr('data-nome') || 'este registro';
            SstApi.confirm('Excluir Acidente', 'Deseja excluir o registro de "' + nome + '"?', async function()
            {
                try
                {
                    await SstApi.del('acidentes/' + id);
                    SstApi.toast('Acidente excluído.');
                    self.carregarAcidentes();
                }
                catch (e)
                {
                    // Tratado pelo SstApi
                }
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

            let $base = jQuery('#acid-f-base').empty();
            $base.append(jQuery('<option>', { value: '', text: 'Bases' }));
            (bases || []).forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
            });

            this.filtrarComboObras('');
            await this.carregarAcidentes();
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    filtrarComboObras(baseId)
    {
        let $obra = jQuery('#acid-f-obra').empty();
        $obra.append(jQuery('<option>', { value: '', text: 'Obras' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
    }

    async carregarAcidentes()
    {
        try
        {
            let params = {
                base_id: jQuery('#acid-f-base').val() || '',
                obra_id: jQuery('#acid-f-obra').val() || '',
                categoria: jQuery('#acid-f-categoria').val() || '',
                cat_aberta: jQuery('#acid-f-cat').val() || '',
                busca: jQuery('#acid-f-busca').val() || ''
            };

            let rows = await SstApi.get('acidentes', params);
            this.acidentes = rows || [];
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
        let datePart = String(iso).substring(0, 10);
        let p = datePart.split('-');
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
        let $tbody = jQuery('#acid-lista-tbody').empty();

        if (!this.acidentes.length)
        {
            $tbody.append(
                UI.tr(
                    UI.td(
                        r.emptyState(
                            'bi-bandaid',
                            'Nenhum acidente encontrado para os filtros atuais',
                            '',
                            UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Registrar acidente', '#/acidente-form', '_self', 'btn btn-outline-primary btn-sm')
                        ),
                        'text-center bg-white',
                        { colspan: 8 }
                    )
                )
            );
            return;
        }

        // Agrupa os registros por competência (YYYY-MM) preservando ordem decrescente
        let grupos = [];
        let mapa = {};
        this.acidentes.forEach(function(item)
        {
            let comp = item.competencia || String(item.data_ocorrencia || '').substring(0, 7) || 'SEM_DATA';
            if (!mapa[comp])
            {
                mapa[comp] = { comp: comp, itens: [], totalDias: 0 };
                grupos.push(mapa[comp]);
            }
            mapa[comp].itens.push(item);
            mapa[comp].totalDias += Number(item.dias_perdidos || 0);
        });

        let html = '';
        grupos.forEach(function(g)
        {
            let isCollapsed = !!self.collapsedGroups[g.comp];
            let chevronIcon = isCollapsed ? 'bi-caret-right-fill' : 'bi-caret-down-fill';
            let tituloGrupo = self.formatarCompetenciaTitulo(g.comp) + ' (' + g.itens.length + ')';

            html += UI.tr(
                UI.td(
                    UI.div(
                        'd-flex align-items-center justify-content-between',
                        UI.span('', SstApi.esc(tituloGrupo)) +
                        UI.icon(chevronIcon)
                    )
                ) +
                UI.td('') +
                UI.td(g.totalDias + (g.totalDias === 1 ? ' dia' : ' dias'), 'text-center') +
                UI.td('', '', { colspan: 5 }),
                'acid-group-row',
                { 'data-comp': g.comp, title: 'Clique para expandir ou recolher' }
            );

            if (!isCollapsed)
            {
                g.itens.forEach(function(a)
                {
                    let dias = Number(a.dias_perdidos || 0);
                    let diasTxt = dias + (dias === 1 ? ' dia' : ' dias');
                    let catAberta = String(a.cat_aberta || 'Não').toLowerCase() === 'sim';
                    let catTxt = catAberta
                        ? ('ABERTA' + (a.numero_cat ? ' (' + SstApi.esc(a.numero_cat) + ')' : ''))
                        : 'NÃO ABERTA';

                    let acoes = r.tableActions(
                        UI.href(
                            UI.icon('bi-pencil'),
                            '#/acidente-form/' + a.id,
                            '_self',
                            'btn btn-outline-dark btn-sm border-0',
                            {},
                            { title: 'Abrir formulário completo do acidente' }
                        ) +
                        UI.button(
                            '',
                            UI.icon('bi-trash'),
                            'btn btn-outline-danger btn-sm border-0 btn-del-acidente',
                            { 'data-id': a.id, 'data-nome': SstApi.esc(a.nome_acidentado), title: 'Excluir registro' }
                        )
                    );

                    html += UI.tr(
                        UI.td(SstApi.esc(a.nome_acidentado || '—'), 'fw-medium text-uppercase') +
                        UI.td(self.formatarDataCurta(a.data_ocorrencia), 'text-center text-nowrap') +
                        UI.td(diasTxt, 'text-center text-nowrap') +
                        UI.td(SstApi.esc(a.categoria_ocorrencia || '—')) +
                        UI.td(SstApi.esc((a.obra_nome || '—').toUpperCase())) +
                        UI.td(SstApi.esc((a.empresa || '—').toUpperCase())) +
                        UI.td(catTxt, 'text-center text-nowrap') +
                        UI.td(acoes, 'text-center'),
                        'acid-data-row'
                    );
                });
            }
        });

        $tbody.html(html);
    }
}
