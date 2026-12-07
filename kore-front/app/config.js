/**
 * Configuração central da SPA LeanApp SST (Kore Framework).
 * Define rotas hash e itens do menu lateral renderizados no LeanAppRenderer.
 */
const KoreConfig = {
    API_URL: 'http://localhost:8000/',
    APP_NAME: 'LeanApp SST',

    ROUTES: [
        { url: '', controller: 'DashboardController' },
        { url: 'dashboard', controller: 'DashboardController' },
        { url: 'vistorias', controller: 'VistoriasController' },
        { url: 'vistoria-form', controller: 'VistoriaFormController' },
        { url: 'vistoria-form/:id', controller: 'VistoriaFormController' },
        { url: 'tipos-vistoria', controller: 'TiposVistoriaController' },
        { url: 'planos-acao', controller: 'PlanosAcaoController' },
        { url: 'obras', controller: 'ObrasController' }
    ],

    MENU: [
        { title: 'Visão Geral', url: '#/dashboard', icon: 'bi-speedometer2' },
        { title: 'Auditorias', url: '#/vistorias', icon: 'bi-clipboard2-check' },
        { title: 'Tipos de Auditoria', url: '#/tipos-vistoria', icon: 'bi-ui-checks-grid' },
        { title: 'Planos de Ação', url: '#/planos-acao', icon: 'bi-exclamation-triangle' },
        { title: 'Bases e Obras', url: '#/obras', icon: 'bi-building' }
    ]
};
