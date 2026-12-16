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

        let acoes = r.btnNew('#/vistoria-form', 'Nova Auditoria', true, 'no-print');
        let header = r.pageHeader('Visão Geral — Auditorias SST', '', acoes);

        let filtrosBar = UI.div(
            'card leanapp-card mb-3 no-print',
            UI.div(
                'card-body py-2 px-3 d-flex align-items-center flex-wrap gap-2',
                UI.span('small fw-semibold text-muted me-1', UI.icon('bi-funnel', 'me-1') + 'Filtros:') +
                r.nativeSelect('dash-filtro-competencia', '', [{ value: '', text: 'Competências' }], false, 'form-select-sm w-auto') +
                r.nativeSelect('dash-filtro-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
                r.nativeSelect('dash-filtro-tipo', '', [{ value: '', text: 'Tipos de Auditoria' }], false, 'form-select-sm w-auto')
            )
        );

        let kpisContainer = UI.div('row g-2 mb-3', '', { id: 'dash-kpis' });
        let contentRow = UI.row(
            UI.col(7, r.card(
                UI.icon('bi-bar-chart-fill', 'me-2') + 'Desempenho por Obra (Meta 95%)',
                UI.div('', '', { id: 'dash-chart-wrap', style: 'min-height: 240px;' }),
                '',
                'h-100'
            )) +
            UI.col(5, r.card(
                UI.icon('bi-people-fill', 'me-2') + 'Média por Coordenador',
                UI.div('', '', { id: 'dash-coordenadores' }),
                '',
                'h-100'
            )),
            'g-2 mb-3'
        );

        let obrasCard = r.card(
            UI.icon('bi-building-check', 'me-2') + 'Detalhamento por Obra',
            UI.div('row g-2', '', { id: 'dash-obras-grid' }),
            '',
            'mb-3'
        );

        let reprovadosSection = r.card(
            UI.icon('bi-x-octagon-fill', 'me-2 text-danger') + 'Somatório de Itens Reprovados (Não Conformes + Reincidentes)',
            UI.row(
                UI.col(4, UI.div('p-2 border rounded bg-light h-100',
                    UI.h6(UI.icon('bi-building', 'me-1') + 'Por Obra', 'fw-bold text-dark mb-2') +
                    UI.div('', '', { id: 'dash-rep-obra' })
                )) +
                UI.col(4, UI.div('p-2 border rounded bg-light h-100',
                    UI.h6(UI.icon('bi-briefcase', 'me-1') + 'Por Empresa', 'fw-bold text-dark mb-2') +
                    UI.div('', '', { id: 'dash-rep-empresa' })
                )) +
                UI.col(4, UI.div('p-2 border rounded bg-light h-100',
                    UI.h6(UI.icon('bi-person-workspace', 'me-1') + 'Por Coordenador', 'fw-bold text-dark mb-2') +
                    UI.div('', '', { id: 'dash-rep-coordenador' })
                )),
                'g-2'
            ),
            '',
            'mb-3',
            UI.span('badge bg-danger-subtle text-danger fw-bold', 'Total: 0', { id: 'dash-rep-total-badge' })
        );

        jQuery('.conteudo-interno').html(header + filtrosBar + kpisContainer + contentRow + reprovadosSection + obrasCard);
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
            $base.append(jQuery('<option>', { value: '', text: 'Bases' }));
            this.bases.forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
            });

            let $tipo = jQuery('#dash-filtro-tipo').empty();
            $tipo.append(jQuery('<option>', { value: '', text: 'Tipos de Auditoria' }));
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
            $comp.append(jQuery('<option>', { value: '', text: 'Competências' }));
            data.competencias.forEach(function(c)
            {
                $comp.append(jQuery('<option>', { value: c, text: SstApi.formatCompetencia(c) }));
            });
        }

        this.renderKpis(data.kpis || {});
        this.renderChart(data.desempenho_obras || []);
        this.renderCoordenadores(data.media_coordenadores || []);
        this.renderReprovados(
            data.kpis ? (data.kpis.total_reprovados || 0) : 0,
            data.reprovados_por_obra || [],
            data.reprovados_por_empresa || [],
            data.reprovados_por_coordenador || []
        );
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
                label: 'Auditorias Lançadas',
                value: kpis.total_vistorias || 0,
                subtitle: 'Total reprovados: ' + (kpis.total_reprovados || 0),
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
                'Sem auditorias no filtro selecionado',
                '',
                UI.href('Lançar primeira auditoria', '#/vistoria-form', '_self', 'btn btn-primary btn-sm')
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
                layout: {
                    padding: { top: 22 }
                },
                scales: {
                    y: { beginAtZero: true, max: 105 }
                },
                plugins: {
                    legend: { display: false },
                    datalabels: {
                        anchor: 'end',
                        align: 'end',
                        color: '#08283B',
                        font: { weight: '700', size: 11 },
                        formatter: function(v)
                        {
                            return Number(v || 0).toFixed(1).replace('.', ',') + '%';
                        }
                    }
                }
            }
        });
    }

    renderReprovados(totalGeral, porObra, porEmpresa, porCoordenador)
    {
        jQuery('#dash-rep-total-badge').text('Total geral: ' + Number(totalGeral || 0) + ' reprovado(s)');
        jQuery('#dash-rep-obra').html(this.renderListaReprovados(porObra, 'obra'));
        jQuery('#dash-rep-empresa').html(this.renderListaReprovados(porEmpresa, 'empresa'));
        jQuery('#dash-rep-coordenador').html(this.renderListaReprovados(porCoordenador, 'coordenador'));
    }

    renderListaReprovados(lista, tipo)
    {
        let r = UI.getRenderer();
        if (!Array.isArray(lista) || !lista.length)
        {
            return UI.div('text-muted small py-3 text-center', 'Nenhum item reprovado no filtro.');
        }

        let maxTotal = Math.max.apply(null, lista.map(function(x) { return Number(x.total_reprovados || 0); })) || 1;
        return lista.map(function(item)
        {
            let total = Number(item.total_reprovados || 0);
            let nc = Number(item.nao_conformes || 0);
            let reinc = Number(item.reincidentes || 0);
            let pct = Math.round((total / maxTotal) * 100);
            let subInfo = 'NC: ' + nc + ' · Reinc.: ' + reinc;
            if (tipo === 'obra' && item.base_codigo)
            {
                subInfo = SstApi.esc(item.base_codigo) + ' · ' + subInfo;
            }

            return UI.div(
                'p-2 border rounded bg-white mb-2',
                UI.div('d-flex justify-content-between align-items-center gap-2',
                    UI.strong(SstApi.esc(item.nome || '—'), 'small text-truncate') +
                    r.statusBadge(String(total), total > 0 ? 'danger' : 'secondary')
                ) +
                UI.div('text-muted mb-1', subInfo, { style: 'font-size: 0.72rem;' }) +
                r.leanProgress(pct, 'danger', '5px')
            );
        }).join('');
    }

    renderCoordenadores(coords)
    {
        let r = UI.getRenderer();
        if (!coords.length)
        {
            jQuery('#dash-coordenadores').html(r.emptyState(
                'bi-person-badge',
                'Sem médias por coordenador'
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
                'Nenhuma obra auditada neste período'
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
                UI.div('small text-muted', 'Última auditoria: ' + SstApi.formatDate(o.ultima_data) + ' · ' + SstApi.esc(o.ultimo_auditor));

            html += UI.col(4, r.card('', cardBody, '', 'h-100'));
        });

        jQuery('#dash-obras-grid').html(html);
    }
}
