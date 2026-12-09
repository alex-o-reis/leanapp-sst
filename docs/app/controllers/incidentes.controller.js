class IncidentesController extends Controller
{
    execute()
    {
        new IncidentesView(this.params);
    }
}
