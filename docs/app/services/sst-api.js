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
            return SstDemoStore.handle(method, endpoint, data);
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
}
