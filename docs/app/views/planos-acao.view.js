/**
 * PlanosAcaoView — Central consolidada de Planos de Ação de todas as vistorias.
 */
class PlanosAcaoView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.planos = [];
        this.obras = [];
        this.evidenciasModal = [];
        this.lembretesState = { regras: [], elegiveis: [], logs: [], smtp: {} };
        this.dtPlanos = null;
        this.renderShell();
        this.carregarFiltrosEPlanos();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Planos de Ação', '#/planos-acao');

        let btnLembretes = UI.button(
            'btn-abrir-lembretes-pa',
            UI.icon('bi-bell-fill', 'me-1') +
            'Automação de Lembretes' +
            UI.span('badge bg-warning text-dark ms-2 d-none', '0', { id: 'pa-lembretes-badge' }),
            'btn-outline-primary btn-sm'
        );
        let header = r.pageHeader('Central de Planos de Ação', '', btnLembretes);

        let toolbarLeft =
            r.nativeSelect('pa-filtro-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('pa-filtro-obra', '', [{ value: '', text: 'Obras' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('pa-filtro-status', '', [
                { value: '', text: 'Status' },
                { value: 'Aberta', text: 'Aberta' },
                { value: 'Em andamento', text: 'Em andamento' },
                { value: 'Aguardando validação', text: 'Aguardando validação' },
                { value: 'Concluída', text: 'Concluída' }
            ], false, 'form-select-sm w-auto') +
            r.nativeSelect('pa-filtro-atrasados', '', [
                { value: '', text: 'Prazos' },
                { value: '1', text: 'Somente atrasados' }
            ], false, 'form-select-sm w-auto');

        let resumoMultas = UI.div('row g-2 mb-3', '', { id: 'pa-multas-resumo' });

        let tabelaCard = r.card(
            '',
            r.tableToolbar(toolbarLeft, '') +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Obra / Base') +
                        UI.th('Assunto / Critério') +
                        UI.th('Empresa') +
                        UI.th('Responsável') +
                        UI.th('Prazo') +
                        UI.th('Multa NR-28 (Est.)') +
                        UI.th('Evidências') +
                        UI.th('Status') +
                        UI.th('Ações', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'pa-tbody' }),
                    'table table-hover align-middle w-100',
                    { id: 'dt-planos-acao' }
                )
            )
        );

        let evidenciaBox = UI.div(
            'mt-3 p-3 border rounded bg-light',
            UI.div('d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2',
                UI.div('',
                    UI.strong(UI.icon('bi-paperclip', 'me-1') + 'Evidências de Conclusão (Obrigatório ao Concluir)') +
                    UI.div('small text-muted', 'Anexe foto (câmera/arquivo) ou PDF comprovando a correção para encerrar o plano.')
                ) +
                UI.div('d-flex flex-wrap gap-2',
                    UI.element('label', { class: 'btn btn-outline-secondary btn-sm mb-0' },
                        UI.icon('bi-camera', 'me-1') + 'Câmera' +
                        UI.element('input', { type: 'file', accept: 'image/*', capture: 'environment', id: 'pa-evidencia-cam', class: 'd-none pa-evidencia-input' })
                    ) +
                    UI.element('label', { class: 'btn btn-outline-primary btn-sm mb-0' },
                        UI.icon('bi-file-earmark-arrow-up', 'me-1') + 'Foto / PDF' +
                        UI.element('input', { type: 'file', accept: 'image/*,.pdf', id: 'pa-evidencia-file', class: 'd-none pa-evidencia-input' })
                    )
                )
            ) +
            UI.div('d-flex flex-wrap gap-2 mt-2', '', { id: 'pa-edit-evidencias-list' })
        );

        let nrBox = UI.div(
            'mt-2 p-3 border rounded bg-white',
            UI.div('d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2',
                UI.strong(UI.icon('bi-shield-exclamation', 'me-1 text-danger') + 'Enquadramento e Estimativa de Multa NR-28 (MTE)') +
                UI.span('badge bg-danger-subtle text-danger fw-bold', '—', { id: 'pa-edit-multa-badge' })
            ) +
            UI.row(
                UI.col(3, r.nativeSelect('pa-edit-nr-tipo', 'Área NR-28', [
                    { value: 'S', text: 'S · Segurança' },
                    { value: 'M', text: 'M · Medicina' }
                ], false, 'form-select-sm')) +
                UI.col(3, r.nativeSelect('pa-edit-nr-grau', 'Grau (I1–I4)', [
                    { value: 'I1', text: 'I1 (Leve)' },
                    { value: 'I2', text: 'I2 (Moderado)' },
                    { value: 'I3', text: 'I3 (Alto)' },
                    { value: 'I4', text: 'I4 (Máximo)' }
                ], false, 'form-select-sm')) +
                UI.col(3, UI.input('number', 'pa-edit-nr-emp', false, 'Efetivo / Empregados', '10', false, 'form-control-sm', null, 1, null, 1)) +
                UI.col(3, UI.input('text', 'pa-edit-nr-norma', false, 'Norma / NR', '', false, 'form-control-sm'))
            )
        );

        let modalEditar = UI.modal(
            'modal-editar-pa',
            'Plano de Ação · Detalhes e Fechamento',
            UI.hidden('pa-edit-id', '') +
            UI.div('alert alert-secondary py-2 px-3 small mb-3', '', { id: 'pa-edit-contexto' }) +
            UI.input('text', 'pa-edit-assunto', true, 'Assunto', '') +
            UI.row(
                UI.col(4, UI.input('text', 'pa-edit-empresa', false, 'Empresa / Empreiteira', '')) +
                UI.col(4, UI.input('text', 'pa-edit-responsavel', false, 'Responsável', '')) +
                UI.col(4, r.nativeSelect('pa-edit-status', 'Status', [
                    { value: 'Aberta', text: 'Aberta' },
                    { value: 'Em andamento', text: 'Em andamento' },
                    { value: 'Aguardando validação', text: 'Aguardando validação' },
                    { value: 'Concluída', text: 'Concluída' }
                ]))
            ) +
            UI.textarea('Descrição do Achado', 'pa-edit-achado', 2, '') +
            UI.textarea('Ação Corretiva', 'pa-edit-acao', 2, '') +
            UI.row(
                UI.col(6, UI.input('date', 'pa-edit-prazo', false, 'Prazo', '')) +
                UI.col(6, UI.input('date', 'pa-edit-conclusao', false, 'Data de Conclusão', ''))
            ) +
            UI.textarea('Observações de Fechamento', 'pa-edit-obs', 2, '') +
            nrBox +
            evidenciaBox,
            UI.button('btn-fechar-pa', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-salvar-pa', 'Salvar Alterações', 'btn-primary') +
            UI.button('btn-concluir-pa', UI.icon('bi-check2-circle', 'me-1') + 'Fechar Plano de Ação', 'btn-success')
        );

        let modalCalculoMulta = UI.modal(
            'modal-calculo-multa',
            UI.icon('bi-calculator', 'me-2 text-danger') + 'Cálculo da Multa NR-28 (Anexo I · MTE)',
            UI.div('', '', { id: 'pa-calculo-multa-body' }),
            UI.button('btn-fechar-calc-multa', 'Fechar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-multa-abrir-edicao', UI.icon('bi-sliders', 'me-1') + 'Ajustar Enquadramento', 'btn-primary')
        );

        let navLembretes = UI.element(
            'ul',
            { class: 'nav nav-tabs mb-3', id: 'lemb-tabs' },
            UI.element('li', { class: 'nav-item' },
                UI.button('tab-btn-lemb-regras', UI.icon('bi-envelope-plus', 'me-1') + 'E-mails e Regras', 'nav-link active', { type: 'button', 'data-lemb-tab': 'regras' })
            ) +
            UI.element('li', { class: 'nav-item' },
                UI.button('tab-btn-lemb-disparos', UI.icon('bi-clock-history', 'me-1') + 'Prévia e Histórico' + UI.span('badge bg-secondary ms-1', '0', { id: 'lemb-tab-elegiveis-count' }), 'nav-link', { type: 'button', 'data-lemb-tab': 'disparos' })
            ) +
            UI.element('li', { class: 'nav-item' },
                UI.button('tab-btn-lemb-smtp', UI.icon('bi-hdd-network', 'me-1') + 'Servidor SMTP', 'nav-link', { type: 'button', 'data-lemb-tab': 'smtp' })
            )
        );

        let formRegraLemb = UI.div(
            'p-3 border rounded bg-light mb-3',
            UI.div('fw-semibold mb-2 text-dark', UI.icon('bi-plus-circle', 'me-1 text-primary') + 'Cadastrar Novo Lembrete Automático') +
            UI.row(
                UI.col(4, UI.input('text', 'lemb-regra-nome', false, 'Nome / Setor (Opcional)', '', false, 'form-control-sm', 'Ex.: Eng. Carlos / SST')) +
                UI.col(5, UI.input('text', 'lemb-regra-email', true, 'E-mail(s) Destinatário(s)', '', false, 'form-control-sm', 'Ex.: carlos@empresa.com.br, sst@empresa.com')) +
                UI.col(3, UI.input('number', 'lemb-regra-dias', true, 'Avisar a partir de (dias antes)', '5', false, 'form-control-sm', '', 0, 365, 1))
            ) +
            UI.row(
                UI.col(5, r.nativeSelect('lemb-regra-obra', 'Obra / Base', [{ value: '', text: 'Todas as Obras' }], false, 'form-select-sm')) +
                UI.col(4, UI.div('pt-4', UI.switch('lemb-regra-atrasados', true, 'Continuar avisando se vencer (atrasados)'))) +
                UI.col(3, UI.div('pt-3 text-end', UI.button('btn-salvar-regra-lemb', UI.icon('bi-plus-lg', 'me-1') + 'Cadastrar Regra', 'btn-primary btn-sm w-100')))
            ) +
            UI.small('Regra diária: quando faltarem X dias ou menos para o prazo de término de um Plano de Ação em aberto, o sistema dispara o lembrete para os e-mails cadastrados.', 'text-muted d-block mt-2')
        );

        let tabRegras = UI.div(
            'lemb-pane',
            formRegraLemb +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Destinatário / E-mail') +
                        UI.th('Obra') +
                        UI.th('Gatilho (Início dos Avisos)') +
                        UI.th('Status') +
                        UI.th('Ações', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'lemb-regras-tbody' }),
                    'table table-sm table-hover align-middle mb-0'
                )
            ),
            { id: 'lemb-pane-regras' }
        );

        let tabDisparos = UI.div(
            'lemb-pane d-none',
            UI.div('d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 p-2 border rounded bg-light',
                UI.div('small text-muted', '', { id: 'lemb-resumo-disparo' }) +
                UI.button('btn-executar-lembretes-agora', UI.icon('bi-send-check', 'me-1') + 'Executar Automação Agora', 'btn-success btn-sm')
            ) +
            UI.h6(UI.icon('bi-calendar-event', 'me-1 text-warning') + 'Planos dentro da janela de lembrete hoje', 'fw-bold mb-2') +
            UI.div('table-responsive mb-3',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Obra / Plano') +
                        UI.th('Prazo / Contagem') +
                        UI.th('E-mail Destino') +
                        UI.th('Regra') +
                        UI.th('Hoje', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'lemb-elegiveis-tbody' }),
                    'table table-sm table-bordered align-middle mb-0'
                )
            ) +
            UI.h6(UI.icon('bi-journal-check', 'me-1 text-primary') + 'Histórico de Lembretes Disparados / Simulados', 'fw-bold mb-2') +
            UI.div('card border-primary mb-3 d-none',
                UI.div('card-header bg-primary-subtle py-2 px-3 d-flex justify-content-between align-items-center',
                    UI.strong(UI.icon('bi-envelope-open', 'me-1') + 'Pré-visualização do Lembrete') +
                    UI.button('btn-fechar-preview-email', UI.icon('bi-x-lg'), 'btn-outline-secondary btn-sm')
                ) +
                UI.div('card-body p-3', '', { id: 'lemb-preview-email-body' }),
                { id: 'lemb-inline-preview' }
            ) +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Data / Hora') +
                        UI.th('Destinatário') +
                        UI.th('Assunto do E-mail') +
                        UI.th('Modo') +
                        UI.th('Detalhes', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'lemb-logs-tbody' }),
                    'table table-sm table-hover align-middle mb-0'
                )
            ),
            { id: 'lemb-pane-disparos' }
        );

        let tabSmtp = UI.div(
            'lemb-pane d-none',
            UI.div('alert alert-info py-2 px-3 small mb-3',
                UI.icon('bi-info-circle', 'me-1') +
                'Configure abaixo um servidor SMTP para envio real de e-mails no ambiente PHP local (ou agende via cron: php kore-api/kore.php lembretes). No modo Demonstração (GitHub Pages), os envios ficam registrados no histórico do navegador para simulação.'
            ) +
            UI.div('mb-2', UI.switch('lemb-smtp-ativo', false, 'Habilitar envio real de e-mails via servidor SMTP')) +
            UI.row(
                UI.col(6, UI.input('text', 'lemb-smtp-host', false, 'Servidor SMTP (Host)', '', false, 'form-control-sm', 'Ex.: smtp.gmail.com ou smtp.office365.com')) +
                UI.col(3, UI.input('number', 'lemb-smtp-port', false, 'Porta', '587', false, 'form-control-sm')) +
                UI.col(3, r.nativeSelect('lemb-smtp-seg', 'Segurança', [
                    { value: 'tls', text: 'STARTTLS (587)' },
                    { value: 'ssl', text: 'SSL/TLS (465)' },
                    { value: 'none', text: 'Sem criptografia' }
                ], false, 'form-select-sm'))
            ) +
            UI.row(
                UI.col(6, UI.input('text', 'lemb-smtp-user', false, 'Usuário SMTP', '', false, 'form-control-sm', 'Ex.: alertas@suaempresa.com.br')) +
                UI.col(6, UI.input('password', 'lemb-smtp-pass', false, 'Senha / Senha de App', '', false, 'form-control-sm', 'Deixe vazio para manter a senha atual'))
            ) +
            UI.row(
                UI.col(6, UI.input('email', 'lemb-smtp-from-email', false, 'E-mail Remetente', '', false, 'form-control-sm', 'Ex.: sst@suaempresa.com.br')) +
                UI.col(6, UI.input('text', 'lemb-smtp-from-name', false, 'Nome Remetente', 'LeanApp SST', false, 'form-control-sm'))
            ) +
            UI.row(
                UI.col(7, UI.input('email', 'lemb-smtp-teste-destino', false, 'E-mail para Teste SMTP (Opcional)', '', false, 'form-control-sm', 'Ex.: seuemail@empresa.com.br')) +
                UI.col(5, UI.div('pt-4 d-flex gap-2 justify-content-end',
                    UI.button('btn-testar-smtp-lemb', UI.icon('bi-send', 'me-1') + 'Testar SMTP', 'btn-outline-success btn-sm') +
                    UI.button('btn-salvar-smtp-lemb', UI.icon('bi-check2-circle', 'me-1') + 'Salvar SMTP', 'btn-primary btn-sm')
                ))
            ),
            { id: 'lemb-pane-smtp' }
        );

        let modalLembretes = UI.modal(
            'modal-lembretes-pa',
            UI.icon('bi-bell-fill', 'me-2 text-primary') + 'Automação de Lembretes por E-mail · Planos de Ação',
            navLembretes + tabRegras + tabDisparos + tabSmtp,
            UI.button('btn-fechar-modal-lemb', 'Fechar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' })
        );

        jQuery('.conteudo-interno').html(header + resumoMultas + tabelaCard + modalEditar + modalCalculoMulta + modalLembretes);
        jQuery('#modal-editar-pa .modal-dialog').addClass('modal-lg');
        jQuery('#modal-calculo-multa .modal-dialog').addClass('modal-lg');
        jQuery('#modal-lembretes-pa .modal-dialog').addClass('modal-xl');
        this.multaModalPlanoId = null;
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('.paView');

        jQuery(document).on(
            'change.paView',
            '#pa-filtro-base, #pa-filtro-obra, #pa-filtro-status, #pa-filtro-atrasados',
            function()
            {
                self.carregarPlanos();
            }
        );

        jQuery(document).on('click.paView', '.btn-editar-pa', function()
        {
            let id = Number(jQuery(this).data('id'));
            self.abrirModalPlano(id, false);
        });

        // Botão explícito "Fechar Plano de Ação" na coluna Ações
        jQuery(document).on('click.paView', '.btn-fechar-plano-acao', function()
        {
            let id = Number(jQuery(this).data('id'));
            self.abrirModalPlano(id, true);
        });

        // Abrir pop-up de memória de cálculo ao clicar no valor da multa
        jQuery(document).on('click.paView', '.btn-detalhe-multa', function(e)
        {
            e.stopPropagation();
            let id = Number(jQuery(this).data('id'));
            self.abrirModalCalculoMulta(id);
        });

        jQuery(document).on('click.paView', '#btn-multa-abrir-edicao', function()
        {
            let id = Number(self.multaModalPlanoId);
            UI.hideModal('modal-calculo-multa');
            if (id)
            {
                self.abrirModalPlano(id, false);
            }
        });

        // Abrir Plano de Ação diretamente na mesma janela ao clicar na linha da tabela
        jQuery(document).on('click.paView', '#pa-tbody tr', function(e)
        {
            if (jQuery(e.target).closest('a, button, .btn-detalhe-multa').length)
            {
                return;
            }
            let id = Number(jQuery(this).data('id'));
            if (id)
            {
                self.abrirModalPlano(id);
            }
        });

        // Upload de evidência (Foto ou PDF) no modal de Plano de Ação
        jQuery(document).on('change.paView', '.pa-evidencia-input', function()
        {
            let input = this;
            let file = input.files && input.files[0];
            let planoId = Number(jQuery('#pa-edit-id').val());
            if (!file || !planoId)
            {
                return;
            }

            let reader = new FileReader();
            reader.onload = async function(ev)
            {
                let res = await SstApi.post('planosacao/evidencia/' + planoId, {
                    arquivo_base64: ev.target.result,
                    nome_original: file.name,
                    legenda: file.name
                });
                self.evidenciasModal = res.evidencias || [];
                let paRef = self.planos.find(function(x) { return Number(x.id) === planoId; });
                if (paRef)
                {
                    paRef.evidencias = self.evidenciasModal;
                    paRef.qtd_evidencias = self.evidenciasModal.length;
                }
                jQuery(input).val('');
                self.renderEvidenciasModal();
                SstApi.toast('Evidência anexada ao Plano de Ação!');
            };
            reader.readAsDataURL(file);
        });

        // Remover evidência do Plano de Ação
        jQuery(document).on('click.paView', '.btn-rem-ev-pa', async function()
        {
            let evId = Number(jQuery(this).data('ev-id'));
            let planoId = Number(jQuery('#pa-edit-id').val());
            let res = await SstApi.del('planosacao/evidencia/' + evId);
            self.evidenciasModal = res.evidencias || [];
            let paRef = self.planos.find(function(x) { return Number(x.id) === planoId; });
            if (paRef)
            {
                paRef.evidencias = self.evidenciasModal;
                paRef.qtd_evidencias = self.evidenciasModal.length;
            }
            if (self.evidenciasModal.length === 0 && jQuery('#pa-edit-status').val() === 'Concluída')
            {
                jQuery('#pa-edit-status').val('Em andamento');
            }
            self.renderEvidenciasModal();
            SstApi.toast('Evidência removida.');
        });

        jQuery(document).on('click.paView', '#btn-salvar-pa', async function()
        {
            await self.salvarModalPlano(jQuery('#pa-edit-status').val());
        });

        jQuery(document).on('click.paView', '#btn-concluir-pa', async function()
        {
            jQuery('#pa-edit-status').val('Concluída');
            if (!jQuery('#pa-edit-conclusao').val())
            {
                jQuery('#pa-edit-conclusao').val(SstApi.todayIso());
            }
            await self.salvarModalPlano('Concluída');
        });

        // === Automação de Lembretes por E-mail ===
        jQuery(document).on('click.paView', '#btn-abrir-lembretes-pa', async function()
        {
            await self.carregarDadosLembretes();
            self.ativarAbaLembretes('regras');
            UI.showModal('modal-lembretes-pa');
        });

        jQuery(document).on('click.paView', '#lemb-tabs .nav-link', function()
        {
            let tab = jQuery(this).data('lemb-tab');
            self.ativarAbaLembretes(tab);
        });

        jQuery(document).on('click.paView', '#btn-salvar-regra-lemb', async function()
        {
            let email = (jQuery('#lemb-regra-email').val() || '').trim();
            let dias = Number(jQuery('#lemb-regra-dias').val());
            if (!email)
            {
                SstApi.toast('Informe pelo menos um e-mail destinatário.', 'warning');
                return;
            }
            if (Number.isNaN(dias) || dias < 0)
            {
                SstApi.toast('Informe a partir de quantos dias antes do prazo o lembrete deve iniciar.', 'warning');
                return;
            }

            let res = await SstApi.post('planosacao/lembrete', {
                nome_destinatario: (jQuery('#lemb-regra-nome').val() || '').trim(),
                email: email,
                dias_antecedencia: Math.floor(dias),
                obra_id: jQuery('#lemb-regra-obra').val() || null,
                incluir_atrasados: jQuery('#lemb-regra-atrasados').is(':checked') ? 1 : 0
            });
            jQuery('#lemb-regra-nome').val('');
            jQuery('#lemb-regra-email').val('');
            await self.carregarDadosLembretes();
            self.renderTabelaPlanos();
            let qtdEl = (res && Array.isArray(res.elegiveis)) ? res.elegiveis.length : 0;
            SstApi.toast((res && res.message ? res.message : 'Regra salva!') + ' (' + qtdEl + ' plano(s) na janela hoje)');
        });

        jQuery(document).on('click.paView', '.btn-toggle-lemb-regra', async function()
        {
            let id = Number(jQuery(this).data('id'));
            let ativoAtual = Number(jQuery(this).data('ativo')) === 1;
            await SstApi.put('planosacao/lembrete/' + id, { ativo: ativoAtual ? 0 : 1 });
            await self.carregarDadosLembretes();
            self.renderTabelaPlanos();
            SstApi.toast(ativoAtual ? 'Regra pausada.' : 'Regra reativada!');
        });

        jQuery(document).on('click.paView', '.btn-testar-lemb-regra', async function()
        {
            let id = Number(jQuery(this).data('id'));
            let res = await SstApi.post('planosacao/processarlembretes', { forcar_teste: true, regra_id: id });
            await self.carregarDadosLembretes();
            self.ativarAbaLembretes('disparos');
            let msg = (res && res.enviados_smtp > 0)
                ? ('E-mail de teste enviado via SMTP (' + res.enviados_smtp + ')!')
                : 'Lembrete de teste registrado na aba Prévia e Histórico!';
            SstApi.toast(msg);
        });

        jQuery(document).on('click.paView', '.btn-del-lemb-regra', function()
        {
            let id = Number(jQuery(this).data('id'));
            let email = String(jQuery(this).data('email') || '');
            SstApi.confirm(
                'Remover Regra de Lembrete',
                'Deseja excluir o lembrete automático para "' + email + '"?',
                async function()
                {
                    await SstApi.del('planosacao/lembrete/' + id);
                    await self.carregarDadosLembretes();
                    self.renderTabelaPlanos();
                    SstApi.toast('Regra removida.');
                }
            );
        });

        jQuery(document).on('click.paView', '#btn-executar-lembretes-agora', async function()
        {
            let res = await SstApi.post('planosacao/processarlembretes', { forcar_teste: false });
            await self.carregarDadosLembretes();
            let totalNovos = Number(res.enviados_smtp || 0) + Number(res.simulados || 0);
            if (totalNovos > 0)
            {
                SstApi.toast('Automação executada: ' + totalNovos + ' lembrete(s) processado(s)!');
            }
            else if (Number(res.pulados_duplicidade || 0) > 0)
            {
                SstApi.toast('Todos os planos elegíveis já foram notificados hoje.', 'info');
            }
            else
            {
                SstApi.toast('Nenhum plano em aberto dentro da janela configurada hoje.', 'info');
            }
        });

        jQuery(document).on('click.paView', '.btn-ver-log-email', function()
        {
            let id = Number(jQuery(this).data('id'));
            let log = (self.lembretesState.logs || []).find(function(x) { return Number(x.id) === id; });
            if (!log)
            {
                return;
            }
            let corpoHtml = UI.div('mb-2', UI.strong('Para: ') + SstApi.esc(log.email_destino)) +
                UI.div('mb-2', UI.strong('Assunto: ') + SstApi.esc(log.assunto_email)) +
                UI.div('p-3 border rounded bg-light font-monospace small', SstApi.esc(log.corpo_resumo || '').replace(/\n/g, UI.br())) +
                (log.erro_detalhe ? UI.div('alert alert-danger py-2 px-3 small mt-2 mb-0', SstApi.esc(log.erro_detalhe)) : '');
            jQuery('#lemb-preview-email-body').html(corpoHtml);
            jQuery('#lemb-inline-preview').removeClass('d-none');
        });

        jQuery(document).on('click.paView', '#btn-fechar-preview-email', function()
        {
            jQuery('#lemb-inline-preview').addClass('d-none');
        });

        jQuery(document).on('click.paView', '#btn-salvar-smtp-lemb', async function()
        {
            let payload = {
                ativo: jQuery('#lemb-smtp-ativo').is(':checked') ? 1 : 0,
                smtp_host: (jQuery('#lemb-smtp-host').val() || '').trim(),
                smtp_port: Number(jQuery('#lemb-smtp-port').val() || 587),
                smtp_seguranca: jQuery('#lemb-smtp-seg').val() || 'tls',
                smtp_usuario: (jQuery('#lemb-smtp-user').val() || '').trim(),
                smtp_senha: jQuery('#lemb-smtp-pass').val() || '',
                remetente_email: (jQuery('#lemb-smtp-from-email').val() || '').trim(),
                remetente_nome: (jQuery('#lemb-smtp-from-name').val() || 'LeanApp SST').trim()
            };
            let res = await SstApi.post('planosacao/smtpconfig', payload);
            jQuery('#lemb-smtp-pass').val('');
            await self.carregarDadosLembretes();
            SstApi.toast((res && res.message) ? res.message : 'Configuração SMTP salva!');
        });

        jQuery(document).on('click.paView', '#btn-testar-smtp-lemb', async function()
        {
            let destino = (jQuery('#lemb-smtp-teste-destino').val() || jQuery('#lemb-smtp-from-email').val() || '').trim();
            if (!destino)
            {
                SstApi.toast('Informe um e-mail para teste SMTP.', 'warning');
                return;
            }
            let res = await SstApi.post('planosacao/testarsmtp', { email_teste: destino });
            SstApi.toast((res && res.message) ? res.message : 'Teste SMTP enviado!');
        });
    }

    ativarAbaLembretes(tab)
    {
        jQuery('#lemb-tabs .nav-link').removeClass('active');
        jQuery('#lemb-tabs .nav-link[data-lemb-tab="' + tab + '"]').addClass('active');
        jQuery('.lemb-pane').addClass('d-none');
        jQuery('#lemb-pane-' + tab).removeClass('d-none');
    }

    async carregarDadosLembretes()
    {
        try
        {
            let data = await SstApi.get('planosacao/lembretes');
            this.lembretesState = {
                regras: (data && Array.isArray(data.regras)) ? data.regras : [],
                elegiveis: (data && Array.isArray(data.elegiveis)) ? data.elegiveis : [],
                logs: (data && Array.isArray(data.logs)) ? data.logs : [],
                smtp: (data && data.smtp) ? data.smtp : {}
            };
            this.renderModalLembretes();
        }
        catch (e)
        {
            console.warn('Falha ao carregar lembretes:', e);
        }
    }

    renderModalLembretes()
    {
        let r = UI.getRenderer();
        let st = this.lembretesState;
        let regrasAtivas = st.regras.filter(function(x) { return Number(x.ativo) === 1; }).length;
        let $badgeTop = jQuery('#pa-lembretes-badge');
        if (regrasAtivas > 0 || st.elegiveis.length > 0)
        {
            $badgeTop.text(st.elegiveis.length > 0 ? (st.elegiveis.length + ' alerta(s)') : (regrasAtivas + ' regra(s)')).removeClass('d-none');
        }
        else
        {
            $badgeTop.addClass('d-none');
        }
        jQuery('#lemb-tab-elegiveis-count').text(String(st.elegiveis.length));

        let regrasHtml = st.regras.length
            ? st.regras.map(function(rg)
            {
                let ativo = Number(rg.ativo) === 1;
                let obraTxt = rg.obra_id ? ((rg.base_codigo ? rg.base_codigo + ' · ' : '') + (rg.obra_nome || ('Obra #' + rg.obra_id))) : 'Todas as Obras';
                let gatilhoTxt = Number(rg.dias_antecedencia) === 0
                    ? 'No dia do vencimento'
                    : ('A partir de ' + rg.dias_antecedencia + ' dia(s) antes');
                let incAtr = Number(rg.incluir_atrasados ?? 1) === 1 ? r.statusBadge('+ Atrasados', 'danger', 'ms-1') : '';
                let statusBadge = ativo ? r.statusBadge('Ativa', 'success') : r.statusBadge('Pausada', 'secondary');

                let acoes = r.tableActions(
                    UI.button('', UI.icon('bi-send', 'me-1') + 'Testar', 'btn-outline-primary btn-sm btn-testar-lemb-regra', { 'data-id': rg.id, title: 'Disparar lembrete de teste' }) +
                    UI.button('', UI.icon(ativo ? 'bi-pause-circle' : 'bi-play-circle'), 'btn-outline-secondary btn-sm btn-toggle-lemb-regra', { 'data-id': rg.id, 'data-ativo': ativo ? '1' : '0', title: ativo ? 'Pausar regra' : 'Reativar regra' }) +
                    UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-del-lemb-regra', { 'data-id': rg.id, 'data-email': rg.email, title: 'Excluir regra' })
                );

                return UI.tr(
                    UI.td((rg.nome_destinatario ? (UI.strong(SstApi.esc(rg.nome_destinatario)) + UI.br()) : '') + UI.span('small text-primary', SstApi.esc(rg.email))) +
                    UI.td(SstApi.esc(obraTxt)) +
                    UI.td(r.statusBadge(gatilhoTxt, 'info') + incAtr) +
                    UI.td(statusBadge) +
                    UI.td(acoes, 'text-end')
                );
            }).join('')
            : UI.tr(UI.td('Nenhuma regra cadastrada ainda. Adicione um e-mail e escolha quantos dias antes do prazo os lembretes devem começar.', 'text-center text-muted py-3', { colspan: '5' }));
        jQuery('#lemb-regras-tbody').html(regrasHtml);

        let pendentesHoje = st.elegiveis.filter(function(x) { return !x.ja_enviado_hoje; }).length;
        jQuery('#lemb-resumo-disparo').html(
            UI.strong(String(st.elegiveis.length) + ' alerta(s) na janela hoje') +
            ' (' + pendentesHoje + ' pendente(s) de envio) · Fuso horário ' + UI.code('America/Sao_Paulo')
        );

        let elHtml = st.elegiveis.length
            ? st.elegiveis.map(function(item)
            {
                let pl = item.plano || {};
                let rg = item.regra || {};
                let dr = Number(item.dias_restantes || 0);
                let contBadge = dr < 0
                    ? r.statusBadge('Atrasado há ' + Math.abs(dr) + 'd', 'danger')
                    : (dr === 0 ? r.statusBadge('Vence hoje', 'warning') : r.statusBadge('Falta(m) ' + dr + 'd', 'info'));
                let enviadoBadge = item.ja_enviado_hoje
                    ? r.statusBadge('Notificado hoje', 'success')
                    : r.statusBadge('Aguardando envio', 'warning');

                return UI.tr(
                    UI.td(UI.strong(SstApi.esc(pl.obra_nome || 'Obra')) + UI.br() + UI.small(SstApi.esc(pl.assunto || '—'), 'text-muted')) +
                    UI.td(SstApi.formatDate(pl.prazo) + UI.br() + contBadge) +
                    UI.td(SstApi.esc(rg.email || '—')) +
                    UI.td('≤ ' + Number(rg.dias_antecedencia || 0) + 'd antes') +
                    UI.td(enviadoBadge, 'text-end')
                );
            }).join('')
            : UI.tr(UI.td('Nenhum plano em aberto dentro da janela das regras ativas para a data de hoje.', 'text-center text-muted py-3', { colspan: '5' }));
        jQuery('#lemb-elegiveis-tbody').html(elHtml);

        let logsHtml = st.logs.length
            ? st.logs.map(function(lg)
            {
                let modoBadge = lg.modo_envio === 'smtp'
                    ? r.statusBadge('Enviado SMTP', 'success')
                    : (lg.modo_envio === 'erro' ? r.statusBadge('Erro SMTP', 'danger') : r.statusBadge('Simulado / Log', 'info'));
                return UI.tr(
                    UI.td(SstApi.esc(lg.created_at || lg.data_referencia || '—'), 'text-nowrap small') +
                    UI.td(SstApi.esc(lg.email_destino || '—')) +
                    UI.td(SstApi.esc(lg.assunto_email || '—'), 'small') +
                    UI.td(modoBadge) +
                    UI.td(UI.button('', UI.icon('bi-eye'), 'btn-outline-secondary btn-sm btn-ver-log-email', { 'data-id': lg.id, title: 'Ver mensagem do lembrete' }), 'text-end')
                );
            }).join('')
            : UI.tr(UI.td('Nenhum lembrete disparado ainda.', 'text-center text-muted py-3', { colspan: '5' }));
        jQuery('#lemb-logs-tbody').html(logsHtml);

        let smtp = st.smtp || {};
        jQuery('#lemb-smtp-ativo').prop('checked', Number(smtp.ativo) === 1);
        jQuery('#lemb-smtp-host').val(smtp.smtp_host || '');
        jQuery('#lemb-smtp-port').val(smtp.smtp_port || 587);
        jQuery('#lemb-smtp-seg').val(smtp.smtp_seguranca || 'tls');
        jQuery('#lemb-smtp-user').val(smtp.smtp_usuario || '');
        jQuery('#lemb-smtp-from-email').val(smtp.remetente_email || '');
        jQuery('#lemb-smtp-from-name').val(smtp.remetente_nome || 'LeanApp SST');
    }

    calcularDiasAtePrazo(prazoIso)
    {
        if (!prazoIso)
        {
            return null;
        }
        let hojePts = String(SstApi.todayIso()).substring(0, 10).split('-').map(Number);
        let prazoPts = String(prazoIso).substring(0, 10).split('-').map(Number);
        if (hojePts.length !== 3 || prazoPts.length !== 3 || !prazoPts[0])
        {
            return null;
        }
        let dHoje = Math.floor(Date.UTC(hojePts[0], hojePts[1] - 1, hojePts[2]) / 86400000);
        let dPrazo = Math.floor(Date.UTC(prazoPts[0], prazoPts[1] - 1, prazoPts[2]) / 86400000);
        return dPrazo - dHoje;
    }

    async salvarModalPlano(statusSel)
    {
        let id = jQuery('#pa-edit-id').val();
        if (statusSel === 'Concluída' && (!this.evidenciasModal || this.evidenciasModal.length === 0))
        {
            SstApi.toast('Anexe pelo menos 1 evidência (foto ou PDF) antes de fechar este Plano de Ação.', 'warning');
            return;
        }

        await SstApi.put('planosacao/' + id, {
            assunto: jQuery('#pa-edit-assunto').val(),
            empresa: jQuery('#pa-edit-empresa').val(),
            responsavel: jQuery('#pa-edit-responsavel').val(),
            status: statusSel,
            descricao_achado: jQuery('#pa-edit-achado').val(),
            acao_corretiva: jQuery('#pa-edit-acao').val(),
            prazo: jQuery('#pa-edit-prazo').val(),
            data_conclusao: jQuery('#pa-edit-conclusao').val(),
            observacoes_fechamento: jQuery('#pa-edit-obs').val(),
            nr28: {
                tipo_sm: jQuery('#pa-edit-nr-tipo').val(),
                grau_i: jQuery('#pa-edit-nr-grau').val(),
                total_empregados: jQuery('#pa-edit-nr-emp').val(),
                norma: jQuery('#pa-edit-nr-norma').val()
            }
        });
        UI.hideModal('modal-editar-pa');
        SstApi.toast(statusSel === 'Concluída' ? 'Plano de ação fechado com sucesso!' : 'Plano de ação atualizado!');
        this.carregarPlanos();
    }

    async abrirModalPlano(id, modoFechar = false)
    {
        let pa = await SstApi.get('planosacao/' + id) || this.planos.find(function(x) { return Number(x.id) === id; });
        if (!pa)
        {
            return;
        }
        jQuery('#pa-edit-id').val(pa.id);
        jQuery('#pa-edit-contexto').html(
            UI.strong(SstApi.esc((pa.base_codigo || '—') + ' · ' + (pa.obra_nome || '—'))) +
            ' — ' + SstApi.esc(pa.tipo_nome || 'Auditoria') +
            ' (' + SstApi.formatDate(pa.data_vistoria) + ')' +
            (pa.item_codigo_snapshot ? (UI.br() + 'Critério: ' + UI.code(SstApi.esc(pa.item_codigo_snapshot), 'me-1') + SstApi.esc(pa.item_descricao_snapshot || '')) : '')
        );
        jQuery('#pa-edit-assunto').val(pa.assunto || pa.item_descricao_snapshot || '');
        jQuery('#pa-edit-empresa').val(pa.empresa || pa.obra_empresa || '');
        jQuery('#pa-edit-responsavel').val(pa.responsavel || '');
        jQuery('#pa-edit-status').val(modoFechar ? 'Concluída' : (pa.status || 'Aberta'));
        jQuery('#pa-edit-achado').val(pa.descricao_achado || '');
        jQuery('#pa-edit-acao').val(pa.acao_corretiva || '');
        jQuery('#pa-edit-prazo').val(pa.prazo || '');
        jQuery('#pa-edit-conclusao').val((modoFechar && !pa.data_conclusao) ? SstApi.todayIso() : (pa.data_conclusao || ''));
        jQuery('#pa-edit-obs').val(pa.observacoes_fechamento || '');
        let multa = pa.multa_nr28 || {};
        jQuery('#pa-edit-nr-tipo').val(multa.tipo_sm || pa.tipo_sm || 'S');
        jQuery('#pa-edit-nr-grau').val(multa.grau_i || pa.grau_i || 'I2');
        jQuery('#pa-edit-nr-emp').val(multa.total_empregados || pa.total_empregados || 10);
        jQuery('#pa-edit-nr-norma').val(pa.norma || pa.norma_referencia || '');
        jQuery('#pa-edit-multa-badge').text(
            multa.media_reais !== undefined
                ? (this.formatarMoeda(multa.min_reais) + ' a ' + this.formatarMoeda(multa.max_reais) + ' (Média: ' + this.formatarMoeda(multa.media_reais) + ')')
                : 'Calculada ao salvar'
        );
        jQuery('#modal-editar-pa .modal-title').text(modoFechar ? 'Fechar Plano de Ação' : 'Plano de Ação · Detalhes e Fechamento');
        this.evidenciasModal = Array.isArray(pa.evidencias) ? pa.evidencias : [];
        this.renderEvidenciasModal();
        UI.showModal('modal-editar-pa');
    }

    renderEvidenciasModal()
    {
        if (!this.evidenciasModal || this.evidenciasModal.length === 0)
        {
            jQuery('#pa-edit-evidencias-list').html(
                UI.span('small text-danger fw-semibold', UI.icon('bi-exclamation-circle', 'me-1') + 'Nenhuma evidência anexada ainda.')
            );
            return;
        }

        let html = this.evidenciasModal.map(function(ev)
        {
            let fileUrl = SstApi.url(ev.arquivo_path);
            let pathLower = String(ev.arquivo_path || '').toLowerCase();
            let isPdf = pathLower.endsWith('.pdf') || pathLower.startsWith('data:application/pdf');
            let midiaHtml = isPdf
                ? UI.href(
                    UI.icon('bi-file-earmark-pdf-fill', 'text-danger me-1') +
                    UI.span('small fw-semibold', SstApi.esc(ev.nome_original || ev.legenda || 'Evidência PDF')),
                    fileUrl,
                    '_blank',
                    'sst-pdf-chip'
                )
                : UI.href(
                    UI.img(fileUrl, ev.legenda || 'Evidência', 'sst-foto-thumb'),
                    fileUrl,
                    '_blank',
                    'd-inline-block'
                );

            return UI.div(
                'position-relative d-inline-block',
                midiaHtml +
                UI.button('', UI.icon('bi-x'), 'btn-danger btn-sm position-absolute top-0 end-0 p-0 px-1 btn-rem-ev-pa', {
                    'data-ev-id': ev.id,
                    title: 'Remover evidência'
                })
            );
        }).join('');

        jQuery('#pa-edit-evidencias-list').html(html);
    }

    async carregarFiltrosEPlanos()
    {
        let [bases, obras] = await Promise.all([
            SstApi.get('bases'),
            SstApi.get('obras')
        ]);
        this.obras = obras || [];

        let $b = jQuery('#pa-filtro-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
        (bases || []).forEach(function(x)
        {
            $b.append(jQuery('<option>', { value: x.id, text: x.codigo }));
        });

        let $o = jQuery('#pa-filtro-obra').empty().append(jQuery('<option>', { value: '', text: 'Obras' }));
        let $oLemb = jQuery('#lemb-regra-obra').empty().append(jQuery('<option>', { value: '', text: 'Todas as Obras' }));
        this.obras.forEach(function(x)
        {
            $o.append(jQuery('<option>', { value: x.id, text: x.nome }));
            $oLemb.append(jQuery('<option>', { value: x.id, text: x.nome }));
        });

        await this.carregarDadosLembretes();

        // Executa checagem automática diária em segundo plano sem repetir no mesmo dia
        let hoje = SstApi.todayIso();
        let autoKey = 'leanapp_lemb_auto_' + hoje;
        if (!sessionStorage.getItem(autoKey) && this.lembretesState.regras.some(function(x) { return Number(x.ativo) === 1; }))
        {
            sessionStorage.setItem(autoKey, '1');
            SstApi.post('planosacao/processarlembretes', { forcar_teste: false })
                .then(() => this.carregarDadosLembretes())
                .catch(function() {});
        }

        await this.carregarPlanos();
    }

    async carregarPlanos()
    {
        let params = {
            base_id: jQuery('#pa-filtro-base').val() || '',
            obra_id: jQuery('#pa-filtro-obra').val() || '',
            status: jQuery('#pa-filtro-status').val() || '',
            atrasados: jQuery('#pa-filtro-atrasados').val() || ''
        };

        this.planos = await SstApi.get('planosacao', params) || [];
        this.renderTabelaPlanos();
    }

    renderTabelaPlanos()
    {
        let r = UI.getRenderer();
        if (this.dtPlanos)
        {
            this.dtPlanos.destroy();
            this.dtPlanos = null;
        }

        let self = this;
        let hoje = SstApi.todayIso();
        let regrasAtivas = (this.lembretesState && Array.isArray(this.lembretesState.regras))
            ? this.lembretesState.regras.filter(function(x) { return Number(x.ativo) === 1; })
            : [];
        let somaAberta = 0;
        let somaEvitada = 0;

        let rowsHtml = this.planos.map(function(p)
        {
            let tone = 'warning';
            if (p.status === 'Concluída')
            {
                tone = 'success';
            }
            else if (p.prazo && p.prazo < hoje)
            {
                tone = 'danger';
            }
            else if (p.status === 'Aguardando validação')
            {
                tone = 'info';
            }

            let multa = p.multa_nr28 || {};
            let valMulta = Number(multa.media_reais || 0);
            if (p.status === 'Concluída')
            {
                somaEvitada += valMulta;
            }
            else
            {
                somaAberta += valMulta;
            }

            let multaSub = (multa.tipo_sm || 'S') + ' · ' + (multa.grau_i || 'I2') + ' · ' + (multa.faixa_empregados || '1 a 10') + ' emp.' + (multa.reincidente ? ' · Teto' : '');
            let multaHtml = UI.button(
                '',
                UI.div(
                    p.status === 'Concluída' ? 'text-success fw-bold text-nowrap' : 'text-danger fw-bold text-nowrap',
                    UI.icon('bi-calculator', 'me-1 small') +
                    UI.span('text-decoration-underline', self.formatarMoeda(valMulta))
                ) + UI.small(SstApi.esc(multaSub), 'text-muted d-block text-nowrap'),
                'btn-link text-start p-0 text-decoration-none btn-detalhe-multa',
                { 'data-id': p.id, title: 'Clique para ver a memória de cálculo da multa NR-28' }
            );

            let diasRest = self.calcularDiasAtePrazo(p.prazo);
            let temLembreteAtivo = p.status !== 'Concluída' && diasRest !== null && regrasAtivas.some(function(rg)
            {
                if (rg.obra_id && Number(rg.obra_id) !== Number(p.obra_id)) return false;
                let dAnt = Math.max(0, Number(rg.dias_antecedencia || 0));
                let incAtr = Number(rg.incluir_atrasados ?? 1) === 1;
                return (diasRest >= 0 && diasRest <= dAnt) || (incAtr && diasRest < 0);
            });
            let prazoInfo = '';
            if (p.status !== 'Concluída' && diasRest !== null)
            {
                let sino = temLembreteAtivo ? UI.icon('bi-bell-fill', 'text-warning ms-1') : '';
                if (diasRest < 0)
                {
                    prazoInfo = UI.br() + UI.small('Atrasado ' + Math.abs(diasRest) + 'd', 'text-danger fw-semibold') + sino;
                }
                else if (diasRest === 0)
                {
                    prazoInfo = UI.br() + UI.small('Vence hoje', 'text-warning fw-semibold') + sino;
                }
                else
                {
                    prazoInfo = UI.br() + UI.small('Falta(m) ' + diasRest + 'd', temLembreteAtivo ? 'text-primary fw-semibold' : 'text-muted') + sino;
                }
            }

            let qtdEv = Number(p.qtd_evidencias || (Array.isArray(p.evidencias) ? p.evidencias.length : 0));
            let evBadge = qtdEv > 0
                ? r.statusBadge(qtdEv + ' anexo(s)', 'success')
                : r.statusBadge('Sem evidência', 'secondary');

            let btnFechar = p.status !== 'Concluída'
                ? UI.button('', UI.icon('bi-check2-circle', 'me-1') + 'Fechar Plano de Ação', 'btn-success btn-sm btn-fechar-plano-acao text-nowrap', { 'data-id': p.id, title: 'Fechar Plano de Ação' })
                : '';

            let acoes = r.tableActions(
                btnFechar +
                UI.button('', UI.icon('bi-pencil-square'), 'btn-outline-primary btn-sm btn-editar-pa', { 'data-id': p.id, title: 'Abrir Plano nesta janela' }) +
                UI.href(UI.icon('bi-clipboard-check'), '#/vistoria-form/' + p.vistoria_id, '_self', 'btn btn-outline-secondary btn-sm', {}, { title: 'Ir para Auditoria de origem' })
            );

            return UI.tr(
                UI.td(UI.strong(SstApi.esc(p.obra_nome || '—')) + UI.br() + UI.small(SstApi.esc(p.base_codigo || ''), 'text-muted')) +
                UI.td(UI.strong(SstApi.esc(p.assunto || p.item_descricao_snapshot || '—')) + UI.br() + UI.small(SstApi.esc(p.acao_corretiva || 'Sem ação definida'), 'text-muted')) +
                UI.td(SstApi.esc(p.empresa_exibicao || p.empresa || p.obra_empresa || '—')) +
                UI.td(SstApi.esc(p.responsavel || '—')) +
                UI.td(SstApi.formatDate(p.prazo) + prazoInfo) +
                UI.td(multaHtml) +
                UI.td(evBadge) +
                UI.td(r.statusBadge(SstApi.esc(p.status || 'Aberta'), tone)) +
                UI.td(acoes, 'text-end'),
                'cursor-pointer',
                { 'data-id': p.id }
            );
        }).join('');

        jQuery('#pa-multas-resumo').html(
            UI.col(4, r.kpiCard({
                label: 'Exposição a Multas (Planos Abertos)',
                value: this.formatarMoeda(somaAberta),
                subtitle: 'Estimativa NR-28 (MTE)',
                icon: 'bi-cash-coin',
                tone: somaAberta > 0 ? 'danger' : 'primary'
            })) +
            UI.col(4, r.kpiCard({
                label: 'Multas Evitadas (Planos Concluídos)',
                value: this.formatarMoeda(somaEvitada),
                subtitle: 'Regularizados com evidência',
                icon: 'bi-shield-check',
                tone: 'primary'
            })) +
            UI.col(4, r.kpiCard({
                label: 'Passivo Total Mapeado NR-28',
                value: this.formatarMoeda(somaAberta + somaEvitada),
                subtitle: this.planos.length + ' plano(s) no filtro atual',
                icon: 'bi-calculator',
                tone: 'navy'
            }))
        );

        jQuery('#pa-tbody').html(rowsHtml);
        if (typeof DataTable !== 'undefined')
        {
            this.dtPlanos = new DataTable('#dt-planos-acao', {
                pageLength: 10,
                language: { url: 'https://cdn.datatables.net/plug-ins/2.1.8/i18n/pt-BR.json' }
            });
        }
    }

    abrirModalCalculoMulta(id)
    {
        let p = this.planos.find(function(x) { return Number(x.id) === Number(id); });
        if (!p)
        {
            return;
        }

        this.multaModalPlanoId = Number(p.id);
        let r = UI.getRenderer();
        let m = p.multa_nr28 || {};
        let tipoDesc = m.tipo_sm === 'M' ? 'M — Medicina do Trabalho' : 'S — Segurança do Trabalho';
        let grauMap = { I1: 'I1 (Leve)', I2: 'I2 (Moderado)', I3: 'I3 (Alto)', I4: 'I4 (Máximo)' };
        let grauDesc = grauMap[m.grau_i] || (m.grau_i || 'I2');
        let ufirMin = Number(m.ufir_min || 0);
        let ufirMax = Number(m.ufir_max || 0);
        let ufirMedia = (ufirMin + ufirMax) / 2;
        let ufirUnit = 1.0641;
        let fonteTexto = m.fonte === 'enquadramento'
            ? 'Enquadramento NR-28 informado manualmente'
            : 'Estimativa automática pela norma/critério e efetivo da obra';

        let statusPill = p.status === 'Concluída'
            ? r.statusBadge('Multa Evitada · Plano Concluído', 'success')
            : r.statusBadge('Exposição em Aberto', 'danger');

        let resumoTopo = UI.div(
            'alert alert-light border py-2 px-3 mb-3',
            UI.div('d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1',
                UI.strong(SstApi.esc((p.base_codigo || '—') + ' · ' + (p.obra_nome || '—'))) +
                statusPill
            ) +
            UI.div('small text-dark fw-semibold', SstApi.esc(p.assunto || p.item_descricao_snapshot || '—')) +
            UI.div('small text-muted mt-1', 'Base do cálculo: ' + SstApi.esc(fonteTexto))
        );

        let tabelaParams = UI.div(
            'table-responsive mb-3',
            UI.table(
                UI.thead(UI.tr(
                    UI.th('Parâmetro NR-28 (Anexo I)') +
                    UI.th('Valor Aplicado')
                )) +
                UI.tbody(
                    UI.tr(UI.td('Área / Natureza da Infração') + UI.td(UI.strong(SstApi.esc(tipoDesc)))) +
                    UI.tr(UI.td('Grau da Infração (Anexo II)') + UI.td(UI.strong(SstApi.esc(grauDesc)) + (m.reincidente ? r.statusBadge('Teto Reincidência', 'danger', 'ms-2') : ''))) +
                    UI.tr(UI.td('Efetivo Considerado → Faixa NR-28') + UI.td(UI.strong(String(m.total_empregados || 10) + ' empregado(s)') + ' → Faixa ' + UI.code(SstApi.esc(m.faixa_empregados || '1 a 10')))) +
                    UI.tr(UI.td('Intervalo Oficial em UFIR') + UI.td(ufirMin.toLocaleString('pt-BR') + ' a ' + ufirMax.toLocaleString('pt-BR') + ' UFIR (Média: ' + ufirMedia.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' UFIR)')) +
                    UI.tr(UI.td('Fator UFIR Federal (congelado)') + UI.td('R$ 1,0641 por UFIR'))
                ),
                'table table-sm table-bordered align-middle mb-0'
            )
        );

        let formulaBox = UI.row(
            UI.col(4, UI.div('p-3 border rounded bg-light text-center h-100',
                UI.small('Valor Mínimo', 'text-muted d-block') +
                UI.div('fs-5 fw-bold text-dark', this.formatarMoeda(m.min_reais)) +
                UI.small(ufirMin.toLocaleString('pt-BR') + ' × R$ ' + ufirUnit.toFixed(4).replace('.', ','), 'text-muted')
            )) +
            UI.col(4, UI.div('p-3 border border-danger rounded bg-danger-subtle text-center h-100',
                UI.small('Valor Estimado (Média)', 'text-danger fw-semibold d-block') +
                UI.div('fs-4 fw-bold text-danger', this.formatarMoeda(m.media_reais)) +
                UI.small(ufirMedia.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' × R$ ' + ufirUnit.toFixed(4).replace('.', ','), 'text-danger-emphasis')
            )) +
            UI.col(4, UI.div('p-3 border rounded bg-light text-center h-100',
                UI.small('Valor Máximo', 'text-muted d-block') +
                UI.div('fs-5 fw-bold text-dark', this.formatarMoeda(m.max_reais)) +
                UI.small(ufirMax.toLocaleString('pt-BR') + ' × R$ ' + ufirUnit.toFixed(4).replace('.', ','), 'text-muted')
            )),
            'g-2'
        );

        jQuery('#pa-calculo-multa-body').html(resumoTopo + tabelaParams + formulaBox);
        UI.showModal('modal-calculo-multa');
    }

    formatarMoeda(valor)
    {
        let num = Number(valor || 0);
        return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }
}
