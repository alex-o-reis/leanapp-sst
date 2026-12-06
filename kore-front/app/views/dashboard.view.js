/**
 * DashboardView — Tela Visão Geral de Auditorias SST.
 * Exibe KPIs, gráfico de desempenho por obra, cards de obras e média por coordenador.
 */
class DashboardView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.chartInstance = null;
        this.bases = [];
        this.tipos = [];
        this.renderShell();
        this.carregarFiltrosEDados();
    }

    /**
     * Renderiza o esqueleto inicial da tela usando exclusivamente UI.* e LeanAppRenderer.
     */
    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Visão Geral', '#/dashboard');

        let header = r.pageHeader(
            'Visão Geral — Auditorias SST',
            'Acompanhamento consolidado de desempenho por obra, meta mensal (95%) e planos de ação.',
            UI.href(
                UI.icon('bi-plus-lg', 'me-1') + 'Nova Vistoria',
                '#/vistoria-form',
                '_self',
                'btn btn-primary btn-sm'
            )
        );

        let filtrosCard = r.card(
            UI.icon('bi-funnel', 'me-2') + 'Filtros do Painel',
            UI.row(
                UI.col(4, r.nativeSelect('dash-filtro-competencia', 'Competência', [{ value: '', text: 'Todas as competências' }])) +
                UI.col(4, r.nativeSelect('dash-filtro-base', 'Base Operacional', [{ value: '', text: 'Todas as bases' }])) +
                UI.col(4, r.nativeSelect('dash-filtro-tipo', 'Tipo de Vistoria', [{ value: '', text: 'Todos os tipos' }]))
            ),
            '',
            'mb-4'
        );

        let kpisContainer = UI.div('row g-3 mb-4', '', { id: 'dash-kpis' });
        let contentRow = UI.row(
            UI.col(7, r.card(
                UI.icon('bi-bar-chart-fill', 'me-2') + 'Desempenho por Obra (Meta 95%)',
                UI.div('', '', { id: 'dash-chart-wrap', style: 'min-height: 290px;' }),
                '',
                'h-100'
            )) +
            UI.col(5, r.card(
                UI.icon('bi-people-fill', 'me-2') + 'Média por Coordenador',
                UI.div('', '', { id: 'dash-coordenadores' }),
                '',
                'h-100'
            )),
            'g-3 mb-4'
        );

        let obrasCard = r.card(
            UI.icon('bi-building-check', 'me-2') + 'Detalhamento por Obra',
            UI.div('row g-3', '', { id: 'dash-obras-grid' }),
            '',
            'mb-4'
        );

        jQuery('.conteudo-interno').html(header + filtrosCard + kpisContainer + contentRow + obrasCard);
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('change.dash').on(
            'change.dash',
            '#dash-filtro-competencia, #dash-filtro-base, #dash-filtro-tipo',
            function()
            {
                self.carregarDashboard();
            }
        );
    }

    async carregarFiltrosEDados()
    {
        try
        {
            let [bases, tipos] = await Promise.all([
                SstApi.get('bases', { ativo: 1 }),
                SstApi.get('tiposvistoria', { ativo: 1 })
            ]);
            this.bases = bases || [];
            this.tipos = tipos || [];

            let $base = jQuery('#dash-filtro-base').empty();
            $base.append(jQuery('<option>', { value: '', text: 'Todas as bases' }));
            this.bases.forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo + ' — ' + b.nome }));
            });

            let $tipo = jQuery('#dash-filtro-tipo').empty();
            $tipo.append(jQuery('<option>', { value: '', text: 'Todos os tipos' }));
            this.tipos.forEach(function(t)
            {
                $tipo.append(jQuery('<option>', { value: t.id, text: t.nome }));
            });

            await this.carregarDashboard(true);
        }
        catch (e)
        {
            console.error(e);
        }
    }

    async carregarDashboard(atualizarCompetencias = false)
    {
        let params = {
            competencia: jQuery('#dash-filtro-competencia').val() || '',
            base_id: jQuery('#dash-filtro-base').val() || '',
            tipo_vistoria_id: jQuery('#dash-filtro-tipo').val() || ''
        };

        let data = await SstApi.get('dashboard', params);

        if (atualizarCompetencias && Array.isArray(data.competencias))
        {
            let $comp = jQuery('#dash-filtro-competencia').empty();
            $comp.append(jQuery('<option>', { value: '', text: 'Todas as competências' }));
            data.competencias.forEach(function(c)
            {
                $comp.append(jQuery('<option>', { value: c, text: c }));
            });
        }

        this.renderKpis(data.kpis || {});
        this.renderChart(data.desempenho_obras || []);
        this.renderCoordenadores(data.media_coordenadores || []);
        this.renderObrasGrid(data.desempenho_obras || []);
    }

    renderKpis(kpis)
    {
        let r = UI.getRenderer();
        let html =
            UI.col(3, r.kpiCard({
                label: 'Média do Período',
                value: SstApi.formatNota(kpis.media_mes),
                subtitle: 'Meta mensal: ' + (kpis.meta_mensal || 95) + '%',
                icon: 'bi-graph-up-arrow',
                tone: (kpis.media_mes !== null && kpis.media_mes >= 95) ? 'primary' : 'warning'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Obras na Meta',
                value: (kpis.obras_na_meta || 0) + ' / ' + (kpis.obras_auditadas || 0),
                subtitle: 'Obras com nota >= 95%',
                icon: 'bi-award',
                tone: 'navy'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Vistorias Lançadas',
                value: kpis.total_vistorias || 0,
                subtitle: 'Registros no filtro atual',
                icon: 'bi-clipboard2-check',
                tone: 'info'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Planos de Ação Abertos',
                value: kpis.planos_abertos || 0,
                subtitle: 'Não conformidades pendentes',
                icon: 'bi-exclamation-triangle',
                tone: (kpis.planos_abertos || 0) > 0 ? 'danger' : 'primary'
            }));

        jQuery('#dash-kpis').html(html);
    }

    renderChart(obras)
    {
        let r = UI.getRenderer();
        if (!obras.length)
        {
            jQuery('#dash-chart-wrap').html(r.emptyState(
                'bi-bar-chart',
                'Sem vistorias no filtro selecionado',
                'Crie uma nova vistoria para visualizar o desempenho por obra.',
                UI.href('Lançar primeira vistoria', '#/vistoria-form', '_self', 'btn btn-primary btn-sm')
            ));
            return;
        }

        jQuery('#dash-chart-wrap').html(UI.element('canvas', { id: 'dash-obras-canvas', height: 240 }));

        if (this.chartInstance)
        {
            this.chartInstance.destroy();
        }

        let ctx = document.getElementById('dash-obras-canvas');
        if (!ctx || typeof Chart === 'undefined')
        {
            return;
        }

        let labels = obras.map(function(o) { return o.obra_nome; });
        let valores = obras.map(function(o) { return o.media_nota !== null ? o.media_nota : 0; });
        let cores = obras.map(function(o) { return o.na_meta ? '#166534' : '#D97706'; });

        this.chartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Nota Média (%)',
                    data: valores,
                    backgroundColor: cores,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, max: 100 }
                },
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }

    renderCoordenadores(coords)
    {
        let r = UI.getRenderer();
        if (!coords.length)
        {
            jQuery('#dash-coordenadores').html(r.emptyState(
                'bi-person-badge',
                'Sem médias por coordenador',
                'As médias aparecem automaticamente após lançar vistorias com pontuação.'
            ));
            return;
        }

        let html = '';
        coords.forEach(function(c)
        {
            let tone = c.media_nota >= 95 ? 'success' : 'warning';
            html += UI.div(
                'p-3 border rounded-3 mb-2 bg-light',
                UI.div(
                    'd-flex justify-content-between align-items-center mb-1',
                    UI.strong(SstApi.esc(c.coordenador)) +
                    r.statusBadge(SstApi.formatNota(c.media_nota), tone)
                ) +
                UI.div('small text-muted mb-2', c.total_obras + ' obra(s): ' + SstApi.esc(c.obras.join(', '))) +
                r.leanProgress(c.media_nota, tone, '6px')
            );
        });
        jQuery('#dash-coordenadores').html(html);
    }

    renderObrasGrid(obras)
    {
        let r = UI.getRenderer();
        if (!obras.length)
        {
            jQuery('#dash-obras-grid').html(UI.col(12, r.emptyState(
                'bi-building',
                'Nenhuma obra auditada neste período',
                'Acesse "Vistorias" ou clique em "Nova Vistoria" para iniciar.'
            )));
            return;
        }

        let html = '';
        obras.forEach(function(o)
        {
            let tone = o.na_meta ? 'success' : (o.media_nota !== null ? 'warning' : 'secondary');
            let statusTxt = o.na_meta ? 'Na meta' : (o.media_nota !== null ? 'Abaixo da meta' : 'Sem nota');

            let cardBody =
                UI.div(
                    'd-flex justify-content-between align-items-start mb-2',
                    UI.div('', UI.h6(SstApi.esc(o.obra_nome), 'fw-bold mb-0') + UI.small(SstApi.esc(o.base_codigo), 'text-muted')) +
                    r.statusBadge(statusTxt, tone)
                ) +
                UI.div('fs-4 fw-bold mb-1', SstApi.formatNota(o.media_nota)) +
                r.leanProgress(o.media_nota || 0, tone, '7px') +
                UI.div('small text-muted mt-2', 'Coordenador: ' + SstApi.esc(o.coordenador)) +
                UI.div('small text-muted', 'Última vistoria: ' + SstApi.formatDate(o.ultima_data) + ' · ' + SstApi.esc(o.ultimo_auditor));

            html += UI.col(4, r.card('', cardBody, '', 'h-100'));
        });

        jQuery('#dash-obras-grid').html(html);
    }
}
