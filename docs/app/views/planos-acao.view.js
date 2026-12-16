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
        this.vistoriasAgrupadas = [];
        this.bases = [];
        this.obras = [];
        this.vistoriaSelecionadaId = this.params.vistoria_id ? Number(this.params.vistoria_id) : null;
        this.modoLista = 'vistorias';
        this.evidenciasModal = [];
        this.lembretesState = { regras: [], elegiveis: [], logs: [], smtp: {} };
        this.dtVistorias = null;
        this.dtPlanos = null;
        this.renderShell();
        this.carregarFiltrosEPlanos();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Planos de Ação', '#/planos-acao');

        let btnAtualInfo = SstApi.getBtnAtualSync();
        let btnGerenciarBtn = UI.button(
            'btn-gerenciar-btn',
            UI.icon('bi-currency-exchange', 'me-1') +
            'BTN ' + SstApi.formatCompetencia(btnAtualInfo.competencia) + ': ' +
            'R$ ' + Number(btnAtualInfo.valor_btn || 1.8917).toFixed(4).replace('.', ','),
            'btn-outline-secondary btn-sm'
        );
        let btnLembretes = UI.button(
            'btn-abrir-lembretes-pa',
            UI.icon('bi-bell-fill', 'me-1') +
            'Automação de Lembretes' +
            UI.span('badge bg-warning text-dark ms-2 d-none', '0', { id: 'pa-lembretes-badge' }),
            'btn-outline-primary btn-sm'
        );
        let header = r.pageHeader('Central de Planos de Ação', '', UI.div('d-flex flex-wrap gap-2', btnGerenciarBtn + btnLembretes));

        let toolbarLeft =
            r.nativeSelect('pa-filtro-base', '', [{ value: '', text: 'Bases' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('pa-filtro-obra', '', [{ value: '', text: 'Obras' }], false, 'form-select-sm w-auto') +
            r.nativeSelect('pa-filtro-comp', '', [{ value: '', text: 'Competências' }], false, 'form-select-sm w-auto') +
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

        let toolbarRight =
            UI.div('btn-group btn-group-sm',
                UI.button('btn-pa-modo-vistorias', UI.icon('bi-folder2-open', 'me-1') + 'Por Vistoria', 'btn-primary btn-sm') +
                UI.button('btn-pa-modo-todos', UI.icon('bi-list-ul', 'me-1') + 'Lista Geral', 'btn-outline-secondary btn-sm')
            ) +
            r.btnExcel('btn-pa-exportar-excel-geral', 'Excel (por Vistoria)') +
            r.btnPrint('btn-pa-imprimir-geral', 'Imprimir / PDF');

        let filtrosCard = r.card('', r.tableToolbar(toolbarLeft, toolbarRight), '', 'mb-3');
        let resumoMultas = UI.div('row g-2 mb-3', '', { id: 'pa-multas-resumo' });

        let vistoriasCard = UI.div(
            '',
            r.card(
                UI.icon('bi-clipboard2-check', 'me-2') + 'Auditorias / Vistorias com Planos de Ação (clique na vistoria para abrir seus planos)',
                UI.div('table-responsive',
                    UI.table(
                        UI.thead(UI.tr(
                            UI.th('Vistoria / Auditoria') +
                            UI.th('Obra / Base') +
                            UI.th('Nota / Situação') +
                            UI.th('Planos de Ação') +
                            UI.th('Exposição NR-28') +
                            UI.th('Ações', 'text-end')
                        )) +
                        UI.tbody('', '', { id: 'pa-vistorias-tbody' }),
                        'table table-hover align-middle w-100',
                        { id: 'dt-pa-vistorias' }
                    )
                )
            ),
            { id: 'pa-vistorias-card' }
        );

        let drilldownBar = UI.div(
            'alert alert-light border d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 d-none',
            UI.div('d-flex flex-wrap align-items-center gap-2',
                r.btnBack('btn-pa-voltar-vistorias', 'Voltar para Vistorias', true, '') +
                UI.div('', '', { id: 'pa-drilldown-info' })
            ) +
            UI.div('d-flex flex-wrap gap-2',
                r.btnExcel('btn-pa-exportar-vistoria-atual', 'Exportar Excel') +
                r.btnPrint('btn-pa-imprimir-vistoria-atual', 'Imprimir / PDF')
            ),
            { id: 'pa-drilldown-bar' }
        );

        let planosCard = UI.div(
            'd-none',
            drilldownBar +
            r.card(
                '',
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
            ),
            { id: 'pa-planos-card' }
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
                    ),
                    { id: 'pa-edit-evidencias-upload' }
                )
            ) +
            UI.div('d-flex flex-wrap gap-2 mt-2', '', { id: 'pa-edit-evidencias-list' })
        );

        let nrBox = UI.div(
            'mt-2 p-3 border rounded bg-white',
            UI.div('d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2',
                UI.strong(UI.icon('bi-shield-exclamation', 'me-1 text-danger') + 'Enquadramento e Estimativa de Multa NR-28 / 2026 (MTE)') +
                UI.span('badge bg-danger-subtle text-danger fw-bold', '—', { id: 'pa-edit-multa-badge' })
            ) +
            UI.div('p-2 border rounded bg-light mb-2',
                UI.small('Consulta Oficial Anexo II NR-28 (Portarias MTE nº 104 e nº 1.758/2026)', 'fw-semibold text-primary d-block mb-1') +
                UI.row(
                    UI.col(3, r.nativeSelect('pa-edit-anexo2-nr', 'Norma (NR-1 a NR-38)', [
                        { value: '', text: 'Carregando...' }
                    ], false, 'form-select-sm')) +
                    UI.col(4, UI.input('text', 'pa-edit-anexo2-busca', false, 'Filtrar subitem ou código', '', false, 'form-control-sm', null, null, null, null, null, null, null)) +
                    UI.col(5, r.nativeSelect('pa-edit-anexo2-item', 'Aplicar Subitem · Cód. · Grau · Tipo', [
                        { value: '', text: 'Selecione uma NR ou filtre' }
                    ], false, 'form-select-sm'))
                )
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
                UI.col(3, r.nativeSelect('pa-edit-nr-reinc', 'Reincidência / Teto', [
                    { value: '0', text: 'Faixa normal Anexo I' },
                    { value: '1', text: 'Sim (teto 28.3.1.1)' }
                ], false, 'form-select-sm'))
            ) +
            UI.row(
                UI.col(3, UI.input('text', 'pa-edit-nr-norma', false, 'Norma / NR', '', false, 'form-control-sm')) +
                UI.col(5, UI.input('text', 'pa-edit-nr-subitem', false, 'Subitem Legal (Anexo II)', '', false, 'form-control-sm')) +
                UI.col(4, UI.input('text', 'pa-edit-nr-codigo', false, 'Código Infração', '', false, 'form-control-sm'))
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
            UI.button('btn-fechar-pa', 'Cancelar', 'btn-outline-secondary btn-sm', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-salvar-pa', UI.icon('bi-check-lg', 'me-1') + 'Salvar Alterações', 'btn-primary btn-sm') +
            UI.button('btn-concluir-pa', UI.icon('bi-check2-circle', 'me-1') + 'Fechar Plano de Ação', 'btn-success btn-sm')
        );

        let modalCalculoMulta = UI.modal(
            'modal-calculo-multa',
            UI.icon('bi-calculator', 'me-2 text-danger') + 'Cálculo da Multa NR-28 (Anexo I · MTE)',
            UI.div('', '', { id: 'pa-calculo-multa-body' }),
            UI.button('btn-fechar-calc-multa', 'Fechar', 'btn-outline-secondary btn-sm', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-multa-abrir-edicao', UI.icon('bi-sliders', 'me-1') + 'Ajustar Enquadramento', 'btn-primary btn-sm')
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

        let modalBtnMensal = UI.modal(
            'modal-btn-mensal',
            UI.icon('bi-currency-exchange', 'me-2 text-primary') + 'Atualização Mensal do BTN · Bônus do Tesouro Nacional',
            UI.div('alert alert-info py-2 px-3 small mb-3',
                UI.icon('bi-calendar-check', 'me-1') +
                'Programação mensal ativa: na virada de cada mês (ou ao clicar em Sincronizar), o sistema consulta a Taxa Referencial (TR · BCB SGS Série 7811) e atualiza automaticamente o valor do BTN utilizado no cálculo das multas NR-28. ' +
                'Agendamento servidor PHP: ' + UI.code('php kore-api/cron_atualizar_btn.php')
            ) +
            UI.div('row g-2 mb-3', '', { id: 'pa-btn-kpis' }) +
            UI.div('p-3 border rounded bg-light mb-3',
                UI.div('d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2',
                    UI.strong(UI.icon('bi-sliders', 'me-1') + 'Atualização Manual / Lançamento por Competência') +
                    UI.button('btn-sincronizar-bcb-agora', UI.icon('bi-arrow-repeat', 'me-1') + 'Sincronizar Agora com Banco Central (TR)', 'btn-success btn-sm')
                ) +
                UI.row(
                    UI.col(4, UI.input('month', 'btn-manual-comp', false, 'Competência', SstApi.currentCompetencia(), false, 'form-control-sm')) +
                    UI.col(3, UI.input('number', 'btn-manual-valor', false, 'Valor BTN (R$)', '1.8917', false, 'form-control-sm', '', 0.01, null, 0.0001)) +
                    UI.col(3, UI.input('number', 'btn-manual-tr', false, 'TR Mensal (%)', '0.1705', false, 'form-control-sm', '', null, null, 0.0001)) +
                    UI.col(2, UI.div('pt-4', UI.button('btn-salvar-btn-manual', UI.icon('bi-check-lg', 'me-1') + 'Salvar', 'btn-primary btn-sm w-100')))
                )
            ) +
            UI.h6(UI.icon('bi-clock-history', 'me-1 text-primary') + 'Série Histórica Mensal do BTN', 'fw-bold mb-2') +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Competência') +
                        UI.th('Valor BTN (R$)') +
                        UI.th('TR Mensal (%)') +
                        UI.th('Fonte / Atualização')
                    )) +
                    UI.tbody('', '', { id: 'pa-btn-historico-tbody' }),
                    'table table-sm table-hover align-middle mb-0'
                )
            ),
            UI.button('btn-fechar-modal-btn', 'Fechar', 'btn-outline-secondary btn-sm', { 'data-bs-dismiss': 'modal' })
        );

        let screenArea = UI.div('no-print', header + resumoMultas + filtrosCard + vistoriasCard + planosCard);
        let printArea = UI.div('print-only leanapp-has-print-header', '', { id: 'pa-print-report-wrap' });

        jQuery('.conteudo-interno').html(screenArea + printArea + modalEditar + modalCalculoMulta + modalLembretes + modalBtnMensal);
        jQuery('#modal-editar-pa .modal-dialog').addClass('modal-lg');
        jQuery('#modal-calculo-multa .modal-dialog').addClass('modal-xl');
        jQuery('#modal-lembretes-pa .modal-dialog').addClass('modal-xl');
        jQuery('#modal-btn-mensal .modal-dialog').addClass('modal-lg');
        this.multaModalPlanoId = null;
        this.bindEvents();
        this.inicializarCatalogoAnexo2();
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('.paView');

        jQuery(document).on(
            'change.paView',
            '#pa-filtro-base, #pa-filtro-obra, #pa-filtro-comp, #pa-filtro-status, #pa-filtro-atrasados',
            function()
            {
                self.carregarPlanos();
            }
        );

        // Alternância entre visão agrupada por Vistoria, Drill-down e Lista Geral
        jQuery(document).on('click.paView', '#btn-pa-modo-vistorias', function()
        {
            self.modoLista = 'vistorias';
            self.vistoriaSelecionadaId = null;
            self.renderTabelaPlanos();
        });

        jQuery(document).on('click.paView', '#btn-pa-modo-todos', function()
        {
            self.modoLista = 'todos';
            self.vistoriaSelecionadaId = null;
            self.renderTabelaPlanos();
        });

        jQuery(document).on('click.paView', '#btn-pa-voltar-vistorias', function()
        {
            self.modoLista = 'vistorias';
            self.vistoriaSelecionadaId = null;
            self.renderTabelaPlanos();
        });

        jQuery(document).on('click.paView', '.btn-abrir-vistoria-pa', function(e)
        {
            e.stopPropagation();
            let vid = Number(jQuery(this).data('vid'));
            if (vid)
            {
                self.vistoriaSelecionadaId = vid;
                self.renderTabelaPlanos();
            }
        });

        jQuery(document).on('click.paView', '#pa-vistorias-tbody tr', function(e)
        {
            if (jQuery(e.target).closest('a, button').length)
            {
                return;
            }
            let vid = Number(jQuery(this).data('vid'));
            if (vid)
            {
                self.vistoriaSelecionadaId = vid;
                self.renderTabelaPlanos();
            }
        });

        // Exportações separadas por Vistoria (Excel e Impressão/PDF)
        jQuery(document).on('click.paView', '#btn-pa-exportar-excel-geral', function()
        {
            self.exportarRelatorioExcelPorVistorias(self.vistoriasAgrupadas);
        });

        jQuery(document).on('click.paView', '.btn-exportar-vistoria-excel', function(e)
        {
            e.stopPropagation();
            let vid = Number(jQuery(this).data('vid'));
            let grupo = self.vistoriasAgrupadas.find(function(x) { return Number(x.vistoria_id) === vid; });
            if (grupo)
            {
                self.exportarRelatorioExcelPorVistorias([grupo]);
            }
        });

        jQuery(document).on('click.paView', '#btn-pa-exportar-vistoria-atual', function()
        {
            let vid = Number(self.vistoriaSelecionadaId);
            let grupo = self.vistoriasAgrupadas.find(function(x) { return Number(x.vistoria_id) === vid; });
            if (grupo)
            {
                self.exportarRelatorioExcelPorVistorias([grupo]);
            }
        });

        jQuery(document).on('click.paView', '#btn-pa-imprimir-geral', function()
        {
            self.imprimirRelatorioPorVistorias(self.vistoriasAgrupadas);
        });

        jQuery(document).on('click.paView', '.btn-imprimir-vistoria-pa', function(e)
        {
            e.stopPropagation();
            let vid = Number(jQuery(this).data('vid'));
            let grupo = self.vistoriasAgrupadas.find(function(x) { return Number(x.vistoria_id) === vid; });
            if (grupo)
            {
                self.imprimirRelatorioPorVistorias([grupo]);
            }
        });

        jQuery(document).on('click.paView', '#btn-pa-imprimir-vistoria-atual', function()
        {
            let vid = Number(self.vistoriaSelecionadaId);
            let grupo = self.vistoriasAgrupadas.find(function(x) { return Number(x.vistoria_id) === vid; });
            if (grupo)
            {
                self.imprimirRelatorioPorVistorias([grupo]);
            }
        });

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

        // Recalcula estimativa NR-28 em tempo real no modal de ajuste de enquadramento
        jQuery(document).on('change.paView input.paView', '#pa-edit-nr-tipo, #pa-edit-nr-grau, #pa-edit-nr-emp, #pa-edit-nr-reinc', function()
        {
            self.atualizarBadgeMultaModal();
        });

        // Filtro no catálogo oficial Anexo II NR-28 (2026)
        jQuery(document).on('change.paView input.paView', '#pa-edit-anexo2-nr, #pa-edit-anexo2-busca', function()
        {
            self.popularOpcoesAnexo2Modal();
        });

        jQuery(document).on('change.paView', '#pa-edit-anexo2-item', function()
        {
            let opt = jQuery(this).find('option:selected');
            let cod = opt.data('codigo');
            if (!cod)
            {
                return;
            }
            jQuery('#pa-edit-nr-norma').val(opt.data('nr') || '');
            jQuery('#pa-edit-nr-subitem').val(opt.data('subitem') || '');
            jQuery('#pa-edit-nr-codigo').val(cod || '');
            jQuery('#pa-edit-nr-tipo').val(opt.data('tipo') || 'S');
            jQuery('#pa-edit-nr-grau').val(opt.data('grau') || 'I2');
            self.atualizarBadgeMultaModal();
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

        jQuery(document).on('click.paView', '#btn-gerenciar-btn', async function()
        {
            await SstApi.sincronizarBtnMensal(false);
            self.renderModalBtnMensal();
            UI.showModal('modal-btn-mensal');
        });

        jQuery(document).on('click.paView', '#btn-sincronizar-bcb-agora', async function()
        {
            let $btn = jQuery(this).prop('disabled', true);
            try
            {
                let res = await SstApi.sincronizarBtnMensal(true);
                self.atualizarBotaoBtnCabecalho();
                self.renderModalBtnMensal();
                await self.carregarPlanos();
                SstApi.toast((res && res.message) ? res.message : 'BTN sincronizado com o Banco Central!');
            }
            finally
            {
                $btn.prop('disabled', false);
            }
        });

        jQuery(document).on('click.paView', '#btn-salvar-btn-manual', async function()
        {
            let comp = String(jQuery('#btn-manual-comp').val() || '').trim();
            let valor = Number(jQuery('#btn-manual-valor').val() || 0);
            let tr = Number(jQuery('#btn-manual-tr').val() || 0);
            if (!comp || valor <= 0)
            {
                SstApi.toast('Informe competência e valor do BTN maior que zero.', 'warning');
                return;
            }
            let res = await SstApi.sincronizarBtnMensal(true, { competencia: comp, valor_btn: valor, tr_percent: tr });
            self.atualizarBotaoBtnCabecalho();
            self.renderModalBtnMensal();
            await self.carregarPlanos();
            SstApi.toast((res && res.message) ? res.message : 'Valor do BTN atualizado!');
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
                reincidencia_confirmada: jQuery('#pa-edit-nr-reinc').val() === '1' ? 1 : 0,
                norma: jQuery('#pa-edit-nr-norma').val(),
                subitem_legal: jQuery('#pa-edit-nr-subitem').val(),
                codigo_infracao: jQuery('#pa-edit-nr-codigo').val(),
                fonte_tabela: 'NR-28 Atualizada 2026 (Portarias MTE nº 104 e nº 1.758/2026)'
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
        jQuery('#pa-edit-nr-reinc').val(multa.reincidente ? '1' : '0');
        jQuery('#pa-edit-nr-norma').val(pa.norma || pa.norma_referencia || '');
        jQuery('#pa-edit-nr-subitem').val(multa.subitem_legal || pa.nr_subitem_legal || '');
        jQuery('#pa-edit-nr-codigo').val(multa.codigo_infracao || pa.nr_codigo_infracao || '');
        this.sincronizarCatalogoAnexo2ComNorma(pa.norma || pa.norma_referencia || '', multa.codigo_infracao || pa.nr_codigo_infracao || '');
        this.atualizarBadgeMultaModal();
        let aprovada = Number(pa.vistoria_aprovada) === 1;
        this.modalSomenteLeitura = aprovada;
        jQuery('#modal-editar-pa .modal-title').text(
            aprovada
                ? 'Plano de Ação · Somente Leitura (Auditoria Aprovada)'
                : (modoFechar ? 'Fechar Plano de Ação' : 'Plano de Ação · Detalhes e Fechamento')
        );
        jQuery('#modal-editar-pa').find('input, select, textarea').prop('disabled', aprovada);
        jQuery('#btn-salvar-pa, #btn-concluir-pa').toggleClass('d-none', aprovada);
        jQuery('#pa-edit-evidencias-upload').toggleClass('d-none', aprovada);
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

        let ro = Boolean(this.modalSomenteLeitura);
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

            let btnRem = ro ? '' : UI.button('', UI.icon('bi-x'), 'btn-danger btn-sm position-absolute top-0 end-0 p-0 px-1 btn-rem-ev-pa', {
                'data-ev-id': ev.id,
                title: 'Remover evidência'
            });

            return UI.div(
                'position-relative d-inline-block',
                midiaHtml + btnRem
            );
        }).join('');

        jQuery('#pa-edit-evidencias-list').html(html);
    }

    async carregarFiltrosEPlanos()
    {
        await SstApi.sincronizarBtnMensal(false);
        this.atualizarBotaoBtnCabecalho();
        let [bases, obras] = await Promise.all([
            SstApi.get('bases'),
            SstApi.get('obras')
        ]);
        this.bases = bases || [];
        this.obras = obras || [];

        let $b = jQuery('#pa-filtro-base').empty().append(jQuery('<option>', { value: '', text: 'Bases' }));
        this.bases.forEach(function(x)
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

        await this.carregarPlanos(true);
    }

    atualizarFiltroCompetencias(lista)
    {
        let atual = jQuery('#pa-filtro-comp').val() || '';
        let setComps = {};
        (lista || []).forEach(function(p)
        {
            let c = p.vistoria_competencia || String(p.data_vistoria || '').substring(0, 7);
            if (c)
            {
                setComps[c] = true;
            }
        });
        let comps = Object.keys(setComps).sort().reverse();
        let $c = jQuery('#pa-filtro-comp').empty().append(jQuery('<option>', { value: '', text: 'Competências' }));
        comps.forEach(function(c)
        {
            $c.append(jQuery('<option>', { value: c, text: SstApi.formatCompetencia(c) }));
        });
        if (atual && setComps[atual])
        {
            $c.val(atual);
        }
    }

    async carregarPlanos(atualizarComps = false)
    {
        let params = {
            base_id: jQuery('#pa-filtro-base').val() || '',
            obra_id: jQuery('#pa-filtro-obra').val() || '',
            competencia: jQuery('#pa-filtro-comp').val() || '',
            status: jQuery('#pa-filtro-status').val() || '',
            atrasados: jQuery('#pa-filtro-atrasados').val() || ''
        };

        this.planos = await SstApi.get('planosacao', params) || [];
        if (atualizarComps)
        {
            this.atualizarFiltroCompetencias(this.planos);
        }
        this.renderTabelaPlanos();
    }

    agruparPlanosPorVistoria(planosLista)
    {
        let hoje = SstApi.todayIso();
        let mapa = {};
        let lista = [];

        (planosLista || []).forEach(function(p)
        {
            let vid = Number(p.vistoria_id || 0);
            if (!mapa[vid])
            {
                mapa[vid] = {
                    vistoria_id: vid,
                    data_vistoria: p.data_vistoria || '',
                    vistoria_competencia: p.vistoria_competencia || String(p.data_vistoria || '').substring(0, 7),
                    tipo_nome: p.tipo_nome || 'Auditoria SST',
                    base_id: p.base_id || null,
                    base_codigo: p.base_codigo || '',
                    base_nome: p.base_nome || '',
                    obra_id: p.obra_id || null,
                    obra_nome: p.obra_nome || 'Obra',
                    auditor: p.auditor || '',
                    vistoria_nota: p.vistoria_nota !== undefined ? p.vistoria_nota : null,
                    vistoria_situacao: p.vistoria_situacao || 'em_andamento',
                    vistoria_aprovada: Number(p.vistoria_aprovada) === 1 ? 1 : 0,
                    planos: [],
                    total: 0,
                    abertos: 0,
                    concluidos: 0,
                    atrasados: 0,
                    somaAberta: 0,
                    somaEvitada: 0
                };
                lista.push(mapa[vid]);
            }

            let g = mapa[vid];
            g.planos.push(p);
            g.total++;
            let valMulta = Number((p.multa_nr28 && p.multa_nr28.media_reais) || 0);
            if (p.status === 'Concluída')
            {
                g.concluidos++;
                g.somaEvitada += valMulta;
            }
            else
            {
                g.abertos++;
                g.somaAberta += valMulta;
                if (p.prazo && p.prazo < hoje)
                {
                    g.atrasados++;
                }
            }
        });

        lista.sort(function(a, b)
        {
            let cmpData = String(b.data_vistoria || '').localeCompare(String(a.data_vistoria || ''));
            if (cmpData !== 0) return cmpData;
            return b.vistoria_id - a.vistoria_id;
        });

        return lista;
    }

    renderTabelaPlanos()
    {
        let r = UI.getRenderer();
        if (this.dtVistorias)
        {
            this.dtVistorias.destroy();
            this.dtVistorias = null;
        }
        if (this.dtPlanos)
        {
            this.dtPlanos.destroy();
            this.dtPlanos = null;
        }

        this.vistoriasAgrupadas = this.agruparPlanosPorVistoria(this.planos);

        if (this.vistoriaSelecionadaId !== null)
        {
            let existeVistoria = this.vistoriasAgrupadas.some(function(x) { return Number(x.vistoria_id) === Number(this.vistoriaSelecionadaId); }, this);
            if (!existeVistoria)
            {
                this.vistoriaSelecionadaId = null;
            }
        }

        let emDrilldown = this.vistoriaSelecionadaId !== null;
        let emModoVistorias = !emDrilldown && this.modoLista === 'vistorias';

        jQuery('#btn-pa-modo-vistorias')
            .toggleClass('btn-primary', emModoVistorias || emDrilldown)
            .toggleClass('btn-outline-secondary', !emModoVistorias && !emDrilldown);
        jQuery('#btn-pa-modo-todos')
            .toggleClass('btn-primary', !emModoVistorias && !emDrilldown)
            .toggleClass('btn-outline-secondary', emModoVistorias || emDrilldown);

        let planosExibidos = emDrilldown
            ? this.planos.filter(function(x) { return Number(x.vistoria_id) === Number(this.vistoriaSelecionadaId); }, this)
            : this.planos;

        let self = this;
        let hoje = SstApi.todayIso();
        let regrasAtivas = (this.lembretesState && Array.isArray(this.lembretesState.regras))
            ? this.lembretesState.regras.filter(function(x) { return Number(x.ativo) === 1; })
            : [];
        let somaAberta = 0;
        let somaEvitada = 0;

        planosExibidos.forEach(function(p)
        {
            let valMulta = Number((p.multa_nr28 && p.multa_nr28.media_reais) || 0);
            if (p.status === 'Concluída') somaEvitada += valMulta;
            else somaAberta += valMulta;
        });

        let subtituloPassivo = emDrilldown
            ? (planosExibidos.length + ' plano(s) nesta vistoria')
            : (this.vistoriasAgrupadas.length + ' vistoria(s) · ' + this.planos.length + ' plano(s)');

        let btnAtualInfo = SstApi.getBtnAtualSync();
        let btnSub = 'Estimativa NR-28 · BTN ' + SstApi.formatCompetencia(btnAtualInfo.competencia) +
            ' (R$ ' + Number(btnAtualInfo.valor_btn || 1.8917).toFixed(4).replace('.', ',') + ')';

        jQuery('#pa-multas-resumo').html(
            UI.col(4, r.kpiCard({
                label: 'Exposição a Multas (Planos Abertos)',
                value: this.formatarMoeda(somaAberta),
                subtitle: btnSub,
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
                subtitle: subtituloPassivo,
                icon: 'bi-calculator',
                tone: 'navy'
            }))
        );

        if (emModoVistorias)
        {
            jQuery('#pa-vistorias-card').removeClass('d-none');
            jQuery('#pa-planos-card').addClass('d-none');

            let vistRowsHtml = this.vistoriasAgrupadas.map(function(v)
            {
                let notaBadge = (v.vistoria_nota !== null && v.vistoria_nota !== undefined)
                    ? r.statusBadge(SstApi.formatNota(v.vistoria_nota), Number(v.vistoria_nota) >= 95 ? 'success' : 'warning', 'me-1')
                    : '';
                let sitBadge = Number(v.vistoria_aprovada) === 1
                    ? r.statusBadge('Aprovada e Concluída', 'success')
                    : (v.vistoria_situacao === 'concluida'
                        ? r.statusBadge('Concluída', 'success')
                        : r.statusBadge('Em andamento', 'warning'));

                let planosBadges =
                    r.statusBadge(v.total + ' total', 'navy', 'me-1') +
                    (v.abertos > 0 ? r.statusBadge(v.abertos + ' aberto(s)', 'warning', 'me-1') : '') +
                    (v.atrasados > 0 ? r.statusBadge(v.atrasados + ' atrasado(s)', 'danger', 'me-1') : '') +
                    (v.concluidos > 0 ? r.statusBadge(v.concluidos + ' concluído(s)', 'success') : '');

                let expHtml = UI.div(
                    v.somaAberta > 0 ? 'text-danger fw-bold text-nowrap' : 'text-success fw-bold text-nowrap',
                    self.formatarMoeda(v.somaAberta)
                ) + UI.small('Evitada: ' + self.formatarMoeda(v.somaEvitada), 'text-muted d-block text-nowrap');

                let acoesV = r.tableActions(
                    UI.button('', UI.icon('bi-folder2-open', 'me-1') + 'Ver Planos', 'btn-primary btn-sm btn-abrir-vistoria-pa text-nowrap', { 'data-vid': v.vistoria_id, title: 'Ver todos os planos de ação desta vistoria' }) +
                    UI.button('', UI.icon('bi-file-earmark-excel'), 'btn-outline-success btn-sm btn-exportar-vistoria-excel', { 'data-vid': v.vistoria_id, title: 'Exportar Excel desta vistoria' }) +
                    UI.button('', UI.icon('bi-printer'), 'btn-outline-secondary btn-sm btn-imprimir-vistoria-pa', { 'data-vid': v.vistoria_id, title: 'Imprimir / PDF desta vistoria' }) +
                    UI.href(UI.icon('bi-clipboard-check'), '#/vistoria-form/' + v.vistoria_id, '_self', 'btn btn-outline-secondary btn-sm', {}, { title: 'Abrir Auditoria' })
                );

                return UI.tr(
                    UI.td(
                        UI.strong('Auditoria #' + v.vistoria_id + ' · ' + SstApi.esc(v.tipo_nome)) +
                        UI.br() +
                        UI.small(
                            SstApi.formatDate(v.data_vistoria) +
                            (v.vistoria_competencia ? (' · Comp.: ' + SstApi.formatCompetencia(v.vistoria_competencia)) : '') +
                            (v.auditor ? ' · Auditor: ' + SstApi.esc(v.auditor) : ''),
                            'text-muted'
                        )
                    ) +
                    UI.td(UI.strong(SstApi.esc(v.obra_nome)) + UI.br() + UI.small(SstApi.esc(v.base_codigo), 'text-muted')) +
                    UI.td(notaBadge + sitBadge) +
                    UI.td(planosBadges) +
                    UI.td(expHtml) +
                    UI.td(acoesV, 'text-end'),
                    'cursor-pointer',
                    { 'data-vid': v.vistoria_id }
                );
            }).join('');

            jQuery('#pa-vistorias-tbody').html(vistRowsHtml);
            if (typeof DataTable !== 'undefined')
            {
                this.dtVistorias = new DataTable('#dt-pa-vistorias', {
                    pageLength: 10,
                    order: [],
                    language: { url: 'https://cdn.datatables.net/plug-ins/2.1.8/i18n/pt-BR.json' }
                });
            }
            return;
        }

        // Visão de Planos de Ação (Drill-down da Vistoria selecionada ou Lista Geral)
        jQuery('#pa-vistorias-card').addClass('d-none');
        jQuery('#pa-planos-card').removeClass('d-none');

        if (emDrilldown)
        {
            let vSel = this.vistoriasAgrupadas.find(function(x) { return Number(x.vistoria_id) === Number(self.vistoriaSelecionadaId); });
            if (vSel)
            {
                jQuery('#pa-drilldown-info').html(
                    UI.strong('Auditoria #' + vSel.vistoria_id + ' · ' + SstApi.esc(vSel.tipo_nome)) +
                    UI.span('ms-2 text-muted small',
                        SstApi.esc((vSel.base_codigo ? vSel.base_codigo + ' · ' : '') + vSel.obra_nome) +
                        ' · ' + SstApi.formatDate(vSel.data_vistoria) +
                        (vSel.vistoria_competencia ? (' · Comp.: ' + SstApi.formatCompetencia(vSel.vistoria_competencia)) : '') +
                        (vSel.auditor ? (' · Auditor: ' + SstApi.esc(vSel.auditor)) : '')
                    )
                );
            }
            jQuery('#pa-drilldown-bar').removeClass('d-none');
        }
        else
        {
            jQuery('#pa-drilldown-bar').addClass('d-none');
        }

        let rowsHtml = planosExibidos.map(function(p)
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

            let paAprovado = Number(p.vistoria_aprovada) === 1;
            let btnFechar = (!paAprovado && p.status !== 'Concluída')
                ? UI.button('', UI.icon('bi-check2-circle', 'me-1') + 'Fechar Plano de Ação', 'btn-success btn-sm btn-fechar-plano-acao text-nowrap', { 'data-id': p.id, title: 'Fechar Plano de Ação' })
                : '';

            let btnEditarOuVer = paAprovado
                ? UI.button('', UI.icon('bi-eye'), 'btn-outline-secondary btn-sm btn-editar-pa', { 'data-id': p.id, title: 'Visualizar (Auditoria aprovada — somente leitura)' })
                : UI.button('', UI.icon('bi-pencil-square'), 'btn-outline-primary btn-sm btn-editar-pa', { 'data-id': p.id, title: 'Abrir Plano nesta janela' });

            let acoes = r.tableActions(
                btnFechar +
                btnEditarOuVer +
                UI.href(UI.icon('bi-clipboard-check'), '#/vistoria-form/' + p.vistoria_id, '_self', 'btn btn-outline-secondary btn-sm', {}, { title: 'Ir para Auditoria de origem' })
            );

            return UI.tr(
                UI.td(UI.strong(SstApi.esc(p.obra_nome || '—')) + UI.br() + UI.small(SstApi.esc(p.base_codigo || '') + ' · Vist. #' + p.vistoria_id, 'text-muted')) +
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

        jQuery('#pa-tbody').html(rowsHtml);
        if (typeof DataTable !== 'undefined')
        {
            this.dtPlanos = new DataTable('#dt-planos-acao', {
                pageLength: 10,
                language: { url: 'https://cdn.datatables.net/plug-ins/2.1.8/i18n/pt-BR.json' }
            });
        }
    }

    exportarRelatorioExcelPorVistorias(vistoriasLista)
    {
        if (typeof XLSX === 'undefined')
        {
            SstApi.toast('Biblioteca Excel (XLSX) ainda carregando ou indisponível.', 'warning');
            return;
        }
        if (!vistoriasLista || !vistoriasLista.length)
        {
            SstApi.toast('Nenhum plano de ação disponível para exportação no filtro atual.', 'warning');
            return;
        }

        let wb = XLSX.utils.book_new();
        let self = this;

        // Aba 1: Resumo consolidado por Vistoria
        let resumoRows = [
            ['Vistoria ID', 'Data da Vistoria', 'Base', 'Obra', 'Tipo de Auditoria', 'Auditor', 'Total Planos', 'Abertos', 'Concluídos', 'Atrasados', 'Exposição NR-28 Aberta (R$)', 'Multas Evitadas (R$)']
        ];
        // Aba 2: Todos os planos agrupados em blocos separados por Vistoria
        let blocosRows = [
            ['Vistoria / Bloco', 'Obra', 'Base', 'Assunto / Critério', 'Ação Corretiva', 'Empresa', 'Responsável', 'Prazo', 'Multa NR-28 Est. (R$)', 'Evidências', 'Status', 'Conclusão', 'Observações']
        ];

        vistoriasLista.forEach(function(v)
        {
            resumoRows.push([
                v.vistoria_id,
                SstApi.formatDate(v.data_vistoria),
                v.base_codigo,
                v.obra_nome,
                v.tipo_nome,
                v.auditor || '—',
                v.total,
                v.abertos,
                v.concluidos,
                v.atrasados,
                Math.round(v.somaAberta * 100) / 100,
                Math.round(v.somaEvitada * 100) / 100
            ]);

            blocosRows.push([
                '=== AUDITORIA #' + v.vistoria_id + ' · ' + v.tipo_nome + ' (' + SstApi.formatDate(v.data_vistoria) + ') ===',
                v.obra_nome,
                v.base_codigo,
                'Abertos: ' + v.abertos + ' | Concluídos: ' + v.concluidos,
                '',
                '',
                v.auditor || '',
                '',
                Math.round(v.somaAberta * 100) / 100,
                '',
                '',
                '',
                ''
            ]);

            v.planos.forEach(function(p)
            {
                let valMulta = Number((p.multa_nr28 && p.multa_nr28.media_reais) || 0);
                let qtdEv = Number(p.qtd_evidencias || (Array.isArray(p.evidencias) ? p.evidencias.length : 0));
                blocosRows.push([
                    'Auditoria #' + v.vistoria_id,
                    p.obra_nome || '',
                    p.base_codigo || '',
                    p.assunto || p.item_descricao_snapshot || '',
                    p.acao_corretiva || '',
                    p.empresa_exibicao || p.empresa || p.obra_empresa || '',
                    p.responsavel || '',
                    SstApi.formatDate(p.prazo),
                    Math.round(valMulta * 100) / 100,
                    qtdEv + ' anexo(s)',
                    p.status || 'Aberta',
                    p.data_conclusao ? SstApi.formatDate(p.data_conclusao) : '—',
                    p.observacoes_fechamento || ''
                ]);
            });
            blocosRows.push([]);
        });

        let wsResumo = XLSX.utils.aoa_to_sheet(resumoRows);
        wsResumo['!cols'] = [{ wch: 12 }, { wch: 16 }, { wch: 10 }, { wch: 24 }, { wch: 28 }, { wch: 22 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 24 }, { wch: 20 }];
        XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo por Vistoria');

        let wsBlocos = XLSX.utils.aoa_to_sheet(blocosRows);
        wsBlocos['!cols'] = [{ wch: 36 }, { wch: 22 }, { wch: 10 }, { wch: 38 }, { wch: 36 }, { wch: 20 }, { wch: 18 }, { wch: 14 }, { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 28 }];
        XLSX.utils.book_append_sheet(wb, wsBlocos, 'Separados por Vistoria');

        // Abas individuais: 1 aba dedicada para cada Vistoria
        let usadas = { 'Resumo por Vistoria': true, 'Separados por Vistoria': true };
        vistoriasLista.forEach(function(v)
        {
            let baseAba = ('Vist #' + v.vistoria_id + ' ' + String(v.obra_nome || '')).replace(/[\\/:?*[\]]/g, '').trim().substring(0, 28);
            let nomeAba = baseAba || ('Vistoria ' + v.vistoria_id);
            let seq = 2;
            while (usadas[nomeAba])
            {
                nomeAba = baseAba.substring(0, 25) + '_' + seq++;
            }
            usadas[nomeAba] = true;

            let rowsInd = [
                ['Auditoria #' + v.vistoria_id, v.tipo_nome, 'Obra: ' + v.obra_nome, 'Base: ' + v.base_codigo, 'Data: ' + SstApi.formatDate(v.data_vistoria), 'Auditor: ' + (v.auditor || '—')],
                [],
                ['Assunto / Critério', 'Ação Corretiva', 'Empresa', 'Responsável', 'Prazo', 'Multa NR-28 Est. (R$)', 'Evidências', 'Status', 'Conclusão', 'Observações']
            ];
            v.planos.forEach(function(p)
            {
                let valMulta = Number((p.multa_nr28 && p.multa_nr28.media_reais) || 0);
                let qtdEv = Number(p.qtd_evidencias || (Array.isArray(p.evidencias) ? p.evidencias.length : 0));
                rowsInd.push([
                    p.assunto || p.item_descricao_snapshot || '',
                    p.acao_corretiva || '',
                    p.empresa_exibicao || p.empresa || p.obra_empresa || '',
                    p.responsavel || '',
                    SstApi.formatDate(p.prazo),
                    Math.round(valMulta * 100) / 100,
                    qtdEv + ' anexo(s)',
                    p.status || 'Aberta',
                    p.data_conclusao ? SstApi.formatDate(p.data_conclusao) : '—',
                    p.observacoes_fechamento || ''
                ]);
            });
            rowsInd.push([]);
            rowsInd.push(['Exposição em Aberto (R$)', Math.round(v.somaAberta * 100) / 100, 'Multas Evitadas (R$)', Math.round(v.somaEvitada * 100) / 100]);

            let wsInd = XLSX.utils.aoa_to_sheet(rowsInd);
            wsInd['!cols'] = [{ wch: 38 }, { wch: 36 }, { wch: 22 }, { wch: 20 }, { wch: 14 }, { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 28 }];
            XLSX.utils.book_append_sheet(wb, wsInd, nomeAba);
        });

        let nomeArq = vistoriasLista.length === 1
            ? ('planos_acao_vistoria_' + vistoriasLista[0].vistoria_id + '.xlsx')
            : ('planos_acao_por_vistoria_' + SstApi.todayIso() + '.xlsx');
        XLSX.writeFile(wb, nomeArq);
        SstApi.toast('Relatório Excel exportado (' + nomeArq + ')!');
    }

    imprimirRelatorioPorVistorias(vistoriasLista)
    {
        if (!vistoriasLista || !vistoriasLista.length)
        {
            SstApi.toast('Nenhum plano de ação disponível para impressão no filtro atual.', 'warning');
            return;
        }

        let r = UI.getRenderer();
        let self = this;
        let primeira = vistoriasLista[0];
        let baseObj = this.bases.find(function(b) { return Number(b.id) === Number(primeira.base_id); }) || null;
        let totalPlanos = vistoriasLista.reduce(function(acc, x) { return acc + x.total; }, 0);
        let totalExp = vistoriasLista.reduce(function(acc, x) { return acc + x.somaAberta; }, 0);

        let printHeader = SstApi.buildPrintHeader({
            eyebrow: 'RELATÓRIO DE PLANOS DE AÇÃO SEPARADOS POR VISTORIA · SST',
            title: vistoriasLista.length === 1
                ? ('PLANOS DE AÇÃO · AUDITORIA #' + primeira.vistoria_id)
                : 'PLANOS DE AÇÃO POR VISTORIA / AUDITORIA',
            subtitle: vistoriasLista.length + ' vistoria(s) · ' + totalPlanos + ' plano(s) · Exposição em aberto: ' + this.formatarMoeda(totalExp),
            base: vistoriasLista.length === 1 ? baseObj : null,
            metaItems: [
                { label: 'Vistorias no Relatório', value: String(vistoriasLista.length) },
                { label: 'Total de Planos', value: String(totalPlanos) },
                { label: 'Exposição NR-28 Aberta', value: this.formatarMoeda(totalExp) },
                { label: 'Data de Emissão', value: SstApi.formatDate(SstApi.todayIso()) }
            ]
        });

        let blocosHtml = vistoriasLista.map(function(v)
        {
            let rowsV = v.planos.map(function(p)
            {
                let valMulta = Number((p.multa_nr28 && p.multa_nr28.media_reais) || 0);
                let qtdEv = Number(p.qtd_evidencias || (Array.isArray(p.evidencias) ? p.evidencias.length : 0));
                return UI.tr(
                    UI.td(UI.strong(SstApi.esc(p.assunto || p.item_descricao_snapshot || '—')) + UI.br() + UI.small(SstApi.esc(p.acao_corretiva || 'Sem ação definida'), 'text-muted')) +
                    UI.td(SstApi.esc(p.empresa_exibicao || p.empresa || p.obra_empresa || '—')) +
                    UI.td(SstApi.esc(p.responsavel || '—')) +
                    UI.td(SstApi.formatDate(p.prazo)) +
                    UI.td(self.formatarMoeda(valMulta)) +
                    UI.td(qtdEv + ' anexo(s)') +
                    UI.td(SstApi.esc(p.status || 'Aberta'))
                );
            }).join('');

            let cabVistoria = UI.div(
                'd-flex flex-wrap justify-content-between align-items-center gap-2',
                UI.div('',
                    UI.strong('Auditoria #' + v.vistoria_id + ' · ' + SstApi.esc(v.tipo_nome)) +
                    UI.span('ms-2 text-muted small', SstApi.esc((v.base_codigo ? v.base_codigo + ' · ' : '') + v.obra_nome) + ' · ' + SstApi.formatDate(v.data_vistoria) + (v.auditor ? ' · Auditor: ' + SstApi.esc(v.auditor) : ''))
                ) +
                UI.div('small fw-semibold',
                    'Abertos: ' + v.abertos + ' | Concluídos: ' + v.concluidos + ' | Exposição Aberta: ' + self.formatarMoeda(v.somaAberta)
                )
            );

            return r.card(
                cabVistoria,
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Assunto / Ação Corretiva') +
                        UI.th('Empresa') +
                        UI.th('Responsável') +
                        UI.th('Prazo') +
                        UI.th('Multa Est.') +
                        UI.th('Evidências') +
                        UI.th('Status')
                    )) +
                    UI.tbody(rowsV),
                    'table table-sm table-bordered align-middle mb-0'
                ),
                '',
                'mb-4'
            );
        }).join('');

        jQuery('#pa-print-report-wrap').html(printHeader + blocosHtml + SstApi.buildPrintFooter('Planos de Ação por Vistoria'));
        window.print();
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
        let tipoSm = m.tipo_sm === 'M' ? 'M' : 'S';
        let tipoDesc = tipoSm === 'M' ? 'M — Medicina do Trabalho' : 'S — Segurança do Trabalho';
        let grauMap = { I1: 'I1 (Leve)', I2: 'I2 (Moderado)', I3: 'I3 (Alto)', I4: 'I4 (Máximo)' };
        let grauI = ['I1', 'I2', 'I3', 'I4'].includes(m.grau_i) ? m.grau_i : 'I2';
        let grauDesc = grauMap[grauI] || grauI;
        let btnMin = Number(m.btn_min || 0);
        let btnMax = Number(m.btn_max || 0);
        let btnMedia = (btnMin + btnMax) / 2;
        let btnInfo = SstApi.getBtnAtualSync();
        let btnUnit = Number(m.btn_valor || btnInfo.valor_btn || 1.8917);
        let btnComp = m.btn_competencia || btnInfo.competencia || SstApi.currentCompetencia();
        let btnTr = Number(m.btn_tr_percent !== undefined ? m.btn_tr_percent : (btnInfo.tr_percent || 0));
        let fonteTexto = m.fonte === 'enquadramento'
            ? 'Enquadramento NR-28 (Anexo II) informado manualmente'
            : 'Estimativa automática pela norma/critério e efetivo da obra';
        let subitemInfo = m.subitem_legal || p.nr_subitem_legal || '';
        let codigoInfo = m.codigo_infracao || p.nr_codigo_infracao || '';
        let normaInfo = p.norma || p.norma_referencia || '';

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
            UI.div('small text-muted mt-1', 'Base do cálculo: ' + SstApi.esc(fonteTexto) + ' · NR-28 Atualizada 2026 (Portarias MTE nº 104 e nº 1.758/2026)')
        );

        let enqLinha = (normaInfo || subitemInfo || codigoInfo)
            ? UI.tr(
                UI.td('Enquadramento Legal (Anexo II)') +
                UI.td(
                    (normaInfo ? r.statusBadge(normaInfo, 'primary', 'me-2') : '') +
                    (subitemInfo ? UI.strong('Subitem ' + SstApi.esc(subitemInfo), 'me-2') : '') +
                    (codigoInfo ? ('Cód. ' + UI.code(SstApi.esc(codigoInfo))) : '')
                )
            )
            : '';

        let tabelaParams = UI.div(
            'table-responsive mb-3',
            UI.table(
                UI.thead(UI.tr(
                    UI.th('Parâmetro NR-28 (Anexo I em BTN · MTE 2026)') +
                    UI.th('Valor Aplicado')
                )) +
                UI.tbody(
                    enqLinha +
                    UI.tr(UI.td('Área / Natureza da Infração') + UI.td(UI.strong(SstApi.esc(tipoDesc)))) +
                    UI.tr(UI.td('Grau da Infração (Anexo II)') + UI.td(UI.strong(SstApi.esc(grauDesc)) + (m.reincidente ? r.statusBadge('Teto Reincidência (28.3.1.1)', 'danger', 'ms-2') : ''))) +
                    UI.tr(UI.td('Efetivo Considerado → Faixa NR-28') + UI.td(UI.strong(String(m.total_empregados || 10) + ' empregado(s)') + ' → Faixa ' + UI.code(SstApi.esc(m.faixa_empregados || '1 a 10')))) +
                    UI.tr(UI.td('Intervalo Oficial (Anexo I em BTN)') + UI.td(btnMin.toLocaleString('pt-BR') + ' a ' + btnMax.toLocaleString('pt-BR') + ' BTN (Média: ' + btnMedia.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' BTN)')) +
                    UI.tr(UI.td('BTN Vigente (Bônus do Tesouro Nacional · Mensal)') + UI.td(
                        UI.strong('R$ ' + btnUnit.toFixed(4).replace('.', ',') + ' por BTN') +
                        ' · Comp. ' + SstApi.formatCompetencia(btnComp) +
                        ' (TR ' + btnTr.toFixed(4).replace('.', ',') + '% · Atualização mensal BCB SGS 7811)'
                    ))
                ),
                'table table-sm table-bordered align-middle mb-0'
            )
        );

        let formulaBox = UI.row(
            UI.col(4, UI.div('p-3 border rounded bg-light text-center h-100',
                UI.small('Valor Mínimo', 'text-muted d-block') +
                UI.div('fs-5 fw-bold text-dark', this.formatarMoeda(m.min_reais)) +
                UI.small(btnMin.toLocaleString('pt-BR') + ' BTN × R$ ' + btnUnit.toFixed(4).replace('.', ','), 'text-muted')
            )) +
            UI.col(4, UI.div('p-3 border border-danger rounded bg-danger-subtle text-center h-100',
                UI.small('Valor Estimado (Média)', 'text-danger fw-semibold d-block') +
                UI.div('fs-4 fw-bold text-danger', this.formatarMoeda(m.media_reais)) +
                UI.small(btnMedia.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' BTN × R$ ' + btnUnit.toFixed(4).replace('.', ','), 'text-danger-emphasis')
            )) +
            UI.col(4, UI.div('p-3 border rounded bg-light text-center h-100',
                UI.small('Valor Máximo', 'text-muted d-block') +
                UI.div('fs-5 fw-bold text-dark', this.formatarMoeda(m.max_reais)) +
                UI.small(btnMax.toLocaleString('pt-BR') + ' BTN × R$ ' + btnUnit.toFixed(4).replace('.', ','), 'text-muted')
            )),
            'g-2 mb-3'
        );

        let matrizAnexo1 = this.renderTabelaOficialAnexo1(m.faixa_empregados || '1 a 10', tipoSm, grauI, Boolean(m.reincidente));

        jQuery('#pa-calculo-multa-body').html(resumoTopo + tabelaParams + formulaBox + matrizAnexo1);
        UI.showModal('modal-calculo-multa');
    }

    /**
     * Renderiza a matriz oficial Anexo I da NR-28 (Gradação de Multas em BTN)
     * destacando exatamente a faixa e gravidade aplicadas ao plano selecionado.
     */
    renderTabelaOficialAnexo1(faixaAtiva, tipoAtivo, grauAtivo, reincidente = false)
    {
        let graus = ['I1', 'I2', 'I3', 'I4'];
        let headTop = UI.tr(
            UI.th('Nº de Empregados', 'text-center align-middle bg-light', { rowspan: 2 }) +
            UI.th('SEGURANÇA DO TRABALHO (S)', 'text-center bg-light text-primary', { colspan: 4 }) +
            UI.th('MEDICINA DO TRABALHO (M)', 'text-center bg-light text-info-emphasis', { colspan: 4 })
        );
        let headSub = UI.tr(
            graus.map(function(g) { return UI.th(g, 'text-center bg-light small'); }).join('') +
            graus.map(function(g) { return UI.th(g, 'text-center bg-light small'); }).join('')
        );

        let bodyRows = SstApi.NR28_ANEXO1.map(function(row)
        {
            let ehFaixa = row.faixa === faixaAtiva;
            let cells = UI.td(UI.strong(SstApi.esc(row.label)), ehFaixa ? 'text-center table-warning fw-bold' : 'text-center fw-semibold');
            ['S', 'M'].forEach(function(tp)
            {
                graus.forEach(function(gr)
                {
                    let par = row[tp][gr];
                    let ativo = !reincidente && ehFaixa && tipoAtivo === tp && grauAtivo === gr;
                    let cls = ativo
                        ? 'text-center table-danger text-danger fw-bold border border-2 border-danger'
                        : (ehFaixa ? 'text-center table-warning small' : 'text-center small text-muted');
                    cells += UI.td(par[0].toLocaleString('pt-BR') + '-' + par[1].toLocaleString('pt-BR'), cls);
                });
            });
            return UI.tr(cells);
        }).join('');

        let btnAtual = SstApi.getBtnAtualSync();
        let notaLegal = UI.div(
            'small text-muted mt-2',
            UI.icon('bi-info-circle', 'me-1 text-primary') +
            'Tabela Anexo I expressa em BTN (Portaria DNSST nº 3/1992), convertida mensalmente pelo índice do Bônus do Tesouro Nacional (BTN vigente ' +
            SstApi.formatCompetencia(btnAtual.competencia) + ': R$ ' + Number(btnAtual.valor_btn || 1.8917).toFixed(4).replace('.', ',') + ', atualizado via TR · BCB SGS 7811). ' +
            'Teto item 28.3.1.1: 6.304 BTN (Segurança) / 3.782 BTN (Medicina). ' +
            'NR-28/2026: Portarias MTE nº 104/2026 e nº 1.758/2026.'
        );

        return UI.div(
            'border rounded p-2 bg-white',
            UI.div('d-flex flex-wrap justify-content-between align-items-center mb-2 px-1',
                UI.strong('ANEXO I — GRADAÇÃO DE MULTAS NR-28 (EM BTN)', 'small text-dark') +
                UI.small(reincidente ? 'Teto Reincidência Ativo (28.3.1.1)' : ('Célula destacada: ' + tipoAtivo + ' · ' + grauAtivo + ' · Faixa ' + faixaAtiva), 'text-danger fw-semibold')
            ) +
            UI.div('table-responsive',
                UI.table(
                    UI.thead(headTop + headSub) + UI.tbody(bodyRows),
                    'table table-sm table-bordered align-middle mb-0'
                )
            ) +
            notaLegal
        );
    }

    atualizarBotaoBtnCabecalho()
    {
        let b = SstApi.getBtnAtualSync();
        jQuery('#btn-gerenciar-btn').html(
            UI.icon('bi-currency-exchange', 'me-1') +
            'BTN ' + SstApi.formatCompetencia(b.competencia) + ': R$ ' + Number(b.valor_btn || 1.8917).toFixed(4).replace('.', ',')
        );
    }

    renderModalBtnMensal()
    {
        let r = UI.getRenderer();
        let atual = SstApi.getBtnAtualSync();
        let hist = SstApi.getBtnHistoricoSync();

        jQuery('#pa-btn-kpis').html(
            UI.col(4, r.kpiCard({
                label: 'Valor do BTN Vigente',
                value: 'R$ ' + Number(atual.valor_btn || 1.8917).toFixed(4).replace('.', ','),
                subtitle: 'Competência ' + SstApi.formatCompetencia(atual.competencia),
                icon: 'bi-currency-exchange',
                tone: 'primary'
            })) +
            UI.col(4, r.kpiCard({
                label: 'Taxa Referencial (TR Mensal)',
                value: '+' + Number(atual.tr_percent || 0).toFixed(4).replace('.', ',') + '%',
                subtitle: 'BCB SGS Série 7811',
                icon: 'bi-graph-up-arrow',
                tone: 'navy'
            })) +
            UI.col(4, r.kpiCard({
                label: 'Atualização Programada',
                value: 'Mensal (Auto)',
                subtitle: '1º dia de cada novo mês',
                icon: 'bi-calendar2-check',
                tone: 'primary'
            }))
        );

        jQuery('#btn-manual-comp').val(atual.competencia || SstApi.currentCompetencia());
        jQuery('#btn-manual-valor').val(Number(atual.valor_btn || 1.8917).toFixed(4));
        jQuery('#btn-manual-tr').val(Number(atual.tr_percent || 0).toFixed(4));

        let rows = (hist || []).map(function(h)
        {
            let ehAtual = h.competencia === atual.competencia;
            let tr = Number(h.tr_percent || 0);
            return UI.tr(
                UI.td(UI.strong(SstApi.formatCompetencia(h.competencia)) + (ehAtual ? r.statusBadge('Vigente', 'success', 'ms-2') : '')) +
                UI.td(UI.strong('R$ ' + Number(h.valor_btn || 0).toFixed(4).replace('.', ','))) +
                UI.td((tr >= 0 ? '+' : '') + tr.toFixed(4).replace('.', ',') + '%') +
                UI.td(UI.small(SstApi.esc(h.fonte || 'BCB SGS 7811 · TR Mensal') + (Number(h.manual) === 1 ? ' (Manual)' : ''), 'text-muted')),
                ehAtual ? 'table-success' : ''
            );
        }).join('');
        jQuery('#pa-btn-historico-tbody').html(rows);
    }

    async inicializarCatalogoAnexo2()
    {
        let data = await SstApi.getNr28Anexo2();
        this.anexo2Catalogo = (data && data.anexo2) ? data.anexo2 : {};
        let $selNr = jQuery('#pa-edit-anexo2-nr');
        if (!$selNr.length)
        {
            return;
        }
        $selNr.empty().append(jQuery('<option>', { value: '', text: 'Todas as NRs (5.130 itens)' }));
        Object.keys(this.anexo2Catalogo).forEach(function(nrKey)
        {
            let qtd = (this.anexo2Catalogo[nrKey] || []).length;
            $selNr.append(jQuery('<option>', { value: nrKey, text: nrKey + ' (' + qtd + ' itens)' }));
        }, this);
        this.popularOpcoesAnexo2Modal();
    }

    sincronizarCatalogoAnexo2ComNorma(normaTxt, codAtual)
    {
        if (!this.anexo2Catalogo)
        {
            return;
        }
        let m = String(normaTxt || '').toUpperCase().match(/NR[-\s]?0*(\d+)/);
        let nrKey = m ? ('NR-' + Number(m[1])) : '';
        if (nrKey && this.anexo2Catalogo[nrKey])
        {
            jQuery('#pa-edit-anexo2-nr').val(nrKey);
        }
        else
        {
            jQuery('#pa-edit-anexo2-nr').val('');
        }
        jQuery('#pa-edit-anexo2-busca').val(codAtual || '');
        this.popularOpcoesAnexo2Modal(codAtual || '');
    }

    popularOpcoesAnexo2Modal(codigoPreSel = '')
    {
        let cat = this.anexo2Catalogo || {};
        let nrSel = String(jQuery('#pa-edit-anexo2-nr').val() || '');
        let q = String(jQuery('#pa-edit-anexo2-busca').val() || '').trim().toLowerCase();
        let $selItem = jQuery('#pa-edit-anexo2-item');
        if (!$selItem.length)
        {
            return;
        }

        let lista = [];
        let chaves = nrSel && cat[nrSel] ? [nrSel] : Object.keys(cat);
        for (let k = 0; k < chaves.length; k++)
        {
            let nrKey = chaves[k];
            let arr = cat[nrKey] || [];
            for (let i = 0; i < arr.length; i++)
            {
                let it = arr[i];
                if (q)
                {
                    let hay = (nrKey + ' ' + it[0] + ' ' + it[1]).toLowerCase();
                    if (!hay.includes(q))
                    {
                        continue;
                    }
                }
                lista.push({ nr: nrKey, subitem: it[0], codigo: it[1], grau: it[2], tipo: it[3] });
                if (lista.length >= 150)
                {
                    break;
                }
            }
            if (lista.length >= 150)
            {
                break;
            }
        }

        $selItem.empty();
        if (!lista.length)
        {
            $selItem.append(jQuery('<option>', { value: '', text: 'Nenhum subitem encontrado para o filtro' }));
            return;
        }
        $selItem.append(jQuery('<option>', { value: '', text: 'Selecione um item oficial (' + lista.length + (lista.length >= 150 ? '+' : '') + ' exibidos)...' }));
        lista.forEach(function(item)
        {
            let label = item.nr + ' · ' + item.subitem + ' [' + item.codigo + ' · ' + item.grau + ' · ' + item.tipo + ']';
            if (label.length > 110)
            {
                label = label.substring(0, 107) + '... [' + item.codigo + '·' + item.grau + ']';
            }
            let $opt = jQuery('<option>', { value: item.codigo, text: label })
                .data('nr', item.nr)
                .data('subitem', item.subitem)
                .data('codigo', item.codigo)
                .data('grau', item.grau)
                .data('tipo', item.tipo);
            if (codigoPreSel && codigoPreSel === item.codigo)
            {
                $opt.prop('selected', true);
            }
            $selItem.append($opt);
        });
    }

    atualizarBadgeMultaModal()
    {
        let est = SstApi.calcularMultaNr28Local({
            tipo_sm: jQuery('#pa-edit-nr-tipo').val() || 'S',
            grau_i: jQuery('#pa-edit-nr-grau').val() || 'I2',
            total_empregados: jQuery('#pa-edit-nr-emp').val() || 10,
            reincidencia_confirmada: jQuery('#pa-edit-nr-reinc').val() === '1'
        });
        jQuery('#pa-edit-multa-badge').text(
            this.formatarMoeda(est.min_reais) + ' a ' + this.formatarMoeda(est.max_reais) +
            ' (Média: ' + this.formatarMoeda(est.media_reais) + ' · Faixa ' + est.faixa_empregados + ')'
        );
    }

    formatarMoeda(valor)
    {
        let num = Number(valor || 0);
        return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }
}
