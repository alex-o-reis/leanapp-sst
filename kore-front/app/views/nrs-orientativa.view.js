/**
 * NrsOrientativaView — Matriz de Inspeção Orientativa.
 * Estende NrsInspecoesView reutilizando a matriz comparativa, filtros e relatório fotográfico.
 */
class NrsOrientativaView extends NrsInspecoesView
{
    constructor(params)
    {
        super(params, {
            title: 'Inspeção orientativa',
            hash: '#/nrs-orientativa',
            eyebrow: "SEGURANÇA · DETALHADO NOTAS ORIENTATIVO",
            printTitle: 'INSPEÇÃO ORIENTATIVA',
            tooltip: 'Acompanhamento orientativo e preventivo de campo (sem caráter punitivo).'
        });
    }
}
