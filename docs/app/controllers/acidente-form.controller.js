/**
 * AcidenteFormController — Controlador da tela Registrar acidente.
 */
class AcidenteFormController extends Controller
{
    execute()
    {
        new AcidenteFormView(this.params);
    }
}
