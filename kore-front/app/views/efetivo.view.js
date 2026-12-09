/**
 * EfetivoView — Cadastro de Efetivo Mensal por Obra (Mão de obra própria e terceiros).
 * Reproduz a estrutura consolidada (OBRA, ÚLT. PERÍODO, MO PRÓPRIA, MO TERCEIROS, FORMULÁRIO)
 * e o modal de edição mensal com a logo da Base.
 */
class EfetivoView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.basesTodas = [];
        this.obrasTodas = [];
        this.lista = [];
        this.obraEditando = null;
        this.mesesEditando = [];
        this.renderShell();
        this.carregarDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Cadastro de Efetivo', '#/efetivo');

        let header = r.pageHeader('Cadastro de Efetivo', '');

        let toolbarLeft =
            r.nativeSelect('ef-f-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('ef-f-obra', '', [{ value: '', text: 'Obras' }], false, 'form-select-sm w-auto') +
            UI.button('btn-ef-limpar', UI.icon('bi-x-lg'), 'btn-outline-secondary btn-sm', { title: 'Limpar filtros' });

        let tabela = UI.div(
            'table-responsive',
            UI.table(
                UI.thead(UI.tr(
                    UI.th('OBRA') +
                    UI.th('ÚLT. PERÍODO', 'text-center') +
                    UI.th('MO PRÓPRIA', 'text-center') +
                    UI.th('MO TERCEIROS', 'text-center') +
                    UI.th('TOTAL EFETIVO', 'text-center') +
                    UI.th('FORMULÁRIO', 'text-center')
                )) +
                UI.tbody('', '', { id: 'efetivo-tbody' }),
                'table table-hover table-bordered align-middle mb-0'
            )
        );

        let cardLista = r.card(
            '',
            r.tableToolbar(toolbarLeft, '') + tabela
        );

        let modalBody =
            UI.div('d-flex align-items-center justify-content-between border-bottom pb-2 mb-3',
                UI.div('',
                    UI.div('small text-muted', 'Obra / Contrato') +
                    UI.h5('', 'mb-0 fw-bold', { id: 'ef-modal-obra-nome' })
                ) +
                UI.img('templates/leanapp/img/favicon.svg', 'Logo da Base', '', { id: 'ef-modal-logo', style: 'max-height: 44px; max-width: 140px; object-fit: contain;' })
            ) +
            UI.row(
                UI.col(6, UI.input('text', 'ef-modal-criado-por', false, 'Criado por', '', false, 'form-control-sm')) +
                UI.col(6, UI.div('d-flex align-items-end justify-content-end gap-2 h-100 pb-3',
                    UI.button('btn-ef-rem-todos', UI.icon('bi-trash', 'me-1') + 'Remover todos', 'btn-outline-danger btn-sm') +
                    UI.button('btn-ef-add-mes', UI.icon('bi-plus-lg', 'me-1') + 'Adicionar Mês', 'btn-outline-primary btn-sm')
                )),
                'g-2'
            ) +
            UI.div(
                'table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Mês / Ano') +
                        UI.th('PRÓPRIO') +
                        UI.th('TERCEIRO') +
                        UI.th('', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'ef-modal-tbody' }),
                    'table table-sm table-bordered align-middle mb-0'
                ),
                { style: 'max-height: 52vh; overflow-y: auto;' }
            );

        let modalFooter =
            UI.button('btn-ef-cancel', 'Fechar formulário', 'btn-outline-secondary btn-sm', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-ef-salvar', UI.icon('bi-check-lg', 'me-1') + 'Salvar', 'btn-primary btn-sm');

        let modalEfetivo = UI.modal('modal-efetivo', 'EFETIVO', modalBody, modalFooter, 'modal-lg');

        jQuery('.conteudo-interno').html(header + cardLista + modalEfetivo);
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.efView').on('change.efView', '#ef-f-base, #ef-f-obra', function()
        {
            if (this.id === 'ef-f-base')
            {
                self.filtrarComboObras(jQuery(this).val());
            }
            self.carregarLista();
        });

        jQuery(document).off('click.efView').on('click.efView', '#btn-ef-limpar', function()
        {
            jQuery('#ef-f-base, #ef-f-obra').val('');
            self.filtrarComboObras('');
            self.carregarLista();
        });

        jQuery(document).on('click.efView', '.btn-abrir-efetivo', function()
        {
            let obraId = Number(jQuery(this).attr('data-obra-id'));
            self.abrirModalObra(obraId);
        });

        jQuery(document).on('click.efView', '#btn-ef-add-mes', function()
        {
            self.sincronizarModalDom();
            let prox = self.sugerirProximoMes();
            self.mesesEditando.push({ competencia: prox, mo_propria: 0, mo_terceiros: 0 });
            self.renderTabelaModal();
        });

        jQuery(document).on('click.efView', '#btn-ef-rem-todos', function()
        {
            self.mesesEditando = [];
            self.renderTabelaModal();
        });

        jQuery(document).on('click.efView', '.btn-rem-ef-mes', function()
        {
            self.sincronizarModalDom();
            let idx = Number(jQuery(this).attr('data-idx'));
            self.mesesEditando.splice(idx, 1);
            self.renderTabelaModal();
        });

        jQuery(document).on('click.efView', '#btn-ef-salvar', async function()
        {
            await self.salvarModal();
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

            let $base = jQuery('#ef-f-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
            this.basesTodas.forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo }));
            });

            this.filtrarComboObras('');
            await this.carregarLista();
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    filtrarComboObras(baseId)
    {
        let $obra = jQuery('#ef-f-obra').empty().append(jQuery('<option>', { value: '', text: 'Obras' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
    }

    async carregarLista()
    {
        try
        {
            this.lista = await SstApi.get('efetivo', {
                base_id: jQuery('#ef-f-base').val() || '',
                obra_id: jQuery('#ef-f-obra').val() || ''
            }) || [];
            this.renderTabela();
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    formatarPeriodo(comp)
    {
        if (!comp || !comp.includes('-'))
        {
            return '—';
        }
        let p = comp.split('-');
        let meses = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
        let mIdx = Math.max(0, Math.min(11, Number(p[1]) - 1));
        return meses[mIdx] + '/' + p[0].substring(2, 4);
    }

    renderTabela()
    {
        let self = this;
        let r = UI.getRenderer();
        let $tbody = jQuery('#efetivo-tbody').empty();

        if (!this.lista.length)
        {
            $tbody.html(UI.tr(UI.td(r.emptyState('bi-people', 'Nenhuma obra encontrada'), 'text-center', { colspan: 6 })));
            return;
        }

        let html = this.lista.map(function(row)
        {
            let total = Number(row.mo_propria || 0) + Number(row.mo_terceiros || 0);
            let acao = UI.button(
                '',
                UI.icon('bi-pencil-square'),
                'btn-outline-primary btn-sm border-0 btn-abrir-efetivo',
                { 'data-obra-id': row.obra_id, title: 'Editar efetivo mensal da obra' }
            );

            return UI.tr(
                UI.td(r.statusBadge(SstApi.esc(row.base_codigo || '—'), 'navy') + ' ' + UI.strong(SstApi.esc((row.obra_nome || '').toUpperCase()))) +
                UI.td(self.formatarPeriodo(row.ult_periodo), 'text-center text-nowrap fw-semibold') +
                UI.td(String(row.mo_propria || 0), 'text-center') +
                UI.td(String(row.mo_terceiros || 0), 'text-center') +
                UI.td(r.statusBadge(String(total), 'primary'), 'text-center') +
                UI.td(acao, 'text-center')
            );
        }).join('');

        $tbody.html(html);
    }

    async abrirModalObra(obraId)
    {
        try
        {
            let det = await SstApi.get('efetivo/' + obraId);
            this.obraEditando = det.obra;
            this.mesesEditando = Array.isArray(det.meses) ? det.meses : [];

            jQuery('#ef-modal-obra-nome').text((det.obra.base_codigo || '') + ' — ' + (det.obra.nome || ''));
            jQuery('#ef-modal-logo').attr('src', SstApi.getBaseLogoUrl({
                codigo: det.obra.base_codigo,
                logo_path: det.obra.base_logo_path
            }));

            let ultimoCriador = this.mesesEditando.length
                ? (this.mesesEditando[this.mesesEditando.length - 1].criado_por || '')
                : '';
            jQuery('#ef-modal-criado-por').val(ultimoCriador);

            this.renderTabelaModal();
            UI.showModal('modal-efetivo');
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    sugerirProximoMes()
    {
        if (!this.mesesEditando.length)
        {
            return SstApi.todayIso().substring(0, 7);
        }
        let ult = this.mesesEditando[this.mesesEditando.length - 1].competencia || SstApi.todayIso().substring(0, 7);
        let p = ult.split('-');
        let y = Number(p[0]);
        let m = Number(p[1]) + 1;
        if (m > 12)
        {
            m = 1;
            y++;
        }
        return y + '-' + (m < 10 ? '0' + m : String(m));
    }

    sincronizarModalDom()
    {
        let lista = [];
        jQuery('#ef-modal-tbody tr.ef-mes-row').each(function()
        {
            let $tr = jQuery(this);
            lista.push({
                competencia: $tr.find('.ef-in-comp').val() || '',
                mo_propria: Number($tr.find('.ef-in-prop').val() || 0),
                mo_terceiros: Number($tr.find('.ef-in-terc').val() || 0)
            });
        });
        this.mesesEditando = lista;
    }

    renderTabelaModal()
    {
        let $tb = jQuery('#ef-modal-tbody').empty();
        if (!this.mesesEditando.length)
        {
            $tb.html(UI.tr(UI.td('Nenhum período lançado. Clique em "+ Adicionar Mês".', 'text-muted small text-center', { colspan: 4 })));
            return;
        }

        let rows = this.mesesEditando.map(function(m, idx)
        {
            return UI.tr(
                UI.td(UI.element('input', { type: 'month', class: 'form-control form-control-sm ef-in-comp', value: m.competencia || '' })) +
                UI.td(UI.element('input', { type: 'number', min: 0, class: 'form-control form-control-sm ef-in-prop', value: m.mo_propria || 0 })) +
                UI.td(UI.element('input', { type: 'number', min: 0, class: 'form-control form-control-sm ef-in-terc', value: m.mo_terceiros || 0 })) +
                UI.td(UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-rem-ef-mes', { 'data-idx': idx }), 'text-end'),
                'ef-mes-row'
            );
        }).join('');

        $tb.html(rows);
    }

    async salvarModal()
    {
        if (!this.obraEditando)
        {
            return;
        }
        this.sincronizarModalDom();

        try
        {
            await SstApi.put('efetivo/' + this.obraEditando.id, {
                criado_por: jQuery('#ef-modal-criado-por').val() || '',
                meses: this.mesesEditando
            });
            UI.hideModal('modal-efetivo');
            SstApi.toast('Efetivo salvo com sucesso!');
            await this.carregarLista();
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }
}
