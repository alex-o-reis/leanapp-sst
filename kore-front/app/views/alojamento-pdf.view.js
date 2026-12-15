/**
 * AlojamentoPdfView — Tela "Gerar pdf" do módulo Alojamento.
 * Lista as inspeções de alojamento e gera o relatório completo pronto para impressão em PDF
 * com a logomarca da Base, grupos NR-24, observações e registro fotográfico.
 */
class AlojamentoPdfView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.basesTodas = [];
        this.obrasTodas = [];
        this.inspecoes = [];
        this.renderShell();
        this.carregarDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Gerar PDF — Alojamento', '#/alojamento-pdf');

        let acoes =
            UI.href(UI.icon('bi-speedometer2', 'me-1') + 'Dashboard Alojamento', '#/alojamento-dashboard', '_self', 'btn btn-outline-secondary btn-sm no-print') +
            UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Nova Vistoria de Alojamento', '#/vistoria-form', '_self', 'btn btn-primary btn-sm no-print');

        let header = r.pageHeader('Gerar PDF — Alojamento', '', acoes);

        let toolbarLeft =
            r.nativeSelect('aloj-pdf-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('aloj-pdf-obra', '', [{ value: '', text: 'Obras / Contratos' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('aloj-pdf-comp', '', [{ value: '', text: 'Competências' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('aloj-pdf-sit', '', [
                { value: '', text: 'Situações' },
                { value: 'em_andamento', text: 'Em andamento' },
                { value: 'concluida', text: 'Concluídas' }
            ], false, 'form-select-sm w-auto');

        let cardLista = r.card(
            UI.icon('bi-file-earmark-pdf', 'me-2') + 'Inspeções de Alojamento Disponíveis para PDF',
            r.tableToolbar(toolbarLeft, '') + UI.div('', '', { id: 'aloj-pdf-lista-wrap' }),
            '',
            'mb-3 no-print'
        );

        let previewRelatorio = UI.div('leanapp-has-print-header', '', { id: 'aloj-pdf-preview' });

        jQuery('.conteudo-interno').html(header + cardLista + previewRelatorio);
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.alojPdf').on(
            'change.alojPdf',
            '#aloj-pdf-base, #aloj-pdf-obra, #aloj-pdf-comp, #aloj-pdf-sit',
            function()
            {
                if (this.id === 'aloj-pdf-base')
                {
                    self.filtrarComboObras(jQuery(this).val());
                }
                self.carregarLista();
            }
        );

        jQuery(document).off('click.alojPdf').on('click.alojPdf', '.btn-gerar-aloj-pdf', async function()
        {
            let id = Number(jQuery(this).attr('data-id'));
            let autoPrint = jQuery(this).attr('data-print') === '1';
            await self.carregarRelatorioInspecao(id, autoPrint);
        });

        jQuery(document).on('click.alojPdf', '#btn-aloj-imprimir-preview', function()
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

            let $base = jQuery('#aloj-pdf-base').empty();
            $base.append(jQuery('<option>', { value: '', text: 'Bases' }));
            this.basesTodas.forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
            });

            this.filtrarComboObras('');
            await this.carregarLista(true);
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    filtrarComboObras(baseId)
    {
        let $obra = jQuery('#aloj-pdf-obra').empty();
        $obra.append(jQuery('<option>', { value: '', text: 'Obras / Contratos' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
    }

    async carregarLista(atualizarComps = false)
    {
        try
        {
            let res = await SstApi.get('alojamento/relatorio', {
                base_id: jQuery('#aloj-pdf-base').val() || '',
                obra_id: jQuery('#aloj-pdf-obra').val() || '',
                competencia: jQuery('#aloj-pdf-comp').val() || '',
                situacao: jQuery('#aloj-pdf-sit').val() || ''
            });
            this.inspecoes = (res && res.inspecoes) ? res.inspecoes : [];

            if (atualizarComps)
            {
                let comps = Array.isArray(res && res.competencias) && res.competencias.length ? res.competencias.slice() : [];
                if (!comps.length)
                {
                    this.inspecoes.forEach(function(it)
                    {
                        let c = it.competencia || String(it.data_vistoria || '').substring(0, 7);
                        if (c && !comps.includes(c))
                        {
                            comps.push(c);
                        }
                    });
                }
                let $c = jQuery('#aloj-pdf-comp').empty().append(jQuery('<option>', { value: '', text: 'Competências' }));
                comps.forEach(function(c)
                {
                    $c.append(jQuery('<option>', { value: c, text: SstApi.formatCompetencia(c) }));
                });
            }

            this.renderTabela();
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    renderTabela()
    {
        let r = UI.getRenderer();
        if (!this.inspecoes.length)
        {
            jQuery('#aloj-pdf-lista-wrap').html(r.emptyState(
                'bi-file-earmark-pdf',
                'Nenhuma inspeção de alojamento encontrada',
                '',
                UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Lançar Vistoria de Alojamento', '#/vistoria-form', '_self', 'btn btn-outline-primary btn-sm')
            ));
            return;
        }

        let rows = this.inspecoes.map(function(v)
        {
            let sit = v.situacao === 'concluida'
                ? r.statusBadge('Concluída', 'success')
                : r.statusBadge('Em andamento', 'warning');

            let acoes = r.tableActions(
                UI.button('', UI.icon('bi-eye', 'me-1') + 'Pré-visualizar', 'btn-outline-secondary btn-sm btn-gerar-aloj-pdf', { 'data-id': v.id, 'data-print': '0' }) +
                UI.button('', UI.icon('bi-printer', 'me-1') + 'Gerar PDF', 'btn-primary btn-sm btn-gerar-aloj-pdf', { 'data-id': v.id, 'data-print': '1' })
            );

            let comp = v.competencia || String(v.data_vistoria || '').substring(0, 7);
            let localAloj = v.empresa_alojamento
                ? (SstApi.esc(v.empresa_alojamento) + (v.endereco_alojamento ? (' · ' + SstApi.esc(v.endereco_alojamento)) : ''))
                : SstApi.esc(v.frente_local || 'Alojamento');

            return UI.tr(
                UI.td(SstApi.formatDate(v.data_vistoria) + UI.br() + UI.small('Comp.: ' + SstApi.formatCompetencia(comp), 'text-muted'), 'text-nowrap') +
                UI.td(r.statusBadge(SstApi.esc(v.base_codigo || '—'), 'navy') + ' ' + SstApi.esc(v.obra_nome || '—')) +
                UI.td(localAloj) +
                UI.td(SstApi.esc(v.auditor || '—')) +
                UI.td(SstApi.formatNota(v.nota_ponderada), 'text-center fw-bold') +
                UI.td(sit, 'text-center') +
                UI.td(acoes, 'text-end')
            );
        }).join('');

        jQuery('#aloj-pdf-lista-wrap').html(
            UI.div(
                'table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Inspeção') +
                        UI.th('Base / Obra') +
                        UI.th('Alojamento') +
                        UI.th('Responsável') +
                        UI.th('Nota', 'text-center') +
                        UI.th('Situação', 'text-center') +
                        UI.th('Relatório', 'text-end')
                    )) +
                    UI.tbody(rows),
                    'table table-hover align-middle mb-0'
                )
            )
        );
    }

    async carregarRelatorioInspecao(vistoriaId, autoPrint)
    {
        try
        {
            let v = await SstApi.get('vistorias/' + vistoriaId);
            let tipo = await SstApi.get('tiposvistoria/' + v.tipo_vistoria_id);
            let r = UI.getRenderer();

            let baseObj = this.basesTodas.find(function(b) { return Number(b.id) === Number(v.base_id); }) || {
                codigo: v.base_codigo,
                nome: v.base_nome
            };

            let metaAloj = [
                { label: 'Mês de Competência', value: SstApi.formatCompetencia(v.competencia || String(v.data_vistoria || '').substring(0, 7)) },
                { label: 'Data da Inspeção', value: SstApi.formatDate(v.data_vistoria) },
                { label: 'Auditor', value: v.auditor || '—' },
                { label: 'Nota Final', value: SstApi.formatNota(v.nota_ponderada) }
            ];
            if (v.empresa_alojamento || v.endereco_alojamento)
            {
                metaAloj.push({ label: 'Empresa (Alojamento)', value: v.empresa_alojamento || '—' });
                metaAloj.push({ label: 'Endereço do Alojamento', value: v.endereco_alojamento || '—' });
            }
            else
            {
                metaAloj.push({ label: 'Alojamento / Local', value: v.frente_local || 'Alojamento' });
            }

            let printHeader = SstApi.buildPrintHeader({
                eyebrow: 'RELATÓRIO DE INSPEÇÃO DE ALOJAMENTO · NR-24',
                title: 'RELATÓRIO DE ALOJAMENTO',
                subtitle: (v.base_codigo || '') + ' — ' + (v.obra_nome || ''),
                base: baseObj,
                metaItems: metaAloj
            });

            let statusMap = {
                conforme: { txt: 'Conforme', tone: 'success' },
                parcial: { txt: 'Parcial', tone: 'warning' },
                nao_conforme: { txt: 'Não Conforme', tone: 'danger' },
                reincidente: { txt: 'Reincidente', tone: 'danger' },
                na: { txt: 'N/A', tone: 'secondary' },
                nao_verificado: { txt: 'Não Verificado', tone: 'info' },
                pendente_evidencia: { txt: 'Pendente Evidência', tone: 'secondary' }
            };

            let respostas = v.respostas || {};
            let blocosHtml = '';

            (tipo.grupos || []).forEach(function(g)
            {
                let rowsG = '';
                let fotosGrupo = '';
                (g.itens || []).forEach(function(it)
                {
                    let resp = respostas[it.id];
                    if (!resp)
                    {
                        return;
                    }
                    let stInfo = statusMap[resp.status] || { txt: resp.status, tone: 'secondary' };
                    rowsG += UI.tr(
                        UI.td(SstApi.esc(it.codigo || ''), 'text-nowrap fw-semibold') +
                        UI.td(SstApi.esc(it.descricao || '')) +
                        UI.td(r.statusBadge(stInfo.txt, stInfo.tone), 'text-center') +
                        UI.td(SstApi.esc(resp.observacao || '—'), 'small text-muted')
                    );

                    (resp.fotos || []).forEach(function(f)
                    {
                        fotosGrupo += UI.col(3, UI.div(
                            'border rounded p-2 bg-white',
                            UI.img(SstApi.url(f.arquivo_path), f.legenda || 'Evidência', 'img-fluid rounded mb-1', { style: 'max-height: 140px; object-fit: cover;' }) +
                            UI.div('small text-muted text-truncate', SstApi.esc(it.codigo + ' · ' + (f.legenda || 'Foto')))
                        ));
                    });
                });

                if (rowsG)
                {
                    blocosHtml += r.card(
                        SstApi.esc((g.codigo ? g.codigo + ' · ' : '') + g.nome),
                        UI.table(
                            UI.thead(UI.tr(UI.th('Cód.') + UI.th('Critério') + UI.th('Avaliação', 'text-center') + UI.th('Observação'))) +
                            UI.tbody(rowsG),
                            'table table-sm table-bordered align-middle mb-0'
                        ) +
                        (fotosGrupo ? UI.row(fotosGrupo, 'g-2 mt-2') : ''),
                        '',
                        'mb-3'
                    );
                }
            });

            if (!blocosHtml)
            {
                blocosHtml = r.emptyState('bi-clipboard', 'Esta inspeção ainda não possui critérios avaliados.');
            }

            let topActions = UI.div(
                'd-flex justify-content-between align-items-center mb-2 no-print',
                UI.strong('Pré-visualização do Relatório PDF: ' + SstApi.esc(v.obra_nome || ''), 'text-primary') +
                UI.button('btn-aloj-imprimir-preview', UI.icon('bi-printer', 'me-1') + 'Imprimir / Salvar PDF', 'btn-primary btn-sm')
            );

            jQuery('#aloj-pdf-preview').html(
                printHeader + topActions + blocosHtml + SstApi.buildPrintFooter('Alojamento NR-24')
            );

            if (autoPrint)
            {
                setTimeout(function()
                {
                    window.print();
                }, 300);
            }
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }
}
