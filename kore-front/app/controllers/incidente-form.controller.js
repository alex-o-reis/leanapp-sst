class IncidenteFormController extends Controller
{
    execute()
    {
        new IncidenteFormView(this.params);
    }
}
