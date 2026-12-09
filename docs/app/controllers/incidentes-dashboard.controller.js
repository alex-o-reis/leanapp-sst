class IncidentesDashboardController extends Controller
{
    execute()
    {
        new IncidentesDashboardView(this.params);
    }
}
