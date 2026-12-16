/**
 * NrsGeralView — Dashboard Geral NR's (Relatório Geral de Segurança).
 * Exibe os 5 gráficos do GescorpGO: Nota de Segurança por Obra, Taxa de Risco (% NC),
 * % Obras com Não Conformidade por Grupo, Total com Não Conformidade por Mês,
 * e Evolução do Grupo selecionado (Obras Inspecionadas x % Obras com NC).
 */
class NrsGeralView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.basesTodas = [];
        this.compAtiva = '';
        this.charts = {};
        this.renderShell();
        this.carregarDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle("Dashboard Geral NR's", '#/nrs-geral');

        let acoes =
            r.btnPrint('btn-nrs-ger-print', 'Imprimir / PDF') +
            UI.href(UI.icon('bi-bar-chart', 'me-1') + "Dashboard Detalhado NR's", '#/nrs-detalhado', '_self', 'btn btn-outline-secondary btn-sm no-print') +
            UI.href(UI.icon('bi-table', 'me-1') + 'Inspeções de Segurança', '#/nrs-inspecoes', '_self', 'btn btn-outline-secondary btn-sm no-print') +
            r.btnNew('#/vistoria-form', 'Nova Auditoria', true, 'no-print');

        let header = r.pageHeader("Dashboard Geral NR's — Relatório Geral de Segurança", '', acoes);

        let filtrosBar = UI.div(
            'card leanapp-card mb-3 no-print',
            UI.div(
                'card-body py-2 px-3 d-flex align-items-center justify-content-between flex-wrap gap-2',
                UI.div('d-flex align-items-center flex-wrap gap-1', '', { id: 'nrs-ger-comps' }) +
                UI.div(
                    'd-flex align-items-center flex-wrap gap-2',
                    r.nativeSelect('nrs-ger-tipo', '', [{ value: '', text: 'Todos os Checklists (NR)' }], false, 'form-select-sm w-auto') +
                    r.nativeSelect('nrs-ger-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto')
                )
            )
        );

        let row1 = UI.row(
            UI.col(6, r.card(
                UI.icon('bi-award', 'me-2') + 'Nota de Segurança por Obra',
                UI.div('', '', { id: 'nrs-ger-c1-wrap', style: 'height: 240px;' }),
                '',
                'h-100'
            )) +
            UI.col(6, r.card(
                UI.icon('bi-exclamation-octagon', 'me-2') + 'Taxa de Risco (% Não Conformidade por Obra)',
                UI.div('', '', { id: 'nrs-ger-c2-wrap', style: 'height: 240px;' }),
                '',
                'h-100'
            )),
            'g-2 mb-3'
        );

        let row2 = UI.row(
            UI.col(6, r.card(
                UI.icon('bi-building-exclamation', 'me-2') + '% Obras com Não Conformidade (por Grupo NR)',
                UI.div('', '', { id: 'nrs-ger-c3-wrap', style: 'height: 250px;' }),
                '',
                'h-100'
            )) +
            UI.col(6, r.card(
                UI.icon('bi-bar-chart-steps', 'me-2') + 'Total de Não Conformidades por Mês',
                UI.div('', '', { id: 'nrs-ger-c4-wrap', style: 'height: 250px;' }),
                '',
                'h-100'
            )),
            'g-2 mb-3'
        );

        let row3 = r.card(
            UI.icon('bi-graph-up-arrow', 'me-2') + 'Evolução do Grupo: Obras Inspecionadas × % Obras com Não Conformidade',
            UI.div('', '', { id: 'nrs-ger-c5-wrap', style: 'height: 250px;' }),
            '',
            'mb-3',
            r.nativeSelect('nrs-ger-grupo', '', [{ value: '', text: 'Selecione o Grupo NR' }], false, 'form-select-sm w-auto no-print')
        );

        let printHeader = UI.div('', '', { id: 'nrs-ger-print-header' });
        let printFooter = SstApi.buildPrintFooter("Dashboard Geral NR's");

        jQuery('.conteudo-interno').html(
            UI.div('leanapp-has-print-header', printHeader + header + filtrosBar + row1 + row2 + row3 + printFooter)
        );
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.nrsGer').on('change.nrsGer', '#nrs-ger-tipo, #nrs-ger-base, #nrs-ger-grupo', function()
        {
            let atualizarGrupos = (this.id === 'nrs-ger-tipo');
            if (atualizarGrupos)
            {
                self.compAtiva = '';
                jQuery('#nrs-ger-grupo').val('');
            }
            self.carregarDashboard(atualizarGrupos);
        });

        jQuery(document).off('click.nrsGer').on('click.nrsGer', '.btn-nrs-ger-comp', function()
        {
            self.compAtiva = jQuery(this).attr('data-comp') || '';
            self.carregarDashboard(false);
        });

        jQuery(document).on('click.nrsGer', '#btn-nrs-ger-print', function()
        {
            window.print();
        });
    }

    async carregarDados()
    {
        try
        {
            let [bases, tipos] = await Promise.all([
                SstApi.get('bases', { ativo: 1 }),
                SstApi.get('tiposvistoria', { ativo: 1 })
            ]);
            this.basesTodas = bases || [];
            let $base = jQuery('#nrs-ger-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
            this.basesTodas.forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
            });

            let $tipo = jQuery('#nrs-ger-tipo').empty().append(jQuery('<option>', { value: '', text: 'Todos os Checklists (NR)' }));
            (tipos || []).forEach(function(t)
            {
                if (!/alojamento/i.test(String(t.codigo || '') + ' ' + String(t.nome || '')))
                {
                    $tipo.append(jQuery('<option>', { value: t.id, text: t.nome }));
                }
            });

            await this.carregarDashboard(true);
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    async carregarDashboard(atualizarCombos = false)
    {
        try
        {
            let data = await SstApi.get('nrs/geral', {
                tipo_vistoria_id: jQuery('#nrs-ger-tipo').val() || '',
                base_id: jQuery('#nrs-ger-base').val() || '',
                competencia: this.compAtiva || '',
                grupo_id: jQuery('#nrs-ger-grupo').val() || ''
            });

            this.compAtiva = data.competencia_ativa || '';
            this.renderCompetencias(data.competencias || []);

            if (atualizarCombos && Array.isArray(data.grupos))
            {
                let $g = jQuery('#nrs-ger-grupo').empty();
                data.grupos.forEach(function(gr)
                {
                    $g.append(jQuery('<option>', {
                        value: gr.id,
                        text: (gr.codigo ? gr.codigo + '.' : '') + gr.nome,
                        selected: Number(gr.id) === Number(data.grupo_ativo_id)
                    }));
                });
            }

            this.renderObrasNota(data.obras || []);
            this.renderObrasRisco(data.obras || []);
            this.renderPctObrasNcGrupo(data.pct_obras_nc_grupo || []);
            this.renderNcMensal(data.nc_mensal || []);
            this.renderEvolucaoGrupo(data.evolucao_grupo || []);
            this.atualizarCabecalhoImpressao(data);
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    renderCompetencias(comps)
    {
        let self = this;
        if (!comps.length)
        {
            jQuery('#nrs-ger-comps').html(UI.span('small text-muted', 'Nenhuma competência auditada ainda'));
            return;
        }
        let btns = comps.map(function(c)
        {
            let ativo = c === self.compAtiva;
            return UI.button('', SstApi.formatCompetencia(c), (ativo ? 'btn-primary' : 'btn-outline-secondary') + ' btn-sm btn-nrs-ger-comp', { 'data-comp': c });
        }).join('');
        jQuery('#nrs-ger-comps').html(UI.span('small fw-semibold text-muted me-1', 'Competência:') + btns);
    }

    destroyChart(k)
    {
        if (this.charts[k])
        {
            this.charts[k].destroy();
            delete this.charts[k];
        }
    }

    renderObrasNota(obras)
    {
        let r = UI.getRenderer();
        if (!obras.length)
        {
            jQuery('#nrs-ger-c1-wrap').html(r.emptyState('bi-award', 'Sem auditorias na competência'));
            return;
        }
        jQuery('#nrs-ger-c1-wrap').html(UI.element('canvas', { id: 'nrs-ger-c1' }));
        this.destroyChart('c1');

        this.charts.c1 = new Chart(document.getElementById('nrs-ger-c1'), {
            type: 'bar',
            data: {
                labels: obras.map(function(o) { return o.obra; }),
                datasets: [{
                    label: 'NOTA DE SEGURANÇA (%)',
                    data: obras.map(function(o) { return o.nota; }),
                    backgroundColor: '#166534',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 100 } },
                plugins: {
                    legend: { position: 'bottom' },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                }
            }
        });
    }

    renderObrasRisco(obras)
    {
        let r = UI.getRenderer();
        if (!obras.length)
        {
            jQuery('#nrs-ger-c2-wrap').html(r.emptyState('bi-exclamation-octagon', 'Sem dados de taxa de risco'));
            return;
        }
        jQuery('#nrs-ger-c2-wrap').html(UI.element('canvas', { id: 'nrs-ger-c2' }));
        this.destroyChart('c2');

        this.charts.c2 = new Chart(document.getElementById('nrs-ger-c2'), {
            type: 'bar',
            data: {
                labels: obras.map(function(o) { return o.obra; }),
                datasets: [{
                    label: 'TAXA DE RISCO (%)',
                    data: obras.map(function(o) { return o.taxa_risco; }),
                    backgroundColor: '#B91C1C',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 100 } },
                plugins: {
                    legend: { position: 'bottom' },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                }
            }
        });
    }

    renderPctObrasNcGrupo(grupos)
    {
        let r = UI.getRenderer();
        if (!grupos.length)
        {
            jQuery('#nrs-ger-c3-wrap').html(r.emptyState('bi-building-check', 'Sem grupos com não conformidade'));
            return;
        }
        let top = grupos.slice(0, 12);
        jQuery('#nrs-ger-c3-wrap').html(UI.element('canvas', { id: 'nrs-ger-c3' }));
        this.destroyChart('c3');

        this.charts.c3 = new Chart(document.getElementById('nrs-ger-c3'), {
            type: 'bar',
            data: {
                labels: top.map(function(g) { return g.grupo.length > 22 ? g.grupo.substring(0, 22) + '...' : g.grupo; }),
                datasets: [{
                    label: '% Obras com NC',
                    data: top.map(function(g) { return g.percentual; }),
                    backgroundColor: '#D97706',
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 100 } },
                plugins: {
                    legend: { display: false },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 10 } }
                }
            }
        });
    }

    renderNcMensal(lista)
    {
        let r = UI.getRenderer();
        if (!lista.length)
        {
            jQuery('#nrs-ger-c4-wrap').html(r.emptyState('bi-bar-chart-steps', 'Sem histórico mensal'));
            return;
        }
        jQuery('#nrs-ger-c4-wrap').html(UI.element('canvas', { id: 'nrs-ger-c4' }));
        this.destroyChart('c4');

        this.charts.c4 = new Chart(document.getElementById('nrs-ger-c4'), {
            type: 'bar',
            data: {
                labels: lista.map(function(x) { return SstApi.formatCompetencia(x.competencia); }),
                datasets: [{
                    label: 'Total Não Conformidades',
                    data: lista.map(function(x) { return x.total_nc; }),
                    backgroundColor: '#08283B',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                plugins: {
                    legend: { display: false },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                }
            }
        });
    }

    renderEvolucaoGrupo(evol)
    {
        let r = UI.getRenderer();
        if (!evol.length)
        {
            jQuery('#nrs-ger-c5-wrap').html(r.emptyState('bi-graph-up-arrow', 'Sem evolução histórica para este grupo'));
            return;
        }
        jQuery('#nrs-ger-c5-wrap').html(UI.element('canvas', { id: 'nrs-ger-c5' }));
        this.destroyChart('c5');

        this.charts.c5 = new Chart(document.getElementById('nrs-ger-c5'), {
            data: {
                labels: evol.map(function(e) { return SstApi.formatCompetencia(e.competencia); }),
                datasets: [
                    {
                        type: 'bar',
                        label: 'OBRAS INSPECIONADAS',
                        data: evol.map(function(e) { return e.obras_inspecionadas; }),
                        backgroundColor: '#205784',
                        yAxisID: 'y',
                        borderRadius: 4
                    },
                    {
                        type: 'line',
                        label: '% OBRAS COM NC',
                        data: evol.map(function(e) { return e.pct_obras_nc; }),
                        borderColor: '#DC2626',
                        backgroundColor: '#DC2626',
                        yAxisID: 'yPct',
                        tension: 0.2
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { type: 'linear', position: 'left', beginAtZero: true, ticks: { precision: 0 } },
                    yPct: { type: 'linear', position: 'right', beginAtZero: true, max: 100, grid: { drawOnChartArea: false } }
                },
                plugins: { datalabels: { display: false } }
            }
        });
    }

    atualizarCabecalhoImpressao(data)
    {
        let baseId = jQuery('#nrs-ger-base').val() || '';
        let baseObj = this.basesTodas.find(function(b) { return String(b.id) === String(baseId); }) || null;
        if (!baseObj && this.basesTodas.length === 1)
        {
            baseObj = this.basesTodas[0];
        }

        let headerHtml = SstApi.buildPrintHeader({
            eyebrow: "RELATÓRIO GERAL DE SEGURANÇA · NR's",
            title: "DASHBOARD GERAL NR's",
            subtitle: baseObj ? ('Base ' + baseObj.codigo + ' — ' + baseObj.nome) : 'Todas as Bases e Obras',
            base: baseObj,
            baseCodigo: baseObj ? baseObj.codigo : 'LEANAPP',
            metaItems: [
                { label: 'Competência', value: SstApi.formatCompetencia(data.competencia_ativa) },
                { label: 'Obras no Período', value: String((data.obras || []).length) }
            ]
        });
        jQuery('#nrs-ger-print-header').html(headerHtml);
    }
}
