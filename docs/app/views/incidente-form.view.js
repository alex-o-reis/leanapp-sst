/**
 * IncidenteFormView — Formulário completo de Registro de Incidente (4 seções do GescorpGO),
 * com upload de fotos do local, espelhos de impressão e cabeçalho com logo da Base.
 */
class IncidenteFormView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.incidenteId = this.params.id ? Number(this.params.id) : null;
        this.bases = [];
        this.obrasTodas = [];
        this.anexos = [];
        this.renderShell();
        this.carregarInicial();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        let titulo = this.incidenteId ? ('Registro de Incidente #' + this.incidenteId) : 'Registrar incidente';
        SstApi.setPageTitle(titulo, '#/incidente-form');

        let acoes =
            r.btnBack('#/incidentes', 'Voltar') +
            r.btnPrint('btn-inc-imprimir', 'Imprimir / PDF') +
            r.btnSave('btn-inc-salvar-top', 'Salvar Registro', 'no-print');

        let header = r.pageHeader(titulo, '', acoes);

        // 1. Dados da Ocorrência
        let card1 = r.card(
            '1. Dados da Ocorrência',
            UI.row(
                UI.col(3, r.nativeSelect('if-base-id', 'Base', [{ value: '', text: 'Selecione...' }], true, 'form-select-sm')) +
                UI.col(5, r.nativeSelect('if-obra-id', 'Obra / Contrato', [{ value: '', text: 'Selecione...' }], true, 'form-select-sm')) +
                UI.col(4, UI.input('text', 'if-criado-por', false, 'Criado por', '', false, 'form-control-sm')),
                'g-2'
            ) +
            UI.row(
                UI.col(4, UI.input('text', 'if-local', true, 'Local da Ocorrência', '', false, 'form-control-sm')) +
                UI.col(3, UI.input('datetime-local', 'if-data', true, 'Data da Ocorrência', '', false, 'form-control-sm')) +
                UI.col(5, UI.input('text', 'if-fase', true, 'Fase da Obra', '', false, 'form-control-sm')),
                'g-2'
            ) +
            UI.input('text', 'if-servico', true, 'Serviço Executado', '', false, 'form-control-sm'),
            '',
            'mb-3'
        );

        // 2. Fotos do Local da Ocorrência
        let card2 = r.card(
            '2. Fotos do Local da Ocorrência',
            UI.row(
                UI.col(6, UI.input('text', 'if-foto-legenda', false, 'Legenda da foto', '', false, 'form-control-sm')) +
                UI.col(6, UI.div('mb-3',
                    UI.element('label', { class: 'form-label fw-medium' }, 'Anexar foto do local') +
                    UI.element('input', { id: 'if-foto-file', type: 'file', accept: 'image/*', class: 'form-control form-control-sm' })
                )),
                'g-2 no-print'
            ) +
            UI.div('row g-2', '', { id: 'if-fotos-grid' }),
            '',
            'mb-3'
        );

        // 3. Detalhes da Ocorrência (com espelho de texto completo para PDF)
        let card3 = r.card(
            '3. Detalhes da Ocorrência',
            this.buildTextareaComEspelho('if-descricao', 'Descrição da Ocorrência', 4) +
            this.buildTextareaComEspelho('if-testemunhas', 'Testemunhas Entrevistadas', 2) +
            this.buildTextareaComEspelho('if-causa', 'Provável Causa', 3) +
            this.buildTextareaComEspelho('if-medida', 'Medida Preventiva / Corretiva', 3) +
            this.buildTextareaComEspelho('if-risco', 'Potencial de Risco', 2),
            '',
            'mb-3'
        );

        // 4. Participantes da investigação
        let card4 = r.card(
            '4. Participantes da Investigação',
            UI.row(
                UI.col(4, UI.input('text', 'if-coord-gerente', false, 'Coordenador / Gerente da Obra', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'if-mestre', false, 'Mestre de Obra', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'if-encarregado', false, 'Encarregado', '', false, 'form-control-sm')),
                'g-2'
            ) +
            UI.row(
                UI.col(4, UI.input('text', 'if-cipa', false, 'Representante CIPA', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'if-testemunha', false, 'Testemunha', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'if-tst', false, 'TST Responsável pelo Registro', '', false, 'form-control-sm')),
                'g-2'
            ),
            '',
            'mb-3'
        );

        let rodape = UI.div(
            'd-flex justify-content-between align-items-center gap-2 mb-4 no-print',
            r.btnBack('#/incidentes', 'Voltar') +
            UI.div('d-flex align-items-center gap-2',
                r.btnPrint('btn-inc-imprimir-bottom', 'Imprimir / PDF') +
                r.btnSave('btn-inc-salvar-bottom', 'Salvar Registro')
            )
        );

        let printHeader = UI.div('', '', { id: 'if-print-header' });
        let printFooter = SstApi.buildPrintFooter('Registro de Incidente');

        jQuery('.conteudo-interno').html(
            UI.div('leanapp-has-print-header', printHeader + header + card1 + card2 + card3 + card4 + rodape + printFooter)
        );

        this.aplicarPlaceholders();
        this.bindEvents();
        this.atualizarCabecalhoImpressao();
    }

    buildTextareaComEspelho(id, label, rows)
    {
        return UI.div('acid-print-hide', UI.textarea(label, id, rows, '')) +
            UI.div('print-only mb-2',
                UI.div('form-label fw-bold', label) +
                UI.div('acid-print-text', '', { id: id + '-print' })
            );
    }

    aplicarPlaceholders()
    {
        jQuery('#if-local').attr('placeholder', 'Ex.: Torre A - 4º Pavimento');
        jQuery('#if-fase').attr('placeholder', 'Ex.: Estrutura, Alvenaria, Acabamento');
        jQuery('#if-servico').attr('placeholder', 'Ex.: Movimentação de material com grua');
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.incForm').on('change.incForm', '#if-base-id', function()
        {
            self.filtrarComboObras(jQuery(this).val(), '');
            self.atualizarCabecalhoImpressao();
        });

        jQuery(document).on('change.incForm input.incForm', '#if-obra-id, #if-local, #if-data, #if-fase, #if-servico, #if-criado-por, #if-descricao, #if-testemunhas, #if-causa, #if-medida, #if-risco', function()
        {
            self.atualizarCabecalhoImpressao();
        });

        jQuery(document).off('click.incForm').on('click.incForm', '#btn-inc-salvar-top, #btn-inc-salvar-bottom', function()
        {
            self.salvar(false);
        });

        jQuery(document).on('click.incForm', '#btn-inc-imprimir, #btn-inc-imprimir-bottom', function()
        {
            self.atualizarCabecalhoImpressao();
            window.print();
        });

        jQuery(document).on('change.incForm', '#if-foto-file', async function()
        {
            let file = this.files && this.files[0];
            if (!file)
            {
                return;
            }
            if (!self.incidenteId)
            {
                let ok = await self.salvar(true);
                if (!ok)
                {
                    jQuery(this).val('');
                    return;
                }
            }
            let legenda = jQuery('#if-foto-legenda').val() || file.name;
            let reader = new FileReader();
            reader.onload = async function(ev)
            {
                try
                {
                    let res = await SstApi.post('incidentes/anexo/' + self.incidenteId, {
                        legenda: legenda,
                        nome_original: file.name,
                        arquivo_base64: ev.target.result
                    });
                    if (res && res.data)
                    {
                        self.anexos.push(res.data);
                        self.renderFotos();
                        jQuery('#if-foto-legenda').val('');
                        SstApi.toast('Foto adicionada ao incidente!');
                    }
                }
                catch (e)
                {
                    // Tratado pelo SstApi
                }
            };
            reader.readAsDataURL(file);
            jQuery(this).val('');
        });

        jQuery(document).on('click.incForm', '.btn-rem-inc-foto', async function()
        {
            let id = Number(jQuery(this).attr('data-id'));
            await SstApi.del('incidentes/anexo/' + id);
            self.anexos = self.anexos.filter(function(a) { return Number(a.id) !== id; });
            self.renderFotos();
            SstApi.toast('Foto removida.');
        });
    }

    async carregarInicial()
    {
        try
        {
            let [bases, obras] = await Promise.all([
                SstApi.get('bases', { ativo: 1 }),
                SstApi.get('obras', { ativo: 1 })
            ]);
            this.bases = bases || [];
            this.obrasTodas = obras || [];

            let $base = jQuery('#if-base-id').empty().append(jQuery('<option>', { value: '', text: 'Selecione...' }));
            this.bases.forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo + ' — ' + b.nome }));
            });

            if (this.incidenteId)
            {
                let d = await SstApi.get('incidentes/' + this.incidenteId);
                this.preencherFormulario(d);
            }
            else
            {
                this.filtrarComboObras('', '');
                jQuery('#if-data').val(SstApi.todayIso() + 'T08:00');
                this.renderFotos();
                this.atualizarCabecalhoImpressao();
            }
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    filtrarComboObras(baseId, selectedObraId)
    {
        let $obra = jQuery('#if-obra-id').empty().append(jQuery('<option>', { value: '', text: 'Selecione...' }));
        this.obrasTodas.forEach(function(o)
        {
            if (!baseId || String(o.base_id) === String(baseId))
            {
                $obra.append(jQuery('<option>', { value: o.id, text: o.nome }));
            }
        });
        if (selectedObraId)
        {
            $obra.val(String(selectedObraId));
        }
    }

    preencherFormulario(d)
    {
        if (!d)
        {
            return;
        }
        jQuery('#if-base-id').val(String(d.base_id || ''));
        this.filtrarComboObras(d.base_id, d.obra_id);
        jQuery('#if-criado-por').val(d.criado_por || '');
        jQuery('#if-local').val(d.local_ocorrencia || '');
        jQuery('#if-data').val(String(d.data_ocorrencia || '').replace(' ', 'T').substring(0, 16));
        jQuery('#if-fase').val(d.fase_obra || '');
        jQuery('#if-servico').val(d.servico_executado || '');

        jQuery('#if-descricao').val(d.descricao_ocorrencia || '');
        jQuery('#if-testemunhas').val(d.testemunhas_entrevistadas || '');
        jQuery('#if-causa').val(d.provavel_causa || '');
        jQuery('#if-medida').val(d.medida_preventiva || '');
        jQuery('#if-risco').val(d.potencial_risco || '');

        jQuery('#if-coord-gerente').val(d.coord_gerente || '');
        jQuery('#if-mestre').val(d.mestre_obra || '');
        jQuery('#if-encarregado').val(d.encarregado || '');
        jQuery('#if-cipa').val(d.representante_cipa || '');
        jQuery('#if-testemunha').val(d.testemunha || '');
        jQuery('#if-tst').val(d.tst_responsavel || '');

        this.anexos = Array.isArray(d.anexos) ? d.anexos : [];
        this.renderFotos();
        this.atualizarCabecalhoImpressao();
    }

    renderFotos()
    {
        let $grid = jQuery('#if-fotos-grid').empty();
        if (!this.anexos.length)
        {
            $grid.html(UI.col(12, UI.p('Nenhuma foto anexada ainda.', 'text-muted small mb-0')));
            return;
        }

        let html = this.anexos.map(function(ax)
        {
            let url = SstApi.url(ax.arquivo_path);
            return UI.col(3, UI.div(
                'border rounded p-2 bg-white h-100',
                UI.img(url, ax.legenda || 'Foto', 'img-fluid rounded mb-1', { style: 'max-height: 160px; object-fit: cover;' }) +
                UI.div('small fw-medium text-truncate', SstApi.esc(ax.legenda || ax.nome_original || 'Foto')) +
                UI.div('text-end mt-1 no-print',
                    UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-rem-inc-foto', { 'data-id': ax.id })
                )
            ));
        }).join('');
        $grid.html(html);
    }

    atualizarCabecalhoImpressao()
    {
        let baseId = jQuery('#if-base-id').val() || '';
        let baseObj = this.bases.find(function(b) { return String(b.id) === String(baseId); }) || null;
        let obraId = jQuery('#if-obra-id').val() || '';
        let obraObj = this.obrasTodas.find(function(o) { return String(o.id) === String(obraId); }) || null;

        let subtitle = (baseObj && obraObj)
            ? (baseObj.codigo + ' — ' + obraObj.nome)
            : (obraObj ? obraObj.nome : '');

        let dataStr = jQuery('#if-data').val() || '';
        let dataFmt = dataStr ? SstApi.formatDate(dataStr.substring(0, 10)) : '—';

        let headerHtml = SstApi.buildPrintHeader({
            eyebrow: 'REGISTRO DE DESVIO / INCIDENTE · SST',
            title: 'REGISTRO DE INCIDENTE',
            subtitle: subtitle,
            base: baseObj,
            metaItems: [
                { label: 'Data da Ocorrência', value: dataFmt },
                { label: 'Fase da Obra', value: jQuery('#if-fase').val() || '—' },
                { label: 'Local', value: jQuery('#if-local').val() || '—' },
                { label: 'Criado por', value: jQuery('#if-criado-por').val() || '—' }
            ]
        });

        jQuery('#if-print-header').html(headerHtml);
        jQuery('#if-descricao-print').text(jQuery('#if-descricao').val() || '—');
        jQuery('#if-testemunhas-print').text(jQuery('#if-testemunhas').val() || '—');
        jQuery('#if-causa-print').text(jQuery('#if-causa').val() || '—');
        jQuery('#if-medida-print').text(jQuery('#if-medida').val() || '—');
        jQuery('#if-risco-print').text(jQuery('#if-risco').val() || '—');
    }

    async salvar(silencioso = false)
    {
        let payload = {
            base_id: Number(jQuery('#if-base-id').val() || 0),
            obra_id: Number(jQuery('#if-obra-id').val() || 0),
            criado_por: jQuery('#if-criado-por').val() || '',
            local_ocorrencia: jQuery('#if-local').val() || '',
            data_ocorrencia: String(jQuery('#if-data').val() || '').replace('T', ' '),
            fase_obra: jQuery('#if-fase').val() || '',
            servico_executado: jQuery('#if-servico').val() || '',
            descricao_ocorrencia: jQuery('#if-descricao').val() || '',
            testemunhas_entrevistadas: jQuery('#if-testemunhas').val() || '',
            provavel_causa: jQuery('#if-causa').val() || '',
            medida_preventiva: jQuery('#if-medida').val() || '',
            potencial_risco: jQuery('#if-risco').val() || '',
            coord_gerente: jQuery('#if-coord-gerente').val() || '',
            mestre_obra: jQuery('#if-mestre').val() || '',
            encarregado: jQuery('#if-encarregado').val() || '',
            representante_cipa: jQuery('#if-cipa').val() || '',
            testemunha: jQuery('#if-testemunha').val() || '',
            tst_responsavel: jQuery('#if-tst').val() || ''
        };

        if (!payload.base_id || !payload.obra_id || !String(payload.local_ocorrencia || '').trim() || !payload.data_ocorrencia || !String(payload.fase_obra || '').trim() || !String(payload.servico_executado || '').trim())
        {
            SstApi.toast('Preencha os campos obrigatórios: Base, Obra, Local, Data, Fase da Obra e Serviço Executado.', 'warning');
            return false;
        }

        try
        {
            if (this.incidenteId)
            {
                let res = await SstApi.put('incidentes/' + this.incidenteId, payload);
                if (!silencioso)
                {
                    SstApi.toast('Incidente atualizado com sucesso!');
                    window.location.hash = '#/incidentes';
                }
                else if (res && res.data)
                {
                    this.preencherFormulario(res.data);
                }
                return true;
            }
            else
            {
                let res = await SstApi.post('incidentes', payload);
                if (res && res.data && res.data.id)
                {
                    this.incidenteId = Number(res.data.id);
                    if (!silencioso)
                    {
                        SstApi.toast('Incidente registrado com sucesso!');
                        window.location.hash = '#/incidentes';
                    }
                    return true;
                }
            }
        }
        catch (e)
        {
            return false;
        }
        return false;
    }
}
