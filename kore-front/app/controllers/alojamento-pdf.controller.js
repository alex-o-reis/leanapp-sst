class AlojamentoPdfController extends Controller
{
    execute()
    {
        new AlojamentoPdfView(this.params);
    }
}
