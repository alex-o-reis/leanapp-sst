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
        { url: 'validacao-auditorias', controller: 'ValidacaoAuditoriasController' },
        { url: 'vistoria-form', controller: 'VistoriaFormController' },
        { url: 'vistoria-form/:id', controller: 'VistoriaFormController' },
        { url: 'tipos-vistoria', controller: 'TiposVistoriaController' },
        { url: 'planos-acao', controller: 'PlanosAcaoController' },
        { url: 'obras', controller: 'ObrasController' },

        // Alojamento
        { url: 'alojamento-dashboard', controller: 'AlojamentoDashboardController' },
        { url: 'alojamento-pdf', controller: 'AlojamentoPdfController' },

        // Efetivo
        { url: 'efetivo', controller: 'EfetivoController' },

        // Incidentes
        { url: 'incidentes-dashboard', controller: 'IncidentesDashboardController' },
        { url: 'incidentes', controller: 'IncidentesController' },
        { url: 'incidente-form', controller: 'IncidenteFormController' },
        { url: 'incidente-form/:id', controller: 'IncidenteFormController' },

        // NR's
        { url: 'nrs-detalhado', controller: 'NrsDetalhadoController' },
        { url: 'nrs-geral', controller: 'NrsGeralController' },
        { url: 'nrs-inspecoes', controller: 'NrsInspecoesController' },
        { url: 'nrs-orientativa', controller: 'NrsOrientativaController' },

        // Acidentes
        { url: 'acidentes-dashboard', controller: 'AcidentesDashboardController' },
        { url: 'acidentes', controller: 'AcidentesController' },
        { url: 'acidente-form', controller: 'AcidenteFormController' },
        { url: 'acidente-form/:id', controller: 'AcidenteFormController' }
    ],

    MENU: [
        { title: 'Visão Geral', url: '#/dashboard', icon: 'bi-speedometer2' },
        {
            title: 'Alojamento',
            url: '#/alojamento-menu',
            icon: 'bi-house-door',
            type: 'submenu',
            children: [
                { title: 'Dashboard Alojamento', url: '#/alojamento-dashboard', icon: 'bi-speedometer2' },
                { title: 'Gerar pdf', url: '#/alojamento-pdf', icon: 'bi-file-earmark-pdf' }
            ]
        },
        {
            title: 'Efetivo',
            url: '#/efetivo-menu',
            icon: 'bi-people',
            type: 'submenu',
            children: [
                { title: 'Cadastro de Efetivo', url: '#/efetivo', icon: 'bi-person-lines-fill' }
            ]
        },
        {
            title: 'Incidentes',
            url: '#/incidentes-menu',
            icon: 'bi-shield-exclamation',
            type: 'submenu',
            children: [
                { title: 'Dashboard incidentes', url: '#/incidentes-dashboard', icon: 'bi-speedometer2' },
                { title: 'Registrar incidente', url: '#/incidente-form', icon: 'bi-plus-circle' },
                { title: 'Lista de incidentes', url: '#/incidentes', icon: 'bi-list-ul' }
            ]
        },
        {
            title: "NR's",
            url: '#/nrs-menu',
            icon: 'bi-journal-check',
            type: 'submenu',
            children: [
                { title: "Dashboard Detalhado NR's", url: '#/nrs-detalhado', icon: 'bi-bar-chart' },
                { title: "Dashboard Geral NR's", url: '#/nrs-geral', icon: 'bi-pie-chart' },
                { title: 'Inspeções de segurança', url: '#/nrs-inspecoes', icon: 'bi-table' },
                { title: 'Inspeção orientativa', url: '#/nrs-orientativa', icon: 'bi-clipboard-data' },
                { title: 'Auditorias', url: '#/vistorias', icon: 'bi-clipboard2-check' },
                { title: 'Validação de Auditorias', url: '#/validacao-auditorias', icon: 'bi-shield-check' },
                { title: 'Tipos de Auditoria', url: '#/tipos-vistoria', icon: 'bi-ui-checks-grid' },
                { title: 'Planos de Ação', url: '#/planos-acao', icon: 'bi-exclamation-triangle' }
            ]
        },
        {
            title: 'Acidentes',
            url: '#/acidentes-menu',
            icon: 'bi-bandaid',
            type: 'submenu',
            children: [
                { title: 'Dashboard de Acidentes', url: '#/acidentes-dashboard', icon: 'bi-speedometer2' },
                { title: 'Lista de acidentes', url: '#/acidentes', icon: 'bi-list-ul' },
                { title: 'Registrar acidente', url: '#/acidente-form', icon: 'bi-plus-circle' }
            ]
        },
        { title: 'Bases e Obras', url: '#/obras', icon: 'bi-building' }
    ]
};
