/**
 * VistoriasView — Listagem em DataTable de todas as Vistorias com filtros completos:
 * Tipo de Vistoria, Base, Obra, Período (data início/fim) e Situação (Em andamento / Concluídas).
 */
class VistoriasView extends View
{
    constructor(params, config = null)
    {
        super();
        this.params = params || {};
        this.cfg = config || {
            title: 'Auditorias',
            hash: '#/vistorias',
            permitirExclusao: false,
            permitirDuplicacao: false
        };
        this.dtVistorias = null;
        this.obrasTodas = [];
        this.renderShell();
        this.carregarFiltrosEListar();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle(this.cfg.title, this.cfg.hash);

        let qNovo = this.cfg.permitirExclusao ? '?validacao=1' : '';
        let headerActions = r.btnNew('#/vistoria-form' + qNovo, 'Nova Auditoria', true, 'no-print');
        let header = r.pageHeader(this.cfg.title, '', headerActions);

        let toolbarLeft =
            r.nativeSelect('vf-tipo', '', [{ value: '', text: 'Tipos de Auditoria' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('vf-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('vf-obra', '', [{ value: '', text: 'Obras' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('vf-situacao', '', [
                { value: '', text: 'Situações' },
                { value: 'em_andamento', text: 'Em andamento' },
                { value: 'concluida', text: 'Concluídas' },
                { value: 'aprovada', text: 'Aprovadas e Concluídas' }
            ], false, 'form-select-sm w-auto') +
            r.nativeSelect('vf-competencia', '', [{ value: '', text: 'Competências' }], false, 'form-select-sm w-auto') +
            UI.input('date', 'vf-data-inicio', false, '', '', false, 'form-control-sm w-auto') +
            UI.input('date', 'vf-data-fim', false, '', '', false, 'form-control-sm w-auto') +
            r.btnFilter('btn-vf-filtrar') +
            r.btnClearFilter('btn-vf-limpar');

        let tabelaCard = r.card(
            '',
            r.tableToolbar(toolbarLeft, '') +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Data') +
                        UI.th('Competência') +
                        UI.th('Tipo de Auditoria') +
                        UI.th('Base / Obra') +
                        UI.th('Auditor') +
                        UI.th('Progresso') +
                        UI.th('Nota') +
                        UI.th('Situação') +
                        UI.th('Ações', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'vistorias-tbody' }),
                    'table table-hover align-middle w-100',
                    { id: 'dt-vistorias' }
                )
            )
        );

        jQuery('.conteudo-interno').html(header + tabelaCard);
        jQuery('#vf-data-inicio').attr('title', 'Período — De');
        jQuery('#vf-data-fim').attr('title', 'Período — Até');
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('.vistoriasView');

        // Cascata Base -> Obra nos filtros
        jQuery(document).on('change.vistoriasView', '#vf-base', function()
        {
            self.popularSelectObras(jQuery(this).val());
            self.carregarVistorias();
        });

        jQuery(document).on('change.vistoriasView', '#vf-tipo, #vf-obra, #vf-situacao, #vf-competencia', function()
        {
            self.carregarVistorias();
        });

        jQuery(document).on('click.vistoriasView', '#btn-vf-filtrar', function()
        {
            self.carregarVistorias();
        });

        jQuery(document).on('click.vistoriasView', '#btn-vf-limpar', function()
        {
            jQuery('#vf-tipo, #vf-base, #vf-obra, #vf-situacao, #vf-competencia, #vf-data-inicio, #vf-data-fim').val('');
            self.popularSelectObras('');
            self.carregarVistorias();
        });

        jQuery(document).on('click.vistoriasView', '.btn-aprovar-vistoria', function()
        {
            let $btn = jQuery(this);
            let id = Number($btn.data('id'));
            let nome = String($btn.data('nome') || ('Auditoria #' + id));
            if (String($btn.attr('data-bloqueada') || '') === '1')
            {
                let sit = String($btn.attr('data-situacao') || 'em_andamento');
                let abertos = Number($btn.attr('data-abertos') || 0);
                if (sit !== 'concluida')
                {
                    SstApi.toast('Conclua a auditoria (Situação: Concluída) e todos os planos de ação antes de aprová-la.', 'warning');
                    return;
                }
                SstApi.toast('Não é possível aprovar: ainda há ' + abertos + ' plano(s) de ação em aberto. Conclua todos os planos de ação primeiro.', 'warning');
                return;
            }

            SstApi.confirm(
                'Aprovar Auditoria Realizada',
                'Deseja aprovar e concluir definitivamente "' + nome + '"? Todos os planos de ação vinculados já estão concluídos. Após aprovada, não será mais possível editar — somente visualizar, imprimir ou excluir.',
                async function()
                {
                    await SstApi.post('vistorias/aprovar/' + id, {});
                    SstApi.toast('Auditoria aprovada e concluída! Edição bloqueada.');
                    self.carregarVistorias();
                }
            );
        });

        jQuery(document).on('click.vistoriasView', '.btn-excluir-vistoria', function()
        {
            if (!self.cfg || !self.cfg.permitirExclusao)
            {
                SstApi.toast('Exclusão permitida somente na tela Validação de Auditorias.', 'warning');
                return;
            }
            let $btn = jQuery(this);
            let id = Number($btn.data('id'));
            let nome = String($btn.data('nome') || ('Auditoria #' + id));
            let aprovada = Number($btn.attr('data-aprovada') || 0) === 1;
            let executarExclusao = async function()
            {
                await SstApi.del('vistorias/' + id);
                SstApi.toast('Auditoria excluída com sucesso.');
                self.carregarVistorias();
            };

            if (aprovada)
            {
                SstApi.confirmDuplo(
                    '1ª Confirmação — Excluir Auditoria Aprovada',
                    'A auditoria #' + id + ' ("' + nome + '") já foi aprovada e concluída e está bloqueada para edição. Deseja realmente iniciar a exclusão?',
                    '2ª Confirmação — Exclusão Definitiva',
                    'TEM CERTEZA ABSOLUTA? Todos os dados, respostas, fotos e planos de ação da auditoria #' + id + ' ("' + nome + '") serão excluídos permanentemente. Confirma a exclusão?',
                    executarExclusao
                );
                return;
            }

            SstApi.confirm(
                'Excluir Auditoria',
                'Deseja excluir permanentemente a auditoria #' + id + ' ("' + nome + '") e todas as suas respostas e fotos?',
                executarExclusao
            );
        });

        jQuery(document).on('click.vistoriasView', '.btn-duplicar-vistoria', function()
        {
            if (!self.cfg || !self.cfg.permitirDuplicacao)
            {
                SstApi.toast('Duplicação permitida somente na tela Validação de Auditorias.', 'warning');
                return;
            }
            let $btn = jQuery(this);
            let id = Number($btn.data('id'));
            let nome = String($btn.data('nome') || ('Auditoria #' + id));

            SstApi.confirm(
                'Duplicar Auditoria',
                'Deseja duplicar a auditoria #' + id + ' ("' + nome + '")? O sistema copiará todas as respostas, observações, fotos, arquivos anexados, planos de ação e enquadramentos NR-28 para uma nova auditoria editável.',
                async function()
                {
                    let res = await SstApi.post('vistorias/duplicar/' + id, {});
                    let novoId = (res && res.data && res.data.id) ? (' #' + res.data.id) : '';
                    SstApi.toast('Auditoria' + novoId + ' duplicada com sucesso (banco de dados, fotos e arquivos copiados)!');
                    self.carregarVistorias();
                }
            );
        });
    }

    popularSelectObras(baseId)
    {
        let $obra = jQuery('#vf-obra').empty().append(jQuery('<option>', { value: '', text: 'Obras' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
    }

    async carregarFiltrosEListar()
    {
        let [tipos, bases, obras] = await Promise.all([
            SstApi.get('tiposvistoria'),
            SstApi.get('bases'),
            SstApi.get('obras')
        ]);

        this.obrasTodas = obras || [];

        let $tipo = jQuery('#vf-tipo').empty().append(jQuery('<option>', { value: '', text: 'Tipos de Auditoria' }));
        (tipos || []).forEach(function(t)
        {
            $tipo.append(jQuery('<option>', { value: t.id, text: t.nome }));
        });

        let $base = jQuery('#vf-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
        (bases || []).forEach(function(b)
        {
            $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
        });

        this.popularSelectObras('');
        await this.carregarVistorias(true);
    }

    atualizarFiltroCompetencias(lista)
    {
        let atual = jQuery('#vf-competencia').val() || '';
        let setComps = {};
        (lista || []).forEach(function(v)
        {
            let c = v.competencia || String(v.data_vistoria || '').substring(0, 7);
            if (c)
            {
                setComps[c] = true;
            }
        });
        let comps = Object.keys(setComps).sort().reverse();
        let $c = jQuery('#vf-competencia').empty().append(jQuery('<option>', { value: '', text: 'Competências' }));
        comps.forEach(function(c)
        {
            $c.append(jQuery('<option>', { value: c, text: SstApi.formatCompetencia(c) }));
        });
        if (atual && setComps[atual])
        {
            $c.val(atual);
        }
    }

    async carregarVistorias(atualizarComps = false)
    {
        let r = UI.getRenderer();
        let params = {
            tipo_vistoria_id: jQuery('#vf-tipo').val() || '',
            base_id: jQuery('#vf-base').val() || '',
            obra_id: jQuery('#vf-obra').val() || '',
            situacao: jQuery('#vf-situacao').val() || '',
            competencia: jQuery('#vf-competencia').val() || '',
            data_inicio: jQuery('#vf-data-inicio').val() || '',
            data_fim: jQuery('#vf-data-fim').val() || ''
        };

        let lista = await SstApi.get('vistorias', params) || [];
        if (atualizarComps)
        {
            this.atualizarFiltroCompetencias(lista);
        }

        if (this.dtVistorias)
        {
            this.dtVistorias.destroy();
            this.dtVistorias = null;
        }

        let self = this;
        let podeExcluir = Boolean(this.cfg && this.cfg.permitirExclusao);
        let podeDuplicar = Boolean(this.cfg && this.cfg.permitirDuplicacao);
        let qValidacao = podeExcluir ? '?validacao=1' : '';

        let rowsHtml = lista.map(function(v)
        {
            let aprovada = Number(v.aprovada) === 1;
            let abertos = Number(v.planos_abertos || 0);
            let nomeRef = (v.tipo_nome || 'Auditoria') + (v.obra_nome ? (' — ' + v.obra_nome) : '');

            let sitBadge = '';
            if (aprovada)
            {
                sitBadge = r.statusBadge('Aprovada e Concluída', 'success') +
                    UI.div('small text-muted mt-1', UI.icon('bi-lock-fill', 'me-1') + 'Edição bloqueada');
            }
            else if (v.situacao === 'concluida')
            {
                sitBadge = r.statusBadge('Concluída', 'success') +
                    (abertos > 0
                        ? UI.div('mt-1', r.statusBadge(abertos + ' plano(s) aberto(s)', 'warning'))
                        : UI.div('mt-1', r.statusBadge('Pronta p/ aprovar', 'info')));
            }
            else
            {
                sitBadge = r.statusBadge('Em andamento', 'warning') +
                    (abertos > 0 ? UI.div('small text-muted mt-1', abertos + ' plano(s) aberto(s)') : '');
            }

            let notaTone = 'secondary';
            if (v.nota_ponderada !== null && v.nota_ponderada !== '')
            {
                notaTone = Number(v.nota_ponderada) >= Number(v.obra_meta || 95) ? 'success' : 'warning';
            }

            let progressoTxt = (v.itens_respondidos || 0) + ' / ' + (v.total_itens || 0);

            let btnDuplicar = podeDuplicar
                ? r.rowActionBtn(
                    'bi-copy',
                    'outline-info',
                    'btn-duplicar-vistoria',
                    'Duplicar auditoria (com respostas, fotos e arquivos)',
                    { 'data-id': v.id, 'data-nome': nomeRef }
                )
                : '';

            let acoes = '';
            if (aprovada)
            {
                let btnExcluir = podeExcluir
                    ? UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-excluir-vistoria', {
                        'data-id': v.id,
                        'data-aprovada': '1',
                        'data-nome': nomeRef,
                        title: 'Excluir auditoria aprovada (2 avisos)'
                    })
                    : '';
                acoes = r.tableActions(
                    UI.href(UI.icon('bi-eye'), '#/vistoria-form/' + v.id + qValidacao, '_self', 'btn btn-outline-secondary btn-sm', {}, { title: 'Visualizar (somente leitura)' }) +
                    btnDuplicar +
                    UI.href(UI.icon('bi-printer'), '#/vistoria-form/' + v.id + '?print=1', '_self', 'btn btn-outline-secondary btn-sm', {}, { title: 'Imprimir / PDF' }) +
                    btnExcluir
                );
            }
            else
            {
                let podeAprovar = (v.situacao === 'concluida' && abertos === 0);
                let btnAprovar = podeAprovar
                    ? UI.button('', UI.icon('bi-check-circle', 'me-1') + 'Aprovar', 'btn-outline-success btn-sm btn-aprovar-vistoria', {
                        'data-id': v.id,
                        'data-nome': nomeRef,
                        title: 'Aprovar e concluir auditoria (bloqueia edição)'
                    })
                    : UI.button('', UI.icon('bi-lock', 'me-1') + 'Aprovar', 'btn-outline-secondary btn-sm opacity-75 btn-aprovar-vistoria', {
                        'data-id': v.id,
                        'data-bloqueada': '1',
                        'data-situacao': v.situacao || 'em_andamento',
                        'data-abertos': String(abertos),
                        'data-nome': nomeRef,
                        title: v.situacao !== 'concluida'
                            ? 'Conclua a auditoria antes de aprovar'
                            : ('Conclua os ' + abertos + ' plano(s) de ação em aberto para liberar aprovação')
                    });

                let btnExcluir = podeExcluir
                    ? UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-excluir-vistoria', {
                        'data-id': v.id,
                        'data-aprovada': '0',
                        'data-nome': nomeRef,
                        title: 'Excluir auditoria'
                    })
                    : '';

                acoes = r.tableActions(
                    UI.href(UI.icon('bi-pencil-square'), '#/vistoria-form/' + v.id + qValidacao, '_self', 'btn btn-outline-primary btn-sm', {}, { title: 'Abrir / Continuar' }) +
                    btnDuplicar +
                    btnAprovar +
                    UI.href(UI.icon('bi-printer'), '#/vistoria-form/' + v.id + '?print=1', '_self', 'btn btn-outline-secondary btn-sm', {}, { title: 'Imprimir / PDF' }) +
                    btnExcluir
                );
            }

            let comp = v.competencia || String(v.data_vistoria || '').substring(0, 7);
            return UI.tr(
                UI.td(SstApi.formatDate(v.data_vistoria), '', { 'data-order': v.data_vistoria || '' }) +
                UI.td(r.statusBadge(SstApi.formatCompetencia(comp), 'info'), '', { 'data-order': comp || '' }) +
                UI.td(UI.strong(SstApi.esc(v.tipo_nome || '—'))) +
                UI.td(r.statusBadge(SstApi.esc(v.base_codigo || '—'), 'navy', 'me-1') + SstApi.esc(v.obra_nome || '—')) +
                UI.td(SstApi.esc(v.auditor || '—')) +
                UI.td(UI.small(progressoTxt, 'text-muted fw-semibold')) +
                UI.td(r.statusBadge(SstApi.formatNota(v.nota_ponderada), notaTone)) +
                UI.td(sitBadge) +
                UI.td(acoes, 'text-end')
            );
        }).join('');

        jQuery('#vistorias-tbody').html(rowsHtml);
        if (typeof DataTable !== 'undefined')
        {
            this.dtVistorias = new DataTable('#dt-vistorias', {
                order: [[0, 'desc']],
                pageLength: 10,
                language: { url: 'https://cdn.datatables.net/plug-ins/2.1.8/i18n/pt-BR.json' }
            });
        }
    }
}
