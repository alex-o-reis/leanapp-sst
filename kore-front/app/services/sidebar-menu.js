/**
 * SstSidebar — Aprimora os submenus retráteis da sidebar do LeanApp SST
 * sem alterar os arquivos do núcleo (kore-front/kore/).
 */
class SstSidebar
{
    /**
     * Inicializa observação de renderização do menu e eventos de expandir/recolher.
     */
    static init()
    {
        if (SstSidebar._initialized)
        {
            return;
        }
        SstSidebar._initialized = true;
        SstSidebar.openState = {};

        // Atualiza o layout do submenu sempre que uma rota finalizar a renderização
        if (typeof router !== 'undefined' && typeof router.afterEach === 'function')
        {
            router.afterEach(function()
            {
                SstSidebar.enhance();
            });
        }

        // Delega clique no cabeçalho do submenu para expandir/recolher sem navegar
        jQuery(document).off('click.sstSidebar').on(
            'click.sstSidebar',
            '.kore-menu-container .leanapp-submenu-toggle',
            function(e)
            {
                e.preventDefault();
                let $toggle = jQuery(this);
                let key = $toggle.attr('href') || 'submenu';
                let $group = $toggle.closest('.leanapp-submenu-group');
                let $list = $group.children('.leanapp-submenu-list');
                let isCurrentlyOpen = !$group.hasClass('is-collapsed');
                let nextOpen = !isCurrentlyOpen;

                SstSidebar.openState[key] = nextOpen;
                $group.toggleClass('is-collapsed', !nextOpen);

                let $chevron = $toggle.find('.leanapp-submenu-chevron');
                $chevron
                    .toggleClass('bi-chevron-down', nextOpen)
                    .toggleClass('bi-chevron-right', !nextOpen);

                if (nextOpen)
                {
                    $list.stop(true, true).slideDown(150);
                }
                else
                {
                    $list.stop(true, true).slideUp(150);
                }
            }
        );

        // Observa a montagem inicial do template e recriações da .kore-menu-container
        jQuery(document).ready(function()
        {
            let target = document.querySelector('.conteudo-principal') || document.body;
            let observer = new MutationObserver(function()
            {
                let $menu = jQuery('.kore-menu-container');
                if ($menu.length && $menu.children().length && !$menu.data('sstEnhanced'))
                {
                    SstSidebar.enhance();
                }
            });
            observer.observe(target, { childList: true, subtree: true });
            SstSidebar.enhance();
        });
    }

    /**
     * Aplica estrutura visual retrátil (chevron à esquerda + indicador à direita + guia vertical)
     * sobre os submenus gerados pelo Router do Kore Framework, usando apenas UI.* e jQuery.
     */
    static enhance()
    {
        let $menu = jQuery('.kore-menu-container');
        if (!$menu.length)
        {
            return;
        }

        $menu.data('sstEnhanced', true);

        $menu.children('li.nav-item').each(function()
        {
            let $li = jQuery(this);
            let $subList = $li.children('ul.nav');
            if (!$subList.length)
            {
                return;
            }

            let $toggle = $li.children('a.nav-link');
            let key = $toggle.attr('href') || 'submenu';
            let labelText = $toggle.find('span').first().text().trim() || $toggle.text().trim();

            $li.addClass('leanapp-submenu-group');
            $toggle.addClass('leanapp-submenu-toggle').removeClass('active');
            $subList.addClass('leanapp-submenu-list').removeClass('ps-2 mb-1');

            // Remove estilos inline do router para delegar ao leanapp-theme.css
            $subList.find('a.nav-link').each(function()
            {
                jQuery(this).removeAttr('style').removeClass('py-1 ps-4');
            });

            let hasActiveChild = $subList.find('a.nav-link.active').length > 0;
            if (hasActiveChild)
            {
                SstSidebar.openState[key] = true;
            }
            let isOpen = SstSidebar.openState[key] !== undefined ? SstSidebar.openState[key] : hasActiveChild;

            $li.toggleClass('is-collapsed', !isOpen);
            if (isOpen)
            {
                $subList.show();
            }
            else
            {
                $subList.hide();
            }

            // Monta conteúdo do botão pai via UI.* (zero HTML cru)
            let chevronClass = isOpen
                ? 'bi-chevron-down leanapp-submenu-chevron'
                : 'bi-chevron-right leanapp-submenu-chevron';
            let leftHtml = UI.div(
                'd-flex align-items-center gap-2',
                UI.icon(chevronClass) + UI.span('', SstApi.esc(labelText))
            );
            let dotHtml = hasActiveChild ? UI.span('leanapp-submenu-dot') : '';

            $toggle.empty().append(leftHtml + dotHtml);
        });
    }
}

SstSidebar.init();
