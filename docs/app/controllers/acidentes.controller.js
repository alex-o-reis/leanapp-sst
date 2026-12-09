/**
 * AcidentesController — Controlador da tela Lista de acidentes.
 */
class AcidentesController extends Controller
{
    execute()
    {
        new AcidentesView(this.params);
    }
}
