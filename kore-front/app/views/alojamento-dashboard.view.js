/**
 * AlojamentoDashboardView — Dashboard Alojamento (NR-24).
 * Exibe Avaliação de Alojamento e Principais Não Conformidades por Grupo com drill-down ao clicar na barra.
 */
class AlojamentoDashboardView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.basesTodas = [];
        this.obrasTodas = [];
        this.charts = {};
        this.grupoFiltro = '';
        this.ultimoPayload = null;
        this.renderShell();
        this.carregarFiltrosEDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Dashboard Alojamento', '#/alojamento-dashboard');

        let acoes =
            UI.button('btn-aloj-print', UI.icon('bi-printer', 'me-1') + 'Imprimir', 'btn-outline-dark btn-sm no-print') +
            UI.href(UI.icon('bi-file-earmark-pdf', 'me-1') + 'Gerar pdf', '#/alojamento-pdf', '_self', 'btn btn-outline-secondary btn-sm no-print') +
            UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Nova Vistoria de Alojamento', '#/vistoria-form', '_self', 'btn btn-primary btn-sm no-print');

        let header = r.pageHeader('Dashboard Alojamento', '', acoes);

        let filtrosBar = UI.div(
            'card leanapp-card mb-3 no-print',
            UI.div(
                'card-body py-2 px-3 d-flex align-items-center flex-wrap gap-2',
                UI.span('small fw-semibold text-muted me-1', UI.icon('bi-funnel', 'me-1') + 'Filtros:') +
                r.nativeSelect('aloj-f-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
                r.nativeSelect('aloj-f-obra', '', [{ value: '', text: 'Obras / Contratos' }], false, 'form-select-sm w-auto') +
                r.nativeSelect('aloj-f-comp', '', [{ value: '', text: 'Competências' }], false, 'form-select-sm w-auto')
            )
        );

        let kpis = UI.div('row g-2 mb-3', '', { id: 'aloj-kpis' });

        let chartsRow = UI.row(
            UI.col(6, r.card(
                UI.icon('bi-house-check', 'me-2') + 'Avaliação de Alojamento',
                UI.div('', '', { id: 'aloj-chart-eval-wrap', style: 'height: 260px;' }),
                '',
                'h-100'
            )) +
            UI.col(6, r.card(
                UI.icon('bi-exclamation-diamond', 'me-2') + 'Principais Não Conformidades',
                UI.div('', '', { id: 'aloj-chart-nc-wrap', style: 'height: 260px;' }),
                UI.div('d-flex align-items-center justify-content-between flex-wrap gap-2',
                    UI.span('small text-muted', '(*) Para ver mais detalhes, clicar sobre a barra') +
                    UI.button('btn-aloj-limpar-grupo', 'Mostrar todos os grupos', 'btn-outline-secondary btn-sm d-none no-print')
                ),
                'h-100',
                r.nativeSelect('aloj-f-grupo', '', [{ value: '', text: 'GRUPO (Todos)' }], false, 'form-select-sm w-auto no-print')
            )),
            'g-2 mb-3'
        );

        let detalhesCard = r.card(
            UI.icon('bi-list-check', 'me-2') + 'Detalhamento das Não Conformidades em Alojamento',
            UI.div('', '', { id: 'aloj-detalhes-wrap' }),
            '',
            'mb-3'
        );

        let printHeader = UI.div('', '', { id: 'aloj-print-header' });
        let printFooter = SstApi.buildPrintFooter('Dashboard Alojamento');

        jQuery('.conteudo-interno').html(
            UI.div('leanapp-has-print-header', printHeader + header + filtrosBar + kpis + chartsRow + detalhesCard + printFooter)
        );
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.alojDash').on(
            'change.alojDash',
            '#aloj-f-base, #aloj-f-obra, #aloj-f-comp, #aloj-f-grupo',
            function()
            {
                if (this.id === 'aloj-f-base')
                {
                    self.filtrarComboObras(jQuery(this).val());
                }
                if (this.id === 'aloj-f-grupo')
                {
                    self.grupoFiltro = jQuery(this).val() || '';
                    jQuery('#btn-aloj-limpar-grupo').toggleClass('d-none', !self.grupoFiltro);
                }
                self.carregarDashboard(false);
            }
        );

        jQuery(document).off('click.alojDash').on('click.alojDash', '#btn-aloj-limpar-grupo', function()
        {
            self.grupoFiltro = '';
            jQuery('#aloj-f-grupo').val('');
            jQuery(this).addClass('d-none');
            self.carregarDashboard(false);
        });

        jQuery(document).on('click.alojDash', '#btn-aloj-print', function()
        {
            window.print();
        });
    }

    async carregarFiltrosEDados()
    {
        try
        {
            let [bases, obras] = await Promise.all([
                SstApi.get('bases', { ativo: 1 }),
                SstApi.get('obras', { ativo: 1 })
            ]);
            this.basesTodas = bases || [];
            this.obrasTodas = obras || [];

            let $base = jQuery('#aloj-f-base').empty();
            $base.append(jQuery('<option>', { value: '', text: 'Bases' }));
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
        let $obra = jQuery('#aloj-f-obra').empty();
        $obra.append(jQuery('<option>', { value: '', text: 'Obras / Contratos' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
    }

    async carregarDashboard(atualizarCombos = false)
    {
        try
        {
            let params = {
                base_id: jQuery('#aloj-f-base').val() || '',
                obra_id: jQuery('#aloj-f-obra').val() || '',
                competencia: jQuery('#aloj-f-comp').val() || '',
                grupo: this.grupoFiltro || ''
            };

            let data = await SstApi.get('alojamento/dashboard', params);
            this.ultimoPayload = data;

            if (atualizarCombos)
            {
                let $comp = jQuery('#aloj-f-comp').empty();
                $comp.append(jQuery('<option>', { value: '', text: 'Competências' }));
                (data.competencias || []).forEach(function(c)
                {
                    $comp.append(jQuery('<option>', { value: c, text: SstApi.formatCompetencia(c) }));
                });

                let $grp = jQuery('#aloj-f-grupo').empty();
                $grp.append(jQuery('<option>', { value: '', text: 'GRUPO (Todos)' }));
                (data.grupos_lista || []).forEach(function(g)
                {
                    let lbl = (g.codigo ? g.codigo + ' · ' : '') + g.nome;
                    $grp.append(jQuery('<option>', { value: lbl, text: lbl }));
                });
            }

            this.renderKpis(data.kpis || {});
            this.renderChartAvaliacoes(data.avaliacoes || []);
            this.renderChartNc(data.nc_por_grupo || {});
            this.renderDetalhesNc(data.detalhes_nc || []);
            this.atualizarCabecalhoImpressao(data);
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    renderKpis(k)
    {
        let r = UI.getRenderer();
        let html =
            UI.col(3, r.kpiCard({
                label: 'Inspeções de Alojamento',
                value: k.total_inspecoes || 0,
                subtitle: 'Vistorias NR-24 no filtro',
                icon: 'bi-house-door',
                tone: 'navy'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Média Geral',
                value: SstApi.formatNota(k.media_nota),
                subtitle: 'Meta recomendada: 95%',
                icon: 'bi-award',
                tone: (k.media_nota !== null && k.media_nota >= 95) ? 'primary' : 'warning'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Não Conformidades',
                value: k.total_nao_conformes || 0,
                subtitle: 'Itens críticos em alojamentos',
                icon: 'bi-exclamation-triangle',
                tone: (k.total_nao_conformes || 0) > 0 ? 'danger' : 'primary'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Grupos com NC',
                value: k.grupos_com_nc || 0,
                subtitle: 'Seções NR-24 com apontamento',
                icon: 'bi-diagram-3',
                tone: 'info'
            }));

        jQuery('#aloj-kpis').html(html);
    }

    destroyChart(key)
    {
        if (this.charts[key])
        {
            this.charts[key].destroy();
            delete this.charts[key];
        }
    }

    renderChartAvaliacoes(avaliacoes)
    {
        let r = UI.getRenderer();
        if (!avaliacoes.length)
        {
            jQuery('#aloj-chart-eval-wrap').html(r.emptyState(
                'bi-house-check',
                'Nenhuma vistoria de alojamento lançada',
                '',
                UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Lançar Vistoria de Alojamento', '#/vistoria-form', '_self', 'btn btn-outline-primary btn-sm')
            ));
            return;
        }

        jQuery('#aloj-chart-eval-wrap').html(UI.element('canvas', { id: 'aloj-canvas-eval' }));
        this.destroyChart('eval');

        let labels = avaliacoes.map(function(a)
        {
            return SstApi.formatDate(a.data_vistoria) + ' · ' + (a.obra_nome || '');
        });
        let notas = avaliacoes.map(function(a) { return a.nota_ponderada !== null ? a.nota_ponderada : 0; });

        this.charts.eval = new Chart(document.getElementById('aloj-canvas-eval'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Nota (%)',
                    data: notas,
                    backgroundColor: notas.map(function(n) { return n >= 95 ? '#166534' : '#D97706'; }),
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 100 } },
                plugins: {
                    legend: { display: false },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                }
            }
        });
    }

    renderChartNc(mapa)
    {
        let self = this;
        let r = UI.getRenderer();
        let labels = Object.keys(mapa);
        if (!labels.length)
        {
            jQuery('#aloj-chart-nc-wrap').html(r.emptyState('bi-check2-circle', 'Sem não conformidades em alojamentos'));
            return;
        }

        jQuery('#aloj-chart-nc-wrap').html(UI.element('canvas', { id: 'aloj-canvas-nc' }));
        this.destroyChart('nc');

        this.charts.nc = new Chart(document.getElementById('aloj-canvas-nc'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Não Conformidades',
                    data: labels.map(function(k) { return mapa[k]; }),
                    backgroundColor: '#08283B',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, ticks: { precision: 0, stepSize: 1 } } },
                plugins: {
                    legend: { display: false },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                },
                onClick: function(_, elements)
                {
                    if (elements && elements.length > 0)
                    {
                        let idx = elements[0].index;
                        let grp = labels[idx];
                        self.grupoFiltro = grp;
                        jQuery('#aloj-f-grupo').val(grp);
                        jQuery('#btn-aloj-limpar-grupo').removeClass('d-none');
                        self.carregarDashboard(false);
                    }
                }
            }
        });
    }

    renderDetalhesNc(detalhes)
    {
        let r = UI.getRenderer();
        if (!detalhes.length)
        {
            jQuery('#aloj-detalhes-wrap').html(r.emptyState('bi-inbox', 'Nenhum apontamento encontrado para o filtro atual'));
            return;
        }

        let rows = detalhes.map(function(d)
        {
            let stBadge = d.status === 'reincidente'
                ? r.statusBadge('Reincidente', 'danger')
                : r.statusBadge('Não Conforme', 'warning');

            return UI.tr(
                UI.td(SstApi.formatDate(d.data_vistoria), 'text-nowrap') +
                UI.td(SstApi.esc(d.obra_nome || '—')) +
                UI.td(SstApi.esc(d.local || 'Alojamento')) +
                UI.td(SstApi.esc(d.grupo || '—'), 'small fw-semibold') +
                UI.td(SstApi.esc((d.item_codigo ? d.item_codigo + ' · ' : '') + (d.item_descricao || ''))) +
                UI.td(stBadge, 'text-center') +
                UI.td(SstApi.esc(d.observacao || '—'), 'small text-muted')
            );
        }).join('');

        jQuery('#aloj-detalhes-wrap').html(
            UI.div(
                'table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Data') +
                        UI.th('Obra') +
                        UI.th('Alojamento') +
                        UI.th('Grupo NR-24') +
                        UI.th('Critério') +
                        UI.th('Status', 'text-center') +
                        UI.th('Observação')
                    )) +
                    UI.tbody(rows),
                    'table table-sm table-hover align-middle mb-0'
                )
            )
        );
    }

    atualizarCabecalhoImpressao(data)
    {
        let baseId = jQuery('#aloj-f-base').val() || '';
        let obraId = jQuery('#aloj-f-obra').val() || '';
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
            eyebrow: 'PAINEL DE INSPEÇÃO DE ALOJAMENTOS · NR-24',
            title: 'DASHBOARD ALOJAMENTO',
            subtitle: obraObj ? obraObj.nome : (baseObj ? baseObj.nome : 'Todas as Obras'),
            base: baseObj,
            baseCodigo: baseObj ? baseObj.codigo : 'LEANAPP',
            metaItems: [
                { label: 'Competência', value: jQuery('#aloj-f-comp').val() ? SstApi.formatCompetencia(jQuery('#aloj-f-comp').val()) : 'Todas' },
                { label: 'Inspeções', value: String((data.kpis && data.kpis.total_inspecoes) || 0) },
                { label: 'Média Geral', value: SstApi.formatNota(data.kpis && data.kpis.media_nota) },
                { label: 'Não Conformidades', value: String((data.kpis && data.kpis.total_nao_conformes) || 0) }
            ]
        });
        jQuery('#aloj-print-header').html(headerHtml);
    }
}
