/**
 * IncidentesDashboardView — Dashboard Incidentes SST.
 * Filtros de Ano, Base e Obra + 3 gráficos verticais (Quantidade por Obra,
 * Quantidade por Mês e Quantidade por Fase de Obra) + impressão corporativa com logo da Base.
 */
class IncidentesDashboardView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.basesTodas = [];
        this.obrasTodas = [];
        this.anoSelecionado = 'TODOS';
        this.charts = {};
        this.renderShell();
        this.carregarDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Dashboard incidentes', '#/incidentes-dashboard');

        let acoes =
            UI.button('btn-inc-dash-print', UI.icon('bi-printer', 'me-1') + 'Imprimir', 'btn-outline-dark btn-sm no-print') +
            UI.href(UI.icon('bi-list-ul', 'me-1') + 'Lista de incidentes', '#/incidentes', '_self', 'btn btn-outline-secondary btn-sm no-print') +
            UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Registrar incidente', '#/incidente-form', '_self', 'btn btn-primary btn-sm no-print');

        let header = r.pageHeader('Dashboard incidentes', '', acoes);

        let filtrosBar = UI.div(
            'card leanapp-card mb-3 no-print',
            UI.div(
                'card-body py-2 px-3 d-flex align-items-center justify-content-between flex-wrap gap-2',
                UI.div('d-flex align-items-center flex-wrap gap-1', '', { id: 'inc-dash-anos' }) +
                UI.div(
                    'd-flex align-items-center flex-wrap gap-2',
                    r.nativeSelect('inc-dash-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
                    r.nativeSelect('inc-dash-obra', '', [{ value: '', text: 'Obras' }], false, 'form-select-sm w-auto')
                )
            )
        );

        let kpis = UI.div('row g-2 mb-3', '', { id: 'inc-dash-kpis' });

        let chartsRow = UI.row(
            UI.col(4, r.card(
                UI.icon('bi-building', 'me-2') + 'Quantidade por Obra',
                UI.div('', '', { id: 'inc-chart-obra-wrap', style: 'height: 250px;' }),
                '',
                'h-100'
            )) +
            UI.col(4, r.card(
                UI.icon('bi-calendar3', 'me-2') + 'Quantidade por Mês',
                UI.div('', '', { id: 'inc-chart-mes-wrap', style: 'height: 250px;' }),
                '',
                'h-100'
            )) +
            UI.col(4, r.card(
                UI.icon('bi-layers', 'me-2') + 'Quantidade por Fase de Obra',
                UI.div('', '', { id: 'inc-chart-fase-wrap', style: 'height: 250px;' }),
                '',
                'h-100'
            )),
            'g-2 mb-3'
        );

        let printHeader = UI.div('', '', { id: 'inc-dash-print-header' });
        let printFooter = SstApi.buildPrintFooter('Dashboard Incidentes');

        jQuery('.conteudo-interno').html(
            UI.div('leanapp-has-print-header', printHeader + header + filtrosBar + kpis + chartsRow + printFooter)
        );
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.incDash').on('change.incDash', '#inc-dash-base, #inc-dash-obra', function()
        {
            if (this.id === 'inc-dash-base')
            {
                self.filtrarComboObras(jQuery(this).val());
            }
            self.carregarDashboard(false);
        });

        jQuery(document).off('click.incDash').on('click.incDash', '.btn-inc-ano', function()
        {
            self.anoSelecionado = jQuery(this).attr('data-ano') || 'TODOS';
            self.carregarDashboard(false);
        });

        jQuery(document).on('click.incDash', '#btn-inc-dash-print', function()
        {
            window.print();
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
            this.basesTodas = bases || [];
            this.obrasTodas = obras || [];

            let $base = jQuery('#inc-dash-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
            this.basesTodas.forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
            });

            this.filtrarComboObras('');
            await this.carregarDashboard(true);
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    filtrarComboObras(baseId)
    {
        let $obra = jQuery('#inc-dash-obra').empty().append(jQuery('<option>', { value: '', text: 'Obras' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
    }

    async carregarDashboard(atualizarAnos = false)
    {
        try
        {
            let data = await SstApi.get('incidentes/dashboard', {
                ano: this.anoSelecionado,
                base_id: jQuery('#inc-dash-base').val() || '',
                obra_id: jQuery('#inc-dash-obra').val() || ''
            });

            this.renderAnos(data.anos || ['2026']);
            this.renderKpis(data);
            this.renderBarChart('obra', '#inc-chart-obra-wrap', 'inc-canvas-obra', 'QUANTIDADE POR OBRA', data.por_obra || {}, '#08283B');
            this.renderBarChart('mes', '#inc-chart-mes-wrap', 'inc-canvas-mes', 'QUANTIDADE POR MÊS', data.por_mes || {}, '#205784');
            this.renderBarChart('fase', '#inc-chart-fase-wrap', 'inc-canvas-fase', 'QUANTIDADE POR FASE DE OBRA', data.por_fase || {}, '#166534');
            this.atualizarCabecalhoImpressao(data);
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    renderAnos(anos)
    {
        let self = this;
        let lista = ['TODOS'].concat(anos || []);
        let btns = lista.map(function(a)
        {
            let ativo = String(a) === String(self.anoSelecionado);
            return UI.button('', String(a), (ativo ? 'btn-primary' : 'btn-outline-secondary') + ' btn-sm btn-inc-ano', { 'data-ano': a });
        }).join('');
        jQuery('#inc-dash-anos').html(UI.span('small fw-semibold text-muted me-1', 'Ano:') + btns);
    }

    renderKpis(data)
    {
        let r = UI.getRenderer();
        let html =
            UI.col(4, r.kpiCard({
                label: 'Total de Incidentes',
                value: data.total || 0,
                subtitle: 'Registros no período filtrado',
                icon: 'bi-shield-exclamation',
                tone: 'navy'
            })) +
            UI.col(4, r.kpiCard({
                label: 'Obras Envolvidas',
                value: data.obras_atingidas || 0,
                subtitle: 'Obras com registro no período',
                icon: 'bi-building',
                tone: 'info'
            })) +
            UI.col(4, r.kpiCard({
                label: 'Fases Distintas',
                value: data.fases_distintas || 0,
                subtitle: 'Frentes/fases mapeadas',
                icon: 'bi-layers',
                tone: 'warning'
            }));

        jQuery('#inc-dash-kpis').html(html);
    }

    renderBarChart(key, wrapSelector, canvasId, legendLabel, mapa, color)
    {
        let r = UI.getRenderer();
        let labels = Object.keys(mapa);
        if (!labels.length)
        {
            jQuery(wrapSelector).html(r.emptyState('bi-bar-chart', 'Sem registros no filtro atual'));
            return;
        }

        jQuery(wrapSelector).html(UI.element('canvas', { id: canvasId }));
        if (this.charts[key])
        {
            this.charts[key].destroy();
            delete this.charts[key];
        }

        this.charts[key] = new Chart(document.getElementById(canvasId), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: legendLabel,
                    data: labels.map(function(k) { return mapa[k]; }),
                    backgroundColor: color,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, ticks: { precision: 0, stepSize: 1 } } },
                plugins: {
                    legend: { position: 'bottom' },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                }
            }
        });
    }

    atualizarCabecalhoImpressao(data)
    {
        let baseId = jQuery('#inc-dash-base').val() || '';
        let obraId = jQuery('#inc-dash-obra').val() || '';
        let obraObj = this.obrasTodas.find(function(o) { return String(o.id) === String(obraId); }) || null;
        let baseObj = this.basesTodas.find(function(b) { return String(b.id) === String(baseId); }) || null;
        if (!baseObj && obraObj)
        {
            baseObj = this.basesTodas.find(function(b) { return String(b.id) === String(obraObj.base_id); }) || null;
        }
        if (!baseObj && this.basesTodas.length === 1)
        {
            baseObj = this.basesTodas[0];
        }

        let headerHtml = SstApi.buildPrintHeader({
            eyebrow: 'PAINEL DE DESVIOS E INCIDENTES · SST',
            title: 'DASHBOARD DE INCIDENTES',
            subtitle: obraObj ? obraObj.nome : (baseObj ? baseObj.nome : 'Todas as Bases e Obras'),
            base: baseObj,
            baseCodigo: baseObj ? baseObj.codigo : 'LEANAPP',
            metaItems: [
                { label: 'Ano', value: String(this.anoSelecionado) },
                { label: 'Total de Incidentes', value: String(data.total || 0) },
                { label: 'Obras Envolvidas', value: String(data.obras_atingidas || 0) }
            ]
        });
        jQuery('#inc-dash-print-header').html(headerHtml);
    }
}
