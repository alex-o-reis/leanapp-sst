/**
 * AcidenteFormView — Formulário completo de Registro de Acidentes (15 seções),
 * fiel ao relatório oficial do Portal GescorpGO / PDF de Registro de Acidentes,
 * com listas dinâmicas (Testemunhas, Plano de Ação 5W2H, Participantes),
 * upload de fotos/anexos e impressão limpa.
 */
class AcidenteFormView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.acidenteId = this.params.id ? Number(this.params.id) : null;
        this.bases = [];
        this.obrasTodas = [];
        this.testemunhas = [];
        this.planos = [];
        this.participantes = [];
        this.anexos = [];
        this.renderShell();
        this.carregarInicial();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        let titulo = this.acidenteId ? ('Registro de Acidente #' + this.acidenteId) : 'Registrar acidente';
        SstApi.setPageTitle(titulo, '#/acidente-form');

        let acoesTop =
            r.btnBack('#/acidentes', 'Voltar') +
            r.btnPrint('btn-acid-imprimir', 'Imprimir / PDF') +
            r.btnSave('btn-acid-salvar-top', 'Salvar Registro', 'no-print');

        let header = r.pageHeader(titulo, '', acoesTop);

        // Cabeçalho administrativo / vínculo Obra & Base
        let cardCabecalho = r.card(
            UI.icon('bi-building', 'me-2') + 'Identificação do Contrato e Criação',
            UI.row(
                UI.col(3, r.nativeSelect('af-base-id', 'Base', [{ value: '', text: 'Selecione...' }], true, 'form-select-sm')) +
                UI.col(4, r.nativeSelect('af-obra-id', 'Obra / Contrato', [{ value: '', text: 'Selecione...' }], true, 'form-select-sm')) +
                UI.col(3, UI.input('text', 'af-criado-por', false, 'Criado por', '', false, 'form-control-sm')) +
                UI.col(2, UI.input('text', 'af-data-criacao', false, 'Data de criação', '', false, 'form-control-sm')),
                'g-2'
            ),
            '',
            'mb-3'
        );

        // 1. Categoria da Ocorrência
        let card1 = r.card(
            '1. Categoria da Ocorrência',
            r.nativeSelect('af-categoria', 'Categoria aplicável', [
                { value: '', text: 'Selecione a categoria...' },
                { value: 'Acidente Típico COM Afastamento', text: 'Acidente Típico COM Afastamento' },
                { value: 'Acidente Típico SEM Afastamento', text: 'Acidente Típico SEM Afastamento' },
                { value: 'Acidente de Trajeto', text: 'Acidente de Trajeto' },
                { value: 'Primeiros Socorros', text: 'Primeiros Socorros' },
                { value: 'Quase Acidente / Incidente', text: 'Quase Acidente / Incidente' },
                { value: 'Acidente Severo', text: 'Acidente Severo' },
                { value: 'Acidente Fatal', text: 'Acidente Fatal' },
                { value: 'Doença Ocupacional', text: 'Doença Ocupacional' }
            ], true, 'form-select-sm'),
            '',
            'mb-3'
        );

        // 2. Informações do Acidentado
        let card2 = r.card(
            '2. Informações do Acidentado',
            UI.row(
                UI.col(3, UI.input('datetime-local', 'af-data-ocorrencia', true, 'Data da Ocorrência', '', false, 'form-control-sm')) +
                UI.col(3, r.nativeSelect('af-turno', 'Turno da Ocorrência', [
                    { value: '', text: 'Selecione...' },
                    { value: 'Manhã', text: 'Manhã' },
                    { value: 'Tarde', text: 'Tarde' },
                    { value: 'Noite', text: 'Noite' }
                ], false, 'form-select-sm')) +
                UI.col(6, UI.input('text', 'af-local-exato', false, 'Local Exato da Ocorrência', '', false, 'form-control-sm')),
                'g-2'
            ) +
            UI.row(
                UI.col(6, UI.input('text', 'af-nome-acidentado', true, 'Nome do Acidentado / Envolvido no Incidente', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'af-cargo', false, 'Cargo', '', false, 'form-control-sm')) +
                UI.col(2, UI.input('number', 'af-idade', false, 'Idade', '', false, 'form-control-sm', null, 14, 100)),
                'g-2'
            ) +
            UI.row(
                UI.col(6, UI.input('text', 'af-empresa', false, 'Empresa', '', false, 'form-control-sm')) +
                UI.col(3, UI.input('text', 'af-tempo-empresa', false, 'Tempo de Empresa', '', false, 'form-control-sm')) +
                UI.col(3, UI.input('text', 'af-tempo-funcao', false, 'Tempo de Função', '', false, 'form-control-sm')),
                'g-2'
            ) +
            UI.row(
                UI.col(2, UI.input('time', 'af-horario-entrada', false, 'Horário de Entrada', '', false, 'form-control-sm')) +
                UI.col(2, UI.input('time', 'af-horario-saida', false, 'Horário de Saída', '', false, 'form-control-sm')) +
                UI.col(2, r.nativeSelect('af-hora-extra', 'Hora Extra?', [
                    { value: 'Não', text: 'Não' },
                    { value: 'Sim', text: 'Sim' }
                ], false, 'form-select-sm')) +
                UI.col(2, UI.input('text', 'af-total-horas-extras', false, 'Total Horas Extras', '', false, 'form-control-sm')) +
                UI.col(2, r.nativeSelect('af-reincidente', 'Reincidente?', [
                    { value: 'Não', text: 'Não' },
                    { value: 'Sim', text: 'Sim' }
                ], false, 'form-select-sm')) +
                UI.col(2, UI.input('text', 'af-fase-obra', false, 'Fase da obra', '', false, 'form-control-sm')),
                'g-2'
            ),
            '',
            'mb-3'
        );

        // 3, 4 e 5. Tipo de Acidente, Parte do Corpo e Tipo de Lesão
        let card345 = r.card(
            '3. Tipo de Acidente · 4. Parte do Corpo Atingida · 5. Tipo de Lesão',
            UI.row(
                UI.col(4, UI.input('text', 'af-tipo-acidente', false, '3. Tipo de Acidente / Incidente', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'af-parte-corpo', false, '4. Parte do Corpo Atingida', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'af-tipo-lesao', false, '5. Tipo de Lesão', '', false, 'form-control-sm')),
                'g-2'
            ),
            '',
            'mb-3'
        );

        // 6. Identificação das Testemunhas
        let card6 = r.card(
            '6. Identificação das Testemunhas',
            UI.div(
                'table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Nome') +
                        UI.th('Função') +
                        UI.th('Empresa') +
                        UI.th('Visto') +
                        UI.th('', 'text-end no-print')
                    )) +
                    UI.tbody('', '', { id: 'af-testemunhas-tbody' }),
                    'table table-sm table-bordered align-middle mb-0'
                )
            ),
            '',
            'mb-3',
            UI.button('btn-add-testemunha', UI.icon('bi-plus-lg', 'me-1') + 'Testemunha', 'btn-outline-primary btn-sm no-print')
        );

        // 7. Análise de Causas
        let card7 = r.card(
            '7. Análise de Causas',
            UI.row(
                UI.col(3, UI.input('text', 'af-causa-empregado', false, 'Ações do(s) Empregado(s)', '', false, 'form-control-sm')) +
                UI.col(3, UI.input('text', 'af-causa-treinamento', false, 'Treinamento e Procedimento', '', false, 'form-control-sm')) +
                UI.col(3, UI.input('text', 'af-causa-equipamento', false, 'Equipamento', '', false, 'form-control-sm')) +
                UI.col(3, UI.input('text', 'af-causa-ambiente', false, 'Condições Ambientais', '', false, 'form-control-sm')),
                'g-2'
            ),
            '',
            'mb-3'
        );

        // 8 e 9. Descrição e Recomendações (com espelho de texto completo para impressão)
        let card89 = r.card(
            '8. Descrição do Acidente e 9. Recomendações',
            UI.div('acid-print-hide', UI.textarea('8. Descrição do Acidente (observações relevantes para conclusão da análise / investigação)', 'af-descricao', 5, '')) +
            UI.div('print-only mb-2',
                UI.div('form-label fw-bold', '8. Descrição do Acidente') +
                UI.div('acid-print-text', '', { id: 'af-descricao-print' })
            ) +
            UI.div('acid-print-hide', UI.textarea('9. Recomendações (Segurança do Trabalho)', 'af-recomendacoes', 5, '')) +
            UI.div('print-only',
                UI.div('form-label fw-bold', '9. Recomendações (Segurança do Trabalho)') +
                UI.div('acid-print-text', '', { id: 'af-recomendacoes-print' })
            ),
            '',
            'mb-3'
        );

        // 10. Plano de Ação (5W2H) e 12. Verificação de Implantação
        let card1012 = r.card(
            '10. Plano de Ação (5W2H) e 12. Verificação de Implantação',
            UI.div('', '', { id: 'af-planos-container' }),
            '',
            'mb-3',
            UI.button('btn-add-plano-acid', UI.icon('bi-plus-lg', 'me-1') + 'Adicionar Ação', 'btn-outline-primary btn-sm no-print')
        );

        // 11. Resumo Legal
        let card11 = r.card(
            '11. Resumo Legal',
            UI.row(
                UI.col(2, r.nativeSelect('af-cat-aberta', 'Foi aberta CAT?', [
                    { value: 'Não', text: 'Não' },
                    { value: 'Sim', text: 'Sim' }
                ], false, 'form-select-sm')) +
                UI.col(2, UI.input('text', 'af-numero-cat', false, 'Número da CAT', '', false, 'form-control-sm')) +
                UI.col(2, UI.input('text', 'af-cid', false, 'CID', '', false, 'form-control-sm')) +
                UI.col(2, r.nativeSelect('af-afastamento', 'Afastamento?', [
                    { value: 'Não', text: 'Não' },
                    { value: 'Sim', text: 'Sim' }
                ], false, 'form-select-sm')) +
                UI.col(1, UI.input('number', 'af-dias-perdidos', false, 'Perdidos', '0', false, 'form-control-sm', null, 0)) +
                UI.col(1, UI.input('number', 'af-dias-debitados', false, 'Debitados', '0', false, 'form-control-sm', null, 0)) +
                UI.col(2, UI.input('number', 'af-dias-transportados', false, 'Transportados', '0', false, 'form-control-sm', null, 0)),
                'g-2'
            ),
            '',
            'mb-3'
        );

        // 13 e 14. Identificação e Participantes da Investigação
        let card1314 = r.card(
            '13. Identificação e 14. Participantes da Investigação',
            UI.row(
                UI.col(4, UI.input('text', 'af-investigador-nome', false, '13. Nome do Investigador', '', false, 'form-control-sm')) +
                UI.col(2, UI.input('date', 'af-investigador-data', false, 'Data', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'af-lider-nome', false, '14. Líder Imediato do Acidentado', '', false, 'form-control-sm')) +
                UI.col(2, UI.input('date', 'af-lider-data', false, 'Data', '', false, 'form-control-sm')),
                'g-2'
            ) +
            UI.row(
                UI.col(4, UI.input('text', 'af-macro-nome', false, 'Responsável MACRO pelo Plano de Ação', '', false, 'form-control-sm')) +
                UI.col(2, UI.input('date', 'af-macro-data', false, 'Data', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'af-cipa-nome', false, 'Representante da CIPA/CPA', '', false, 'form-control-sm')) +
                UI.col(2, UI.input('date', 'af-cipa-data', false, 'Data', '', false, 'form-control-sm')),
                'g-2 mb-3'
            ) +
            UI.div(
                'd-flex align-items-center justify-content-between mb-2',
                UI.strong('Lista de participantes da investigação', 'small') +
                UI.button('btn-add-participante', UI.icon('bi-plus-lg', 'me-1') + 'Participante', 'btn-outline-primary btn-sm no-print')
            ) +
            UI.div(
                'table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Participantes') +
                        UI.th('Data') +
                        UI.th('', 'text-end no-print')
                    )) +
                    UI.tbody('', '', { id: 'af-participantes-tbody' }),
                    'table table-sm table-bordered align-middle mb-0'
                )
            ),
            '',
            'mb-3'
        );

        // 15. Registro Fotográfico e Anexos
        let uploadBar = UI.row(
            UI.col(3, r.nativeSelect('af-anexo-tipo', 'Tipo', [
                { value: 'foto', text: 'Foto do Acidente' },
                { value: 'anexo', text: 'Anexo (Atestado / Documento)' }
            ], false, 'form-select-sm')) +
            UI.col(5, UI.input('text', 'af-anexo-legenda', false, 'Legenda / Identificação', '', false, 'form-control-sm')) +
            UI.col(4, UI.div(
                'mb-3',
                UI.element('label', { class: 'form-label fw-medium' }, 'Arquivo (Imagem ou PDF)') +
                UI.element('input', { id: 'af-anexo-file', type: 'file', accept: 'image/*,.pdf', class: 'form-control form-control-sm' })
            )),
            'g-2 no-print'
        );

        let card15 = r.card(
            '15. Registro Fotográfico do Acidente / Incidente e Anexos',
            uploadBar + UI.div('row g-2', '', { id: 'af-anexos-grid' }),
            '',
            'mb-3'
        );

        let rodapeAcoes = UI.div(
            'd-flex justify-content-between align-items-center gap-2 mb-4 no-print',
            r.btnBack('#/acidentes', 'Voltar') +
            UI.div('d-flex align-items-center gap-2',
                r.btnPrint('btn-acid-imprimir-bottom', 'Imprimir / PDF') +
                r.btnSave('btn-acid-salvar-bottom', 'Salvar Registro')
            )
        );

        let printHeaderWrap = UI.div('', '', { id: 'af-print-header-wrap' });
        let printFooterWrap = SstApi.buildPrintFooter('Registro de Acidentes');

        jQuery('.conteudo-interno').html(
            UI.div(
                'leanapp-has-print-header',
                printHeaderWrap + header + cardCabecalho + card1 + card2 + card345 + card6 + card7 + card89 + card1012 + card11 + card1314 + card15 + rodapeAcoes + printFooterWrap
            )
        );

        this.aplicarPlaceholders();
        this.bindEvents();
        this.atualizarCabecalhoImpressao();
    }

    aplicarPlaceholders()
    {
        jQuery('#af-data-criacao').prop('readonly', true);
        jQuery('#af-criado-por').attr('placeholder', 'Ex.: Nome do técnico');
        jQuery('#af-local-exato').attr('placeholder', 'Ex.: Portão 2 de entrada de material');
        jQuery('#af-cargo').attr('placeholder', 'Ex.: AJUDANTE');
        jQuery('#af-empresa').attr('placeholder', 'Razão social da empresa / terceirizada');
        jQuery('#af-tempo-empresa, #af-tempo-funcao').attr('placeholder', 'Ex.: 29 DIAS');
        jQuery('#af-total-horas-extras').attr('placeholder', 'Ex.: 02:00');
        jQuery('#af-fase-obra').attr('placeholder', 'Ex.: Acabamento');
        jQuery('#af-tipo-acidente').attr('placeholder', 'Ex.: Contato com Objeto Cortante');
        jQuery('#af-parte-corpo').attr('placeholder', 'Ex.: Perna, Mão, Olho');
        jQuery('#af-tipo-lesao').attr('placeholder', 'Ex.: Corte Contuso, Escoriação');
        jQuery('#af-causa-empregado').attr('placeholder', 'Ex.: Negligência às Instruções');
        jQuery('#af-causa-treinamento').attr('placeholder', 'Ex.: Outros');
        jQuery('#af-causa-equipamento').attr('placeholder', 'Ex.: Falta do Uso de EPC');
        jQuery('#af-causa-ambiente').attr('placeholder', 'Ex.: Desordem');
        jQuery('#af-anexo-legenda').attr('placeholder', 'Ex.: ATESTADO MÉDICO');
    }

    bindEvents()
    {
        let self = this;

        jQuery(document).off('change.acidForm').on('change.acidForm', '#af-base-id', function()
        {
            self.filtrarComboObras(jQuery(this).val(), '');
            self.atualizarCabecalhoImpressao();
        });

        jQuery(document).on('change.acidForm input.acidForm', '#af-obra-id, #af-categoria, #af-data-ocorrencia, #af-criado-por, #af-nome-acidentado, #af-descricao, #af-recomendacoes', function()
        {
            self.atualizarCabecalhoImpressao();
        });

        jQuery(document).off('click.acidForm').on('click.acidForm', '#btn-acid-salvar-top, #btn-acid-salvar-bottom', function()
        {
            self.salvar(false);
        });

        jQuery(document).on('click.acidForm', '#btn-acid-imprimir, #btn-acid-imprimir-bottom', function()
        {
            self.atualizarCabecalhoImpressao();
            window.print();
        });

        // Testemunhas dinâmicas
        jQuery(document).on('click.acidForm', '#btn-add-testemunha', function()
        {
            self.sincronizarListasDoDom();
            self.testemunhas.push({ nome: '', funcao: '', empresa: '', visto: '' });
            self.renderTestemunhas();
        });

        jQuery(document).on('click.acidForm', '.btn-rem-testemunha', function()
        {
            self.sincronizarListasDoDom();
            let idx = Number(jQuery(this).attr('data-idx'));
            self.testemunhas.splice(idx, 1);
            self.renderTestemunhas();
        });

        // Planos de Ação dinâmicos
        jQuery(document).on('click.acidForm', '#btn-add-plano-acid', function()
        {
            self.sincronizarListasDoDom();
            self.planos.push({
                o_que: '',
                por_que: '',
                como: '',
                quando: '',
                onde: '',
                quem: '',
                acao_concluida: '',
                acao_eficaz: '',
                quem_verificou: ''
            });
            self.renderPlanos();
        });

        jQuery(document).on('click.acidForm', '.btn-rem-plano-acid', function()
        {
            self.sincronizarListasDoDom();
            let idx = Number(jQuery(this).attr('data-idx'));
            self.planos.splice(idx, 1);
            self.renderPlanos();
        });

        // Participantes dinâmicos
        jQuery(document).on('click.acidForm', '#btn-add-participante', function()
        {
            self.sincronizarListasDoDom();
            self.participantes.push({ participante: '', data_participacao: SstApi.todayIso() });
            self.renderParticipantes();
        });

        jQuery(document).on('click.acidForm', '.btn-rem-participante', function()
        {
            self.sincronizarListasDoDom();
            let idx = Number(jQuery(this).attr('data-idx'));
            self.participantes.splice(idx, 1);
            self.renderParticipantes();
        });

        // Upload de foto ou anexo
        jQuery(document).on('change.acidForm', '#af-anexo-file', async function()
        {
            let file = this.files && this.files[0];
            if (!file)
            {
                return;
            }

            if (!self.acidenteId)
            {
                let salvo = await self.salvar(true);
                if (!salvo)
                {
                    jQuery(this).val('');
                    return;
                }
            }

            let tipo = jQuery('#af-anexo-tipo').val() || 'foto';
            let legenda = jQuery('#af-anexo-legenda').val() || file.name;
            let reader = new FileReader();

            reader.onload = async function(ev)
            {
                try
                {
                    let res = await SstApi.post('acidentes/anexo/' + self.acidenteId, {
                        tipo: tipo,
                        legenda: legenda,
                        nome_original: file.name,
                        arquivo_base64: ev.target.result
                    });
                    if (res && res.data)
                    {
                        self.anexos.push(res.data);
                        self.renderAnexos();
                        jQuery('#af-anexo-legenda').val('');
                        SstApi.toast('Arquivo anexado ao acidente!');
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

        jQuery(document).on('click.acidForm', '.btn-rem-anexo', async function()
        {
            let anexoId = Number(jQuery(this).attr('data-id'));
            try
            {
                await SstApi.del('acidentes/anexo/' + anexoId);
                self.anexos = self.anexos.filter(function(a)
                {
                    return Number(a.id) !== anexoId;
                });
                self.renderAnexos();
                SstApi.toast('Anexo removido.');
            }
            catch (e)
            {
                // Tratado pelo SstApi
            }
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

            let $base = jQuery('#af-base-id').empty();
            $base.append(jQuery('<option>', { value: '', text: 'Selecione...' }));
            this.bases.forEach(function(b)
            {
                $base.append(jQuery('<option>', { value: b.id, text: b.codigo + ' — ' + b.nome }));
            });

            if (this.acidenteId)
            {
                let detalhe = await SstApi.get('acidentes/' + this.acidenteId);
                this.preencherFormulario(detalhe);
            }
            else
            {
                this.filtrarComboObras('', '');
                jQuery('#af-data-criacao').val(SstApi.formatDate(SstApi.todayIso()));
                jQuery('#af-data-ocorrencia').val(SstApi.todayIso() + 'T08:00');
                this.renderTestemunhas();
                this.renderPlanos();
                this.renderParticipantes();
                this.renderAnexos();
            }
        }
        catch (e)
        {
            // Tratado pelo SstApi
        }
    }

    filtrarComboObras(baseId, selectedObraId)
    {
        let $obra = jQuery('#af-obra-id').empty();
        $obra.append(jQuery('<option>', { value: '', text: 'Selecione...' }));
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
        jQuery('#af-base-id').val(String(d.base_id || ''));
        this.filtrarComboObras(d.base_id, d.obra_id);
        jQuery('#af-criado-por').val(d.criado_por || '');
        jQuery('#af-data-criacao').val(d.data_criacao || '');
        jQuery('#af-categoria').val(d.categoria_ocorrencia || '');

        let dataIso = String(d.data_ocorrencia || '').replace(' ', 'T').substring(0, 16);
        jQuery('#af-data-ocorrencia').val(dataIso);
        jQuery('#af-turno').val(d.turno_ocorrencia || '');
        jQuery('#af-local-exato').val(d.local_exato || '');
        jQuery('#af-nome-acidentado').val(d.nome_acidentado || '');
        jQuery('#af-cargo').val(d.cargo || '');
        jQuery('#af-idade').val(d.idade !== null && d.idade !== undefined ? d.idade : '');
        jQuery('#af-empresa').val(d.empresa || '');
        jQuery('#af-tempo-empresa').val(d.tempo_empresa || '');
        jQuery('#af-tempo-funcao').val(d.tempo_funcao || '');
        jQuery('#af-horario-entrada').val(d.horario_entrada || '');
        jQuery('#af-horario-saida').val(d.horario_saida || '');
        jQuery('#af-hora-extra').val(d.hora_extra || 'Não');
        jQuery('#af-total-horas-extras').val(d.total_horas_extras || '');
        jQuery('#af-reincidente').val(d.reincidente || 'Não');
        jQuery('#af-fase-obra').val(d.fase_obra || '');

        jQuery('#af-tipo-acidente').val(d.tipo_acidente || '');
        jQuery('#af-parte-corpo').val(d.parte_corpo || '');
        jQuery('#af-tipo-lesao').val(d.tipo_lesao || '');

        jQuery('#af-causa-empregado').val(d.causa_acoes_empregado || '');
        jQuery('#af-causa-treinamento').val(d.causa_treinamento_procedimento || '');
        jQuery('#af-causa-equipamento').val(d.causa_equipamento || '');
        jQuery('#af-causa-ambiente').val(d.causa_condicoes_ambientais || '');

        jQuery('#af-descricao').val(d.descricao_acidente || '');
        jQuery('#af-recomendacoes').val(d.recomendacoes || '');

        jQuery('#af-cat-aberta').val(d.cat_aberta || 'Não');
        jQuery('#af-numero-cat').val(d.numero_cat || '');
        jQuery('#af-cid').val(d.cid || '');
        jQuery('#af-afastamento').val(d.afastamento || 'Não');
        jQuery('#af-dias-perdidos').val(d.dias_perdidos !== undefined ? d.dias_perdidos : 0);
        jQuery('#af-dias-debitados').val(d.dias_debitados !== undefined ? d.dias_debitados : 0);
        jQuery('#af-dias-transportados').val(d.dias_transportados !== undefined ? d.dias_transportados : 0);

        jQuery('#af-investigador-nome').val(d.investigador_nome || '');
        jQuery('#af-investigador-data').val(d.investigador_data || '');
        jQuery('#af-lider-nome').val(d.lider_imediato_nome || '');
        jQuery('#af-lider-data').val(d.lider_imediato_data || '');
        jQuery('#af-macro-nome').val(d.responsavel_macro_nome || '');
        jQuery('#af-macro-data').val(d.responsavel_macro_data || '');
        jQuery('#af-cipa-nome').val(d.representante_cipa_nome || '');
        jQuery('#af-cipa-data').val(d.representante_cipa_data || '');

        this.testemunhas = Array.isArray(d.testemunhas) ? d.testemunhas : [];
        this.planos = Array.isArray(d.planos_acao) ? d.planos_acao : [];
        this.participantes = Array.isArray(d.participantes) ? d.participantes : [];
        this.anexos = Array.isArray(d.anexos) ? d.anexos : [];

        this.renderTestemunhas();
        this.renderPlanos();
        this.renderParticipantes();
        this.renderAnexos();
        this.atualizarCabecalhoImpressao();
    }

    atualizarCabecalhoImpressao()
    {
        let baseId = jQuery('#af-base-id').val() || '';
        let baseObj = this.bases.find(function(b) { return String(b.id) === String(baseId); }) || null;
        let obraId = jQuery('#af-obra-id').val() || '';
        let obraObj = this.obrasTodas.find(function(o) { return String(o.id) === String(obraId); }) || null;

        let baseCode = baseObj ? baseObj.codigo : '';
        let obraNome = obraObj ? obraObj.nome : (jQuery('#af-obra-id option:selected').text() || '');
        let subtitle = (baseCode && obraNome && obraNome !== 'Selecione...')
            ? (baseCode + ' — ' + obraNome)
            : (obraNome !== 'Selecione...' ? obraNome : '');

        let dataOc = jQuery('#af-data-ocorrencia').val() || '';
        let dataFmt = dataOc ? SstApi.formatDate(dataOc.substring(0, 10)) : '—';

        let headerHtml = SstApi.buildPrintHeader({
            eyebrow: 'RELATÓRIO OFICIAL DE INVESTIGAÇÃO E ANÁLISE · SST',
            title: 'REGISTRO DE ACIDENTES',
            subtitle: subtitle,
            base: baseObj,
            metaItems: [
                { label: 'Acidentado', value: jQuery('#af-nome-acidentado').val() || '—' },
                { label: 'Categoria', value: jQuery('#af-categoria').val() || '—' },
                { label: 'Data da Ocorrência', value: dataFmt },
                { label: 'Criado por', value: jQuery('#af-criado-por').val() || '—' }
            ]
        });

        jQuery('#af-print-header-wrap').html(headerHtml);
        jQuery('#af-descricao-print').text(jQuery('#af-descricao').val() || '—');
        jQuery('#af-recomendacoes-print').text(jQuery('#af-recomendacoes').val() || '—');
    }

    sincronizarListasDoDom()
    {
        let self = this;

        this.testemunhas = [];
        jQuery('#af-testemunhas-tbody tr.af-test-row').each(function()
        {
            let $tr = jQuery(this);
            self.testemunhas.push({
                nome: $tr.find('.t-nome').val() || '',
                funcao: $tr.find('.t-funcao').val() || '',
                empresa: $tr.find('.t-empresa').val() || '',
                visto: $tr.find('.t-visto').val() || ''
            });
        });

        this.planos = [];
        jQuery('#af-planos-container .af-plano-card').each(function()
        {
            let $c = jQuery(this);
            self.planos.push({
                o_que: $c.find('.p-oque').val() || '',
                por_que: $c.find('.p-porque').val() || '',
                como: $c.find('.p-como').val() || '',
                quando: $c.find('.p-quando').val() || '',
                onde: $c.find('.p-onde').val() || '',
                quem: $c.find('.p-quem').val() || '',
                acao_concluida: $c.find('.p-concluida').val() || '',
                acao_eficaz: $c.find('.p-eficaz').val() || '',
                quem_verificou: $c.find('.p-verificou').val() || ''
            });
        });

        this.participantes = [];
        jQuery('#af-participantes-tbody tr.af-part-row').each(function()
        {
            let $tr = jQuery(this);
            self.participantes.push({
                participante: $tr.find('.part-nome').val() || '',
                data_participacao: $tr.find('.part-data').val() || ''
            });
        });
    }

    renderTestemunhas()
    {
        let $tbody = jQuery('#af-testemunhas-tbody').empty();
        if (!this.testemunhas.length)
        {
            $tbody.html(UI.tr(UI.td('Nenhuma testemunha adicionada.', 'text-muted small text-center', { colspan: 5 })));
            return;
        }

        let rows = '';
        this.testemunhas.forEach(function(t, idx)
        {
            rows += UI.tr(
                UI.td(UI.element('input', { type: 'text', class: 'form-control form-control-sm t-nome', value: t.nome || '' })) +
                UI.td(UI.element('input', { type: 'text', class: 'form-control form-control-sm t-funcao', value: t.funcao || '' })) +
                UI.td(UI.element('input', { type: 'text', class: 'form-control form-control-sm t-empresa', value: t.empresa || '' })) +
                UI.td(UI.element('input', { type: 'text', class: 'form-control form-control-sm t-visto', value: t.visto || '' })) +
                UI.td(
                    UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-rem-testemunha', { 'data-idx': idx }),
                    'text-end no-print'
                ),
                'af-test-row'
            );
        });
        $tbody.html(rows);
    }

    renderPlanos()
    {
        let r = UI.getRenderer();
        let $wrap = jQuery('#af-planos-container').empty();
        if (!this.planos.length)
        {
            $wrap.html(UI.p('Nenhuma ação 5W2H cadastrada ainda. Clique em "+ Adicionar Ação" para incluir.', 'text-muted small mb-0'));
            return;
        }

        let html = '';
        this.planos.forEach(function(p, idx)
        {
            let body =
                UI.row(
                    UI.col(4, UI.div('mb-2', UI.element('label', { class: 'form-label fw-medium' }, 'O QUE? (Descrição da ação)') + UI.element('textarea', { class: 'form-control form-control-sm p-oque', rows: 2 }, SstApi.esc(p.o_que || '')))) +
                    UI.col(4, UI.div('mb-2', UI.element('label', { class: 'form-label fw-medium' }, 'POR QUÊ? (Objetivo da ação)') + UI.element('textarea', { class: 'form-control form-control-sm p-porque', rows: 2 }, SstApi.esc(p.por_que || '')))) +
                    UI.col(4, UI.div('mb-2', UI.element('label', { class: 'form-label fw-medium' }, 'COMO? (Como será implementada)') + UI.element('textarea', { class: 'form-control form-control-sm p-como', rows: 2 }, SstApi.esc(p.como || '')))),
                    'g-2'
                ) +
                UI.row(
                    UI.col(2, UI.div('mb-2', UI.element('label', { class: 'form-label fw-medium' }, 'QUANDO? (Prazo)') + UI.element('input', { type: 'date', class: 'form-control form-control-sm p-quando', value: p.quando || '' }))) +
                    UI.col(5, UI.div('mb-2', UI.element('label', { class: 'form-label fw-medium' }, 'ONDE? (Local)') + UI.element('input', { type: 'text', class: 'form-control form-control-sm p-onde', value: p.onde || '' }))) +
                    UI.col(5, UI.div('mb-2', UI.element('label', { class: 'form-label fw-medium' }, 'QUEM? (Responsável)') + UI.element('input', { type: 'text', class: 'form-control form-control-sm p-quem', value: p.quem || '' }))),
                    'g-2'
                ) +
                UI.hr('my-2') +
                UI.div('small fw-semibold text-muted mb-2', '12. Verificação de Implantação do Plano de Ação') +
                UI.row(
                    UI.col(3, r.nativeSelect('', 'Ação concluída?', [
                        { value: '', text: 'Pendente', selected: !p.acao_concluida },
                        { value: 'Sim', text: 'Sim', selected: p.acao_concluida === 'Sim' },
                        { value: 'Não', text: 'Não', selected: p.acao_concluida === 'Não' }
                    ], false, 'form-select-sm p-concluida')) +
                    UI.col(3, r.nativeSelect('', 'Ação foi eficaz?', [
                        { value: '', text: 'Pendente', selected: !p.acao_eficaz },
                        { value: 'Sim', text: 'Sim', selected: p.acao_eficaz === 'Sim' },
                        { value: 'Não', text: 'Não', selected: p.acao_eficaz === 'Não' }
                    ], false, 'form-select-sm p-eficaz')) +
                    UI.col(6, UI.div('mb-2', UI.element('label', { class: 'form-label fw-medium' }, 'QUEM VERIFICOU?') + UI.element('input', { type: 'text', class: 'form-control form-control-sm p-verificou', value: p.quem_verificou || '' }))),
                    'g-2'
                );

            html += UI.div(
                'border rounded p-3 mb-2 bg-light-subtle af-plano-card',
                UI.div(
                    'd-flex justify-content-between align-items-center mb-2',
                    UI.strong('Ação #' + (idx + 1), 'small text-primary') +
                    UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-rem-plano-acid no-print', { 'data-idx': idx, title: 'Remover ação' })
                ) + body
            );
        });
        $wrap.html(html);
    }

    renderParticipantes()
    {
        let $tbody = jQuery('#af-participantes-tbody').empty();
        if (!this.participantes.length)
        {
            $tbody.html(UI.tr(UI.td('Nenhum participante adicionado.', 'text-muted small text-center', { colspan: 3 })));
            return;
        }

        let rows = '';
        this.participantes.forEach(function(part, idx)
        {
            rows += UI.tr(
                UI.td(UI.element('input', { type: 'text', class: 'form-control form-control-sm part-nome', value: part.participante || '' })) +
                UI.td(UI.element('input', { type: 'date', class: 'form-control form-control-sm part-data', value: part.data_participacao || '' })) +
                UI.td(
                    UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-rem-participante', { 'data-idx': idx }),
                    'text-end no-print'
                ),
                'af-part-row'
            );
        });
        $tbody.html(rows);
    }

    renderAnexos()
    {
        let $grid = jQuery('#af-anexos-grid').empty();
        if (!this.anexos.length)
        {
            $grid.html(UI.col(12, UI.p('Nenhuma foto ou anexo enviado ainda.', 'text-muted small mb-0')));
            return;
        }

        let html = '';
        this.anexos.forEach(function(ax)
        {
            let fileUrl = SstApi.url(ax.arquivo_path);
            let isPdf = String(ax.arquivo_path || '').toLowerCase().endsWith('.pdf');
            let preview = isPdf
                ? UI.div('p-3 text-center bg-light rounded mb-2', UI.icon('bi-file-earmark-pdf fs-1 text-danger'))
                : UI.div('text-center mb-2', UI.img(fileUrl, ax.legenda || 'Foto do acidente', 'img-fluid rounded', { style: 'max-height: 180px; object-fit: cover;' }));

            let card = UI.div(
                'border rounded p-2 h-100 bg-white position-relative',
                preview +
                UI.div('small fw-medium text-truncate', SstApi.esc(ax.legenda || ax.nome_original || 'Arquivo')) +
                UI.div(
                    'd-flex justify-content-between align-items-center mt-2 no-print',
                    UI.href(UI.icon('bi-box-arrow-up-right', 'me-1') + 'Abrir', fileUrl, '_blank', 'btn btn-outline-secondary btn-sm') +
                    UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-rem-anexo', { 'data-id': ax.id, title: 'Remover anexo' })
                )
            );
            html += UI.col(3, card);
        });
        $grid.html(html);
    }

    async salvar(silencioso = false)
    {
        this.sincronizarListasDoDom();

        let payload = {
            base_id: Number(jQuery('#af-base-id').val() || 0),
            obra_id: Number(jQuery('#af-obra-id').val() || 0),
            criado_por: jQuery('#af-criado-por').val() || '',
            categoria_ocorrencia: jQuery('#af-categoria').val() || '',
            data_ocorrencia: String(jQuery('#af-data-ocorrencia').val() || '').replace('T', ' '),
            turno_ocorrencia: jQuery('#af-turno').val() || '',
            local_exato: jQuery('#af-local-exato').val() || '',
            nome_acidentado: jQuery('#af-nome-acidentado').val() || '',
            cargo: jQuery('#af-cargo').val() || '',
            idade: jQuery('#af-idade').val() || '',
            empresa: jQuery('#af-empresa').val() || '',
            tempo_empresa: jQuery('#af-tempo-empresa').val() || '',
            tempo_funcao: jQuery('#af-tempo-funcao').val() || '',
            horario_entrada: jQuery('#af-horario-entrada').val() || '',
            horario_saida: jQuery('#af-horario-saida').val() || '',
            hora_extra: jQuery('#af-hora-extra').val() || 'Não',
            total_horas_extras: jQuery('#af-total-horas-extras').val() || '',
            reincidente: jQuery('#af-reincidente').val() || 'Não',
            fase_obra: jQuery('#af-fase-obra').val() || '',
            tipo_acidente: jQuery('#af-tipo-acidente').val() || '',
            parte_corpo: jQuery('#af-parte-corpo').val() || '',
            tipo_lesao: jQuery('#af-tipo-lesao').val() || '',
            causa_acoes_empregado: jQuery('#af-causa-empregado').val() || '',
            causa_treinamento_procedimento: jQuery('#af-causa-treinamento').val() || '',
            causa_equipamento: jQuery('#af-causa-equipamento').val() || '',
            causa_condicoes_ambientais: jQuery('#af-causa-ambiente').val() || '',
            descricao_acidente: jQuery('#af-descricao').val() || '',
            recomendacoes: jQuery('#af-recomendacoes').val() || '',
            cat_aberta: jQuery('#af-cat-aberta').val() || 'Não',
            numero_cat: jQuery('#af-numero-cat').val() || '',
            cid: jQuery('#af-cid').val() || '',
            afastamento: jQuery('#af-afastamento').val() || 'Não',
            dias_perdidos: Number(jQuery('#af-dias-perdidos').val() || 0),
            dias_debitados: Number(jQuery('#af-dias-debitados').val() || 0),
            dias_transportados: Number(jQuery('#af-dias-transportados').val() || 0),
            investigador_nome: jQuery('#af-investigador-nome').val() || '',
            investigador_data: jQuery('#af-investigador-data').val() || '',
            lider_imediato_nome: jQuery('#af-lider-nome').val() || '',
            lider_imediato_data: jQuery('#af-lider-data').val() || '',
            responsavel_macro_nome: jQuery('#af-macro-nome').val() || '',
            responsavel_macro_data: jQuery('#af-macro-data').val() || '',
            representante_cipa_nome: jQuery('#af-cipa-nome').val() || '',
            representante_cipa_data: jQuery('#af-cipa-data').val() || '',
            testemunhas: this.testemunhas,
            planos_acao: this.planos,
            participantes: this.participantes
        };

        if (!payload.base_id || !payload.obra_id || !payload.categoria_ocorrencia || !payload.data_ocorrencia || !String(payload.nome_acidentado || '').trim())
        {
            SstApi.toast('Preencha os campos obrigatórios: Base, Obra, Categoria, Data da Ocorrência e Nome do Acidentado.', 'warning');
            return false;
        }

        try
        {
            if (this.acidenteId)
            {
                let res = await SstApi.put('acidentes/' + this.acidenteId, payload);
                if (!silencioso)
                {
                    SstApi.toast('Registro de acidente atualizado com sucesso!');
                    window.location.hash = '#/acidentes';
                }
                else if (res && res.data)
                {
                    this.preencherFormulario(res.data);
                }
                return true;
            }
            else
            {
                let res = await SstApi.post('acidentes', payload);
                if (res && res.data && res.data.id)
                {
                    this.acidenteId = Number(res.data.id);
                    if (!silencioso)
                    {
                        SstApi.toast('Acidente registrado com sucesso!');
                        window.location.hash = '#/acidentes';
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
