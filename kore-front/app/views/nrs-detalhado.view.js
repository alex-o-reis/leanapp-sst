/**
 * NrsDetalhadoView — Dashboard Detalhado NR's (Checklist de Segurança).
 * Exibe os 4 gráficos do GescorpGO: Nota de Segurança, Nota por Grupo,
 * Ocorrências por Grupo (Pizza %) e Evolução do Grupo selecionado.
 */
class NrsDetalhadoView extends View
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
        SstApi.setPageTitle("Dashboard Detalhado NR's", '#/nrs-detalhado');

        let acoes =
            UI.button('btn-nrs-det-print', UI.icon('bi-printer', 'me-1') + 'Imprimir', 'btn-outline-dark btn-sm no-print') +
            UI.href(UI.icon('bi-table', 'me-1') + 'Inspeções de segurança', '#/nrs-inspecoes', '_self', 'btn btn-outline-secondary btn-sm no-print') +
            UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Nova Auditoria', '#/vistoria-form', '_self', 'btn btn-primary btn-sm no-print');

        let header = r.pageHeader("Dashboard Detalhado NR's — Checklist de Segurança", '', acoes);

        let filtrosBar = UI.div(
            'card leanapp-card mb-3 no-print',
            UI.div(
                'card-body py-2 px-3 d-flex align-items-center justify-content-between flex-wrap gap-2',
                UI.div('d-flex align-items-center flex-wrap gap-1', '', { id: 'nrs-det-anos' }) +
                UI.div(
                    'd-flex align-items-center flex-wrap gap-2',
                    r.nativeSelect('nrs-det-tipo', '', [{ value: '', text: 'Todos os Checklists (NR)' }], false, 'form-select-sm w-auto') +
                    r.nativeSelect('nrs-det-comp', '', [{ value: '', text: 'Competência (Último mês)' }], false, 'form-select-sm w-auto') +
                    r.nativeSelect('nrs-det-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
                    r.nativeSelect('nrs-det-obra', '', [{ value: '', text: 'Obras / Contratos' }], false, 'form-select-sm w-auto')
                )
            )
        );

        let row1 = UI.row(
            UI.col(6, r.card(
                UI.icon('bi-bar-chart-fill', 'me-2') + 'Nota de Segurança (Evolução Mensal)',
                UI.div('', '', { id: 'nrs-det-c1-wrap', style: 'height: 250px;' }),
                '',
                'h-100'
            )) +
            UI.col(6, r.card(
                UI.icon('bi-list-columns-reverse', 'me-2') + 'Nota por Grupo (Último Mês)',
                UI.div('', '', { id: 'nrs-det-c2-wrap', style: 'height: 250px;' }),
                '',
                'h-100'
            )),
            'g-2 mb-3'
        );

        let row2 = UI.row(
            UI.col(5, r.card(
                UI.icon('bi-pie-chart-fill', 'me-2') + 'Ocorrências por Grupo',
                UI.div('', '', { id: 'nrs-det-c3-wrap', style: 'height: 260px;' }),
                '',
                'h-100'
            )) +
            UI.col(7, r.card(
                UI.icon('bi-graph-up', 'me-2') + 'Evolução do Grupo',
                UI.div('', '', { id: 'nrs-det-c4-wrap', style: 'height: 260px;' }),
                '',
                'h-100',
                r.nativeSelect('nrs-det-grupo', '', [{ value: '', text: 'Selecione o Grupo NR' }], false, 'form-select-sm w-auto no-print')
            )),
            'g-2 mb-3'
        );

        let printHeader = UI.div('', '', { id: 'nrs-det-print-header' });
        let printFooter = SstApi.buildPrintFooter("Dashboard Detalhado NR's");

        jQuery('.conteudo-interno').html(
            UI.div('leanapp-has-print-header', printHeader + header + filtrosBar + row1 + row2 + printFooter)
        );
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.nrsDet').on('change.nrsDet', '#nrs-det-tipo, #nrs-det-comp, #nrs-det-base, #nrs-det-obra, #nrs-det-grupo', function()
        {
            if (this.id === 'nrs-det-base')
            {
                self.filtrarComboObras(jQuery(this).val());
            }
            if (this.id === 'nrs-det-tipo')
            {
                jQuery('#nrs-det-comp').val('');
                jQuery('#nrs-det-grupo').val('');
            }
            self.carregarDashboard(this.id === 'nrs-det-tipo');
        });

        jQuery(document).off('click.nrsDet').on('click.nrsDet', '.btn-nrs-det-ano', function()
        {
            self.anoSelecionado = jQuery(this).attr('data-ano') || 'TODOS';
            jQuery('#nrs-det-comp').val('');
            self.carregarDashboard(true);
        });

        jQuery(document).on('click.nrsDet', '#btn-nrs-det-print', function()
        {
            window.print();
        });
    }

    async carregarDados()
    {
        try
        {
            let [bases, obras, tipos] = await Promise.all([
                SstApi.get('bases', { ativo: 1 }),
                SstApi.get('obras', { ativo: 1 }),
                SstApi.get('tiposvistoria', { ativo: 1 })
            ]);
            this.basesTodas = bases || [];
            this.obrasTodas = obras || [];

            let $tipo = jQuery('#nrs-det-tipo').empty().append(jQuery('<option>', { value: '', text: 'Todos os Checklists (NR)' }));
            (tipos || []).forEach(function(t)
            {
                if (!/alojamento/i.test(String(t.codigo || '') + ' ' + String(t.nome || '')))
                {
                    $tipo.append(jQuery('<option>', { value: t.id, text: t.nome }));
                }
            });

            let $base = jQuery('#nrs-det-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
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
        let $obra = jQuery('#nrs-det-obra').empty().append(jQuery('<option>', { value: '', text: 'Obras / Contratos' }));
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
            let data = await SstApi.get('nrs/detalhado', {
                tipo_vistoria_id: jQuery('#nrs-det-tipo').val() || '',
                ano: this.anoSelecionado,
                competencia: jQuery('#nrs-det-comp').val() || '',
                base_id: jQuery('#nrs-det-base').val() || '',
                obra_id: jQuery('#nrs-det-obra').val() || '',
                grupo_id: jQuery('#nrs-det-grupo').val() || ''
            });

            this.renderAnos(data.anos || ['2026']);

            let compsLista = Array.isArray(data.competencias) && data.competencias.length
                ? data.competencias
                : (data.serie_mensal || []).map(function(s) { return s.competencia; }).filter(Boolean).reverse();
            let compSelAtual = jQuery('#nrs-det-comp').val() || '';
            let $comp = jQuery('#nrs-det-comp').empty().append(jQuery('<option>', { value: '', text: 'Competência (Último mês)' }));
            compsLista.forEach(function(c)
            {
                $comp.append(jQuery('<option>', { value: c, text: SstApi.formatCompetencia(c) }));
            });
            if (compSelAtual && compsLista.includes(compSelAtual))
            {
                $comp.val(compSelAtual);
            }

            if (atualizarCombos && Array.isArray(data.grupos))
            {
                let $g = jQuery('#nrs-det-grupo').empty();
                data.grupos.forEach(function(gr)
                {
                    $g.append(jQuery('<option>', {
                        value: gr.id,
                        text: (gr.codigo ? gr.codigo + '.' : '') + gr.nome,
                        selected: Number(gr.id) === Number(data.grupo_ativo_id)
                    }));
                });
            }

            this.renderNotaSeguranca(data.serie_mensal || []);
            this.renderNotaPorGrupo(data.nota_por_grupo || [], data.mes_ativo);
            this.renderOcorrenciasGrupo(data.ocorrencias_por_grupo || {});
            this.renderEvolucaoGrupo(data.evolucao_grupo || []);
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
            return UI.button('', String(a), (ativo ? 'btn-primary' : 'btn-outline-secondary') + ' btn-sm btn-nrs-det-ano', { 'data-ano': a });
        }).join('');
        jQuery('#nrs-det-anos').html(UI.span('small fw-semibold text-muted me-1', 'Ano:') + btns);
    }

    destroyChart(k)
    {
        if (this.charts[k])
        {
            this.charts[k].destroy();
            delete this.charts[k];
        }
    }

    renderNotaSeguranca(serie)
    {
        let r = UI.getRenderer();
        if (!serie.length)
        {
            jQuery('#nrs-det-c1-wrap').html(r.emptyState('bi-bar-chart', 'Sem auditorias de NR no filtro', '', UI.href('Lançar Auditoria', '#/vistoria-form', '_self', 'btn btn-outline-primary btn-sm')));
            return;
        }
        jQuery('#nrs-det-c1-wrap').html(UI.element('canvas', { id: 'nrs-det-c1' }));
        this.destroyChart('c1');

        this.charts.c1 = new Chart(document.getElementById('nrs-det-c1'), {
            type: 'bar',
            data: {
                labels: serie.map(function(s) { return SstApi.formatCompetencia(s.competencia); }),
                datasets: [{
                    label: 'Nota (%)',
                    data: serie.map(function(s) { return s.nota_media; }),
                    backgroundColor: '#205784',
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

    renderNotaPorGrupo(grupos, mesAtivo)
    {
        let r = UI.getRenderer();
        if (!grupos.length)
        {
            jQuery('#nrs-det-c2-wrap').html(r.emptyState('bi-list-columns-reverse', 'Sem avaliação por grupo'));
            return;
        }
        let top = grupos.slice(0, 12);
        jQuery('#nrs-det-c2-wrap').html(UI.element('canvas', { id: 'nrs-det-c2' }));
        this.destroyChart('c2');

        this.charts.c2 = new Chart(document.getElementById('nrs-det-c2'), {
            type: 'bar',
            data: {
                labels: top.map(function(g) { return g.grupo.length > 28 ? g.grupo.substring(0, 28) + '...' : g.grupo; }),
                datasets: [{
                    label: 'Nota (' + (mesAtivo || '') + ')',
                    data: top.map(function(g) { return g.nota; }),
                    backgroundColor: top.map(function(g) { return g.nota >= 95 ? '#166534' : '#D97706'; }),
                    borderRadius: 4
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                scales: { x: { beginAtZero: true, max: 100 } },
                plugins: {
                    legend: { display: false },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 10 } }
                }
            }
        });
    }

    renderOcorrenciasGrupo(mapa)
    {
        let r = UI.getRenderer();
        let labels = Object.keys(mapa).slice(0, 9);
        if (!labels.length)
        {
            jQuery('#nrs-det-c3-wrap').html(r.emptyState('bi-pie-chart', 'Sem ocorrências não conformes'));
            return;
        }
        jQuery('#nrs-det-c3-wrap').html(UI.element('canvas', { id: 'nrs-det-c3' }));
        this.destroyChart('c3');

        let cores = ['#08283B', '#205784', '#166534', '#D97706', '#B91C1C', '#7C3AED', '#0D9488', '#475569', '#DC2626'];
        this.charts.c3 = new Chart(document.getElementById('nrs-det-c3'), {
            type: 'doughnut',
            data: {
                labels: labels.map(function(l) { return l.length > 24 ? l.substring(0, 24) + '...' : l; }),
                datasets: [{
                    data: labels.map(function(k) { return mapa[k]; }),
                    backgroundColor: labels.map(function(_, i) { return cores[i % cores.length]; })
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } },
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
            jQuery('#nrs-det-c4-wrap').html(r.emptyState('bi-graph-up', 'Sem histórico para o grupo selecionado'));
            return;
        }
        jQuery('#nrs-det-c4-wrap').html(UI.element('canvas', { id: 'nrs-det-c4' }));
        this.destroyChart('c4');

        this.charts.c4 = new Chart(document.getElementById('nrs-det-c4'), {
            data: {
                labels: evol.map(function(e) { return SstApi.formatCompetencia(e.competencia); }),
                datasets: [
                    {
                        type: 'bar',
                        label: 'Nota (%)',
                        data: evol.map(function(e) { return e.nota; }),
                        backgroundColor: '#166534',
                        yAxisID: 'y',
                        borderRadius: 4
                    },
                    {
                        type: 'line',
                        label: 'Não Conformidades',
                        data: evol.map(function(e) { return e.ocorrencias; }),
                        borderColor: '#B91C1C',
                        backgroundColor: '#B91C1C',
                        yAxisID: 'yNc',
                        tension: 0.2
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { type: 'linear', position: 'left', beginAtZero: true, max: 100 },
                    yNc: { type: 'linear', position: 'right', beginAtZero: true, ticks: { precision: 0 }, grid: { drawOnChartArea: false } }
                },
                plugins: { datalabels: { display: false } }
            }
        });
    }

    atualizarCabecalhoImpressao(data)
    {
        let baseId = jQuery('#nrs-det-base').val() || '';
        let obraId = jQuery('#nrs-det-obra').val() || '';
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
            eyebrow: "CHECKLIST DE SEGURANÇA · NR's",
            title: "DASHBOARD DETALHADO NR's",
            subtitle: obraObj ? obraObj.nome : (baseObj ? baseObj.nome : 'Todas as Obras'),
            base: baseObj,
            baseCodigo: baseObj ? baseObj.codigo : 'LEANAPP',
            metaItems: [
                { label: 'Ano', value: String(this.anoSelecionado) },
                { label: 'Competência Ativa', value: SstApi.formatCompetencia(data.mes_ativo) },
                { label: 'Grupo Foco', value: jQuery('#nrs-det-grupo option:selected').text() || '—' }
            ]
        });
        jQuery('#nrs-det-print-header').html(headerHtml);
    }
}
