/**
 * AcidentesDashboardView — Dashboard de Acidentes SST no padrão completo
 * (Pirâmide de Bird, Taxa de Frequência, Taxa de Gravidade, Cruz Verde da Segurança
 * com Histórico JAN-DEZ e 3 gráficos horizontais por Obra).
 */
class AcidentesDashboardView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.basesTodas = [];
        this.obrasTodas = [];
        this.charts = {};
        this.mesCruz = null;
        this.ultimoPayload = null;
        this.renderShell();
        this.carregarFiltrosEDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Dashboard de Acidentes', '#/acidentes-dashboard');

        let acoes =
            UI.button('btn-acid-hht', UI.icon('bi-clock-history', 'me-1') + 'Configurar HHT', 'btn-outline-secondary btn-sm no-print') +
            r.btnPrint('btn-acid-dash-print', 'Imprimir / PDF') +
            UI.href(UI.icon('bi-list-ul', 'me-1') + 'Lista de Acidentes', '#/acidentes', '_self', 'btn btn-outline-secondary btn-sm no-print') +
            r.btnNew('#/acidente-form', 'Registrar Acidente', true, 'no-print');

        let header = r.pageHeader('Dashboard de Acidentes', '', acoes);

        let filtrosBar = UI.div(
            'card leanapp-card mb-3 no-print',
            UI.div(
                'card-body py-2 px-3 d-flex align-items-center justify-content-between flex-wrap gap-2',
                UI.div(
                    'd-flex align-items-center flex-wrap gap-2',
                    UI.span('small fw-semibold text-muted me-1', UI.icon('bi-funnel', 'me-1') + 'Filtros:') +
                    r.nativeSelect('acid-dash-ano', '', [{ value: '2026', text: '2026' }], false, 'form-select-sm w-auto') +
                    r.nativeSelect('acid-dash-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
                    r.nativeSelect('acid-dash-obra', '', [{ value: '', text: 'Empreendimentos / Obras' }], false, 'form-select-sm w-auto')
                ) +
                UI.span('small text-muted', '', { id: 'acid-hht-status' })
            )
        );

        let kpisContainer = UI.div('row g-2 mb-3', '', { id: 'acid-dash-kpis' });

        // Seção 1: Pirâmide de Bird
        let cardPiramide = r.card(
            UI.icon('bi-triangle-fill', 'me-2') + 'Pirâmide de Bird',
            UI.div('bird-pyramid-wrap', '', { id: 'acid-bird-wrap' }),
            '',
            'mb-3'
        );

        // Seção 2A: Taxa de Frequência
        let tfControls = UI.div(
            'd-flex align-items-center flex-wrap gap-2 no-print',
            r.nativeSelect('tf-categoria', '', [
                { value: 'geral', text: 'GERAL' },
                { value: 'sem_afastamento', text: 'SEM AFASTAMENTO' },
                { value: 'menor_15', text: 'MENOS DE 15 DIAS' },
                { value: 'maior_15', text: 'MAIS DE 15 DIAS' }
            ], false, 'form-select-sm w-auto') +
            r.nativeSelect('tf-escala', '', [
                { value: '200000', text: 'Escala: 200K' },
                { value: '1000000', text: 'Escala: 1MM' }
            ], false, 'form-select-sm w-auto') +
            r.nativeSelect('tf-fornecedor', '', [
                { value: 'total', text: 'Total' },
                { value: 'propria', text: 'Mão de obra própria' },
                { value: 'terceiros', text: 'Terceiros' }
            ], false, 'form-select-sm w-auto')
        );

        let tfFooter = this.buildZoneLegend('200K', [
            { color: '#BBF7D0', label: 'MUITO BOA (ATÉ 20)' },
            { color: '#FEF08A', label: 'BOA (20,01 A 40)' },
            { color: '#FED7AA', label: 'REGULAR (40,01 A 60)' },
            { color: '#FECACA', label: 'PÉSSIMA (ACIMA DE 60)' }
        ]);

        let cardTf = r.card(
            UI.icon('bi-activity', 'me-2') + 'Taxa de Frequência',
            UI.div('', '', { id: 'acid-tf-wrap', style: 'height: 270px;' }),
            tfFooter,
            'h-100',
            tfControls
        );

        // Seção 2B: Taxa de Gravidade
        let tgControls = UI.div(
            'd-flex align-items-center flex-wrap gap-2 no-print',
            r.nativeSelect('tg-escala', '', [
                { value: '200000', text: 'Escala: 200K' },
                { value: '1000000', text: 'Escala: 1MM' }
            ], false, 'form-select-sm w-auto') +
            r.nativeSelect('tg-fornecedor', '', [
                { value: 'total', text: 'Total' },
                { value: 'propria', text: 'Mão de obra própria' },
                { value: 'terceiros', text: 'Terceiros' }
            ], false, 'form-select-sm w-auto')
        );

        let tgFooter = this.buildZoneLegend('200K', [
            { color: '#BBF7D0', label: 'MUITO BOA (ATÉ 500)' },
            { color: '#FEF08A', label: 'BOA (500,01 A 1000)' },
            { color: '#FED7AA', label: 'REGULAR (1000,01 A 2000)' },
            { color: '#FECACA', label: 'PÉSSIMA (ACIMA DE 2000)' }
        ]);

        let cardTg = r.card(
            UI.icon('bi-graph-up-arrow', 'me-2') + 'Taxa de Gravidade',
            UI.div('', '', { id: 'acid-tg-wrap', style: 'height: 270px;' }),
            tgFooter,
            'h-100',
            tgControls
        );

        let taxasRow = UI.row(
            UI.col(6, cardTf) + UI.col(6, cardTg),
            'g-2 mb-3'
        );

        // Seção 3: Cruz Verde da Segurança + Histórico + Legenda
        let cardCruz = r.card(
            UI.icon('bi-plus-square-fill text-success', 'me-2') + 'Cruz Verde da Segurança',
            UI.row(
                UI.col(7,
                    UI.div('text-center fw-bold small text-muted mb-2', '', { id: 'cruz-mes-titulo' }) +
                    UI.div('cruz-verde-grid', '', { id: 'acid-cruz-wrap' })
                ) +
                UI.col(5,
                    UI.h6('Histórico', 'text-center fw-bold mb-2') +
                    UI.div('cruz-historico-box', UI.div('cruz-historico-grid', '', { id: 'acid-historico-wrap' }))
                ),
                'g-3 align-items-center'
            ) +
            UI.div('cruz-legenda-box', '', { id: 'acid-legenda-wrap' }),
            '',
            'mb-3',
            UI.span('small text-muted', 'Clique em um mês no Histórico para alternar a Cruz Verde')
        );

        // Seção 4: 3 Gráficos Horizontais / Indicadores por Dimensão
        let selOcorrencia = r.nativeSelect('acid-ocorr-dimensao', '', [
            { value: 'obra', text: 'OBRA' },
            { value: 'categoria_ocorrencia', text: 'CATEGORIA DE OCORRÊNCIA' },
            { value: 'cargo', text: 'CARGO' },
            { value: 'idade', text: 'IDADE' },
            { value: 'horario', text: 'HORÁRIO' },
            { value: 'empresa', text: 'EMPRESA' },
            { value: 'fase_obra', text: 'FASE DA OBRA' },
            { value: 'tipo_acidente', text: 'TIPO DE ACIDENTE' },
            { value: 'parte_corpo', text: 'PARTE DO CORPO' },
            { value: 'tipo_lesao', text: 'TIPO DE LESÃO' }
        ], false, 'form-select-sm w-auto no-print');

        let rowObras = UI.row(
            UI.col(4, r.card(
                UI.icon('bi-building', 'me-2') + UI.span('', 'Obra (Ocorrências)', { id: 'acid-ocorr-titulo-txt' }),
                UI.div('', '', { id: 'acid-obra-ocorr-wrap', style: 'height: 265px;' }),
                '',
                'h-100',
                selOcorrencia
            )) +
            UI.col(4, r.card(
                UI.icon('bi-calendar-minus', 'me-2') + 'Dias de Afastamento por Obra',
                UI.div('', '', { id: 'acid-obra-dias-wrap', style: 'height: 265px;' }),
                '',
                'h-100'
            )) +
            UI.col(4, r.card(
                UI.icon('bi-diagram-2', 'me-2') + 'Tipo de Acidente por Obra',
                UI.div('', '', { id: 'acid-obra-tipo-wrap', style: 'height: 265px;' }),
                '',
                'h-100'
            )),
            'g-2 mb-3'
        );

        let printHeaderWrap = UI.div('', '', { id: 'acid-dash-print-header' });
        let printFooterWrap = SstApi.buildPrintFooter('Dashboard de Acidentes');

        jQuery('.conteudo-interno').html(
            UI.div(
                'leanapp-has-print-header',
                printHeaderWrap + header + filtrosBar + kpisContainer + cardPiramide + taxasRow + cardCruz + rowObras + printFooterWrap
            )
        );
        this.renderLegendaCruz();
        this.bindEvents();
    }

    buildZoneLegend(escalaLabel, itens)
    {
        let itemsHtml = itens.map(function(it)
        {
            return UI.span(
                'zone-legend-pill',
                UI.span('zone-legend-swatch', '', { style: 'background-color: ' + it.color + ';' }) +
                UI.span('', it.label)
            );
        }).join('');

        return UI.div(
            'd-flex align-items-center flex-wrap gap-3',
            UI.span('small fw-bold text-muted', 'FUNDO DO GRÁFICO - ' + escalaLabel + ':') + itemsHtml
        );
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.acidDash').on(
            'change.acidDash',
            '#acid-dash-ano, #acid-dash-base, #acid-dash-obra, #tf-categoria, #tf-escala, #tf-fornecedor, #tg-escala, #tg-fornecedor',
            function()
            {
                if (this.id === 'acid-dash-base')
                {
                    self.filtrarComboObras(jQuery(this).val());
                }
                if (this.id === 'acid-dash-ano')
                {
                    self.mesCruz = null;
                }
                self.carregarDashboard(false);
            }
        );

        jQuery(document).off('click.acidDash').on('click.acidDash', '.cruz-hist-item', function()
        {
            self.mesCruz = Number(jQuery(this).attr('data-mes'));
            self.carregarDashboard(false);
        });

        jQuery(document).on('click.acidDash', '#btn-acid-dash-print', function()
        {
            window.print();
        });

        jQuery(document).on('click.acidDash', '#btn-acid-hht', function()
        {
            self.abrirModalHht();
        });

        jQuery(document).on('change.acidDash', '#acid-ocorr-dimensao', function()
        {
            self.renderCardOcorrencias();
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

            let $base = jQuery('#acid-dash-base').empty();
            $base.append(jQuery('<option>', { value: '', text: 'Bases' }));
            (bases || []).forEach(function(b)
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
        let $obra = jQuery('#acid-dash-obra').empty();
        $obra.append(jQuery('<option>', { value: '', text: 'Empreendimentos / Obras' }));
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
            let params = {
                ano: jQuery('#acid-dash-ano').val() || '2026',
                base_id: jQuery('#acid-dash-base').val() || '',
                obra_id: jQuery('#acid-dash-obra').val() || '',
                escala: jQuery('#tf-escala').val() || '200000',
                fornecedor: jQuery('#tf-fornecedor').val() || 'total',
                categoria_tf: jQuery('#tf-categoria').val() || 'geral'
            };
            if (this.mesCruz)
            {
                params.mes = this.mesCruz;
            }

            let data = await SstApi.get('acidentes/dashboard', params);
            this.ultimoPayload = data;

            // Se TG usa escala/fornecedor diferentes do TF, busca série de TG separada se necessário
            let tgEscala = jQuery('#tg-escala').val() || '200000';
            let tgForn = jQuery('#tg-fornecedor').val() || 'total';
            let dataTg = data;
            if (tgEscala !== params.escala || tgForn !== params.fornecedor)
            {
                dataTg = await SstApi.get('acidentes/dashboard', {
                    ano: params.ano,
                    base_id: params.base_id,
                    obra_id: params.obra_id,
                    escala: tgEscala,
                    fornecedor: tgForn
                });
            }

            if (atualizarAnos && Array.isArray(data.anos))
            {
                let curAno = String(data.ano || '2026');
                let $ano = jQuery('#acid-dash-ano').empty();
                data.anos.forEach(function(a)
                {
                    $ano.append(jQuery('<option>', { value: a, text: a, selected: String(a) === curAno }));
                });
            }

            jQuery('#acid-hht-status').text(
                data.hht_configurado
                    ? ('HHT configurado para ' + data.ano)
                    : ('Sem HHT cadastrado em ' + data.ano + ' — clique em "Configurar HHT" para calcular taxas')
            );

            this.renderKpis(data.kpis || {});
            this.renderPiramideBird(data.piramide_bird || {});
            this.renderChartTaxaFrequencia(data);
            this.renderChartTaxaGravidade(dataTg);
            this.renderCruzVerde(data.cruz_verde || {});
            this.renderGraficosObra(data.por_obra || []);
            this.renderCardOcorrencias();
            this.atualizarCabecalhoImpressao(data);
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    atualizarCabecalhoImpressao(data)
    {
        let baseId = jQuery('#acid-dash-base').val() || '';
        let obraId = jQuery('#acid-dash-obra').val() || '';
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

        let subtitle = obraObj
            ? ((baseObj ? baseObj.codigo + ' — ' : '') + obraObj.nome)
            : (baseObj ? ('Base ' + baseObj.codigo + ' — ' + baseObj.nome) : 'Todas as Bases e Empreendimentos');

        let headerHtml = SstApi.buildPrintHeader({
            eyebrow: 'PAINEL GERENCIAL DE SEGURANÇA DO TRABALHO · SST',
            title: 'DASHBOARD DE ACIDENTES',
            subtitle: subtitle,
            base: baseObj,
            baseCodigo: baseObj ? baseObj.codigo : 'LEANAPP',
            baseNome: baseObj ? baseObj.nome : 'LeanApp SST',
            metaItems: [
                { label: 'Ano', value: String(data.ano || '2026') },
                { label: 'Mês Cruz Verde', value: ((data.cruz_verde && data.cruz_verde.mes_sigla) || 'DEZ') + '/' + (data.ano || '2026') },
                { label: 'Ocorrências', value: String((data.kpis && data.kpis.total) || 0) },
                { label: 'Dias Perdidos', value: String((data.kpis && data.kpis.dias_perdidos) || 0) + ' dias' }
            ]
        });
        jQuery('#acid-dash-print-header').html(headerHtml);
    }

    renderKpis(kpis)
    {
        let r = UI.getRenderer();
        let html =
            UI.col(3, r.kpiCard({
                label: 'Total de Ocorrências',
                value: kpis.total || 0,
                subtitle: 'Acidentes registrados no ano',
                icon: 'bi-bandaid',
                tone: 'navy'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Com Afastamento',
                value: kpis.com_afastamento || 0,
                subtitle: 'CATs abertas: ' + (kpis.cats_abertas || 0),
                icon: 'bi-exclamation-octagon',
                tone: (kpis.com_afastamento || 0) > 0 ? 'danger' : 'primary'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Dias Perdidos',
                value: (kpis.dias_perdidos || 0) + ' dias',
                subtitle: 'Sem afastamento: ' + (kpis.sem_afastamento || 0),
                icon: 'bi-calendar-x',
                tone: 'warning'
            })) +
            UI.col(3, r.kpiCard({
                label: 'Desvios de Campo',
                value: kpis.desvios_campo || 0,
                subtitle: 'Não conformidades em auditorias',
                icon: 'bi-shield-exclamation',
                tone: 'info'
            }));

        jQuery('#acid-dash-kpis').html(html);
    }

    renderPiramideBird(p)
    {
        let niveis = [
            { label: 'ACIDENTE FATAL', value: p.fatal || 0, width: '24%', color: '#111827' },
            { label: 'ACIDENTE SEVERO', value: p.severo || 0, width: '34%', color: '#1F2937' },
            { label: 'ACIDENTE >15', value: p.maior_15 || 0, width: '45%', color: '#991B1B' },
            { label: 'ACIDENTE <=15', value: p.menor_igual_15 || 0, width: '56%', color: '#DC2626' },
            { label: 'SEM AFASTAMENTO', value: p.sem_afastamento || 0, width: '68%', color: '#EA580C' },
            { label: 'PRIMEIROS SOCORROS', value: p.primeiros_socorros || 0, width: '80%', color: '#F59E0B' },
            { label: 'DESVIO DE CAMPO (CONDIÇÃO INSEGURA)', value: p.desvios_campo || 0, width: '94%', color: '#5B4B9E' }
        ];

        let html = '';
        niveis.forEach(function(nv)
        {
            html += UI.div(
                'bird-tier-row',
                UI.div(
                    'bird-tier-stage',
                    UI.div('bird-tier-bar', String(nv.value), { style: 'width: ' + nv.width + '; background-color: ' + nv.color + ';' })
                ) +
                UI.span('bird-tier-label', nv.label)
            );
        });

        jQuery('#acid-bird-wrap').html(html);
    }

    destroyChart(key)
    {
        if (this.charts[key])
        {
            this.charts[key].destroy();
            delete this.charts[key];
        }
    }

    createZonePlugin(id, zones, refLine = null)
    {
        return {
            id: id,
            beforeDraw: function(chart)
            {
                let ctx = chart.ctx;
                let area = chart.chartArea;
                let yScale = chart.scales.y;
                if (!area || !yScale)
                {
                    return;
                }
                ctx.save();
                zones.forEach(function(z)
                {
                    let yTop = z.max === null ? area.top : Math.max(area.top, yScale.getPixelForValue(z.max));
                    let yBot = Math.min(area.bottom, yScale.getPixelForValue(z.min));
                    if (yBot > yTop)
                    {
                        ctx.fillStyle = z.color;
                        ctx.fillRect(area.left, yTop, area.right - area.left, yBot - yTop);
                    }
                });

                if (refLine && refLine.value > 0)
                {
                    let yRef = yScale.getPixelForValue(refLine.value);
                    if (yRef >= area.top && yRef <= area.bottom)
                    {
                        ctx.strokeStyle = '#DC2626';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(area.left, yRef);
                        ctx.lineTo(area.right, yRef);
                        ctx.stroke();

                        ctx.fillStyle = '#111827';
                        ctx.font = 'bold 11px sans-serif';
                        ctx.fillText(refLine.label, area.right - 85, yRef - 5);
                    }
                }
                ctx.restore();
            }
        };
    }

    renderChartTaxaFrequencia(data)
    {
        let serie = data.serie_mensal || [];
        let labels = serie.map(function(s) { return s.label; });

        jQuery('#acid-tf-wrap').html(UI.element('canvas', { id: 'acid-canvas-tf' }));
        this.destroyChart('tf');

        let ctx = document.getElementById('acid-canvas-tf');
        if (!ctx || typeof Chart === 'undefined')
        {
            return;
        }

        let valsTotal = serie.map(function(s) { return s.tf_total; });
        let valsCom = serie.map(function(s) { return s.tf_com_afastamento; });
        let valsSem = serie.map(function(s) { return s.tf_sem_afastamento; });
        let maxVal = Math.max(3, Math.ceil(Math.max.apply(null, valsTotal.concat([0])) * 1.25));

        let avg = Number(data.tf_media || 0);
        let refLabel = 'TOTAL(' + avg.toFixed(2).replace('.', ',') + ')';

        let zonesPlugin = this.createZonePlugin('tfZones', [
            { min: 0, max: 20, color: 'rgba(134, 239, 172, 0.48)' },
            { min: 20, max: 40, color: 'rgba(254, 240, 138, 0.45)' },
            { min: 40, max: 60, color: 'rgba(254, 215, 170, 0.45)' },
            { min: 60, max: null, color: 'rgba(254, 202, 202, 0.45)' }
        ], { value: avg, label: refLabel });

        this.charts.tf = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'TOTAL',
                        data: valsTotal,
                        borderColor: '#374151',
                        backgroundColor: '#374151',
                        tension: 0.2,
                        pointRadius: 3
                    },
                    {
                        label: 'COM AFASTAMENTO',
                        data: valsCom,
                        borderColor: '#F97316',
                        backgroundColor: '#F97316',
                        tension: 0.2,
                        pointRadius: 3
                    },
                    {
                        label: 'SEM AFASTAMENTO',
                        data: valsSem,
                        borderColor: '#0D9488',
                        backgroundColor: '#0D9488',
                        tension: 0.2,
                        pointRadius: 3
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, suggestedMax: maxVal }
                },
                plugins: {
                    legend: { position: 'top' },
                    datalabels: { display: false }
                }
            },
            plugins: [zonesPlugin]
        });
    }

    renderChartTaxaGravidade(data)
    {
        let serie = data.serie_mensal || [];
        let labels = serie.map(function(s) { return s.label; });

        jQuery('#acid-tg-wrap').html(UI.element('canvas', { id: 'acid-canvas-tg' }));
        this.destroyChart('tg');

        let ctx = document.getElementById('acid-canvas-tg');
        if (!ctx || typeof Chart === 'undefined')
        {
            return;
        }

        let diasMes = serie.map(function(s) { return s.dias_perdidos_mes; });
        let diasAcum = serie.map(function(s) { return s.dias_perdidos_acumulado; });
        let taxaGrav = serie.map(function(s) { return s.taxa_gravidade; });

        let zonesPlugin = this.createZonePlugin('tgZones', [
            { min: 0, max: 500, color: 'rgba(134, 239, 172, 0.48)' },
            { min: 500, max: 1000, color: 'rgba(254, 240, 138, 0.45)' },
            { min: 1000, max: 2000, color: 'rgba(254, 215, 170, 0.45)' },
            { min: 2000, max: null, color: 'rgba(254, 202, 202, 0.45)' }
        ]);

        this.charts.tg = new Chart(ctx, {
            data: {
                labels: labels,
                datasets: [
                    {
                        type: 'bar',
                        label: 'DIAS PERDIDOS - MÊS',
                        data: diasMes,
                        backgroundColor: '#DC2626',
                        yAxisID: 'yDias',
                        borderRadius: 4
                    },
                    {
                        type: 'bar',
                        label: 'DIAS PERDIDOS - ACUMULADO',
                        data: diasAcum,
                        backgroundColor: '#F97316',
                        yAxisID: 'yDias',
                        borderRadius: 4
                    },
                    {
                        type: 'line',
                        label: 'TAXA DE GRAVIDADE',
                        data: taxaGrav,
                        borderColor: '#1E3A8A',
                        backgroundColor: '#1E3A8A',
                        yAxisID: 'y',
                        tension: 0.2,
                        pointRadius: 3
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    yDias: {
                        type: 'linear',
                        position: 'left',
                        beginAtZero: true,
                        ticks: { precision: 0 }
                    },
                    y: {
                        type: 'linear',
                        position: 'right',
                        beginAtZero: true,
                        grid: { drawOnChartArea: false }
                    }
                },
                plugins: {
                    legend: { position: 'top' },
                    datalabels: { display: false }
                }
            },
            plugins: [zonesPlugin]
        });
    }

    renderCruzVerde(cruz)
    {
        let dias = cruz.dias || {};
        let mesSigla = cruz.mes_sigla || 'DEZ';
        let ano = cruz.ano || '2026';

        jQuery('#cruz-mes-titulo').text('Mês exibido: ' + mesSigla + ' / ' + ano);

        let rowsDef = [
            { startCol: 3, days: [1, 2] },
            { startCol: 3, days: [3, 4] },
            { startCol: 3, days: [5, 6] },
            { startCol: 1, days: [7, 8, 9, 10, 11, 12] },
            { startCol: 1, days: [13, 14, 15, 16, 17, 18] },
            { startCol: 1, days: [19, 20, 21, 22, 23, 24] },
            { startCol: 3, days: [25, 26] },
            { startCol: 3, days: [27, 28] }
        ];

        let cellHtml = function(day, styleAttr)
        {
            let st = dias[day] || 'sem_acidente';
            let extraCell = st === 'nd' ? ' cruz-cell-nd' : (st !== 'sem_acidente' ? ' cruz-cell-alert' : '');
            return UI.div(
                'cruz-day-cell' + extraCell,
                UI.span('cruz-day-num', String(day)) +
                UI.span('cruz-day-dot cruz-status-' + st),
                styleAttr ? { style: styleAttr } : {}
            );
        };

        let gridHtml = '';
        rowsDef.forEach(function(row, rIdx)
        {
            row.days.forEach(function(d, cIdx)
            {
                let col = row.startCol + cIdx;
                gridHtml += cellHtml(d, 'grid-row: ' + (rIdx + 1) + '; grid-column: ' + col + ';');
            });
        });

        let bottomDays = [29, 30, 31].map(function(d)
        {
            return cellHtml(d, '');
        }).join('');

        gridHtml += UI.div('cruz-row-bottom-3', bottomDays, { style: 'grid-row: 9;' });
        jQuery('#acid-cruz-wrap').html(gridHtml);

        // Histórico 12 meses (JAN..DEZ)
        let hist = cruz.historico || [];
        let mesAtual = Number(cruz.mes || 12);
        let histHtml = '';
        hist.forEach(function(h)
        {
            let selected = Number(h.mes) === mesAtual ? ' is-selected' : '';
            let stClass = 'cruz-status-' + (h.status || 'sem_acidente');
            let miniCross = UI.div(
                'cruz-mini-cross',
                UI.div('cruz-mini-v ' + stClass) +
                UI.div('cruz-mini-h ' + stClass)
            );
            histHtml += UI.div(
                'cruz-hist-item' + selected,
                UI.span('cruz-hist-label', h.sigla) + miniCross,
                { 'data-mes': h.mes, title: h.sigla + ': ' + h.total + ' ocorrência(s)' }
            );
        });
        jQuery('#acid-historico-wrap').html(histHtml);
    }

    renderLegendaCruz()
    {
        let itens = [
            { st: 'sem_acidente', label: 'S/ ACIDENTES' },
            { st: 'incidente', label: 'INCIDENTE' },
            { st: 'prim_socorros', label: 'PRIM SOCORROS' },
            { st: 'sem_afastamento', label: 'S/ AFASTAMENTO' },
            { st: 'ate_15', label: '<= 15 DIAS' },
            { st: 'maior_15', label: '> 15 DIAS' },
            { st: 'severo_fatal', label: 'SEVERO/FATAL' },
            { st: 'nd', label: 'N/D' }
        ];

        let cols = itens.map(function(it)
        {
            return UI.col(
                3,
                UI.div(
                    'cruz-legenda-item',
                    UI.span('cruz-legenda-dot cruz-status-' + it.st) +
                    UI.span('', it.label)
                ),
                'mb-1'
            );
        }).join('');

        jQuery('#acid-legenda-wrap').html(UI.row(cols, 'g-2'));
    }

    renderCardOcorrencias()
    {
        let r = UI.getRenderer();
        let dim = jQuery('#acid-ocorr-dimensao').val() || 'obra';
        let titulos = {
            obra: 'Obra (Ocorrências)',
            categoria_ocorrencia: 'Categoria de Ocorrência',
            cargo: 'Cargo (Ocorrências)',
            idade: 'Idade (Ocorrências)',
            horario: 'Horário (Ocorrências)',
            empresa: 'Empresa (Ocorrências)',
            fase_obra: 'Fase da Obra (Ocorrências)',
            tipo_acidente: 'Tipo de Acidente (Ocorrências)',
            parte_corpo: 'Parte do Corpo (Ocorrências)',
            tipo_lesao: 'Tipo de Lesão (Ocorrências)'
        };
        jQuery('#acid-ocorr-titulo-txt').text(titulos[dim] || 'Obra (Ocorrências)');

        let payload = this.ultimoPayload || {};
        let dims = payload.ocorrencias_por_dimensao || {};

        if (dim === 'parte_corpo')
        {
            this.destroyChart('oOcorr');
            let pc = dims.parte_corpo || {
                cabeca: 0, face: 0, tronco: 0, m_superiores: 0,
                maos: 0, m_inferiores: 0, pes: 0, nao_definido: 0
            };
            jQuery('#acid-obra-ocorr-wrap').html(this.buildMapaCorporalSvg(pc));
            return;
        }

        let items = Array.isArray(dims[dim]) ? dims[dim] : null;
        if (!items && dim === 'obra')
        {
            items = (payload.por_obra || []).map(function(o)
            {
                return { label: o.obra, count: Number(o.ocorrencias || 0) };
            });
        }
        items = items || [];

        if (!items.length)
        {
            this.destroyChart('oOcorr');
            jQuery('#acid-obra-ocorr-wrap').html(r.emptyState('bi-bar-chart', 'Sem ocorrências no filtro'));
            return;
        }

        let labelsCompletos = items.map(function(it) { return it.label; });
        let labelsCurtos = labelsCompletos.map(function(l)
        {
            return l.length > 22 ? (l.substring(0, 20) + '...') : l;
        });

        jQuery('#acid-obra-ocorr-wrap').html(UI.element('canvas', { id: 'acid-canvas-o-ocorr' }));
        this.destroyChart('oOcorr');
        this.charts.oOcorr = new Chart(document.getElementById('acid-canvas-o-ocorr'), {
            type: 'bar',
            data: {
                labels: labelsCurtos,
                datasets: [{
                    label: 'OCORRÊNCIAS',
                    data: items.map(function(it) { return it.count; }),
                    backgroundColor: '#991B1B',
                    borderRadius: 4
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                scales: { x: { beginAtZero: true, ticks: { precision: 0, stepSize: 1 } } },
                plugins: {
                    legend: { position: 'top' },
                    tooltip: {
                        callbacks: {
                            title: function(ctx)
                            {
                                let idx = ctx && ctx[0] ? ctx[0].dataIndex : 0;
                                return labelsCompletos[idx] || '';
                            }
                        }
                    },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                }
            }
        });
    }

    buildMapaCorporalSvg(pc)
    {
        let zonas = [
            { key: 'cabeca', label: 'CABEÇA', cx: 86, cy: 17, lx1: 94, ly1: 16, ty: 19 },
            { key: 'face', label: 'FACE', cx: 86, cy: 28, lx1: 95, ly1: 31, ty: 34 },
            { key: 'tronco', label: 'TRONCO', cx: 86, cy: 74, lx1: 103, ly1: 74, ty: 77 },
            { key: 'm_superiores', label: 'M. SUPERIORES', cx: 118, cy: 84, lx1: 125, ly1: 98, ty: 101 },
            { key: 'maos', label: 'MÃOS', cx: 124, cy: 124, lx1: 132, ly1: 125, ty: 128 },
            { key: 'm_inferiores', label: 'M. INFERIORES', cx: 99, cy: 158, lx1: 107, ly1: 158, ty: 161 },
            { key: 'pes', label: 'PÉS', cx: 100, cy: 201, lx1: 111, ly1: 199, ty: 202 }
        ];

        // Silhueta anatômica humana frontal estilizada
        let bodyPath =
            'M86,6 C77,6 71,12 71,21 C71,27 74,32 79,34 L79,40 ' +
            'C66,42 54,47 49,59 L42,96 L38,118 C36,125 38,133 44,134 ' +
            'C48,135 51,129 52,122 L56,96 L62,67 L62,114 ' +
            'L63,160 L61,197 L55,204 C54,207 58,209 66,209 L78,209 L81,196 ' +
            'L84,125 L88,125 L91,196 L94,209 L106,209 C114,209 118,207 117,204 ' +
            'L111,197 L109,160 L110,114 L110,67 L116,96 L120,122 ' +
            'C121,129 124,135 128,134 C134,133 136,125 134,118 L130,96 L123,59 ' +
            'C118,47 106,42 93,40 L93,34 C98,32 101,27 101,21 C101,12 95,6 86,6 Z';

        let svgParts = [];
        svgParts.push(UI.element('path', {
            d: bodyPath,
            fill: '#E2E8F0',
            stroke: '#1E293B',
            'stroke-width': '1.5',
            'stroke-linejoin': 'round'
        }));

        zonas.forEach(function(z)
        {
            let qtd = Number(pc[z.key] || 0);
            svgParts.push(UI.element('line', {
                x1: z.lx1,
                y1: z.ly1,
                x2: 192,
                y2: z.ly1,
                stroke: '#94A3B8',
                'stroke-width': '1',
                'stroke-dasharray': '3,3'
            }));

            if (qtd > 0)
            {
                let raio = Math.min(18, 9 + qtd * 2);
                svgParts.push(UI.element('circle', {
                    cx: z.cx,
                    cy: z.cy,
                    r: raio,
                    fill: 'rgba(185, 28, 28, 0.68)',
                    stroke: '#991B1B',
                    'stroke-width': '1.5'
                }));
            }

            svgParts.push(UI.element('text', {
                x: 198,
                y: z.ty,
                fill: qtd > 0 ? '#991B1B' : '#334155',
                'font-size': '10.5',
                'font-weight': qtd > 0 ? '700' : '600',
                'font-family': 'system-ui, -apple-system, sans-serif'
            }, z.label + ': ' + qtd));
        });

        let ndQtd = Number(pc.nao_definido || 0);
        svgParts.push(UI.element('text', {
            x: 42,
            y: 224,
            fill: ndQtd > 0 ? '#991B1B' : '#475569',
            'font-size': '10.5',
            'font-weight': ndQtd > 0 ? '700' : '600',
            'font-family': 'system-ui, -apple-system, sans-serif'
        }, 'NÃO DEFINIDO: ' + ndQtd));

        let legenda = UI.div(
            'acid-bodymap-legend',
            UI.span('acid-bodymap-swatch') + UI.span('', 'OCORRÊNCIAS')
        );

        let svgEl = UI.element('svg', {
            viewBox: '0 0 360 230',
            class: 'acid-bodymap-svg',
            role: 'img',
            'aria-label': 'Mapa Corporal de Ocorrências'
        }, svgParts.join(''));

        return UI.div('acid-bodymap-wrap', legenda + svgEl);
    }

    renderGraficosObra(obras)
    {
        let r = UI.getRenderer();
        if (!obras.length)
        {
            let empty = r.emptyState('bi-bar-chart', 'Sem ocorrências no filtro');
            jQuery('#acid-obra-dias-wrap, #acid-obra-tipo-wrap').html(empty);
            return;
        }

        let labels = obras.map(function(o) { return o.obra; });

        // 2. Dias de Afastamento por Obra
        jQuery('#acid-obra-dias-wrap').html(UI.element('canvas', { id: 'acid-canvas-o-dias' }));
        this.destroyChart('oDias');
        this.charts.oDias = new Chart(document.getElementById('acid-canvas-o-dias'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'DIAS',
                    data: obras.map(function(o) { return o.dias_perdidos; }),
                    backgroundColor: '#475569',
                    borderRadius: 4
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                scales: { x: { beginAtZero: true, ticks: { precision: 0 } } },
                plugins: {
                    legend: { position: 'top' },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                }
            }
        });

        // 3. Tipo de Acidente por Obra (Com vs Sem Afastamento)
        jQuery('#acid-obra-tipo-wrap').html(UI.element('canvas', { id: 'acid-canvas-o-tipo' }));
        this.destroyChart('oTipo');
        this.charts.oTipo = new Chart(document.getElementById('acid-canvas-o-tipo'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'SEM AFASTAMENTO',
                        data: obras.map(function(o) { return o.sem_afastamento; }),
                        backgroundColor: '#475569',
                        borderRadius: 4
                    },
                    {
                        label: 'COM AFASTAMENTO',
                        data: obras.map(function(o) { return o.com_afastamento; }),
                        backgroundColor: '#F97316',
                        borderRadius: 4
                    }
                ]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                scales: { x: { beginAtZero: true, ticks: { precision: 0, stepSize: 1 } } },
                plugins: {
                    legend: { position: 'top' },
                    datalabels: { color: '#FFFFFF', font: { weight: 'bold', size: 11 } }
                }
            }
        });
    }

    async abrirModalHht()
    {
        let self = this;
        let r = UI.getRenderer();
        let ano = Number(jQuery('#acid-dash-ano').val() || 2026);
        let baseId = Number(jQuery('#acid-dash-base').val() || 0);
        let obraId = Number(jQuery('#acid-dash-obra').val() || 0);

        let obrasLista = Array.isArray(this.obrasTodas) ? this.obrasTodas : [];
        let opcoesObra = [{ value: '0', text: 'Consolidado (Global / Todas as Obras)' }];
        obrasLista.forEach(function(o)
        {
            opcoesObra.push({
                value: String(o.id),
                text: (o.base_codigo ? o.base_codigo + ' — ' : '') + o.nome
            });
        });

        // Se aberto sem filtro de obra e houver HHT cadastrado em alguma obra específica, pré-seleciona ela
        if (obraId === 0 && obrasLista.length > 0)
        {
            let globalExist = await SstApi.get('acidentes/hht', { ano: ano, base_id: 0, obra_id: 0 });
            if (!globalExist || !globalExist.length)
            {
                for (let i = 0; i < obrasLista.length; i++)
                {
                    let ob = obrasLista[i];
                    let check = await SstApi.get('acidentes/hht', { ano: ano, base_id: ob.base_id, obra_id: ob.id });
                    if (check && check.length > 0)
                    {
                        obraId = Number(ob.id);
                        baseId = Number(ob.base_id);
                        break;
                    }
                }
            }
        }

        let nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        let montarLinhas = function(existentes)
        {
            let mapa = {};
            (existentes || []).forEach(function(item)
            {
                mapa[item.competencia] = item;
            });

            let html = '';
            for (let m = 1; m <= 12; m++)
            {
                let comp = ano + '-' + (m < 10 ? '0' + m : String(m));
                let cur = mapa[comp] || { hht_propria: 0, hht_terceiros: 0 };
                html += UI.tr(
                    UI.td(nomes[m - 1] + '/' + ano, 'fw-semibold') +
                    UI.td(UI.element('input', { type: 'number', min: 0, class: 'form-control form-control-sm hht-propria', 'data-comp': comp, value: cur.hht_propria || 0 })) +
                    UI.td(UI.element('input', { type: 'number', min: 0, class: 'form-control form-control-sm hht-terceiros', 'data-comp': comp, value: cur.hht_terceiros || 0 }))
                );
            }
            return html;
        };

        let existentesIniciais = await SstApi.get('acidentes/hht', { ano: ano, base_id: baseId, obra_id: obraId });

        let body =
            UI.div('mb-2', r.nativeSelect('modal-hht-obra', 'Obra / Escopo do HHT', opcoesObra, false, 'form-select-sm')) +
            UI.div(
                'table-responsive',
                UI.table(
                    UI.thead(UI.tr(UI.th('Mês') + UI.th('HHT Mão de obra própria') + UI.th('HHT Terceiros'))) +
                    UI.tbody(montarLinhas(existentesIniciais), '', { id: 'modal-hht-tbody' }),
                    'table table-sm align-middle mb-0'
                )
            );

        let modalId = 'modal-acid-hht';
        jQuery('#' + modalId).remove();
        let footer =
            UI.button('btn-hht-cancel', 'Cancelar', 'btn-outline-secondary btn-sm', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-hht-save', 'Salvar HHT', 'btn-primary btn-sm');

        jQuery('body').append(UI.modal(modalId, 'Configurar HHT — ' + ano, body, footer));
        jQuery('#modal-hht-obra').val(String(obraId));
        UI.showModal(modalId);

        jQuery('#modal-hht-obra').off('change').on('change', async function()
        {
            let selObraId = Number(jQuery(this).val() || 0);
            let selObj = obrasLista.find(function(o) { return Number(o.id) === selObraId; });
            obraId = selObraId;
            baseId = selObj ? Number(selObj.base_id) : 0;
            let novos = await SstApi.get('acidentes/hht', { ano: ano, base_id: baseId, obra_id: obraId });
            jQuery('#modal-hht-tbody').html(montarLinhas(novos));
        });

        jQuery('#btn-hht-save').off('click').on('click', async function()
        {
            let meses = [];
            jQuery('#' + modalId + ' .hht-propria').each(function()
            {
                let comp = jQuery(this).attr('data-comp');
                let propria = Number(jQuery(this).val() || 0);
                let terceiros = Number(jQuery('#' + modalId + ' .hht-terceiros[data-comp="' + comp + '"]').val() || 0);
                meses.push({ competencia: comp, hht_propria: propria, hht_terceiros: terceiros });
            });

            try
            {
                await SstApi.post('acidentes/hht', {
                    ano: ano,
                    base_id: baseId,
                    obra_id: obraId,
                    meses: meses
                });
                UI.hideModal(modalId);
                SstApi.toast('HHT atualizado com sucesso!');
                self.carregarDashboard(false);
            }
            catch (e)
            {
                // Tratado pelo SstApi
            }
        });
    }
}
