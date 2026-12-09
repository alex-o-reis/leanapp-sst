class AlojamentoDashboardController extends Controller
{
    execute()
    {
        new AlojamentoDashboardView(this.params);
    }
}
