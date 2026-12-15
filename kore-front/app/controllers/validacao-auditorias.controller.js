class ValidacaoAuditoriasController extends Controller
{
    execute()
    {
        new ValidacaoAuditoriasView(this.params);
    }
}
