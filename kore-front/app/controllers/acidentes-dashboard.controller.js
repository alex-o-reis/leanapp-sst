/**
 * AcidentesDashboardController — Controlador da tela Dashboard de Acidentes.
 */
class AcidentesDashboardController extends Controller
{
    execute()
    {
        new AcidentesDashboardView(this.params);
    }
}
