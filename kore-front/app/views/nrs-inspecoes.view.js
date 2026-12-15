/**
 * NrsInspecoesView — Matriz Comparativa de Inspeções de Segurança (NR's).
 * Estrutura fiel ao GescorpGO: coluna DESCRIÇÃO congelada + colunas dinâmicas das inspeções por data,
 * linha resumo NOTA INSPEÇÃO, grupos expansíveis com média do grupo, filtro por Versão/Competência/Status/Item,
 * Relatório Fotográfico em modal e Exportação PDF com logo da Base.
 */
class NrsInspecoesView extends View
{
    constructor(params, config = null)
    {
        super();
        this.params = params || {};
        this.cfg = config || {
            title: 'Inspeções de segurança',
            hash: '#/nrs-inspecoes',
            eyebrow: "DETALHE INSPEÇÃO · NR's",
            printTitle: 'INSPEÇÕES DE SEGURANÇA',
            tooltip: 'Matriz comparativa das inspeções formais de conformidade NR por data.'
        };
        this.basesTodas = [];
        this.obrasTodas = [];
        this.tipos = [];
        this.dadosMatriz = null;
        this.expandedGroups = {};
        this.renderShell();
        this.carregarDadosIniciais();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle(this.cfg.title, this.cfg.hash);

        let acoes =
            UI.button('btn-nrs-mat-fotos', UI.icon('bi-camera', 'me-1') + 'Relatório Fotográfico', 'btn-outline-secondary btn-sm no-print') +
            UI.button('btn-nrs-mat-print', UI.icon('bi-printer', 'me-1') + 'Exportar PDF', 'btn-outline-dark btn-sm no-print') +
            UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Nova Auditoria', '#/vistoria-form', '_self', 'btn btn-primary btn-sm no-print');

        let header = r.pageHeader(this.cfg.title, this.cfg.tooltip || '', acoes);

        let filtros = UI.div(
            'card leanapp-card mb-3 no-print',
            UI.div(
                'card-body py-2 px-3 d-flex align-items-center flex-wrap gap-2',
                r.nativeSelect('nrs-m-tipo', '', [{ value: '', text: 'Versão / Checklist' }], false, 'form-select-sm w-auto') +
                r.nativeSelect('nrs-m-obra', '', [{ value: '', text: 'Obras / Contratos' }], false, 'form-select-sm w-auto') +
                r.nativeSelect('nrs-m-comp', '', [{ value: '', text: 'Competências' }], false, 'form-select-sm w-auto') +
                r.nativeSelect('nrs-m-status', '', [
                    { value: '', text: 'Status (Todos)' },
                    { value: 'conforme', text: 'CONFORME' },
                    { value: 'parcial', text: 'PARCIALMENTE CONFORME' },
                    { value: 'nao_conforme', text: 'NÃO CONFORME' },
                    { value: 'reincidente', text: 'REINCIDENTE' }
                ], false, 'form-select-sm w-auto') +
                r.nativeSelect('nrs-m-grupo', '', [{ value: '', text: 'Grupo NR (Todos)' }], false, 'form-select-sm w-auto') +
                UI.button('btn-nrs-m-expandir', UI.icon('bi-arrows-expand', 'me-1') + 'Expandir', 'btn-outline-secondary btn-sm') +
                UI.button('btn-nrs-m-recolher', UI.icon('bi-arrows-collapse', 'me-1') + 'Recolher', 'btn-outline-secondary btn-sm')
            )
        );

        let matrizCard = r.card(
            '',
            UI.div('', '', { id: 'nrs-matriz-wrap' }),
            '',
            'mb-3'
        );

        let modalFotos = UI.modal(
            'modal-nrs-fotos',
            'Relatório Fotográfico das Inspeções',
            UI.div('row g-2', '', { id: 'nrs-fotos-modal-grid' }),
            UI.button('btn-nrs-fotos-close', 'Fechar', 'btn-outline-secondary btn-sm', { 'data-bs-dismiss': 'modal' }),
            'modal-xl'
        );

        let printHeader = UI.div('', '', { id: 'nrs-mat-print-header' });
        let printFooter = SstApi.buildPrintFooter(this.cfg.title);

        jQuery('.conteudo-interno').html(
            UI.div('leanapp-has-print-header', printHeader + header + filtros + matrizCard + printFooter) + modalFotos
        );
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.nrsMat').on(
            'change.nrsMat',
            '#nrs-m-tipo, #nrs-m-obra, #nrs-m-comp, #nrs-m-status, #nrs-m-grupo',
            function()
            {
                let atualizarGrupos = (this.id === 'nrs-m-tipo');
                self.carregarMatriz(atualizarGrupos);
            }
        );

        jQuery(document).off('click.nrsMat').on('click.nrsMat', '.nrs-mat-group-row', function()
        {
            let gid = Number(jQuery(this).attr('data-gid'));
            self.expandedGroups[gid] = !self.expandedGroups[gid];
            self.renderMatriz();
        });

        jQuery(document).on('click.nrsMat', '#btn-nrs-m-expandir', function()
        {
            if (self.dadosMatriz && Array.isArray(self.dadosMatriz.grupos))
            {
                self.dadosMatriz.grupos.forEach(function(g) { self.expandedGroups[g.id] = true; });
                self.renderMatriz();
            }
        });

        jQuery(document).on('click.nrsMat', '#btn-nrs-m-recolher', function()
        {
            self.expandedGroups = {};
            self.renderMatriz();
        });

        jQuery(document).on('click.nrsMat', '#btn-nrs-mat-fotos', function()
        {
            self.abrirModalFotos();
        });

        jQuery(document).on('click.nrsMat', '#btn-nrs-mat-print', function()
        {
            window.print();
        });
    }

    async carregarDadosIniciais()
    {
        try
        {
            let [tipos, bases, obras] = await Promise.all([
                SstApi.get('tiposvistoria', { ativo: 1 }),
                SstApi.get('bases', { ativo: 1 }),
                SstApi.get('obras', { ativo: 1 })
            ]);
            this.tipos = tipos || [];
            this.basesTodas = bases || [];
            this.obrasTodas = obras || [];

            let $tipo = jQuery('#nrs-m-tipo').empty();
            let isOrientativa = String(this.cfg.hash || '').includes('orientativa');
            let tiposCampo = this.tipos.filter(function(t)
            {
                return !/alojamento/i.test(String(t.codigo || '') + ' ' + String(t.nome || ''));
            });
            $tipo.append(jQuery('<option>', { value: 'all', text: "Todos os Checklists (NR's)" }));
            tiposCampo.forEach(function(t)
            {
                let qtd = Number(t.total_vistorias || 0);
                let label = t.nome + (qtd > 0 ? (' (' + qtd + ')') : '');
                $tipo.append(jQuery('<option>', { value: t.id, text: label }));
            });

            let selPadraoId = 'all';
            if (isOrientativa)
            {
                let oriComVist = tiposCampo.find(function(t)
                {
                    return /orientativ/i.test(String(t.nome || '')) && Number(t.total_vistorias || 0) > 0;
                });
                let oriQualquer = tiposCampo.find(function(t)
                {
                    return /orientativ/i.test(String(t.nome || ''));
                });
                if (oriComVist) selPadraoId = String(oriComVist.id);
                else if (oriQualquer) selPadraoId = String(oriQualquer.id);
            }
            else
            {
                let segComVist = tiposCampo.find(function(t)
                {
                    return !/orientativ/i.test(String(t.nome || '')) && /seguran/i.test(String(t.nome || '')) && Number(t.total_vistorias || 0) > 0;
                });
                let naoOriComVist = tiposCampo.find(function(t)
                {
                    return !/orientativ/i.test(String(t.nome || '')) && Number(t.total_vistorias || 0) > 0;
                });
                let segQualquer = tiposCampo.find(function(t)
                {
                    return /seguran/i.test(String(t.nome || ''));
                });
                if (segComVist) selPadraoId = String(segComVist.id);
                else if (naoOriComVist) selPadraoId = String(naoOriComVist.id);
                else if (segQualquer) selPadraoId = String(segQualquer.id);
            }
            $tipo.val(selPadraoId);

            let $obra = jQuery('#nrs-m-obra').empty().append(jQuery('<option>', { value: '', text: 'Obras / Contratos' }));
            this.obrasTodas.forEach(function(o)
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            });

            await this.carregarMatriz(true);
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    async carregarMatriz(atualizarCombos = false)
    {
        try
        {
            let data = await SstApi.get('nrs/matriz', {
                tipo_vistoria_id: jQuery('#nrs-m-tipo').val() || '',
                obra_id: jQuery('#nrs-m-obra').val() || '',
                competencia: jQuery('#nrs-m-comp').val() || '',
                status: jQuery('#nrs-m-status').val() || '',
                grupo_id: jQuery('#nrs-m-grupo').val() || ''
            });
            this.dadosMatriz = data;

            if (atualizarCombos)
            {
                let compSel = jQuery('#nrs-m-comp').val() || '';
                let comps = data.competencias || [];
                let $c = jQuery('#nrs-m-comp').empty().append(jQuery('<option>', { value: '', text: 'Competências' }));
                comps.forEach(function(c)
                {
                    $c.append(jQuery('<option>', { value: c, text: SstApi.formatCompetencia(c) }));
                });
                if (compSel && comps.includes(compSel))
                {
                    $c.val(compSel);
                }

                let $g = jQuery('#nrs-m-grupo').empty().append(jQuery('<option>', { value: '', text: 'Grupo NR (Todos)' }));
                (data.grupos || []).forEach(function(g)
                {
                    $g.append(jQuery('<option>', { value: g.id, text: g.codigo + '.' + g.nome }));
                });
            }

            this.renderMatriz();
            this.atualizarCabecalhoImpressao();
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    renderStatusIcon(cell)
    {
        if (!cell)
        {
            return UI.span('text-muted small', '—');
        }
        let st = cell.status;
        if (st === 'conforme')
        {
            return UI.icon('bi-check-circle-fill text-success', '', { title: 'Conforme' });
        }
        if (st === 'parcial')
        {
            return UI.icon('bi-exclamation-circle-fill text-warning', '', { title: 'Parcialmente Conforme' });
        }
        if (st === 'nao_conforme' || st === 'reincidente')
        {
            return UI.icon('bi-x-circle-fill text-danger', '', { title: st === 'reincidente' ? 'Reincidente' : 'Não Conforme' });
        }
        return UI.span('text-muted small', 'N/A');
    }

    renderMatriz()
    {
        let self = this;
        let r = UI.getRenderer();
        let d = this.dadosMatriz;

        if (!d || !d.inspecoes || !d.inspecoes.length)
        {
            jQuery('#nrs-matriz-wrap').html(r.emptyState(
                'bi-table',
                'Nenhuma inspeção lançada para o filtro atual',
                '',
                UI.href(UI.icon('bi-plus-lg', 'me-1') + 'Lançar primeira auditoria', '#/vistoria-form', '_self', 'btn btn-outline-primary btn-sm')
            ));
            return;
        }

        let inspecoes = d.inspecoes;
        let emModoTodos = String(jQuery('#nrs-m-tipo').val() || '') === 'all';
        let headCols = inspecoes.map(function(ins)
        {
            return UI.th(
                UI.div('small fw-bold', ins.competencia ? SstApi.formatCompetencia(ins.competencia) : '') +
                UI.div('small text-muted', SstApi.formatDate(ins.data_vistoria)) +
                UI.div('small text-primary', SstApi.esc(ins.obra_nome || '')) +
                (emModoTodos && ins.tipo_nome ? UI.div('small text-muted fw-normal', SstApi.esc(ins.tipo_nome)) : ''),
                'text-center text-nowrap'
            );
        }).join('');

        let resumoCols = inspecoes.map(function(ins)
        {
            return UI.td(r.statusBadge(SstApi.formatNota(ins.nota_ponderada), 'navy'), 'text-center fw-bold');
        }).join('');

        let bodyRows = UI.tr(
            UI.td(UI.strong('NOTA INSPEÇÃO')) + resumoCols,
            'table-secondary'
        );

        (d.grupos || []).forEach(function(g)
        {
            let isOpen = !!self.expandedGroups[g.id];
            let chevron = isOpen ? 'bi-chevron-down' : 'bi-chevron-right';

            let gCols = inspecoes.map(function(ins)
            {
                let n = g.notas && g.notas[ins.id] !== undefined ? g.notas[ins.id] : null;
                return UI.td(n !== null ? SstApi.formatNota(n) : '—', 'text-center fw-semibold');
            }).join('');

            bodyRows += UI.tr(
                UI.td(UI.icon(chevron, 'me-2') + UI.strong(SstApi.esc(g.codigo + '.' + g.nome))) + gCols,
                'nrs-mat-group-row table-light',
                { 'data-gid': g.id, style: 'cursor: pointer;' }
            );

            if (isOpen)
            {
                (g.itens || []).forEach(function(it)
                {
                    let iCols = inspecoes.map(function(ins)
                    {
                        let cell = it.respostas && it.respostas[ins.id] ? it.respostas[ins.id] : null;
                        return UI.td(self.renderStatusIcon(cell), 'text-center');
                    }).join('');

                    bodyRows += UI.tr(
                        UI.td(
                            UI.div('ps-3 small', UI.strong(SstApi.esc(it.codigo + ' ')) + SstApi.esc(it.descricao || ''))
                        ) + iCols
                    );
                });
            }
        });

        jQuery('#nrs-matriz-wrap').html(
            UI.div(
                'table-responsive',
                UI.table(
                    UI.thead(UI.tr(UI.th('DESCRIÇÃO', 'nrs-sticky-col') + headCols)) +
                    UI.tbody(bodyRows),
                    'table table-sm table-bordered align-middle mb-0'
                )
            )
        );
    }

    abrirModalFotos()
    {
        let r = UI.getRenderer();
        let fotos = (this.dadosMatriz && this.dadosMatriz.fotos) ? this.dadosMatriz.fotos : [];
        let $grid = jQuery('#nrs-fotos-modal-grid').empty();

        if (!fotos.length)
        {
            $grid.html(UI.col(12, r.emptyState('bi-camera', 'Nenhuma foto registrada nas inspeções filtradas')));
        }
        else
        {
            let html = fotos.map(function(f)
            {
                return UI.col(3, UI.div(
                    'border rounded p-2 h-100 bg-white',
                    UI.img(SstApi.url(f.arquivo_path), f.legenda || 'Foto', 'img-fluid rounded mb-1', { style: 'max-height: 160px; object-fit: cover;' }) +
                    UI.div('small fw-semibold', SstApi.esc(f.obra_nome || '')) +
                    UI.div('small text-muted', SstApi.formatDate(f.data_vistoria) + ' · ' + SstApi.esc(f.item_codigo_snapshot || '')) +
                    UI.div('small text-truncate', SstApi.esc(f.legenda || f.item_descricao_snapshot || ''))
                ));
            }).join('');
            $grid.html(html);
        }

        UI.showModal('modal-nrs-fotos');
    }

    atualizarCabecalhoImpressao()
    {
        let obraId = jQuery('#nrs-m-obra').val() || '';
        let obraObj = this.obrasTodas.find(function(o) { return String(o.id) === String(obraId); }) || null;
        let baseObj = obraObj
            ? (this.basesTodas.find(function(b) { return String(b.id) === String(obraObj.base_id); }) || null)
            : (this.basesTodas.length === 1 ? this.basesTodas[0] : null);

        let headerHtml = SstApi.buildPrintHeader({
            eyebrow: this.cfg.eyebrow,
            title: this.cfg.printTitle,
            subtitle: obraObj ? obraObj.nome : (baseObj ? baseObj.nome : 'Todas as Obras'),
            base: baseObj,
            baseCodigo: baseObj ? baseObj.codigo : 'LEANAPP',
            metaItems: [
                { label: 'Checklist', value: jQuery('#nrs-m-tipo option:selected').text() || '—' },
                { label: 'Competência', value: jQuery('#nrs-m-comp').val() ? SstApi.formatCompetencia(jQuery('#nrs-m-comp').val()) : 'Todas' },
                { label: 'Inspeções', value: String((this.dadosMatriz && this.dadosMatriz.inspecoes) ? this.dadosMatriz.inspecoes.length : 0) }
            ]
        });
        jQuery('#nrs-mat-print-header').html(headerHtml);
    }
}
