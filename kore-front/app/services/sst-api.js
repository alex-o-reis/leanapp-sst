if (typeof Chart !== 'undefined' && typeof ChartDataLabels !== 'undefined' && !window.__leanappDataLabelsRegistered)
{
    Chart.register(ChartDataLabels);
    window.__leanappDataLabelsRegistered = true;
}

/**
 * SstApi — Serviço centralizado de comunicação HTTP (jQuery AJAX) e utilitários do LeanApp SST.
 */
class SstApi
{
    /**
     * Monta a URL completa para um endpoint da kore-api (ou retorna data URL no modo demo).
     */
    static url(endpoint)
    {
        if (String(endpoint || '').startsWith('data:'))
        {
            return endpoint;
        }
        if (window.KORE_STATIC_DEMO && (String(endpoint || '').startsWith('templates/') || String(endpoint || '').startsWith('data/')))
        {
            return String(endpoint);
        }
        let base = (typeof KoreConfig !== 'undefined' && KoreConfig.API_URL) ? KoreConfig.API_URL : 'http://localhost:8000/';
        if (!base.endsWith('/'))
        {
            base += '/';
        }
        return base + String(endpoint || '').replace(/^\/+/, '');
    }

    /**
     * Executa requisição AJAX genérica (ou delega para SstDemoStore no modo GitHub Pages).
     */
    static request(method, endpoint, data = null)
    {
        if (window.KORE_STATIC_DEMO && typeof SstDemoStore !== 'undefined')
        {
            return Promise.resolve(SstDemoStore.handle(method, endpoint, data)).catch(function(err)
            {
                let msg = (err && err.message) ? err.message : 'Erro no modo demonstração.';
                SstApi.toast(msg, 'danger');
                throw err;
            });
        }
        return new Promise(function(resolve, reject)
        {
            let opts = {
                url: SstApi.url(endpoint),
                method: method,
                dataType: 'json',
                success: function(res)
                {
                    resolve(res);
                },
                error: function(xhr)
                {
                    let msg = 'Erro de comunicação com a API.';
                    if (xhr.responseJSON && (xhr.responseJSON.error || xhr.responseJSON.message))
                    {
                        msg = xhr.responseJSON.error || xhr.responseJSON.message;
                    }
                    SstApi.toast(msg, 'danger');
                    reject(new Error(msg));
                }
            };

            if (data !== null && method !== 'GET')
            {
                opts.contentType = 'application/json; charset=utf-8';
                opts.data = JSON.stringify(data);
            }
            else if (data !== null && method === 'GET')
            {
                opts.data = data;
            }

            jQuery.ajax(opts);
        });
    }

    static get(endpoint, params = null)    { return SstApi.request('GET', endpoint, params); }
    static post(endpoint, body = {})       { return SstApi.request('POST', endpoint, body); }
    static put(endpoint, body = {})        { return SstApi.request('PUT', endpoint, body); }
    static del(endpoint)                   { return SstApi.request('DELETE', endpoint, null); }

    /**
     * Exibe notificação toast não-bloqueante no padrão LeanApp.
     */
    static toast(message, type = 'success')
    {
        if (typeof UI !== 'undefined' && typeof UI.toast === 'function')
        {
            UI.toast('', message, type);
            return;
        }
        console.log('[' + type.toUpperCase() + ']', message);
    }

    /**
     * Exibe um modal de confirmação no padrão LeanApp (substitui confirm() nativo).
     */
    static confirm(title, message, onConfirm)
    {
        let modalId = 'leanapp-global-confirm-modal';
        jQuery('#' + modalId).remove();

        let footer =
            UI.button('btn-leanapp-confirm-cancel', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-leanapp-confirm-ok', 'Confirmar', 'btn-danger');

        let html = UI.modal(modalId, title || 'Confirmar ação', UI.p(SstApi.esc(message), 'mb-0'), footer);
        jQuery('body').append(html);

        jQuery('#btn-leanapp-confirm-ok').off('click').on('click', async function()
        {
            UI.hideModal(modalId);
            if (typeof onConfirm === 'function')
            {
                await onConfirm();
            }
        });

        UI.showModal(modalId);
    }

    /**
     * Exibe duas confirmações sequenciais obrigatórias antes de excluir registros aprovados.
     */
    static confirmDuplo(titulo1, msg1, titulo2, msg2, onConfirm)
    {
        SstApi.confirm(
            titulo1 || '1ª Confirmação — Excluir Registro',
            msg1,
            function()
            {
                let $m1 = jQuery('#leanapp-global-confirm-modal');
                let disparou = false;
                let fallbackTimer = null;
                let abrirSegundoPopup = function()
                {
                    if (disparou)
                    {
                        return;
                    }
                    disparou = true;
                    if (fallbackTimer)
                    {
                        clearTimeout(fallbackTimer);
                    }
                    jQuery('.modal-backdrop').remove();
                    jQuery('body').removeClass('modal-open').css('padding-right', '');
                    SstApi.confirm(
                        titulo2 || '2ª Confirmação — Exclusão Definitiva',
                        msg2,
                        onConfirm
                    );
                };

                if ($m1.length && $m1.hasClass('show'))
                {
                    $m1.one('hidden.bs.modal', abrirSegundoPopup);
                    fallbackTimer = setTimeout(abrirSegundoPopup, 400);
                }
                else
                {
                    abrirSegundoPopup();
                }
            }
        );
    }

    /**
     * Escapa caracteres HTML para exibição segura de textos digitados pelo usuário.
     */
    static esc(str)
    {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /**
     * Formata uma data ISO (YYYY-MM-DD) para o padrão brasileiro (DD/MM/YYYY).
     */
    static formatDate(iso)
    {
        if (!iso)
        {
            return '—';
        }
        let parts = String(iso).substring(0, 10).split('-');
        if (parts.length !== 3)
        {
            return iso;
        }
        return parts[2] + '/' + parts[1] + '/' + parts[0];
    }

    /**
     * Formata uma competência (YYYY-MM) para exibição brasileira (MM/YYYY).
     */
    static formatCompetencia(comp)
    {
        if (!comp)
        {
            return '—';
        }
        let m = String(comp).trim().match(/^(\d{4})-(\d{2})$/);
        if (!m)
        {
            return String(comp);
        }
        return m[2] + '/' + m[1];
    }

    /**
     * Retorna o mês de competência atual (YYYY-MM) no fuso America/Sao_Paulo.
     */
    static currentCompetencia()
    {
        return SstApi.todayIso().substring(0, 7);
    }

    /**
     * Retorna a data atual no fuso America/Sao_Paulo no formato YYYY-MM-DD.
     */
    static todayIso()
    {
        let now = new Date();
        let fmt = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Sao_Paulo',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
        return fmt.format(now);
    }

    /**
     * Formata uma nota percentual (ex.: 92.5 -> "92,5%").
     */
    static formatNota(nota)
    {
        if (nota === null || nota === undefined || nota === '')
        {
            return '—';
        }
        return Number(nota).toFixed(1).replace('.', ',') + '%';
    }

    /**
     * Atualiza o título na barra superior e destaca o link ativo no menu lateral.
     */
    static setPageTitle(title, activeHash)
    {
        jQuery('.page-title').text(title);
        if (activeHash)
        {
            jQuery('.kore-menu-container a').removeClass('active');
            jQuery('.kore-menu-container a[href="' + activeHash + '"]').addClass('active');
        }
    }

    /**
     * Resolve a URL da logomarca oficial da Base (upload customizado, SVG padrão IGN/MC3 ou fallback).
     */
    static getBaseLogoUrl(baseObjOrCode)
    {
        if (baseObjOrCode && typeof baseObjOrCode === 'object')
        {
            if (baseObjOrCode.logo_path)
            {
                return SstApi.url(baseObjOrCode.logo_path);
            }
            let code = String(baseObjOrCode.codigo || baseObjOrCode.base_codigo || '').trim().toUpperCase();
            if (code === 'IGN')
            {
                return 'templates/leanapp/img/bases/logo-ign.svg';
            }
            if (code === 'MC3')
            {
                return 'templates/leanapp/img/bases/logo-mc3.svg';
            }
            return 'templates/leanapp/img/favicon.svg';
        }

        let codigo = String(baseObjOrCode || '').trim().toUpperCase();
        if (codigo === 'IGN')
        {
            return 'templates/leanapp/img/bases/logo-ign.svg';
        }
        if (codigo === 'MC3')
        {
            return 'templates/leanapp/img/bases/logo-mc3.svg';
        }
        return 'templates/leanapp/img/favicon.svg';
    }

    /**
     * Monta o cabeçalho corporativo exclusivo de impressão (com logo da Base e metadados).
     */
    static buildPrintHeader(opts = {})
    {
        let eyebrow = opts.eyebrow || 'SISTEMA DE GESTÃO DE SEGURANÇA DO TRABALHO · SST';
        let title = opts.title || 'RELATÓRIO';
        let subtitle = opts.subtitle || '';
        let baseObj = opts.base || null;
        let baseCodigo = (baseObj && (baseObj.codigo || baseObj.base_codigo)) || opts.baseCodigo || '';
        let baseNome = (baseObj && (baseObj.nome || baseObj.base_nome)) || opts.baseNome || '';
        let logoUrl = SstApi.getBaseLogoUrl(baseObj || baseCodigo);
        let metaItems = Array.isArray(opts.metaItems) ? opts.metaItems : [];

        let metaHtml = '';
        if (metaItems.length)
        {
            let cols = metaItems.map(function(m)
            {
                return UI.div(
                    'leanapp-print-meta-item',
                    UI.span('leanapp-print-meta-label', SstApi.esc(m.label || '')) +
                    UI.span('leanapp-print-meta-value', SstApi.esc(m.value || '—'))
                );
            }).join('');
            metaHtml = UI.div('leanapp-print-meta-grid', cols);
        }

        let leftCol = UI.div(
            'leanapp-print-header-left',
            UI.div('leanapp-print-eyebrow', SstApi.esc(eyebrow)) +
            UI.h2(SstApi.esc(title), 'leanapp-print-title') +
            (subtitle ? UI.div('leanapp-print-subtitle', SstApi.esc(subtitle)) : '') +
            metaHtml
        );

        let rightCol = UI.div(
            'leanapp-print-header-right',
            UI.img(logoUrl, baseCodigo || 'Logo da Base', 'leanapp-print-logo') +
            (baseNome ? UI.div('leanapp-print-base-caption', SstApi.esc(baseNome)) : '')
        );

        return UI.div(
            'print-only leanapp-print-header',
            UI.div('leanapp-print-header-top', leftCol + rightCol) +
            UI.div('leanapp-print-accent-bar', '')
        );
    }

    /**
     * Monta o rodapé padrão de impressão com data de emissão.
     */
    static buildPrintFooter(codigoDoc = '')
    {
        let hoje = SstApi.formatDate(SstApi.todayIso());
        return UI.div(
            'print-only leanapp-print-footer',
            UI.span('', 'LeanApp SST · Relatório Gerencial de Segurança do Trabalho' + (codigoDoc ? ' · ' + SstApi.esc(codigoDoc) : '')) +
            UI.span('', 'Emitido em ' + hoje)
        );
    }

    /**
     * Série mensal oficial base do BTN (Bônus do Tesouro Nacional atualizado pela TR),
     * complementada automaticamente todo mês via Banco Central do Brasil (SGS Série 7811).
     */
    static get BTN_STORAGE_KEY()
    {
        return 'leanapp_sst_btn_mensal_v1';
    }

    static get BTN_SERIE_INICIAL()
    {
        return [
            { competencia: '2025-01', valor_btn: 1.8229, tr_percent: 0.0000, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-02', valor_btn: 1.8253, tr_percent: 0.1317, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-03', valor_btn: 1.8273, tr_percent: 0.1096, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-04', valor_btn: 1.8304, tr_percent: 0.1696, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-05', valor_btn: 1.8335, tr_percent: 0.1694, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-06', valor_btn: 1.8366, tr_percent: 0.1691, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-07', valor_btn: 1.8398, tr_percent: 0.1742, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-08', valor_btn: 1.8430, tr_percent: 0.1739, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-09', valor_btn: 1.8460, tr_percent: 0.1628, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-10', valor_btn: 1.8490, tr_percent: 0.1625, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-11', valor_btn: 1.8520, tr_percent: 0.1622, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2025-12', valor_btn: 1.8556, tr_percent: 0.1944, fonte: 'Tabela Oficial BTN-TR', manual: 0 },
            { competencia: '2026-01', valor_btn: 1.8588, tr_percent: 0.1718, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-02', valor_btn: 1.8610, tr_percent: 0.1207, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-03', valor_btn: 1.8642, tr_percent: 0.1735, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-04', valor_btn: 1.8673, tr_percent: 0.1679, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-05', valor_btn: 1.8704, tr_percent: 0.1687, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-06', valor_btn: 1.8736, tr_percent: 0.1709, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-07', valor_btn: 1.8768, tr_percent: 0.1729, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-08', valor_btn: 1.8800, tr_percent: 0.1693, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-09', valor_btn: 1.8832, tr_percent: 0.1690, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-10', valor_btn: 1.8862, tr_percent: 0.1616, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-11', valor_btn: 1.8885, tr_percent: 0.1196, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 },
            { competencia: '2026-12', valor_btn: 1.8917, tr_percent: 0.1705, fonte: 'Tabela Oficial BTN-TR / BCB SGS 7811', manual: 0 }
        ];
    }

    static getBtnHistoricoSync()
    {
        if (Array.isArray(SstApi._btnHistoricoCache) && SstApi._btnHistoricoCache.length)
        {
            return SstApi._btnHistoricoCache;
        }
        let lista = [];
        try
        {
            let raw = localStorage.getItem(SstApi.BTN_STORAGE_KEY);
            if (raw)
            {
                let parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length)
                {
                    lista = parsed;
                }
            }
        }
        catch (e)
        {
        }
        if (!lista.length)
        {
            lista = SstApi.BTN_SERIE_INICIAL.slice();
            try
            {
                localStorage.setItem(SstApi.BTN_STORAGE_KEY, JSON.stringify(lista));
            }
            catch (e)
            {
            }
        }
        lista.sort(function(a, b) { return String(b.competencia).localeCompare(String(a.competencia)); });
        SstApi._btnHistoricoCache = lista;
        return lista;
    }

    static _salvarBtnHistoricoLocal(lista)
    {
        let limpa = (lista || []).slice().sort(function(a, b)
        {
            return String(b.competencia).localeCompare(String(a.competencia));
        });
        SstApi._btnHistoricoCache = limpa;
        try
        {
            localStorage.setItem(SstApi.BTN_STORAGE_KEY, JSON.stringify(limpa));
        }
        catch (e)
        {
        }
        return limpa;
    }

    static getBtnAtualSync()
    {
        let hist = SstApi.getBtnHistoricoSync();
        let compHoje = SstApi.currentCompetencia();
        let alvo = hist.find(function(x) { return String(x.competencia) === compHoje; })
            || hist.find(function(x) { return String(x.competencia) <= compHoje; })
            || hist[0]
            || { competencia: '2026-12', valor_btn: 1.8917, tr_percent: 0.1705, fonte: 'Tabela Oficial BTN-TR', manual: 0 };
        return {
            competencia: String(alvo.competencia),
            valor_btn: Number(alvo.valor_btn || 1.8917),
            tr_percent: Number(alvo.tr_percent || 0),
            fonte: String(alvo.fonte || 'BCB SGS 7811 · TR Mensal'),
            manual: Number(alvo.manual || 0),
            atualizado_em: alvo.atualizado_em || SstApi.todayIso()
        };
    }

    /**
     * Sincroniza automaticamente o BTN mensal no início de cada novo mês (ou quando solicitado).
     * Em ambiente PHP consulta /planosacao/btn; no modo estático ou offline consulta a API do BCB (SGS 7811).
     */
    static async sincronizarBtnMensal(forcar = false, manualOpts = null)
    {
        if (!window.KORE_STATIC_DEMO)
        {
            try
            {
                let res = (forcar || manualOpts)
                    ? await SstApi.post('planosacao/btnsincronizar', manualOpts ? Object.assign({ modo: 'manual' }, manualOpts) : { modo: 'auto' })
                    : await SstApi.get('planosacao/btn');
                if (res && Array.isArray(res.historico) && res.historico.length)
                {
                    SstApi._salvarBtnHistoricoLocal(res.historico);
                }
                else if (res && res.atual)
                {
                    let cur = SstApi.getBtnHistoricoSync().filter(function(x) { return x.competencia !== res.atual.competencia; });
                    cur.push(res.atual);
                    SstApi._salvarBtnHistoricoLocal(cur);
                }
                return res;
            }
            catch (e)
            {
            }
        }

        let hist = SstApi.getBtnHistoricoSync().slice();
        if (manualOpts && manualOpts.competencia && Number(manualOpts.valor_btn) > 0)
        {
            let compM = String(manualOpts.competencia).trim();
            let valM = Math.round(Number(manualOpts.valor_btn) * 10000) / 10000;
            let trM = manualOpts.tr_percent !== undefined ? Math.round(Number(manualOpts.tr_percent) * 10000) / 10000 : 0;
            hist = hist.filter(function(x) { return x.competencia !== compM; });
            hist.push({
                competencia: compM,
                valor_btn: valM,
                tr_percent: trM,
                fonte: 'Ajuste Manual do Engenheiro',
                manual: 1,
                atualizado_em: SstApi.todayIso()
            });
            let salvo = SstApi._salvarBtnHistoricoLocal(hist);
            let atualM = SstApi.getBtnAtualSync();
            return {
                message: 'BTN da competência ' + compM + ' atualizado para R$ ' + valM.toFixed(4).replace('.', ','),
                atual: atualM,
                historico: salvo
            };
        }

        let compHoje = SstApi.currentCompetencia();
        let jaTemHoje = hist.some(function(x) { return x.competencia === compHoje; });
        if (jaTemHoje && !forcar)
        {
            return {
                sincronizado: false,
                novos_meses: 0,
                message: 'BTN da competência ' + compHoje + ' já está atualizado.',
                atual: SstApi.getBtnAtualSync(),
                historico: hist
            };
        }

        try
        {
            let resp = await fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.7811/dados/ultimos/20?formato=json');
            if (!resp.ok)
            {
                throw new Error('HTTP ' + resp.status);
            }
            let serie = await resp.json();
            let trMap = {};
            (Array.isArray(serie) ? serie : []).forEach(function(p)
            {
                let m = String(p.data || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
                if (m)
                {
                    trMap[m[3] + '-' + m[2]] = Number(String(p.valor || 0).replace(',', '.'));
                }
            });
            let ordenados = hist.slice().sort(function(a, b) { return String(a.competencia).localeCompare(String(b.competencia)); });
            let ultimo = ordenados.length ? ordenados[ordenados.length - 1] : { competencia: '2026-12', valor_btn: 1.8917 };
            let ultimaComp = String(ultimo.competencia);
            let btnCorrente = Number(ultimo.valor_btn || 1.8917);
            let novos = 0;

            Object.keys(trMap).sort().forEach(function(comp)
            {
                let trPct = trMap[comp];
                if (comp <= ultimaComp)
                {
                    return;
                }
                btnCorrente = Math.round(btnCorrente * (1 + (trPct / 100)) * 10000) / 10000;
                hist.push({
                    competencia: comp,
                    valor_btn: btnCorrente,
                    tr_percent: Math.round(trPct * 10000) / 10000,
                    fonte: 'BCB SGS 7811 · Atualização Automática',
                    manual: 0,
                    atualizado_em: SstApi.todayIso()
                });
                ultimaComp = comp;
                novos++;
            });

            let salvoHist = SstApi._salvarBtnHistoricoLocal(hist);
            return {
                sincronizado: true,
                novos_meses: novos,
                message: novos > 0
                    ? (novos + ' nova(s) competência(s) do BTN atualizada(s) via Banco Central!')
                    : 'Base do BTN conferida com o Banco Central (SGS 7811); índice vigente atualizado.',
                atual: SstApi.getBtnAtualSync(),
                historico: salvoHist
            };
        }
        catch (err)
        {
            return {
                sincronizado: false,
                novos_meses: 0,
                message: 'Mantido o BTN local vigente (sem resposta da API BCB no momento).',
                atual: SstApi.getBtnAtualSync(),
                historico: hist
            };
        }
    }

    /**
     * Tabela oficial Anexo I da NR-28 (Gradação de Multas em BTN — Bônus do Tesouro Nacional).
     * Fonte: NR-28 Atualizada 2026 (Portarias MTE nº 104 e nº 1.758/2026).
     */
    static get NR28_ANEXO1()
    {
        return [
            { faixa: '1 a 10',    label: '01-10',        S: { I1: [630, 729],   I2: [1129, 1393], I3: [1691, 2091], I4: [2252, 2792] }, M: { I1: [378, 428], I2: [676, 839],   I3: [1015, 1254], I4: [1350, 1680] } },
            { faixa: '11 a 25',   label: '11-25',        S: { I1: [730, 830],   I2: [1394, 1664], I3: [2092, 2495], I4: [2793, 3334] }, M: { I1: [429, 498], I2: [840, 1002],  I3: [1255, 1500], I4: [1681, 1998] } },
            { faixa: '26 a 50',   label: '26-50',        S: { I1: [831, 936],   I2: [1665, 1935], I3: [2496, 2898], I4: [3335, 3876] }, M: { I1: [499, 580], I2: [1003, 1166], I3: [1501, 1746], I4: [1999, 2320] } },
            { faixa: '51 a 100',  label: '51-100',       S: { I1: [964, 1104],  I2: [1936, 2200], I3: [2899, 3302], I4: [3877, 4418] }, M: { I1: [581, 662], I2: [1167, 1324], I3: [1747, 1986], I4: [2321, 2648] } },
            { faixa: '101 a 250', label: '101-250',      S: { I1: [1105, 1241], I2: [2201, 2471], I3: [3303, 3718], I4: [4419, 4948] }, M: { I1: [663, 744], I2: [1325, 1482], I3: [1987, 2225], I4: [2649, 2976] } },
            { faixa: '251 a 500', label: '251-500',      S: { I1: [1242, 1374], I2: [2472, 2748], I3: [3719, 4121], I4: [4949, 5490] }, M: { I1: [745, 826], I2: [1483, 1646], I3: [2226, 2471], I4: [2977, 3297] } },
            { faixa: '501 a 1000',label: '501-1000',     S: { I1: [1375, 1507], I2: [2749, 3020], I3: [4122, 4525], I4: [5491, 6033] }, M: { I1: [827, 906], I2: [1647, 1810], I3: [2472, 2717], I4: [3298, 3618] } },
            { faixa: '> 1000',    label: 'Mais de 1000', S: { I1: [1508, 1646], I2: [3021, 3284], I3: [4526, 4929], I4: [6034, 6304] }, M: { I1: [907, 990], I2: [1811, 1973], I3: [2718, 2957], I4: [3619, 3782] } }
        ];
    }

    static obterFaixaNr28(emp)
    {
        let n = Number(emp || 0);
        if (n <= 10) return '1 a 10';
        if (n <= 25) return '11 a 25';
        if (n <= 50) return '26 a 50';
        if (n <= 100) return '51 a 100';
        if (n <= 250) return '101 a 250';
        if (n <= 500) return '251 a 500';
        if (n <= 1000) return '501 a 1000';
        return '> 1000';
    }

    static calcularMultaNr28Local(ctx = {})
    {
        let tipo = String(ctx.tipo_sm || 'S').trim().toUpperCase() === 'M' ? 'M' : 'S';
        let grau = ['I1', 'I2', 'I3', 'I4'].includes(String(ctx.grau_i || '').trim().toUpperCase())
            ? String(ctx.grau_i).trim().toUpperCase()
            : 'I2';
        let emp = Math.max(1, Number(ctx.total_empregados || 10));
        let faixa = SstApi.obterFaixaNr28(emp);
        let reinc = Boolean(Number(ctx.reincidente) === 1 || Number(ctx.reincidencia_confirmada) === 1 || ctx.reincidente === true);
        let btnMin = 0;
        let btnMax = 0;
        if (reinc)
        {
            let teto = tipo === 'M' ? 3782 : 6304;
            btnMin = teto;
            btnMax = teto;
        }
        else
        {
            let row = SstApi.NR28_ANEXO1.find(function(x) { return x.faixa === faixa; }) || SstApi.NR28_ANEXO1[0];
            let par = row[tipo][grau];
            btnMin = par[0];
            btnMax = par[1];
        }
        let btnInfo = SstApi.getBtnAtualSync();
        let f = Number(ctx.btn_valor || btnInfo.valor_btn || 1.8917);
        return {
            tipo_sm: tipo,
            grau_i: grau,
            total_empregados: emp,
            faixa_empregados: faixa,
            reincidente: reinc,
            btn_min: btnMin,
            btn_max: btnMax,
            btn_valor: f,
            btn_competencia: btnInfo.competencia,
            btn_tr_percent: btnInfo.tr_percent,
            btn_fonte: btnInfo.fonte,
            min_reais: Math.round(btnMin * f * 100) / 100,
            max_reais: Math.round(btnMax * f * 100) / 100,
            media_reais: Math.round(((btnMin + btnMax) / 2) * f * 100) / 100
        };
    }

    static async getNr28Anexo2()
    {
        if (SstApi._nr28Anexo2Cache)
        {
            return SstApi._nr28Anexo2Cache;
        }
        if (!SstApi._nr28Anexo2Promise)
        {
            SstApi._nr28Anexo2Promise = fetch('data/nr28_anexo2_2026.json')
                .then(function(res)
                {
                    if (!res.ok)
                    {
                        throw new Error('HTTP ' + res.status);
                    }
                    return res.json();
                })
                .then(function(json)
                {
                    SstApi._nr28Anexo2Cache = json;
                    return json;
                })
                .catch(function()
                {
                    return { meta: {}, anexo2: {} };
                });
        }
        return SstApi._nr28Anexo2Promise;
    }
}
