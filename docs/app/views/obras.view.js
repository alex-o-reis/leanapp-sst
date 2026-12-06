/**
 * ObrasView — Gestão completa de Bases Operacionais, Obras, Coordenadores e Gerentes.
 */
class ObrasView extends View
{
    constructor(params)
    {
        super();
        this.params = params || {};
        this.bases = [];
        this.obras = [];
        this.dtObras = null;
        this.renderShell();
        this.carregarDados();
    }

    renderShell()
    {
        let r = UI.getRenderer();
        SstApi.setPageTitle('Bases e Obras', '#/obras');

        let header = r.pageHeader(
            'Bases e Obras',
            'Cadastre bases operacionais, obras, coordenadores responsáveis, gerentes e metas mensais.',
            UI.button('btn-nova-base', UI.icon('bi-diagram-3', 'me-1') + 'Nova Base', 'btn-outline-primary btn-sm') +
            UI.button('btn-nova-obra', UI.icon('bi-plus-lg', 'me-1') + 'Nova Obra', 'btn-primary btn-sm')
        );

        let basesCard = r.card(
            UI.icon('bi-diagram-3', 'me-2') + 'Bases Operacionais',
            UI.div('d-flex flex-wrap gap-2', '', { id: 'obras-bases-badges' }),
            '',
            'mb-4'
        );

        let tabelaCard = r.card(
            UI.icon('bi-building', 'me-2') + 'Obras Cadastradas',
            UI.div('table-responsive',
                UI.table(
                    UI.thead(UI.tr(
                        UI.th('Base') +
                        UI.th('Obra') +
                        UI.th('Coordenador') +
                        UI.th('Gerente') +
                        UI.th('Meta') +
                        UI.th('Status') +
                        UI.th('Ações', 'text-end')
                    )) +
                    UI.tbody('', '', { id: 'obras-tbody' }),
                    'table table-hover align-middle w-100',
                    { id: 'dt-obras' }
                )
            )
        );

        // Modais via UI.modal (zero alert/prompt nativo)
        let modalBase = UI.modal(
            'modal-base',
            'Cadastrar / Editar Base',
            UI.hidden('base-id', '') +
            UI.input('text', 'base-codigo', true, 'Código da Base (ex.: MC3, IGN)', '') +
            UI.input('text', 'base-nome', true, 'Nome da Base', ''),
            UI.button('btn-cancelar-base', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-salvar-base', 'Salvar Base', 'btn-primary')
        );

        let modalObra = UI.modal(
            'modal-obra',
            'Cadastrar / Editar Obra',
            UI.hidden('obra-id', '') +
            r.nativeSelect('obra-base-id', 'Base Operacional', [], true) +
            UI.input('text', 'obra-nome', true, 'Nome da Obra', '') +
            UI.row(
                UI.col(6, UI.input('text', 'obra-coordenador', false, 'Coordenador Responsável', '')) +
                UI.col(6, UI.input('text', 'obra-gerente', false, 'Gerente da Obra', ''))
            ) +
            UI.row(
                UI.col(6, UI.input('number', 'obra-meta', false, 'Meta Mensal (%)', '95', false, '', null, 0, 100, 0.5)) +
                UI.col(6, r.nativeSelect('obra-ativo', 'Situação', [
                    { value: '1', text: 'Ativa' },
                    { value: '0', text: 'Inativa' }
                ]))
            ),
            UI.button('btn-cancelar-obra', 'Cancelar', 'btn-outline-secondary', { 'data-bs-dismiss': 'modal' }) +
            UI.button('btn-salvar-obra', 'Salvar Obra', 'btn-primary')
        );

        jQuery('.conteudo-interno').html(header + basesCard + tabelaCard + modalBase + modalObra);
        this.bindEvents();
    }

    bindEvents()
    {
        let self = this;
        jQuery(document).off('.obrasView');

        jQuery(document).on('click.obrasView', '#btn-nova-base', function()
        {
            jQuery('#base-id').val('');
            jQuery('#base-codigo').val('');
            jQuery('#base-nome').val('');
            UI.showModal('modal-base');
        });

        jQuery(document).on('click.obrasView', '#btn-salvar-base', async function()
        {
            let id = jQuery('#base-id').val();
            let payload = {
                codigo: jQuery('#base-codigo').val(),
                nome: jQuery('#base-nome').val(),
                ativo: 1
            };
            if (id)
            {
                await SstApi.put('bases/' + id, payload);
            }
            else
            {
                await SstApi.post('bases', payload);
            }
            UI.hideModal('modal-base');
            SstApi.toast('Base salva com sucesso!');
            self.carregarDados();
        });

        jQuery(document).on('click.obrasView', '#btn-nova-obra', function()
        {
            self.abrirModalObra(null);
        });

        jQuery(document).on('click.obrasView', '.btn-editar-obra', function()
        {
            let id = Number(jQuery(this).data('id'));
            let obra = self.obras.find(function(o) { return Number(o.id) === id; });
            self.abrirModalObra(obra);
        });

        jQuery(document).on('click.obrasView', '#btn-salvar-obra', async function()
        {
            let id = jQuery('#obra-id').val();
            let payload = {
                base_id: jQuery('#obra-base-id').val(),
                nome: jQuery('#obra-nome').val(),
                coordenador: jQuery('#obra-coordenador').val(),
                gerente: jQuery('#obra-gerente').val(),
                meta_percentual: jQuery('#obra-meta').val(),
                ativo: jQuery('#obra-ativo').val()
            };
            if (id)
            {
                await SstApi.put('obras/' + id, payload);
            }
            else
            {
                await SstApi.post('obras', payload);
            }
            UI.hideModal('modal-obra');
            SstApi.toast('Obra salva com sucesso!');
            self.carregarDados();
        });

        jQuery(document).on('click.obrasView', '.btn-excluir-obra', function()
        {
            let id = Number(jQuery(this).data('id'));
            let nome = jQuery(this).data('nome');
            SstApi.confirm(
                'Excluir Obra',
                'Deseja realmente excluir a obra "' + nome + '"?',
                async function()
                {
                    await SstApi.del('obras/' + id);
                    SstApi.toast('Obra excluída.');
                    self.carregarDados();
                }
            );
        });
    }

    abrirModalObra(obra)
    {
        let $sel = jQuery('#obra-base-id').empty();
        this.bases.forEach(function(b)
        {
            $sel.append(jQuery('<option>', { value: b.id, text: b.codigo + ' — ' + b.nome }));
        });

        if (obra)
        {
            jQuery('#obra-id').val(obra.id);
            jQuery('#obra-base-id').val(obra.base_id);
            jQuery('#obra-nome').val(obra.nome);
            jQuery('#obra-coordenador').val(obra.coordenador || '');
            jQuery('#obra-gerente').val(obra.gerente || '');
            jQuery('#obra-meta').val(obra.meta_percentual || 95);
            jQuery('#obra-ativo').val(String(obra.ativo));
        }
        else
        {
            jQuery('#obra-id').val('');
            jQuery('#obra-nome').val('');
            jQuery('#obra-coordenador').val('');
            jQuery('#obra-gerente').val('');
            jQuery('#obra-meta').val('95');
            jQuery('#obra-ativo').val('1');
        }
        UI.showModal('modal-obra');
    }

    async carregarDados()
    {
        let r = UI.getRenderer();
        let [bases, obras] = await Promise.all([
            SstApi.get('bases'),
            SstApi.get('obras')
        ]);
        this.bases = bases || [];
        this.obras = obras || [];

        let badgesHtml = this.bases.map(function(b)
        {
            return r.statusBadge(SstApi.esc(b.codigo) + ' · ' + SstApi.esc(b.nome), 'navy', 'fs-6 px-3 py-2');
        }).join('');
        jQuery('#obras-bases-badges').html(badgesHtml || UI.span('text-muted small', 'Nenhuma base cadastrada.'));

        if (this.dtObras)
        {
            this.dtObras.destroy();
            this.dtObras = null;
        }

        let rowsHtml = this.obras.map(function(o)
        {
            let statusBadge = Number(o.ativo) === 1
                ? r.statusBadge('Ativa', 'success')
                : r.statusBadge('Inativa', 'secondary');

            let acoes =
                UI.button('', UI.icon('bi-pencil'), 'btn-outline-primary btn-sm me-1 btn-editar-obra', { 'data-id': o.id, title: 'Editar' }) +
                UI.button('', UI.icon('bi-trash'), 'btn-outline-danger btn-sm btn-excluir-obra', { 'data-id': o.id, 'data-nome': o.nome, title: 'Excluir' });

            return UI.tr(
                UI.td(r.statusBadge(SstApi.esc(o.base_codigo || '—'), 'navy')) +
                UI.td(UI.strong(SstApi.esc(o.nome))) +
                UI.td(SstApi.esc(o.coordenador || '—')) +
                UI.td(SstApi.esc(o.gerente || '—')) +
                UI.td(SstApi.formatNota(o.meta_percentual)) +
                UI.td(statusBadge) +
                UI.td(acoes, 'text-end')
            );
        }).join('');

        jQuery('#obras-tbody').html(rowsHtml);
        if (typeof DataTable !== 'undefined')
        {
            this.dtObras = new DataTable('#dt-obras', {
                pageLength: 10,
                language: { url: 'https://cdn.datatables.net/plug-ins/2.1.8/i18n/pt-BR.json' }
            });
        }
    }
}
