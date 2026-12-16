/**
 * ValidacaoAuditoriasView — Cópia da tela de Auditorias destinada à validação/exclusão,
 * permitindo controle granular por alçada de usuário.
 */
class ValidacaoAuditoriasView
{
    constructor(params)
    {
        return new VistoriasView(params, {
            title: 'Validação de Auditorias',
            hash: '#/validacao-auditorias',
            permitirExclusao: true,
            permitirDuplicacao: true
        });
    }
}
