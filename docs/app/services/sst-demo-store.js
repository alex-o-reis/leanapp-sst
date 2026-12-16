/**
 * SstDemoStore — Backend simulado em localStorage para demonstração estática (GitHub Pages).
 * Ativado somente quando window.KORE_STATIC_DEMO === true.
 * Mantém 100% da interface REST do kore-api para que o engenheiro teste todas as telas online.
 */
class SstDemoStore
{
    static STORAGE_KEY = 'leanapp_sst_demo_db_v8';
    static _initPromise = null;
    static _snapshots = null;
    static BTN_PADRAO_REAIS = 1.8917;
    static NR28_TABELA = {
        S: {
            '1 a 10':    { I1: [630, 729],   I2: [1129, 1393], I3: [1691, 2091], I4: [2252, 2792] },
            '11 a 25':   { I1: [730, 830],   I2: [1394, 1664], I3: [2092, 2495], I4: [2793, 3334] },
            '26 a 50':   { I1: [831, 936],   I2: [1665, 1935], I3: [2496, 2898], I4: [3335, 3876] },
            '51 a 100':  { I1: [964, 1104],  I2: [1936, 2200], I3: [2899, 3302], I4: [3877, 4418] },
            '101 a 250': { I1: [1105, 1241], I2: [2201, 2471], I3: [3303, 3718], I4: [4419, 4948] },
            '251 a 500': { I1: [1242, 1374], I2: [2472, 2748], I3: [3719, 4121], I4: [4949, 5490] },
            '501 a 1000':{ I1: [1375, 1507], I2: [2749, 3020], I3: [4122, 4525], I4: [5491, 6033] },
            '> 1000':    { I1: [1508, 1646], I2: [3021, 3284], I3: [4526, 4929], I4: [6034, 6304] }
        },
        M: {
            '1 a 10':    { I1: [378, 428],   I2: [676, 839],   I3: [1015, 1254], I4: [1350, 1680] },
            '11 a 25':   { I1: [429, 498],   I2: [840, 1002],  I3: [1255, 1500], I4: [1681, 1998] },
            '26 a 50':   { I1: [499, 580],   I2: [1003, 1166], I3: [1501, 1746], I4: [1999, 2320] },
            '51 a 100':  { I1: [581, 662],   I2: [1167, 1324], I3: [1747, 1986], I4: [2321, 2648] },
            '101 a 250': { I1: [663, 744],   I2: [1325, 1482], I3: [1987, 2225], I4: [2649, 2976] },
            '251 a 500': { I1: [745, 826],   I2: [1483, 1646], I3: [2226, 2471], I4: [2977, 3297] },
            '501 a 1000':{ I1: [827, 906],   I2: [1647, 1810], I3: [2472, 2717], I4: [3298, 3618] },
            '> 1000':    { I1: [907, 990],   I2: [1811, 1973], I3: [2718, 2957], I4: [3619, 3782] }
        }
    };

    static obterFaixaNr28(emp)
    {
        if (emp <= 10) return '1 a 10';
        if (emp <= 25) return '11 a 25';
        if (emp <= 50) return '26 a 50';
        if (emp <= 100) return '51 a 100';
        if (emp <= 250) return '101 a 250';
        if (emp <= 500) return '251 a 500';
        if (emp <= 1000) return '501 a 1000';
        return '> 1000';
    }

    static calcularMultaNr28(ctx)
    {
        let tipoRaw = String(ctx.tipo_sm || '').trim().toUpperCase();
        let grauRaw = String(ctx.grau_i || '').trim().toUpperCase();
        let normaTxt = String(ctx.norma || ctx.norma_referencia || '').trim().toUpperCase();
        let descTxt = String((ctx.assunto || '') + ' ' + (ctx.item_descricao_snapshot || '')).trim().toUpperCase();

        let temEnq = (tipoRaw === 'S' || tipoRaw === 'M') && ['I1', 'I2', 'I3', 'I4'].includes(grauRaw);
        let tipoSm = tipoRaw;
        if (tipoSm !== 'S' && tipoSm !== 'M')
        {
            let ehMed = normaTxt.includes('NR-07') || normaTxt.includes('NR-7') ||
                /\b(ASO|PCMSO|ATESTADO DE SA[ÚU]DE|EXAME M[ÉE]DICO|SA[ÚU]DE OCUPACIONAL|AUDIOMETRIA)\b/.test(descTxt);
            tipoSm = ehMed ? 'M' : 'S';
        }

        let reincidente = Boolean(ctx.reincidencia_confirmada) || ctx.item_status === 'reincidente';
        let grauI = ['I1', 'I2', 'I3', 'I4'].includes(grauRaw)
            ? grauRaw
            : ((Number(ctx.peso_snapshot || 1) >= 2 || reincidente) ? 'I3' : 'I2');

        let emp = Number(ctx.total_empregados || 0);
        if (emp <= 0) emp = Number(ctx.qtd_trabalhadores || 0);
        if (emp <= 0) emp = Number(ctx.efetivo_proprio || 0) + Number(ctx.efetivo_terceiro || 0);
        if (emp <= 0) emp = Number(ctx.efetivo_obra || 0);
        if (emp <= 0) emp = 10;

        let faixa = SstDemoStore.obterFaixaNr28(emp);
        let btnMin = 0;
        let btnMax = 0;
        if (reincidente)
        {
            let teto = tipoSm === 'M' ? 3782 : 6304;
            btnMin = teto;
            btnMax = teto;
        }
        else
        {
            let pair = SstDemoStore.NR28_TABELA[tipoSm][faixa][grauI];
            btnMin = pair[0];
            btnMax = pair[1];
        }

        let btnInfo = (typeof SstApi !== 'undefined' && SstApi.getBtnAtualSync)
            ? SstApi.getBtnAtualSync()
            : { competencia: '2026-12', valor_btn: SstDemoStore.BTN_PADRAO_REAIS, tr_percent: 0.1705, fonte: 'Tabela Oficial BTN-TR' };
        let btnValor = Number(btnInfo.valor_btn || SstDemoStore.BTN_PADRAO_REAIS);

        return {
            tipo_sm: tipoSm,
            grau_i: grauI,
            total_empregados: emp,
            faixa_empregados: faixa,
            reincidente: reincidente,
            btn_min: btnMin,
            btn_max: btnMax,
            btn_valor: btnValor,
            btn_competencia: btnInfo.competencia,
            btn_tr_percent: Number(btnInfo.tr_percent || 0),
            btn_fonte: btnInfo.fonte || 'Tabela Oficial BTN-TR',
            min_reais: Math.round(btnMin * btnValor * 100) / 100,
            max_reais: Math.round(btnMax * btnValor * 100) / 100,
            media_reais: Math.round(((btnMin + btnMax) / 2) * btnValor * 100) / 100,
            subitem_legal: String(ctx.subitem_legal || ctx.nr_subitem_legal || '').trim(),
            codigo_infracao: String(ctx.codigo_infracao || ctx.nr_codigo_infracao || '').trim(),
            versao_norma: 'NR-28 Atualizada 2026 (Portarias MTE nº 104 e nº 1.758/2026)',
            fonte: temEnq ? 'enquadramento' : 'estimativa'
        };
    }

    static async ensureDb()
    {
        if (SstDemoStore._initPromise)
        {
            return SstDemoStore._initPromise;
        }

        SstDemoStore._initPromise = (async function()
        {
            let raw = localStorage.getItem(SstDemoStore.STORAGE_KEY);
            if (raw)
            {
                try
                {
                    let parsed = JSON.parse(raw);
                    if (parsed && Array.isArray(parsed.tipos_vistoria) && parsed.tipos_vistoria.length >= 2 && Array.isArray(parsed.efetivo_lista) && parsed.efetivo_lista.length > 0)
                    {
                        let precisaPesos = parsed.tipos_vistoria.some(function(tp)
                        {
                            return Array.isArray(tp.grupos) &&
                                tp.grupos.some(function(gr) { return !gr.peso_grupo; });
                        });
                        if (precisaPesos)
                        {
                            try
                            {
                                let [secPadrao, secAloj] = await Promise.all([
                                    fetch('data/auditoria_padrao.json').then(function(r) { return r.json(); }),
                                    fetch('data/alojamento_padrao.json').then(function(r) { return r.json(); })
                                ]);
                                let normNome = function(s) { return String(s || '').trim().toUpperCase().replace(/\s+/g, ' '); };
                                let mapaPesos = {};
                                (secPadrao || []).forEach(function(sc)
                                {
                                    if (sc && sc.title && Number(sc.peso_grupo) > 0) mapaPesos[normNome(sc.title)] = Number(sc.peso_grupo);
                                });
                                let mapaAloj = {};
                                (secAloj || []).forEach(function(sc)
                                {
                                    if (sc && sc.title) mapaAloj[normNome(sc.title)] = Number(sc.peso_grupo || 1);
                                });
                                let mudouAlgo = false;
                                parsed.tipos_vistoria.forEach(function(tp)
                                {
                                    let isAloj = tp.codigo === 'alojamento_padrao' || /alojamento/i.test(tp.nome || '');
                                    (tp.grupos || []).forEach(function(gr)
                                    {
                                        if (isAloj && !gr.peso_grupo)
                                        {
                                            gr.peso_grupo = mapaAloj[normNome(gr.nome)] || 1;
                                            mudouAlgo = true;
                                        }
                                        else if (!isAloj && !gr.peso_grupo && mapaPesos[normNome(gr.nome)])
                                        {
                                            gr.peso_grupo = mapaPesos[normNome(gr.nome)];
                                            mudouAlgo = true;
                                        }
                                    });
                                });
                                if (mudouAlgo) SstDemoStore.saveDb(parsed);
                            }
                            catch (err) {}
                        }
                        let compFix = false;
                        let mapaIt = {};
                        (parsed.tipos_vistoria || []).forEach(function(tp)
                        {
                            (tp.grupos || []).forEach(function(gr)
                            {
                                (gr.itens || []).forEach(function(it)
                                {
                                    mapaIt[Number(it.id)] = gr;
                                });
                            });
                        });
                        (parsed.vistorias || []).forEach(function(v)
                        {
                            if (!v.competencia && v.data_vistoria)
                            {
                                v.competencia = String(v.data_vistoria).substring(0, 7);
                                compFix = true;
                            }
                            Object.values(v.respostas || {}).forEach(function(r)
                            {
                                if (r && (!r.grupo_id || !r.grupo_nome_snapshot) && mapaIt[Number(r.item_id)])
                                {
                                    let gr = mapaIt[Number(r.item_id)];
                                    r.grupo_id = gr.id;
                                    r.grupo_codigo_snapshot = gr.codigo || '';
                                    r.grupo_nome_snapshot = gr.nome || '';
                                    if (!r.grupo_peso_snapshot && gr.peso_grupo) r.grupo_peso_snapshot = Number(gr.peso_grupo);
                                    compFix = true;
                                }
                            });
                        });
                        if (compFix) SstDemoStore.saveDb(parsed);
                        return parsed;
                    }
                }
                catch (e) {}
            }

            // Carrega os dois checklists padrão (Auditoria Padrão e Alojamento Padrão) e snapshots SST
            let [secCrit, secAloj, snaps] = await Promise.all([
                fetch('data/auditoria_padrao.json').then(function(r) { return r.json(); }),
                fetch('data/alojamento_padrao.json').then(function(r) { return r.json(); }),
                fetch('data/demo_snapshots.json').then(function(r) { return r.json(); }).catch(function() { return {}; })
            ]);
            SstDemoStore._snapshots = snaps || {};

            let nextGroupId = 1;
            let nextItemId = 1;

            let mapSections = function(sections)
            {
                return (sections || []).map(function(s, gIdx)
                {
                    let gid = nextGroupId++;
                    return {
                        id: gid,
                        codigo: String(s.id || String(gIdx + 1).padStart(2, '0')),
                        nome: String(s.title || ('Grupo ' + (gIdx + 1))),
                        peso_grupo: s.peso_grupo ? Number(s.peso_grupo) : null,
                        ordem: gIdx + 1,
                        ativo: 1,
                        itens: (s.items || []).map(function(it, iIdx)
                        {
                            return {
                                id: nextItemId++,
                                grupo_id: gid,
                                codigo: String(it.id || (s.id + '-' + String(iIdx + 1).padStart(3, '0'))),
                                descricao: String(it.text || ''),
                                peso: Number(it.weight || 1),
                                norma_referencia: '',
                                ordem: iIdx + 1,
                                ativo: 1
                            };
                        })
                    };
                });
            };

            let db = {
                seq: { bases: 3, obras: 5, tipos: 3, grupos: nextGroupId, itens: nextItemId, vistorias: 3, respostas: 10, fotos: 10, planos: 10, evidencias: 10 },
                bases: [
                    { id: 1, codigo: 'MC3', nome: 'Base MC3', logo_path: 'templates/leanapp/img/bases/logo-mc3.svg', logo_url: 'templates/leanapp/img/bases/logo-mc3.svg', ativo: 1 },
                    { id: 2, codigo: 'IGN', nome: 'Base IGN', logo_path: 'templates/leanapp/img/bases/logo-ign.svg', logo_url: 'templates/leanapp/img/bases/logo-ign.svg', ativo: 1 }
                ],
                obras: [
                    { id: 1, base_id: 1, nome: 'Morada do Sol', empresa: 'MC3 Engenharia', coordenador: 'Carlos Alexandre Azevedo Genovez', gerente: 'Gerente Morada do Sol', meta_percentual: 95, ativo: 1 },
                    { id: 2, base_id: 1, nome: 'Parque Pontal', empresa: 'MC3 Engenharia', coordenador: 'Carlos Alexandre Azevedo Genovez', gerente: 'Gerente Parque Pontal', meta_percentual: 95, ativo: 1 },
                    { id: 3, base_id: 1, nome: 'Unik Imigrantes', empresa: 'MC3 Engenharia', coordenador: 'Carlos Alexandre Azevedo Genovez', gerente: 'Gerente Unik Imigrantes', meta_percentual: 95, ativo: 1 },
                    { id: 4, base_id: 2, nome: 'Lumy Brick', empresa: 'IGN Construtora', coordenador: 'Coordenação IGN', gerente: 'Gerente Lumy Brick', meta_percentual: 95, ativo: 1 }
                ],
                tipos_vistoria: [
                    {
                        id: 1,
                        codigo: 'auditoria_padrao',
                        nome: 'Auditoria Padrão',
                        descricao: 'Checklist padrão completo de segurança da obra (93 grupos e 742 critérios). Duplique este modelo para criar suas próprias vistorias.',
                        permite_nr28: 1,
                        permite_plano_acao: 1,
                        peso_parcial_fator: 0.5,
                        eh_padrao: 1,
                        aprovado: 0,
                        versao_revisao: 0,
                        ativo: 1,
                        grupos: mapSections(secCrit)
                    },
                    {
                        id: 2,
                        codigo: 'alojamento_padrao',
                        nome: 'Check List Padrão de Alojamento',
                        descricao: 'Checklist padrão dedicado para auditoria de alojamentos (12 grupos e 133 critérios). Duplique este modelo para criar suas próprias vistorias.',
                        permite_nr28: 1,
                        permite_plano_acao: 1,
                        peso_parcial_fator: 0.5,
                        eh_padrao: 1,
                        aprovado: 0,
                        versao_revisao: 0,
                        ativo: 1,
                        grupos: mapSections(secAloj)
                    }
                ],
                vistorias: [],
                acidentes: (snaps && Array.isArray(snaps.acidentes_lista)) ? snaps.acidentes_lista : (snaps && snaps.acidentes_lista ? [snaps.acidentes_lista] : []),
                acidente_detalhe_1: (snaps && snaps.acidente_1) ? snaps.acidente_1 : null,
                acidentes_hht: (snaps && Array.isArray(snaps.acidentes_hht_4)) ? snaps.acidentes_hht_4 : [],
                incidentes: [],
                efetivo_lista: (snaps && Array.isArray(snaps.efetivo_lista)) ? snaps.efetivo_lista : [],
                efetivo_4: (snaps && snaps.efetivo_4) ? snaps.efetivo_4 : null,
                snapshots: snaps || {}
            };

            // Popula auditorias e planos de ação iniciais para visualização imediata na Demo
            let g0 = db.tipos_vistoria[0].grupos[0];
            let g1 = db.tipos_vistoria[0].grupos[1] || g0;
            let it0 = g0.itens[0];
            let it1 = g0.itens[1] || it0;
            let it2 = g0.itens[2] || it0;
            let it3 = (g1.itens && g1.itens[0]) ? g1.itens[0] : it0;
            let svgEv = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#f0fdf4" stroke="#166534"/><text x="160" y="92" font-family="Arial" font-size="16" font-weight="bold" fill="#166534" text-anchor="middle">Evidência de Correção SST</text></svg>');

            db.vistorias = [
                {
                    id: 1,
                    tipo_vistoria_id: 1,
                    base_id: 2,
                    obra_id: 4,
                    data_vistoria: '2026-12-09',
                    competencia: '2026-12',
                    auditor: 'Carlos Genovez',
                    etapa_obra: 'Estrutura / Alvenaria',
                    turno: 'Manhã',
                    efetivo_proprio: 30,
                    efetivo_terceiro: 16,
                    qtd_trabalhadores: 46,
                    situacao: 'concluida',
                    observacoes_gerais: 'Auditoria de rotina com verificação NR-07 e NR-18.',
                    total_itens: 445,
                    itens_respondidos: 4,
                    itens_conformes: 2,
                    itens_parciais: 0,
                    itens_nao_conformes: 2,
                    itens_reincidentes: 0,
                    nota_ponderada: 50.0,
                    respostas: {}
                },
                {
                    id: 2,
                    tipo_vistoria_id: 1,
                    base_id: 1,
                    obra_id: 1,
                    data_vistoria: '2026-12-10',
                    competencia: '2026-12',
                    auditor: 'Carlos Genovez',
                    etapa_obra: 'Acabamento',
                    turno: 'Tarde',
                    efetivo_proprio: 42,
                    efetivo_terceiro: 20,
                    qtd_trabalhadores: 62,
                    situacao: 'concluida',
                    observacoes_gerais: 'Conformidade geral excelente.',
                    total_itens: 445,
                    itens_respondidos: 2,
                    itens_conformes: 2,
                    itens_parciais: 0,
                    itens_nao_conformes: 0,
                    itens_reincidentes: 0,
                    nota_ponderada: 100.0,
                    respostas: {}
                }
            ];

            db.vistorias[0].respostas[it0.id] = {
                id: 1, grupo_id: g0.id, grupo_codigo_snapshot: g0.codigo, grupo_nome_snapshot: g0.nome, grupo_peso_snapshot: g0.peso_grupo || null,
                item_id: it0.id, item_codigo_snapshot: it0.codigo,
                item_descricao_snapshot: 'ASO - ATESTADO DE SAÚDE OCUPACIONAL',
                peso_snapshot: Number(it0.peso || 1), status: 'nao_conforme',
                observacao: 'Identificado colaborador sem ASO atualizado em frente de serviço.',
                fotos: [],
                plano_acao: {
                    id: 1, resposta_id: 1, vistoria_id: 1,
                    assunto: 'ASO - ATESTADO DE SAÚDE OCUPACIONAL',
                    empresa: 'JV ALVES', responsavel: 'João',
                    descricao_achado: 'Identificado colaborador sem ASO atualizado em frente de serviço.',
                    acao_corretiva: 'Solicitar à empreiteira apresentação imediata do ASO vigente.',
                    prazo: '2026-12-20', data_conclusao: '', status: 'Aberta',
                    observacoes_fechamento: '',
                    evidencias: []
                },
                nr28: { norma: 'NR-07', tipo_sm: 'M', grau_i: 'I2', total_empregados: 46, reincidencia_confirmada: 0 }
            };
            db.vistorias[0].respostas[it1.id] = {
                id: 2, grupo_id: g0.id, grupo_codigo_snapshot: g0.codigo, grupo_nome_snapshot: g0.nome, grupo_peso_snapshot: g0.peso_grupo || null,
                item_id: it1.id, item_codigo_snapshot: it1.codigo,
                item_descricao_snapshot: it1.descricao || 'Treinamento admissional NR-18 e ordem de serviço.',
                peso_snapshot: Number(it1.peso || 1), status: 'nao_conforme',
                observacao: 'Falta evidência de integração assinada de dois terceiros.',
                fotos: [],
                plano_acao: {
                    id: 2, resposta_id: 2, vistoria_id: 1,
                    assunto: it1.descricao || 'Treinamento admissional NR-18 e ordem de serviço.',
                    empresa: 'IGN Construtora', responsavel: 'Eng. Marcos',
                    descricao_achado: 'Falta evidência de integração assinada de dois terceiros.',
                    acao_corretiva: 'Realizar integração e anexar lista assinada.',
                    prazo: '2026-12-11', data_conclusao: '2026-12-11', status: 'Concluída',
                    observacoes_fechamento: 'Integração realizada e lista anexada.',
                    evidencias: [{ id: 1, plano_acao_id: 2, arquivo_path: svgEv, nome_original: 'evidencia_integracao.svg', legenda: 'evidencia_integracao.svg' }]
                },
                nr28: { norma: 'NR-18', tipo_sm: 'S', grau_i: 'I2', total_empregados: 46, reincidencia_confirmada: 0 }
            };
            db.vistorias[0].respostas[it2.id] = {
                id: 3, grupo_id: g0.id, grupo_codigo_snapshot: g0.codigo, grupo_nome_snapshot: g0.nome, grupo_peso_snapshot: g0.peso_grupo || null,
                item_id: it2.id, item_codigo_snapshot: it2.codigo,
                item_descricao_snapshot: it2.descricao || 'Sinalização e isolamento da área.',
                peso_snapshot: Number(it2.peso || 1), status: 'conforme', observacao: '', fotos: []
            };
            db.vistorias[0].respostas[it3.id] = {
                id: 4, grupo_id: g1.id, grupo_codigo_snapshot: g1.codigo, grupo_nome_snapshot: g1.nome, grupo_peso_snapshot: g1.peso_grupo || null,
                item_id: it3.id, item_codigo_snapshot: it3.codigo,
                item_descricao_snapshot: it3.descricao || 'Condições de guarda-corpo.',
                peso_snapshot: Number(it3.peso || 1), status: 'conforme', observacao: '', fotos: []
            };
            db.vistorias[1].respostas[it0.id] = {
                id: 5, grupo_id: g0.id, grupo_codigo_snapshot: g0.codigo, grupo_nome_snapshot: g0.nome, grupo_peso_snapshot: g0.peso_grupo || null,
                item_id: it0.id, item_codigo_snapshot: it0.codigo,
                item_descricao_snapshot: it0.descricao || 'Documentação de obra regularizada.',
                peso_snapshot: Number(it0.peso || 1), status: 'conforme', observacao: '', fotos: []
            };
            db.vistorias[1].respostas[it1.id] = {
                id: 6, grupo_id: g0.id, grupo_codigo_snapshot: g0.codigo, grupo_nome_snapshot: g0.nome, grupo_peso_snapshot: g0.peso_grupo || null,
                item_id: it1.id, item_codigo_snapshot: it1.codigo,
                item_descricao_snapshot: it1.descricao || 'EPIs em bom estado de conservação.',
                peso_snapshot: Number(it1.peso || 1), status: 'conforme', observacao: '', fotos: []
            };

            SstDemoStore.saveDb(db);
            return db;
        })();

        return SstDemoStore._initPromise;
    }

    static saveDb(db)
    {
        try
        {
            localStorage.setItem(SstDemoStore.STORAGE_KEY, JSON.stringify(db));
        }
        catch (e)
        {
            console.warn('Demo localStorage cheio:', e);
        }
    }

    static async handle(method, endpoint, data)
    {
        let db = await SstDemoStore.ensureDb();
        let clean = String(endpoint || '').replace(/^\/+/, '');
        let parts = clean.split('?')[0].split('/').filter(Boolean);
        let resource = (parts[0] || '').toLowerCase();
        let p1 = parts[1] || null;
        let p2 = parts[2] || null;
        let params = (method === 'GET' && data && typeof data === 'object') ? data : {};

        if (resource === 'bases')         return SstDemoStore.bases(db, method, p1, data, params);
        if (resource === 'obras')         return SstDemoStore.obras(db, method, p1, data, params);
        if (resource === 'tiposvistoria') return SstDemoStore.tipos(db, method, p1, p2, data, params);
        if (resource === 'vistorias')     return SstDemoStore.vistorias(db, method, p1, p2, data, params);
        if (resource === 'planosacao')    return SstDemoStore.planos(db, method, p1, p2, data, params);
        if (resource === 'dashboard')     return SstDemoStore.dashboard(db, params);
        if (resource === 'acidentes')     return SstDemoStore.acidentes(db, method, p1, p2, data, params);
        if (resource === 'incidentes')    return SstDemoStore.incidentes(db, method, p1, p2, data, params);
        if (resource === 'alojamento')    return SstDemoStore.alojamento(db, method, p1, params);
        if (resource === 'efetivo')       return SstDemoStore.efetivo(db, method, p1, data, params);
        if (resource === 'nrs')           return SstDemoStore.nrs(db, method, p1, params);

        throw new Error('Endpoint demo não encontrado: ' + endpoint);
    }

    static acidentes(db, method, p1, p2, data, params)
    {
        let snaps = db.snapshots || {};
        if (!db.acidente_detalhes || typeof db.acidente_detalhes !== 'object')
        {
            db.acidente_detalhes = {};
        }
        if (db.acidente_detalhe_1 && !db.acidente_detalhes['1'])
        {
            db.acidente_detalhes['1'] = JSON.parse(JSON.stringify(db.acidente_detalhe_1));
        }

        let enriquecerAcidente = function(reg)
        {
            if (!reg) return reg;
            let b = (db.bases || []).find(function(x) { return Number(x.id) === Number(reg.base_id); }) || {};
            let o = (db.obras || []).find(function(x) { return Number(x.id) === Number(reg.obra_id); }) || {};
            return Object.assign({}, reg, {
                base_codigo: b.codigo || reg.base_codigo || '',
                base_nome: b.nome || reg.base_nome || '',
                obra_nome: o.nome || reg.obra_nome || '',
                competencia: reg.competencia || String(reg.data_ocorrencia || '').substring(0, 7)
            });
        };

        if (method === 'GET' && p1 === 'dashboard')
        {
            let ano = Number((params && params.ano) || 2026);
            if (!ano || ano < 2000 || ano > 2100) ano = 2026;
            let baseId = params && params.base_id ? Number(params.base_id) : 0;
            let obraId = params && params.obra_id ? Number(params.obra_id) : 0;
            let escala = Number((params && params.escala) || 200000);
            if (escala !== 200000 && escala !== 1000000) escala = 200000;
            let fornecedor = String((params && params.fornecedor) || 'total');
            let categoriaTf = String((params && params.categoria_tf) || 'geral');
            let mesFiltro = params && params.mes ? Number(params.mes) : null;

            let todosAcid = (db.acidentes || []).map(function(a)
            {
                let det = db.acidente_detalhes[String(a.id)] || {};
                return enriquecerAcidente(Object.assign({}, a, det));
            });

            let rows = todosAcid.filter(function(r)
            {
                let y = Number(String(r.data_ocorrencia || '').substring(0, 4));
                if (y !== ano) return false;
                if (baseId && Number(r.base_id) !== baseId) return false;
                if (obraId && Number(r.obra_id) !== obraId) return false;
                return true;
            }).sort(function(a, b)
            {
                return String(a.data_ocorrencia || '').localeCompare(String(b.data_ocorrencia || '')) || (Number(a.id) - Number(b.id));
            });

            let desviosVist = 0;
            (db.vistorias || []).forEach(function(v)
            {
                if (Number(String(v.data_vistoria || '').substring(0, 4)) !== ano) return;
                if (baseId && Number(v.base_id) !== baseId) return;
                if (obraId && Number(v.obra_id) !== obraId) return;
                Object.values(v.respostas || {}).forEach(function(resp)
                {
                    if (resp && (resp.status === 'nao_conforme' || resp.status === 'reincidente')) desviosVist++;
                });
            });
            let totalInc = (db.incidentes || []).filter(function(inc)
            {
                if (Number(String(inc.data_ocorrencia || '').substring(0, 4)) !== ano) return false;
                if (baseId && Number(inc.base_id) !== baseId) return false;
                if (obraId && Number(inc.obra_id) !== obraId) return false;
                return true;
            }).length;
            let desviosCampo = desviosVist + totalInc;

            let hhtPorComp = {};
            (db.acidentes_hht || []).forEach(function(h)
            {
                if (Number(h.ano) !== ano) return;
                if (baseId && Number(h.base_id) !== 0 && Number(h.base_id) !== baseId) return;
                if (obraId && Number(h.obra_id) !== 0 && Number(h.obra_id) !== obraId) return;
                let c = String(h.competencia || '');
                if (!c) return;
                if (!hhtPorComp[c]) hhtPorComp[c] = { propria: 0, terceiros: 0 };
                hhtPorComp[c].propria += Number(h.hht_propria || 0);
                hhtPorComp[c].terceiros += Number(h.hht_terceiros || 0);
            });

            let nomesMesesCurto = { 1: 'JAN', 2: 'FEV', 3: 'MAR', 4: 'ABR', 5: 'MAI', 6: 'JUN', 7: 'JUL', 8: 'AGO', 9: 'SET', 10: 'OUT', 11: 'NOV', 12: 'DEZ' };
            let mesesData = {};
            for (let m = 1; m <= 12; m++)
            {
                mesesData[m] = {
                    mes: m,
                    competencia: ano + '-' + (m < 10 ? '0' + m : String(m)),
                    total: 0,
                    com_afastamento: 0,
                    sem_afastamento: 0,
                    menor_15: 0,
                    maior_15: 0,
                    dias_perdidos: 0,
                    pior_status: 'sem_acidente',
                    pior_prio: 0
                };
            }

            let total = 0, comAfastamento = 0, semAfastamento = 0, diasPerdidosTotal = 0, catsAbertas = 0;
            let piramide = { fatal: 0, severo: 0, maior_15: 0, menor_igual_15: 0, sem_afastamento: 0, primeiros_socorros: 0, desvios_campo: desviosCampo };
            let porObraMap = {};
            let eventosPorMesDia = {};
            let ultimoMesComAcidente = null;

            let classificar = function(r)
            {
                let cat = String(r.categoria_ocorrencia || '').toLowerCase();
                let afast = String(r.afastamento || '').toLowerCase();
                let dp = Number(r.dias_perdidos || 0);
                if (cat.indexOf('fatal') !== -1) return { bird_key: 'fatal', cruz_status: 'severo_fatal', cruz_prio: 6, com_afastamento: true };
                if (cat.indexOf('severo') !== -1) return { bird_key: 'severo', cruz_status: 'severo_fatal', cruz_prio: 6, com_afastamento: true };
                let isCom = (afast === 'sim') || (cat.indexOf('com afastamento') !== -1) || (dp > 0);
                if (isCom)
                {
                    if (dp > 15) return { bird_key: 'maior_15', cruz_status: 'maior_15', cruz_prio: 5, com_afastamento: true };
                    return { bird_key: 'menor_igual_15', cruz_status: 'ate_15', cruz_prio: 4, com_afastamento: true };
                }
                if (cat.indexOf('primeiro') !== -1 || cat.indexOf('socorro') !== -1) return { bird_key: 'primeiros_socorros', cruz_status: 'prim_socorros', cruz_prio: 2, com_afastamento: false };
                if (cat.indexOf('quase') !== -1 || cat.indexOf('incidente') !== -1) return { bird_key: 'primeiros_socorros', cruz_status: 'incidente', cruz_prio: 1, com_afastamento: false };
                return { bird_key: 'sem_afastamento', cruz_status: 'sem_afastamento', cruz_prio: 3, com_afastamento: false };
            };

            let classificarIdade = function(raw)
            {
                let n = Number(String(raw || '').replace(/\D+/g, ''));
                if (!n || n <= 0) return 'Não definido';
                if (n <= 20) return 'Até 20 anos';
                if (n <= 25) return '21 a 25 anos';
                if (n <= 30) return '26 a 30 anos';
                if (n <= 40) return '31 a 40 anos';
                if (n <= 50) return '41 a 50 anos';
                if (n <= 60) return '51 a 60 anos';
                return 'Acima de 60 anos';
            };

            let classificarHorario = function(dataStr, turno)
            {
                let m = String(dataStr || '').match(/\b(\d{2}):(\d{2})/);
                if (m)
                {
                    let h = Number(m[1]);
                    if (h < 6) return 'Madrugada (00h–05h)';
                    if (h < 12) return 'Manhã (06h–11h)';
                    if (h < 18) return 'Tarde (12h–17h)';
                    return 'Noite (18h–23h)';
                }
                return String(turno || '').trim() || 'Não definido';
            };

            let classificarParte = function(raw)
            {
                let s = String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
                if (!s || s === 'nao definido' || s === 'n/d' || s === '-') return 'nao_definido';
                if (/(dedo do pe|halux|pes|\bpe\b|calcanhar|tornozelo|plantar)/.test(s)) return 'pes';
                if (/(mao|maos|dedo|punho|palma|polegar|indicador|quirolo)/.test(s)) return 'maos';
                if (/(face|rosto|olho|olhos|boca|nariz|orelha|mandibula|queixo|bochecha|testa|visao|ocular)/.test(s)) return 'face';
                if (/(cabeca|cranio|couro cabeludo|pescoco|nuca|cervical)/.test(s)) return 'cabeca';
                if (/(tronco|torax|peito|costas|coluna|lombar|abdomen|barriga|quadril|bacia|costela|dorsal)/.test(s)) return 'tronco';
                if (/(ombro|braco|antebraco|cotovelo|axila|membro superior|superiores)/.test(s)) return 'm_superiores';
                if (/(coxa|joelho|perna|panturrilha|canela|membro inferior|inferiores)/.test(s)) return 'm_inferiores';
                return 'nao_definido';
            };

            let dimMapas = {
                obra: {}, categoria_ocorrencia: {}, cargo: {}, idade: {},
                horario: {}, empresa: {}, fase_obra: {}, tipo_acidente: {}, tipo_lesao: {}
            };
            let parteCorpoCounts = { cabeca: 0, face: 0, tronco: 0, m_superiores: 0, maos: 0, m_inferiores: 0, pes: 0, nao_definido: 0 };
            let addDim = function(k, val)
            {
                let lbl = String(val || '').trim() || 'Não definido';
                dimMapas[k][lbl] = (dimMapas[k][lbl] || 0) + 1;
            };

            rows.forEach(function(r)
            {
                total++;
                let dp = Number(r.dias_perdidos || 0);
                diasPerdidosTotal += dp;
                if (String(r.cat_aberta || '').trim().toLowerCase() === 'sim') catsAbertas++;

                let c = classificar(r);
                if (c.com_afastamento) comAfastamento++;
                else semAfastamento++;
                piramide[c.bird_key]++;

                let obraNome = String(r.obra_nome || '').trim() || 'Sem Obra';
                if (!porObraMap[obraNome])
                {
                    porObraMap[obraNome] = { obra: obraNome, ocorrencias: 0, dias_perdidos: 0, com_afastamento: 0, sem_afastamento: 0 };
                }
                porObraMap[obraNome].ocorrencias++;
                porObraMap[obraNome].dias_perdidos += dp;
                if (c.com_afastamento) porObraMap[obraNome].com_afastamento++;
                else porObraMap[obraNome].sem_afastamento++;

                addDim('obra', obraNome);
                addDim('categoria_ocorrencia', r.categoria_ocorrencia);
                addDim('cargo', r.cargo);
                addDim('idade', classificarIdade(r.idade));
                addDim('horario', classificarHorario(r.data_ocorrencia, r.turno_ocorrencia));
                addDim('empresa', r.empresa);
                addDim('fase_obra', r.fase_obra);
                addDim('tipo_acidente', r.tipo_acidente);
                addDim('tipo_lesao', r.tipo_lesao);
                parteCorpoCounts[classificarParte(r.parte_corpo)]++;

                let partesData = String(r.data_ocorrencia || '').substring(0, 10).split('-');
                if (partesData.length === 3)
                {
                    let m = Number(partesData[1]);
                    let d = Number(partesData[2]);
                    if (m >= 1 && m <= 12)
                    {
                        ultimoMesComAcidente = m;
                        mesesData[m].total++;
                        mesesData[m].dias_perdidos += dp;
                        if (c.com_afastamento)
                        {
                            mesesData[m].com_afastamento++;
                            if (dp > 15) mesesData[m].maior_15++;
                            else mesesData[m].menor_15++;
                        }
                        else
                        {
                            mesesData[m].sem_afastamento++;
                        }
                        if (c.cruz_prio > mesesData[m].pior_prio)
                        {
                            mesesData[m].pior_prio = c.cruz_prio;
                            mesesData[m].pior_status = c.cruz_status;
                        }
                        if (d >= 1 && d <= 31)
                        {
                            if (!eventosPorMesDia[m]) eventosPorMesDia[m] = {};
                            let curP = eventosPorMesDia[m][d] ? eventosPorMesDia[m][d].prio : -1;
                            if (c.cruz_prio > curP) eventosPorMesDia[m][d] = { status: c.cruz_status, prio: c.cruz_prio };
                        }
                    }
                }
            });

            let dimensoesOut = {};
            Object.keys(dimMapas).forEach(function(k)
            {
                dimensoesOut[k] = Object.keys(dimMapas[k]).map(function(lbl)
                {
                    return { label: lbl, count: dimMapas[k][lbl] };
                }).sort(function(a, b) { return (b.count - a.count) || a.label.localeCompare(b.label); });
            });
            dimensoesOut.parte_corpo = parteCorpoCounts;

            let mesCruz = mesFiltro ? Math.max(1, Math.min(12, mesFiltro)) : (ultimoMesComAcidente || (new Date().getMonth() + 1));
            let diasNoMes = new Date(ano, mesCruz, 0).getDate();
            let diasCruz = {};
            for (let d = 1; d <= 31; d++)
            {
                if (d > diasNoMes) diasCruz[d] = 'nd';
                else diasCruz[d] = (eventosPorMesDia[mesCruz] && eventosPorMesDia[mesCruz][d]) ? eventosPorMesDia[mesCruz][d].status : 'sem_acidente';
            }

            let historicoCruz = [];
            for (let m = 1; m <= 12; m++)
            {
                historicoCruz.push({ mes: m, sigla: nomesMesesCurto[m], status: mesesData[m].pior_status, total: mesesData[m].total });
            }

            let serieMensal = [];
            let acumDias = 0, somaTf = 0, mesesComHht = 0;
            for (let m = 1; m <= 12; m++)
            {
                let md = mesesData[m];
                let hInfo = hhtPorComp[md.competencia] || { propria: 0, terceiros: 0 };
                let hht = fornecedor === 'propria' ? hInfo.propria : (fornecedor === 'terceiros' ? hInfo.terceiros : (hInfo.propria + hInfo.terceiros));
                acumDias += md.dias_perdidos;
                let qtdTf = categoriaTf === 'sem_afastamento' ? md.sem_afastamento : (categoriaTf === 'menor_15' ? md.menor_15 : (categoriaTf === 'maior_15' ? md.maior_15 : md.total));
                let tfTotal = hht > 0 ? Math.round(((qtdTf * escala) / hht) * 100) / 100 : 0;
                let tfCom = hht > 0 ? Math.round(((md.com_afastamento * escala) / hht) * 100) / 100 : 0;
                let tfSem = hht > 0 ? Math.round(((md.sem_afastamento * escala) / hht) * 100) / 100 : 0;
                let tg = hht > 0 ? Math.round(((md.dias_perdidos * escala) / hht) * 100) / 100 : 0;
                if (hht > 0) { somaTf += tfTotal; mesesComHht++; }
                let sgl = nomesMesesCurto[m];
                serieMensal.push({
                    mes: m,
                    label: sgl.charAt(0) + sgl.slice(1).toLowerCase() + '/' + String(ano).substring(2, 4),
                    competencia: md.competencia,
                    total: md.total,
                    dias_perdidos_mes: md.dias_perdidos,
                    dias_perdidos_acumulado: acumDias,
                    hht: hht,
                    tf_total: tfTotal,
                    tf_com_afastamento: tfCom,
                    tf_sem_afastamento: tfSem,
                    taxa_gravidade: tg
                });
            }

            let setAnos = {};
            setAnos[String(new Date().getFullYear())] = true;
            setAnos[String(ano)] = true;
            todosAcid.forEach(function(a)
            {
                let y = String(a.data_ocorrencia || '').substring(0, 4);
                if (/^\d{4}$/.test(y)) setAnos[y] = true;
            });

            return {
                ano: ano,
                mes_cruz: mesCruz,
                escala: escala,
                anos: Object.keys(setAnos).sort().reverse(),
                hht_configurado: mesesComHht > 0,
                tf_media: mesesComHht > 0 ? Math.round((somaTf / mesesComHht) * 100) / 100 : 0,
                kpis: {
                    total: total,
                    com_afastamento: comAfastamento,
                    sem_afastamento: semAfastamento,
                    dias_perdidos: diasPerdidosTotal,
                    cats_abertas: catsAbertas,
                    desvios_campo: desviosCampo
                },
                piramide_bird: piramide,
                cruz_verde: { ano: ano, mes: mesCruz, mes_sigla: nomesMesesCurto[mesCruz], dias: diasCruz, historico: historicoCruz },
                serie_mensal: serieMensal,
                por_obra: Object.values(porObraMap),
                ocorrencias_por_dimensao: dimensoesOut
            };
        }
        if (method === 'GET' && p1 === 'hht')
        {
            let obraId = Number(params.obra_id || 0);
            return (db.acidentes_hht || []).filter(function(h) { return Number(h.obra_id) === obraId; });
        }
        if (method === 'POST' && p1 === 'hht')
        {
            let obraId = Number(data.obra_id || 0);
            let baseId = Number(data.base_id || 0);
            let ano = Number(data.ano || 2026);
            db.acidentes_hht = (db.acidentes_hht || []).filter(function(h) { return Number(h.obra_id) !== obraId; });
            (data.meses || []).forEach(function(m)
            {
                db.acidentes_hht.push({ ano: ano, competencia: m.competencia, base_id: baseId, obra_id: obraId, hht_propria: Number(m.hht_propria || 0), hht_terceiros: Number(m.hht_terceiros || 0) });
            });
            SstDemoStore.saveDb(db);
            return { message: 'HHT atualizado no modo demonstração!' };
        }
        if (method === 'POST' && p1 === 'anexo')
        {
            let acidId = Number(p2);
            let det = db.acidente_detalhes[String(acidId)] || (db.acidentes || []).find(function(a) { return Number(a.id) === acidId; });
            if (!det) throw new Error('Acidente não encontrado.');
            if (!Array.isArray(det.anexos)) det.anexos = [];
            let novoAx = {
                id: Date.now() + Math.floor(Math.random() * 1000),
                acidente_id: acidId,
                tipo: (data && data.tipo) || 'foto',
                legenda: (data && (data.legenda || data.nome_original)) || 'Anexo',
                nome_original: (data && data.nome_original) || 'arquivo',
                arquivo_path: (data && data.arquivo_base64) || ''
            };
            det.anexos.push(novoAx);
            db.acidente_detalhes[String(acidId)] = det;
            if (acidId === 1) db.acidente_detalhe_1 = det;
            SstDemoStore.saveDb(db);
            return { message: 'Arquivo anexado!', data: novoAx };
        }
        if (method === 'DELETE' && p1 === 'anexo')
        {
            let axId = Number(p2);
            Object.keys(db.acidente_detalhes).forEach(function(k)
            {
                let d = db.acidente_detalhes[k];
                if (d && Array.isArray(d.anexos))
                {
                    d.anexos = d.anexos.filter(function(a) { return Number(a.id) !== axId; });
                }
            });
            if (db.acidente_detalhe_1 && Array.isArray(db.acidente_detalhe_1.anexos))
            {
                db.acidente_detalhe_1.anexos = db.acidente_detalhe_1.anexos.filter(function(a) { return Number(a.id) !== axId; });
            }
            SstDemoStore.saveDb(db);
            return { message: 'Anexo removido.' };
        }
        if (method === 'GET' && p1)
        {
            let idNum = Number(p1);
            if (db.acidente_detalhes[String(idNum)]) return enriquecerAcidente(db.acidente_detalhes[String(idNum)]);
            return enriquecerAcidente((db.acidentes || []).find(function(a) { return Number(a.id) === idNum; }) || {});
        }
        if (method === 'GET')
        {
            let busca = String((params && params.busca) || '').trim().toLowerCase();
            return (db.acidentes || []).map(enriquecerAcidente).filter(function(a)
            {
                if (params.base_id && Number(a.base_id) !== Number(params.base_id)) return false;
                if (params.obra_id && Number(a.obra_id) !== Number(params.obra_id)) return false;
                if (params.categoria_ocorrencia && String(a.categoria_ocorrencia || '') !== String(params.categoria_ocorrencia)) return false;
                if (params.cat_aberta && String(a.cat_aberta || 'Não') !== String(params.cat_aberta)) return false;
                if (busca)
                {
                    let hay = [a.nome_acidentado, a.empresa, a.obra_nome, a.categoria_ocorrencia].join(' ').toLowerCase();
                    if (hay.indexOf(busca) === -1) return false;
                }
                return true;
            });
        }
        if (method === 'POST')
        {
            if (!Array.isArray(db.acidentes)) db.acidentes = [];
            let maxId = db.acidentes.reduce(function(m, a) { return Math.max(m, Number(a.id || 0)); }, 1);
            let novoId = maxId + 1;
            let reg = enriquecerAcidente(Object.assign({ id: novoId, anexos: [] }, data || {}));
            db.acidentes.unshift(reg);
            db.acidente_detalhes[String(novoId)] = reg;
            SstDemoStore.saveDb(db);
            return { message: 'Acidente registrado com sucesso!', data: reg };
        }
        if (method === 'PUT' && p1)
        {
            let idNum = Number(p1);
            if (!Array.isArray(db.acidentes)) db.acidentes = [];
            let prevDet = db.acidente_detalhes[String(idNum)] || db.acidentes.find(function(a) { return Number(a.id) === idNum; }) || { id: idNum, anexos: [] };
            let atualizado = enriquecerAcidente(Object.assign({}, prevDet, data || {}, { id: idNum, anexos: prevDet.anexos || [] }));
            db.acidente_detalhes[String(idNum)] = atualizado;
            if (idNum === 1) db.acidente_detalhe_1 = atualizado;
            let idx = db.acidentes.findIndex(function(a) { return Number(a.id) === idNum; });
            if (idx >= 0) db.acidentes[idx] = atualizado;
            else db.acidentes.unshift(atualizado);
            SstDemoStore.saveDb(db);
            return { message: 'Registro de acidente atualizado!', data: atualizado };
        }
        if (method === 'DELETE')
        {
            let idNum = Number(p1);
            db.acidentes = (db.acidentes || []).filter(function(a) { return Number(a.id) !== idNum; });
            delete db.acidente_detalhes[String(idNum)];
            if (idNum === 1) db.acidente_detalhe_1 = null;
            SstDemoStore.saveDb(db);
            return { message: 'Removido no modo demonstração.' };
        }
        return {};
    }

    static incidentes(db, method, p1, p2, data, params)
    {
        let snaps = db.snapshots || {};
        if (!Array.isArray(db.incidentes)) db.incidentes = [];

        let enriquecerIncidente = function(reg)
        {
            if (!reg) return reg;
            let b = (db.bases || []).find(function(x) { return Number(x.id) === Number(reg.base_id); }) || {};
            let o = (db.obras || []).find(function(x) { return Number(x.id) === Number(reg.obra_id); }) || {};
            return Object.assign({}, reg, {
                base_codigo: b.codigo || reg.base_codigo || '',
                base_nome: b.nome || reg.base_nome || '',
                obra_nome: o.nome || reg.obra_nome || '',
                competencia: reg.competencia || String(reg.data_ocorrencia || '').substring(0, 7)
            });
        };

        if (method === 'GET' && p1 === 'dashboard')
        {
            let todosInc = db.incidentes.map(enriquecerIncidente);
            let anoFiltro = String((params && params.ano) || '').trim();
            let baseId = params && params.base_id ? Number(params.base_id) : 0;
            let obraId = params && params.obra_id ? Number(params.obra_id) : 0;

            let filtrados = todosInc.filter(function(it)
            {
                let itAno = String(it.data_ocorrencia || '').substring(0, 4);
                if (anoFiltro && anoFiltro.toUpperCase() !== 'TODOS' && itAno !== anoFiltro) return false;
                if (baseId && Number(it.base_id) !== baseId) return false;
                if (obraId && Number(it.obra_id) !== obraId) return false;
                return true;
            }).sort(function(a, b)
            {
                return String(a.data_ocorrencia || '').localeCompare(String(b.data_ocorrencia || '')) || (Number(a.id) - Number(b.id));
            });

            let porObra = {};
            let porMes = {};
            let porFase = {};
            filtrados.forEach(function(it)
            {
                let obraNome = String(it.obra_nome || '').trim() || 'Sem Obra';
                porObra[obraNome] = (porObra[obraNome] || 0) + 1;

                let comp = String(it.competencia || String(it.data_ocorrencia || '').substring(0, 7)).trim();
                if (comp)
                {
                    porMes[comp] = (porMes[comp] || 0) + 1;
                }

                let fase = String(it.fase_obra || '').trim() || 'Não informada';
                porFase[fase] = (porFase[fase] || 0) + 1;
            });

            let curYear = String(new Date().getFullYear());
            let setAnos = {};
            setAnos[curYear] = true;
            todosInc.forEach(function(it)
            {
                let y = String(it.data_ocorrencia || '').substring(0, 4);
                if (/^\d{4}$/.test(y)) setAnos[y] = true;
            });
            let anos = Object.keys(setAnos).sort().reverse();

            return {
                total: filtrados.length,
                obras_atingidas: Object.keys(porObra).length,
                fases_distintas: Object.keys(porFase).length,
                anos: anos,
                por_obra: porObra,
                por_mes: porMes,
                por_fase: porFase
            };
        }
        if (method === 'POST' && p1 === 'anexo')
        {
            let incId = Number(p2);
            let alvo = db.incidentes.find(function(i) { return Number(i.id) === incId; });
            if (!alvo) throw new Error('Incidente não encontrado.');
            if (!Array.isArray(alvo.anexos)) alvo.anexos = [];
            let novoAx = {
                id: Date.now() + Math.floor(Math.random() * 1000),
                incidente_id: incId,
                legenda: (data && (data.legenda || data.nome_original)) || 'Foto',
                nome_original: (data && data.nome_original) || 'foto',
                arquivo_path: (data && data.arquivo_base64) || ''
            };
            alvo.anexos.push(novoAx);
            SstDemoStore.saveDb(db);
            return { message: 'Foto adicionada!', data: novoAx };
        }
        if (method === 'DELETE' && p1 === 'anexo')
        {
            let axId = Number(p2);
            db.incidentes.forEach(function(inc)
            {
                if (Array.isArray(inc.anexos))
                {
                    inc.anexos = inc.anexos.filter(function(a) { return Number(a.id) !== axId; });
                }
            });
            SstDemoStore.saveDb(db);
            return { message: 'Foto removida.' };
        }
        if (method === 'GET' && p1)
        {
            return enriquecerIncidente(db.incidentes.find(function(i) { return Number(i.id) === Number(p1); }) || {});
        }
        if (method === 'GET')
        {
            let busca = String((params && params.busca) || '').trim().toLowerCase();
            return db.incidentes.map(enriquecerIncidente).filter(function(it)
            {
                if (params && params.base_id && Number(it.base_id) !== Number(params.base_id)) return false;
                if (params && params.obra_id && Number(it.obra_id) !== Number(params.obra_id)) return false;
                if (busca)
                {
                    let hay = [it.servico_executado, it.local_ocorrencia, it.fase_obra, it.obra_nome, it.descricao_ocorrencia].join(' ').toLowerCase();
                    if (hay.indexOf(busca) === -1) return false;
                }
                return true;
            });
        }
        if (method === 'POST')
        {
            let novo = enriquecerIncidente(Object.assign({ id: Date.now(), anexos: [] }, data || {}));
            db.incidentes.unshift(novo);
            SstDemoStore.saveDb(db);
            return { message: 'Incidente registrado com sucesso!', data: novo };
        }
        if (method === 'PUT' && p1)
        {
            let incId = Number(p1);
            let idx = db.incidentes.findIndex(function(i) { return Number(i.id) === incId; });
            let prev = idx >= 0 ? db.incidentes[idx] : { id: incId, anexos: [] };
            let atualizado = enriquecerIncidente(Object.assign({}, prev, data || {}, { id: incId, anexos: prev.anexos || [] }));
            if (idx >= 0) db.incidentes[idx] = atualizado;
            else db.incidentes.unshift(atualizado);
            SstDemoStore.saveDb(db);
            return { message: 'Incidente atualizado com sucesso!', data: atualizado };
        }
        if (method === 'DELETE')
        {
            db.incidentes = db.incidentes.filter(function(i) { return Number(i.id) !== Number(p1); });
            SstDemoStore.saveDb(db);
            return { message: 'Incidente removido.' };
        }
        return {};
    }

    static alojamento(db, method, p1, params)
    {
        let snaps = db.snapshots || {};
        let alojTipos = (db.tipos_vistoria || []).filter(function(t)
        {
            return /alojamento/i.test(String(t.codigo || '') + ' ' + String(t.nome || ''));
        });
        let alojIds = alojTipos.map(function(t) { return Number(t.id); });
        let allAloj = (db.vistorias || []).filter(function(v)
        {
            return alojIds.includes(Number(v.tipo_vistoria_id));
        });

        if (!allAloj.length)
        {
            if (p1 === 'relatorio') return snaps.alojamento_relatorio || { vistorias: [], competencias: [], inspecoes: [] };
            return snaps.alojamento_dashboard || { kpis: {}, por_obra: [], por_grupo: [], competencias: [] };
        }

        let compDe = function(v) { return v.competencia || String(v.data_vistoria || '').substring(0, 7); };
        let todasComps = Array.from(new Set(allAloj.map(compDe).filter(Boolean))).sort().reverse();

        if (p1 === 'relatorio')
        {
            let inspecoes = allAloj.filter(function(v)
            {
                if (params.base_id && Number(v.base_id) !== Number(params.base_id)) return false;
                if (params.obra_id && Number(v.obra_id) !== Number(params.obra_id)) return false;
                if (params.competencia && compDe(v) !== params.competencia) return false;
                if (params.situacao === 'aprovada')
                {
                    if (Number(v.aprovada) !== 1) return false;
                }
                else if (params.situacao && v.situacao !== params.situacao) return false;
                return true;
            }).map(function(v)
            {
                let b = (db.bases || []).find(function(x) { return Number(x.id) === Number(v.base_id); }) || {};
                let o = (db.obras || []).find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
                let t = (db.tipos_vistoria || []).find(function(x) { return Number(x.id) === Number(v.tipo_vistoria_id); }) || {};
                return Object.assign({}, v, {
                    competencia: compDe(v),
                    base_codigo: b.codigo || '',
                    base_nome: b.nome || '',
                    base_logo_path: b.logo_path || b.logo_url || '',
                    obra_nome: o.nome || '',
                    tipo_nome: t.nome || ''
                });
            }).sort(function(a, b)
            {
                return String(b.competencia).localeCompare(String(a.competencia)) ||
                    String(b.data_vistoria || '').localeCompare(String(a.data_vistoria || '')) ||
                    (Number(b.id) - Number(a.id));
            });

            return {
                tipo_alojamento_id: alojIds[0] || 0,
                competencias: todasComps,
                inspecoes: inspecoes
            };
        }

        let filtradas = allAloj.filter(function(v)
        {
            if (params.base_id && Number(v.base_id) !== Number(params.base_id)) return false;
            if (params.obra_id && Number(v.obra_id) !== Number(params.obra_id)) return false;
            if (params.competencia && compDe(v) !== params.competencia) return false;
            return true;
        }).sort(function(a, b)
        {
            return compDe(a).localeCompare(compDe(b)) || String(a.data_vistoria || '').localeCompare(String(b.data_vistoria || ''));
        });

        let somaNotas = 0, qtdNota = 0, totalNc = 0;
        let avaliacoes = [];
        let ncPorGrupo = {};
        let detalhesNc = [];
        let grupoFiltro = String(params.grupo || '').trim();

        filtradas.forEach(function(v)
        {
            let o = (db.obras || []).find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
            let nota = (v.nota_ponderada !== null && v.nota_ponderada !== undefined) ? Number(v.nota_ponderada) : null;
            if (nota !== null) { somaNotas += nota; qtdNota++; }
            let nc = Number(v.itens_nao_conformes || 0) + Number(v.itens_reincidentes || 0);
            totalNc += nc;
            avaliacoes.push({
                id: v.id,
                data_vistoria: v.data_vistoria,
                competencia: compDe(v),
                obra_nome: o.nome || '',
                frente_local: v.empresa_alojamento || v.frente_local || 'Alojamento',
                nota_ponderada: nota,
                nao_conformes: nc
            });

            Object.values(v.respostas || {}).forEach(function(r)
            {
                if (!r || (r.status !== 'nao_conforme' && r.status !== 'reincidente')) return;
                let gNome = String(r.grupo_nome_snapshot || 'Sem Grupo').trim();
                let gCod = String(r.grupo_codigo_snapshot || '').trim();
                let label = gCod ? (gCod + ' · ' + gNome) : gNome;
                ncPorGrupo[label] = (ncPorGrupo[label] || 0) + 1;
                if (!grupoFiltro || grupoFiltro === label)
                {
                    detalhesNc.push({
                        vistoria_id: v.id,
                        data_vistoria: v.data_vistoria,
                        obra_nome: o.nome || '',
                        local: v.empresa_alojamento || v.frente_local || 'Alojamento',
                        grupo: label,
                        item_codigo: r.item_codigo_snapshot || '',
                        item_descricao: r.item_descricao_snapshot || '',
                        status: r.status,
                        observacao: r.observacao || ''
                    });
                }
            });
        });

        let gruposLista = (alojTipos[0] && Array.isArray(alojTipos[0].grupos))
            ? alojTipos[0].grupos.map(function(g) { return { id: g.id, codigo: g.codigo, nome: g.nome }; })
            : [];

        return {
            tipo_alojamento_id: alojIds[0] || 0,
            kpis: {
                total_inspecoes: filtradas.length,
                media_nota: qtdNota > 0 ? Math.round((somaNotas / qtdNota) * 100) / 100 : null,
                total_nao_conformes: totalNc,
                grupos_com_nc: Object.keys(ncPorGrupo).length
            },
            competencias: todasComps,
            grupos_lista: gruposLista,
            avaliacoes: avaliacoes,
            nc_por_grupo: ncPorGrupo,
            detalhes_nc: detalhesNc.slice(0, 60)
        };
    }

    static efetivo(db, method, p1, data, params)
    {
        if (!db.efetivo_detalhes || typeof db.efetivo_detalhes !== 'object')
        {
            db.efetivo_detalhes = {};
        }
        if (db.efetivo_4 && !db.efetivo_detalhes['4'])
        {
            db.efetivo_detalhes['4'] = JSON.parse(JSON.stringify(db.efetivo_4));
        }

        let montarObraComBase = function(obraId)
        {
            let ob = (db.obras || []).find(function(o) { return Number(o.id) === Number(obraId); }) || {};
            let b = (db.bases || []).find(function(x) { return Number(x.id) === Number(ob.base_id); }) || {};
            return Object.assign({}, ob, {
                base_codigo: b.codigo || '',
                base_nome: b.nome || '',
                base_logo_path: b.logo_path || b.logo_url || '',
                base_logo_url: b.logo_url || b.logo_path || ''
            });
        };

        let obterDetalheObra = function(obraId)
        {
            let key = String(Number(obraId));
            let obraObj = montarObraComBase(obraId);
            let salvo = db.efetivo_detalhes[key];
            if (salvo)
            {
                let mergedObra = Object.assign({}, salvo.obra || {}, obraObj);
                return {
                    obra: mergedObra,
                    meses: Array.isArray(salvo.meses) ? salvo.meses : [],
                    criado_por: salvo.criado_por || ''
                };
            }
            return { obra: obraObj, meses: [], criado_por: '' };
        };

        let atualizarResumoLista = function(obraId, meses, criadoPor)
        {
            let ob = montarObraComBase(obraId);
            if (!Array.isArray(db.efetivo_lista)) db.efetivo_lista = [];
            let ult = meses.length ? meses[meses.length - 1] : null;
            let row = {
                obra_id: Number(obraId),
                base_id: Number(ob.base_id || 0),
                base_codigo: ob.base_codigo || '',
                base_nome: ob.base_nome || '',
                obra_nome: ob.nome || '',
                ult_periodo: ult ? (ult.competencia || '') : '',
                mo_propria: ult ? Number(ult.mo_propria || 0) : 0,
                mo_terceiros: ult ? Number(ult.mo_terceiros || 0) : 0,
                total_meses: meses.length,
                criado_por: criadoPor || (ult && ult.criado_por) || ''
            };
            let idx = db.efetivo_lista.findIndex(function(x) { return Number(x.obra_id) === Number(obraId); });
            if (idx >= 0)
            {
                db.efetivo_lista[idx] = Object.assign({}, db.efetivo_lista[idx], row);
            }
            else if (ob.id)
            {
                db.efetivo_lista.push(row);
            }
        };

        if (method === 'GET' && p1)
        {
            return obterDetalheObra(Number(p1));
        }
        if (method === 'GET')
        {
            let baseList = (db.obras || []).filter(function(o) { return Number(o.ativo) !== 0; }).map(function(o)
            {
                let det = db.efetivo_detalhes[String(o.id)];
                let cached = (db.efetivo_lista || []).find(function(x) { return Number(x.obra_id) === Number(o.id); });
                let b = (db.bases || []).find(function(x) { return Number(x.id) === Number(o.base_id); }) || {};
                if (det)
                {
                    let ms = Array.isArray(det.meses) ? det.meses : [];
                    let ult = ms.length ? ms[ms.length - 1] : null;
                    return {
                        obra_id: Number(o.id),
                        base_id: Number(o.base_id || 0),
                        base_codigo: b.codigo || '',
                        base_nome: b.nome || '',
                        obra_nome: o.nome || '',
                        ult_periodo: ult ? (ult.competencia || '') : '',
                        mo_propria: ult ? Number(ult.mo_propria || 0) : 0,
                        mo_terceiros: ult ? Number(ult.mo_terceiros || 0) : 0,
                        total_meses: ms.length,
                        criado_por: det.criado_por || ''
                    };
                }
                return cached || {
                    obra_id: Number(o.id),
                    base_id: Number(o.base_id || 0),
                    base_codigo: b.codigo || '',
                    base_nome: b.nome || '',
                    obra_nome: o.nome || '',
                    ult_periodo: '',
                    mo_propria: 0,
                    mo_terceiros: 0,
                    total_meses: 0,
                    criado_por: ''
                };
            });

            return baseList.filter(function(r)
            {
                if (params.base_id && Number(r.base_id) !== Number(params.base_id)) return false;
                if (params.obra_id && Number(r.obra_id) !== Number(params.obra_id)) return false;
                return true;
            });
        }
        if (method === 'PUT' || method === 'POST')
        {
            let obraId = Number(p1 || (data && data.obra_id) || 0);
            if (!obraId) throw new Error('Selecione a obra.');
            let criadoPor = String((data && data.criado_por) || '').trim();
            let mesesInput = Array.isArray(data && data.meses) ? data.meses : [];
            let mesesNorm = mesesInput
                .filter(function(m) { return m && String(m.competencia || '').trim() !== ''; })
                .map(function(m)
                {
                    return {
                        competencia: String(m.competencia).trim().substring(0, 7),
                        mo_propria: Math.max(0, Number(m.mo_propria || 0)),
                        mo_terceiros: Math.max(0, Number(m.mo_terceiros || 0)),
                        criado_por: criadoPor
                    };
                })
                .sort(function(a, b) { return a.competencia.localeCompare(b.competencia); });

            let obraObj = montarObraComBase(obraId);
            db.efetivo_detalhes[String(obraId)] = {
                obra: obraObj,
                meses: mesesNorm,
                criado_por: criadoPor
            };
            if (obraId === 4)
            {
                db.efetivo_4 = db.efetivo_detalhes[String(obraId)];
            }
            atualizarResumoLista(obraId, mesesNorm, criadoPor);
            SstDemoStore.saveDb(db);
            return { message: 'Efetivo atualizado com sucesso!', data: mesesNorm };
        }
        if (method === 'DELETE' && p1)
        {
            let obraId = Number(p1);
            let obraObj = montarObraComBase(obraId);
            db.efetivo_detalhes[String(obraId)] = { obra: obraObj, meses: [], criado_por: '' };
            atualizarResumoLista(obraId, [], '');
            SstDemoStore.saveDb(db);
            return { message: 'Lançamentos de efetivo removidos com sucesso.' };
        }
        return { message: 'Efetivo atualizado com sucesso!' };
    }

    static nrs(db, method, p1, params)
    {
        let nrsTipos = (db.tipos_vistoria || []).filter(function(t)
        {
            return !/alojamento/i.test(String(t.codigo || '') + ' ' + String(t.nome || ''));
        });
        let nrsIds = nrsTipos.map(function(t) { return Number(t.id); });
        let compDe = function(v) { return v.competencia || String(v.data_vistoria || '').substring(0, 7); };

        let tipoRaw = String((params && params.tipo_vistoria_id) || '').trim();
        let modoTodos = (tipoRaw === 'all' || tipoRaw === '');
        let tipoParamNum = (!modoTodos && Number(tipoRaw) > 0) ? Number(tipoRaw) : 0;

        let resolverRefTipo = function()
        {
            if (tipoParamNum > 0)
            {
                return nrsTipos.find(function(t) { return Number(t.id) === tipoParamNum; }) || nrsTipos[0] || {};
            }
            let contagem = {};
            (db.vistorias || []).forEach(function(v)
            {
                let tid = Number(v.tipo_vistoria_id || 0);
                if (nrsIds.includes(tid)) contagem[tid] = (contagem[tid] || 0) + 1;
            });
            let comDados = nrsTipos.filter(function(t) { return (contagem[Number(t.id)] || 0) > 0; });
            if (comDados.length) return comDados[0];
            return nrsTipos[0] || (db.tipos_vistoria || [])[0] || {};
        };

        let refTipo = resolverRefTipo();
        let gruposRef = Array.isArray(refTipo.grupos) ? refTipo.grupos : [];

        let idsAlvo = tipoParamNum > 0 ? [tipoParamNum] : nrsIds;
        let todasNrs = (db.vistorias || []).filter(function(v) { return idsAlvo.includes(Number(v.tipo_vistoria_id)); });

        let norm = function(s) { return String(s || '').trim().toLowerCase(); };
        let respDoGrupo = function(r, grupoAtivoId, grupoSel)
        {
            if (!r || !grupoAtivoId) return false;
            if (Number(r.grupo_id) === Number(grupoAtivoId)) return true;
            if (!grupoSel) return false;
            let codS = norm(grupoSel.codigo);
            let nomS = norm(grupoSel.nome);
            return (nomS && nomS === norm(r.grupo_nome_snapshot)) || (codS && codS === norm(r.grupo_codigo_snapshot));
        };

        if (p1 === 'detalhado')
        {
            let ano = String(params.ano || '').trim();
            let baseId = params.base_id ? Number(params.base_id) : 0;
            let obraId = params.obra_id ? Number(params.obra_id) : 0;
            let grupoAtivoId = Number(params.grupo_id || 0) || (gruposRef[0] ? Number(gruposRef[0].id) : 0);
            let grupoSel = gruposRef.find(function(g) { return Number(g.id) === grupoAtivoId; }) || null;
            if (!grupoSel && gruposRef.length)
            {
                grupoSel = gruposRef[0];
                grupoAtivoId = Number(grupoSel.id);
            }

            let vists = todasNrs.filter(function(v)
            {
                let c = compDe(v);
                if (ano && ano.toUpperCase() !== 'TODOS' && c.substring(0, 4) !== ano) return false;
                if (baseId && Number(v.base_id) !== baseId) return false;
                if (obraId && Number(v.obra_id) !== obraId) return false;
                return true;
            }).sort(function(a, b)
            {
                return compDe(a).localeCompare(compDe(b)) || String(a.data_vistoria || '').localeCompare(String(b.data_vistoria || ''));
            });

            let porMes = {};
            vists.forEach(function(v)
            {
                let c = compDe(v);
                if (!porMes[c]) porMes[c] = { competencia: c, soma: 0, qtd: 0 };
                if (v.nota_ponderada !== null && v.nota_ponderada !== undefined)
                {
                    porMes[c].soma += Number(v.nota_ponderada);
                    porMes[c].qtd++;
                }
            });
            let chavesMes = Object.keys(porMes).sort();
            let serieMensal = chavesMes.map(function(c)
            {
                let info = porMes[c];
                return { competencia: c, nota_media: info.qtd > 0 ? Math.round((info.soma / info.qtd) * 100) / 100 : 0 };
            });
            let competencias = chavesMes.slice().reverse();
            let mesAtivo = String(params.competencia || '').trim() || (chavesMes[chavesMes.length - 1] || '');

            let gStatsMes = {};
            let gEvol = {};
            vists.forEach(function(v)
            {
                let c = compDe(v);
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (!r || !r.status) return;
                    let gLabel = ((r.grupo_codigo_snapshot ? r.grupo_codigo_snapshot + '.' : '') + (r.grupo_nome_snapshot || 'Grupo')).trim();
                    let peso = Number(r.peso_snapshot || 1);
                    let obt = 0, apl = 0, isNc = false;
                    if (r.status === 'conforme') { obt = peso; apl = peso; }
                    else if (r.status === 'parcial') { obt = peso * 0.5; apl = peso; }
                    else if (r.status === 'nao_conforme' || r.status === 'reincidente') { apl = peso; isNc = true; }

                    if (!mesAtivo || c === mesAtivo)
                    {
                        if (!gStatsMes[gLabel]) gStatsMes[gLabel] = { obt: 0, apl: 0, nc: 0 };
                        gStatsMes[gLabel].obt += obt;
                        gStatsMes[gLabel].apl += apl;
                        if (isNc) gStatsMes[gLabel].nc++;
                    }
                    if (respDoGrupo(r, grupoAtivoId, grupoSel))
                    {
                        if (!gEvol[c]) gEvol[c] = { competencia: c, obt: 0, apl: 0, nc: 0 };
                        gEvol[c].obt += obt;
                        gEvol[c].apl += apl;
                        if (isNc) gEvol[c].nc++;
                    }
                });
            });

            let notaPorGrupo = [];
            let ocorrenciasPorGrupo = {};
            Object.keys(gStatsMes).forEach(function(lbl)
            {
                let st = gStatsMes[lbl];
                if (st.apl > 0) notaPorGrupo.push({ grupo: lbl, nota: Math.round((st.obt / st.apl) * 10000) / 100 });
                if (st.nc > 0) ocorrenciasPorGrupo[lbl] = st.nc;
            });
            let evolucaoGrupo = Object.keys(gEvol).sort().map(function(c)
            {
                let st = gEvol[c];
                return { competencia: c, nota: st.apl > 0 ? Math.round((st.obt / st.apl) * 10000) / 100 : 0, ocorrencias: st.nc };
            });

            let anosSet = new Set([String(new Date().getFullYear())]);
            todasNrs.forEach(function(v) { let y = compDe(v).substring(0, 4); if (y) anosSet.add(y); });
            let anos = Array.from(anosSet).sort().reverse();

            return {
                tipo_nrs_id: refTipo.id || 0,
                anos: anos,
                competencias: competencias,
                mes_ativo: mesAtivo,
                grupo_ativo_id: grupoAtivoId,
                grupos: gruposRef.map(function(g) { return { id: g.id, codigo: g.codigo, nome: g.nome }; }),
                serie_mensal: serieMensal,
                nota_por_grupo: notaPorGrupo,
                ocorrencias_por_grupo: ocorrenciasPorGrupo,
                evolucao_grupo: evolucaoGrupo
            };
        }

        if (p1 === 'geral')
        {
            let baseId = params.base_id ? Number(params.base_id) : 0;
            let vists = todasNrs.filter(function(v) { return !baseId || Number(v.base_id) === baseId; });
            let comps = Array.from(new Set(vists.map(compDe).filter(Boolean))).sort().reverse();
            let compAtiva = String(params.competencia || '').trim() || (comps[0] || '');
            let grupoAtivoId = Number(params.grupo_id || 0) || (gruposRef[0] ? Number(gruposRef[0].id) : 0);
            let grupoSel = gruposRef.find(function(g) { return Number(g.id) === grupoAtivoId; }) || null;
            if (!grupoSel && gruposRef.length)
            {
                grupoSel = gruposRef[0];
                grupoAtivoId = Number(grupoSel.id);
            }

            let porObra = {};
            let ncPorMes = {};
            let vistsMes = [];
            vists.forEach(function(v)
            {
                let c = compDe(v);
                let ncV = Number(v.itens_nao_conformes || 0) + Number(v.itens_reincidentes || 0);
                ncPorMes[c] = (ncPorMes[c] || 0) + ncV;
                if (!compAtiva || c === compAtiva)
                {
                    vistsMes.push(v);
                    let o = (db.obras || []).find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
                    let obNome = o.nome || 'Sem Obra';
                    if (!porObra[obNome]) porObra[obNome] = { obra: obNome, soma_nota: 0, qtd: 0, nc: 0, resp: 0 };
                    if (v.nota_ponderada !== null && v.nota_ponderada !== undefined)
                    {
                        porObra[obNome].soma_nota += Number(v.nota_ponderada);
                        porObra[obNome].qtd++;
                    }
                    porObra[obNome].nc += ncV;
                    porObra[obNome].resp += Math.max(0, Number(v.itens_respondidos || 0));
                }
            });

            let obrasGraf = Object.values(porObra).map(function(st)
            {
                return {
                    obra: st.obra,
                    nota: st.qtd > 0 ? Math.round((st.soma_nota / st.qtd) * 100) / 100 : 0,
                    taxa_risco: st.resp > 0 ? Math.round((st.nc / st.resp) * 1000) / 10 : 0
                };
            });

            let gMap = {};
            vistsMes.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (!r) return;
                    let lbl = ((r.grupo_codigo_snapshot ? r.grupo_codigo_snapshot + '.' : '') + (r.grupo_nome_snapshot || 'Grupo')).trim();
                    if (!gMap[lbl]) gMap[lbl] = { obras: new Set(), obrasNc: new Set() };
                    gMap[lbl].obras.add(v.obra_id);
                    if (r.status === 'nao_conforme' || r.status === 'reincidente') gMap[lbl].obrasNc.add(v.obra_id);
                });
            });
            let pctObrasNcGrupo = [];
            Object.keys(gMap).forEach(function(lbl)
            {
                let tot = gMap[lbl].obras.size, nco = gMap[lbl].obrasNc.size;
                if (tot > 0 && nco > 0) pctObrasNcGrupo.push({ grupo: lbl, percentual: Math.round((nco / tot) * 1000) / 10 });
            });

            let evMap = {};
            vists.forEach(function(v)
            {
                let c = compDe(v);
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (!respDoGrupo(r, grupoAtivoId, grupoSel)) return;
                    if (!evMap[c]) evMap[c] = { obras: new Set(), obrasNc: new Set() };
                    evMap[c].obras.add(v.obra_id);
                    if (r.status === 'nao_conforme' || r.status === 'reincidente') evMap[c].obrasNc.add(v.obra_id);
                });
            });
            let evolucaoGrupo = Object.keys(evMap).sort().map(function(c)
            {
                let tot = evMap[c].obras.size, nco = evMap[c].obrasNc.size;
                return { competencia: c, obras_inspecionadas: tot, pct_obras_nc: tot > 0 ? Math.round((nco / tot) * 1000) / 10 : 0 };
            });

            return {
                competencias: comps,
                competencia_ativa: compAtiva,
                grupos: gruposRef.map(function(g) { return { id: g.id, codigo: g.codigo, nome: g.nome }; }),
                grupo_ativo_id: grupoAtivoId,
                obras: obrasGraf,
                pct_obras_nc_grupo: pctObrasNcGrupo,
                nc_mensal: Object.keys(ncPorMes).sort().map(function(c) { return { competencia: c, total_nc: ncPorMes[c] }; }),
                evolucao_grupo: evolucaoGrupo
            };
        }

        if (p1 === 'matriz')
        {
            let modoAll = (tipoRaw === 'all');
            let tipoId = (!modoAll && tipoParamNum > 0) ? tipoParamNum : Number(refTipo.id || 0);
            let tipoObj = (db.tipos_vistoria || []).find(function(x) { return Number(x.id) === tipoId; }) || refTipo;
            let obraId = params.obra_id ? Number(params.obra_id) : 0;
            let compFiltro = String(params.competencia || '').trim();
            let statusFiltro = String(params.status || '').trim();
            let grupoIdFiltro = Number(params.grupo_id || 0);

            let vistsTipo = (db.vistorias || []).filter(function(v)
            {
                return modoAll
                    ? nrsIds.includes(Number(v.tipo_vistoria_id))
                    : Number(v.tipo_vistoria_id) === tipoId;
            });
            let todasComps = Array.from(new Set(vistsTipo.map(compDe).filter(Boolean))).sort().reverse();
            let inspecoesRaw = vistsTipo.filter(function(v)
            {
                if (obraId && Number(v.obra_id) !== obraId) return false;
                if (compFiltro && compDe(v) !== compFiltro) return false;
                return true;
            }).sort(function(a, b)
            {
                return compDe(b).localeCompare(compDe(a)) || String(b.data_vistoria || '').localeCompare(String(a.data_vistoria || '')) || (Number(b.id) - Number(a.id));
            }).slice(0, 30);

            let inspecoes = inspecoesRaw.map(function(v)
            {
                let o = (db.obras || []).find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
                let b = (db.bases || []).find(function(x) { return Number(x.id) === Number(v.base_id); }) || {};
                let t = (db.tipos_vistoria || []).find(function(x) { return Number(x.id) === Number(v.tipo_vistoria_id); }) || {};
                return {
                    id: v.id,
                    tipo_vistoria_id: v.tipo_vistoria_id,
                    tipo_nome: t.nome || '',
                    data_vistoria: v.data_vistoria,
                    competencia: compDe(v),
                    nota_ponderada: v.nota_ponderada,
                    auditor: v.auditor || '',
                    situacao: v.situacao || 'em_andamento',
                    obra_nome: o.nome || '',
                    base_codigo: b.codigo || ''
                };
            });

            let fotos = [];
            let respsCodMap = {};
            let grupoNotasKey = {};
            inspecoesRaw.forEach(function(v)
            {
                let o = (db.obras || []).find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (!r) return;
                    let cell = { status: r.status, observacao: r.observacao || '' };
                    let ik = norm(r.item_codigo_snapshot) + '|' + norm(r.item_descricao_snapshot);
                    if (ik !== '|')
                    {
                        if (!respsCodMap[ik]) respsCodMap[ik] = {};
                        respsCodMap[ik][v.id] = cell;
                    }
                    let gk = norm(r.grupo_codigo_snapshot) + '|' + norm(r.grupo_nome_snapshot);
                    if (!grupoNotasKey[gk]) grupoNotasKey[gk] = {};
                    if (!grupoNotasKey[gk][v.id]) grupoNotasKey[gk][v.id] = { obt: 0, apl: 0 };
                    let p = Number(r.peso_snapshot || 1);
                    if (r.status === 'conforme') { grupoNotasKey[gk][v.id].obt += p; grupoNotasKey[gk][v.id].apl += p; }
                    else if (r.status === 'parcial') { grupoNotasKey[gk][v.id].obt += p * 0.5; grupoNotasKey[gk][v.id].apl += p; }
                    else if (r.status === 'nao_conforme' || r.status === 'reincidente') { grupoNotasKey[gk][v.id].apl += p; }

                    (r.fotos || []).forEach(function(f)
                    {
                        fotos.push(Object.assign({}, f, {
                            item_codigo_snapshot: r.item_codigo_snapshot || '',
                            item_descricao_snapshot: r.item_descricao_snapshot || '',
                            data_vistoria: v.data_vistoria,
                            obra_nome: o.nome || ''
                        }));
                    });
                });
            });

            let fator = Number(tipoObj.peso_parcial_fator || 0.5);
            let gruposArvore = (tipoObj.grupos || []).filter(function(g)
            {
                return !grupoIdFiltro || Number(g.id) === grupoIdFiltro;
            }).map(function(g)
            {
                let notas = {};
                let gk = norm(g.codigo) + '|' + norm(g.nome);
                inspecoesRaw.forEach(function(v)
                {
                    let obt = 0, apl = 0;
                    (g.itens || []).forEach(function(it)
                    {
                        let r = v.respostas && v.respostas[it.id];
                        if (!r) return;
                        let p = Number(r.peso_snapshot || it.peso || 1);
                        if (r.status === 'conforme') { obt += p; apl += p; }
                        else if (r.status === 'parcial') { obt += p * fator; apl += p; }
                        else if (r.status === 'nao_conforme' || r.status === 'reincidente') { apl += p; }
                    });
                    if (apl > 0)
                    {
                        notas[v.id] = Math.round((obt / apl) * 1000) / 10;
                    }
                    else if (modoAll && grupoNotasKey[gk] && grupoNotasKey[gk][v.id] && grupoNotasKey[gk][v.id].apl > 0)
                    {
                        let acc = grupoNotasKey[gk][v.id];
                        notas[v.id] = Math.round((acc.obt / acc.apl) * 1000) / 10;
                    }
                });

                let itens = (g.itens || []).map(function(it)
                {
                    let respsMap = {};
                    let ik = norm(it.codigo) + '|' + norm(it.descricao);
                    inspecoesRaw.forEach(function(v)
                    {
                        let r = v.respostas && v.respostas[it.id];
                        if (r) respsMap[v.id] = { status: r.status, observacao: r.observacao || '' };
                        else if (modoAll && respsCodMap[ik] && respsCodMap[ik][v.id]) respsMap[v.id] = respsCodMap[ik][v.id];
                    });
                    if (statusFiltro)
                    {
                        let ok = Object.values(respsMap).some(function(c) { return c.status === statusFiltro; });
                        if (!ok) return null;
                    }
                    return Object.assign({}, it, { respostas: respsMap });
                }).filter(Boolean);

                if (statusFiltro && !itens.length) return null;
                return { id: g.id, codigo: g.codigo, nome: g.nome, notas: notas, itens: itens };
            }).filter(Boolean);

            return {
                tipo_vistoria_id: modoAll ? 'all' : tipoId,
                competencias: todasComps,
                inspecoes: inspecoes,
                grupos: gruposArvore,
                fotos: fotos
            };
        }

        return {};
    }

    static bases(db, method, id, data, params)
    {
        if (method === 'GET')
        {
            if (id) return db.bases.find(function(b) { return Number(b.id) === Number(id); });
            return db.bases.filter(function(b) { return params.ativo === undefined || params.ativo === '' || Number(b.ativo) === Number(params.ativo); });
        }
        if (method === 'POST')
        {
            let item = {
                id: db.seq.bases++,
                codigo: String(data.codigo || '').toUpperCase(),
                nome: data.nome || '',
                logo_path: data.logo_base64 || '',
                logo_url: data.logo_base64 || '',
                ativo: Number(data.ativo ?? 1)
            };
            db.bases.push(item);
            SstDemoStore.saveDb(db);
            return { message: 'Base cadastrada!', data: item };
        }
        if (method === 'PUT')
        {
            let b = db.bases.find(function(x) { return Number(x.id) === Number(id); });
            if (b)
            {
                Object.assign(b, {
                    codigo: String(data.codigo || b.codigo).toUpperCase(),
                    nome: data.nome || b.nome,
                    ativo: Number(data.ativo ?? b.ativo)
                });
                if (data.remover_logo)
                {
                    b.logo_path = '';
                    b.logo_url = '';
                }
                else if (data.logo_base64)
                {
                    b.logo_path = data.logo_base64;
                    b.logo_url = data.logo_base64;
                }
            }
            SstDemoStore.saveDb(db);
            return { message: 'Base atualizada!', data: b };
        }
        if (method === 'DELETE')
        {
            db.bases = db.bases.filter(function(x) { return Number(x.id) !== Number(id); });
            SstDemoStore.saveDb(db);
            return { message: 'Base removida.' };
        }
    }

    static obras(db, method, id, data, params)
    {
        let enrich = function(o)
        {
            let b = db.bases.find(function(x) { return Number(x.id) === Number(o.base_id); }) || {};
            return Object.assign({}, o, { base_codigo: b.codigo || '', base_nome: b.nome || '' });
        };

        if (method === 'GET')
        {
            if (id) return enrich(db.obras.find(function(o) { return Number(o.id) === Number(id); }) || {});
            return db.obras.filter(function(o)
            {
                if (params.base_id && Number(o.base_id) !== Number(params.base_id)) return false;
                if (params.ativo !== undefined && params.ativo !== '' && Number(o.ativo) !== Number(params.ativo)) return false;
                return true;
            }).map(enrich);
        }
        if (method === 'POST')
        {
            let item = {
                id: db.seq.obras++,
                base_id: Number(data.base_id),
                nome: data.nome || '',
                empresa: data.empresa || '',
                coordenador: data.coordenador || '',
                gerente: data.gerente || '',
                meta_percentual: Number(data.meta_percentual || 95),
                ativo: Number(data.ativo ?? 1)
            };
            db.obras.push(item);
            SstDemoStore.saveDb(db);
            return { message: 'Obra cadastrada!', data: item };
        }
        if (method === 'PUT')
        {
            let o = db.obras.find(function(x) { return Number(x.id) === Number(id); });
            if (o) Object.assign(o, {
                base_id: Number(data.base_id || o.base_id),
                nome: data.nome || o.nome,
                empresa: data.empresa ?? o.empresa,
                coordenador: data.coordenador ?? o.coordenador,
                gerente: data.gerente ?? o.gerente,
                meta_percentual: Number(data.meta_percentual || 95),
                ativo: Number(data.ativo ?? o.ativo)
            });
            SstDemoStore.saveDb(db);
            return { message: 'Obra atualizada!', data: o };
        }
        if (method === 'DELETE')
        {
            db.obras = db.obras.filter(function(x) { return Number(x.id) !== Number(id); });
            SstDemoStore.saveDb(db);
            return { message: 'Obra removida.' };
        }
    }

    static tipos(db, method, p1, p2, data, params)
    {
        let resumoTipo = function(t)
        {
            let totalItens = (t.grupos || []).reduce(function(acc, g) { return acc + (g.itens || []).length; }, 0);
            let totalVist = (db.vistorias || []).filter(function(v) { return Number(v.tipo_vistoria_id) === Number(t.id); }).length;
            return Object.assign({}, t, { total_grupos: (t.grupos || []).length, total_itens: totalItens, total_vistorias: totalVist });
        };

        if (method === 'GET' && p1 === 'exportar')
        {
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(p2); });
            return Object.assign({ schema_version: '1.0' }, t);
        }
        if (method === 'GET')
        {
            if (p1) return db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(p1); });
            return db.tipos_vistoria
                .filter(function(t) { return params.ativo === undefined || params.ativo === '' || Number(t.ativo) === Number(params.ativo); })
                .sort(function(a, b) { return Number(b.eh_padrao || 0) - Number(a.eh_padrao || 0) || Number(a.id) - Number(b.id); })
                .map(resumoTipo);
        }
        if (method === 'POST' && p1 === 'duplicar')
        {
            let orig = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(p2); });
            let clone = JSON.parse(JSON.stringify(orig));
            clone.id = db.seq.tipos++;
            let nomeInf = (data && data.nome) ? String(data.nome).trim() : '';
            clone.nome = nomeInf || (orig.nome + ' (Cópia)');
            clone.codigo = (orig.codigo || 'tipo') + '_copia_' + clone.id;
            clone.eh_padrao = 0;
            clone.aprovado = 0;
            clone.aprovado_em = null;
            clone.origem_tipo_id = Number(orig.id);
            clone.versao_revisao = 0;
            (clone.grupos || []).forEach(function(g)
            {
                g.id = db.seq.grupos++;
                (g.itens || []).forEach(function(it) { it.id = db.seq.itens++; it.grupo_id = g.id; });
            });
            db.tipos_vistoria.push(clone);
            SstDemoStore.saveDb(db);
            return { message: 'Duplicado!', data: clone };
        }
        if (method === 'POST' && p1 === 'aprovar')
        {
            let alvo = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(p2); });
            if (!alvo) throw new Error('Auditoria não encontrada.');
            if (Number(alvo.eh_padrao) === 1) throw new Error('Modelos padrão não necessitam aprovação.');
            alvo.aprovado = 1;
            alvo.aprovado_em = new Date().toISOString();
            SstDemoStore.saveDb(db);
            return { message: 'Auditoria aprovada com sucesso! Agora ela está bloqueada para edição direta.', data: alvo };
        }
        if (method === 'POST' && p1 === 'revisar')
        {
            let orig = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(p2); });
            if (!orig) throw new Error('Auditoria não encontrada.');
            if (Number(orig.eh_padrao) === 1) throw new Error('Modelos padrão devem ser duplicados e não revisados.');
            let maxRev = Number(orig.versao_revisao || 0);
            db.tipos_vistoria.forEach(function(x)
            {
                if (Number(x.origem_tipo_id) === Number(orig.id) && Number(x.versao_revisao || 0) > maxRev)
                {
                    maxRev = Number(x.versao_revisao || 0);
                }
            });
            let proxRev = maxRev + 1;
            let nomeBase = String(orig.nome || '').replace(/\s*·\s*Rev\.\s*\d+$/i, '').trim();
            let rev = JSON.parse(JSON.stringify(orig));
            rev.id = db.seq.tipos++;
            rev.nome = nomeBase + ' · Rev. ' + String(proxRev).padStart(2, '0');
            rev.codigo = (orig.codigo || 'tipo') + '_rev_' + rev.id;
            rev.eh_padrao = 0;
            rev.aprovado = 0;
            rev.aprovado_em = null;
            rev.origem_tipo_id = Number(orig.id);
            rev.versao_revisao = proxRev;
            (rev.grupos || []).forEach(function(g)
            {
                g.id = db.seq.grupos++;
                (g.itens || []).forEach(function(it) { it.id = db.seq.itens++; it.grupo_id = g.id; });
            });
            db.tipos_vistoria.push(rev);
            SstDemoStore.saveDb(db);
            return { message: 'Revisão ' + String(proxRev).padStart(2, '0') + ' criada!', data: rev };
        }
        if (method === 'POST')
        {
            let novo = {
                id: db.seq.tipos++,
                codigo: data.codigo || ('tipo_' + db.seq.tipos),
                nome: data.nome || 'Novo Tipo',
                descricao: data.descricao || '',
                permite_nr28: Number(data.permite_nr28 ?? 1),
                permite_plano_acao: Number(data.permite_plano_acao ?? 1),
                peso_parcial_fator: Number(data.peso_parcial_fator ?? 0.5),
                eh_padrao: 0,
                aprovado: 0,
                versao_revisao: 0,
                ativo: Number(data.ativo ?? 1),
                grupos: (data.grupos || []).map(function(g, gi)
                {
                    let gid = db.seq.grupos++;
                    return {
                        id: gid,
                        codigo: g.codigo || String(gi + 1).padStart(2, '0'),
                        nome: g.nome || 'Grupo',
                        peso_grupo: g.peso_grupo && Number(g.peso_grupo) > 0 ? Number(g.peso_grupo) : null,
                        ordem: gi + 1,
                        ativo: 1,
                        itens: (g.itens || []).map(function(it, ii)
                        {
                            return { id: db.seq.itens++, grupo_id: gid, codigo: it.codigo || '', descricao: it.descricao || '', peso: Number(it.peso || 1), norma_referencia: it.norma_referencia || '', ordem: ii + 1, ativo: 1 };
                        })
                    };
                })
            };
            db.tipos_vistoria.push(novo);
            SstDemoStore.saveDb(db);
            return { message: 'Tipo salvo!', data: novo };
        }
        if (method === 'PUT')
        {
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(p1); });
            if (t)
            {
                if (Number(t.eh_padrao) === 1)
                {
                    throw new Error('Auditorias padrão não podem ser editadas. Duplique para criar sua própria vistoria.');
                }
                if (Number(t.aprovado) === 1)
                {
                    throw new Error('Auditoria já aprovada não pode ser editada. Crie uma Revisão para alterá-la.');
                }
                t.nome = data.nome || t.nome;
                t.descricao = data.descricao ?? t.descricao;
                t.permite_nr28 = Number(data.permite_nr28 ?? t.permite_nr28);
                t.permite_plano_acao = Number(data.permite_plano_acao ?? t.permite_plano_acao);
                t.peso_parcial_fator = Number(data.peso_parcial_fator ?? t.peso_parcial_fator);
                t.ativo = Number(data.ativo ?? t.ativo);
                if (Array.isArray(data.grupos))
                {
                    t.grupos = data.grupos.map(function(g, gi)
                    {
                        let gid = g.id ? Number(g.id) : db.seq.grupos++;
                        return {
                            id: gid,
                            codigo: g.codigo || String(gi + 1).padStart(2, '0'),
                            nome: g.nome || '',
                            peso_grupo: g.peso_grupo && Number(g.peso_grupo) > 0 ? Number(g.peso_grupo) : null,
                            ordem: gi + 1,
                            ativo: 1,
                            itens: (g.itens || []).map(function(it, ii)
                            {
                                return { id: it.id ? Number(it.id) : db.seq.itens++, grupo_id: gid, codigo: it.codigo || '', descricao: it.descricao || '', peso: Number(it.peso || 1), norma_referencia: it.norma_referencia || '', ordem: ii + 1, ativo: 1 };
                            })
                        };
                    });
                }
            }
            SstDemoStore.saveDb(db);
            return { message: 'Tipo atualizado!', data: t };
        }
        if (method === 'DELETE')
        {
            let alvo = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(p1); });
            if (alvo && Number(alvo.eh_padrao) === 1)
            {
                throw new Error('Modelos padrão não podem ser excluídos. Duplique para criar sua própria vistoria.');
            }
            db.tipos_vistoria = db.tipos_vistoria.filter(function(x) { return Number(x.id) !== Number(p1); });
            SstDemoStore.saveDb(db);
            return { message: 'Removido.' };
        }
    }

    static vistorias(db, method, p1, p2, data, params)
    {
        let enrich = function(v)
        {
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(v.tipo_vistoria_id); }) || {};
            let b = db.bases.find(function(x) { return Number(x.id) === Number(v.base_id); }) || {};
            let o = db.obras.find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
            let totalPa = 0;
            let abertosPa = 0;
            let concluidosPa = 0;
            Object.values(v.respostas || {}).forEach(function(r)
            {
                if (r && r.plano_acao)
                {
                    totalPa++;
                    if (r.plano_acao.status === 'Concluída')
                    {
                        concluidosPa++;
                    }
                    else
                    {
                        abertosPa++;
                    }
                }
            });
            return Object.assign({}, v, {
                competencia: v.competencia || String(v.data_vistoria || '').substring(0, 7),
                aprovada: Number(v.aprovada) === 1 ? 1 : 0,
                aprovada_em: v.aprovada_em || null,
                total_planos_acao: totalPa,
                planos_abertos: abertosPa,
                planos_concluidos: concluidosPa,
                tipo_nome: t.nome || '',
                base_codigo: b.codigo || '',
                obra_nome: o.nome || '',
                obra_coordenador: o.coordenador || '',
                obra_meta: o.meta_percentual || 95
            });
        };

        let recalc = function(v)
        {
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(v.tipo_vistoria_id); }) || {};
            let fator = Number(t.peso_parcial_fator || 0.5);
            let gruposTipo = Array.isArray(t.grupos) ? t.grupos : [];
            let usaPesoGrupo = gruposTipo.some(function(g) { return Number(g.peso_grupo || 0) > 0; });
            let mapaItemGrupo = {};
            gruposTipo.forEach(function(g)
            {
                (g.itens || []).forEach(function(it) { mapaItemGrupo[Number(it.id)] = g; });
            });

            let resps = Object.values(v.respostas || {});
            let obt = 0, apl = 0, conf = 0, parc = 0, nc = 0, reinc = 0;
            let gruposAgg = {};

            resps.forEach(function(r)
            {
                let p = Number(r.peso_snapshot || 1);
                let gDef = mapaItemGrupo[Number(r.item_id)] || {};
                let gPeso = Number(r.grupo_peso_snapshot || gDef.peso_grupo || 0);
                if (gPeso > 0) usaPesoGrupo = true;
                let gKey = r.grupo_id ? ('id:' + r.grupo_id) : (gDef.id ? ('id:' + gDef.id) : ('cod:' + (r.grupo_codigo_snapshot || r.grupo_nome_snapshot || '0')));
                if (!gruposAgg[gKey]) gruposAgg[gKey] = { peso_grupo: gPeso, obt: 0, apl: 0 };
                else if (gPeso > 0 && gruposAgg[gKey].peso_grupo <= 0) gruposAgg[gKey].peso_grupo = gPeso;

                if (r.status === 'conforme') { conf++; obt += p; apl += p; gruposAgg[gKey].obt += p; gruposAgg[gKey].apl += p; }
                else if (r.status === 'parcial') { parc++; obt += p * fator; apl += p; gruposAgg[gKey].obt += p * fator; gruposAgg[gKey].apl += p; }
                else if (r.status === 'nao_conforme') { nc++; apl += p; gruposAgg[gKey].apl += p; }
                else if (r.status === 'reincidente') { reinc++; apl += p; gruposAgg[gKey].apl += p; }
            });

            v.itens_respondidos = resps.length;
            v.itens_conformes = conf;
            v.itens_parciais = parc;
            v.itens_nao_conformes = nc;
            v.itens_reincidentes = reinc;

            if (usaPesoGrupo)
            {
                let totalObtG = 0, totalAplG = 0;
                Object.values(gruposAgg).forEach(function(ga)
                {
                    if (ga.apl <= 0) return;
                    let pg = ga.peso_grupo > 0 ? ga.peso_grupo : 1;
                    totalObtG += pg * (ga.obt / ga.apl);
                    totalAplG += pg;
                });
                v.nota_ponderada = totalAplG > 0 ? Math.round((totalObtG / totalAplG) * 10000) / 100 : null;
            }
            else
            {
                v.nota_ponderada = apl > 0 ? Math.round((obt / apl) * 10000) / 100 : null;
            }
        };

        if (method === 'GET')
        {
            if (p1) return enrich(db.vistorias.find(function(x) { return Number(x.id) === Number(p1); }) || {});
            return db.vistorias.filter(function(v)
            {
                if (params.tipo_vistoria_id && Number(v.tipo_vistoria_id) !== Number(params.tipo_vistoria_id)) return false;
                if (params.base_id && Number(v.base_id) !== Number(params.base_id)) return false;
                if (params.obra_id && Number(v.obra_id) !== Number(params.obra_id)) return false;
                if (params.situacao === 'aprovada')
                {
                    if (Number(v.aprovada) !== 1) return false;
                }
                else if (params.situacao && v.situacao !== params.situacao) return false;
                let vComp = v.competencia || String(v.data_vistoria || '').substring(0, 7);
                if (params.competencia && vComp !== params.competencia) return false;
                if (params.data_inicio && v.data_vistoria < params.data_inicio) return false;
                if (params.data_fim && v.data_vistoria > params.data_fim) return false;
                return true;
            }).map(enrich);
        }
        if (method === 'POST' && p1 === 'responder')
        {
            let v = db.vistorias.find(function(x) { return Number(x.id) === Number(p2); });
            if (!v) throw new Error('Vistoria não encontrada.');
            if (Number(v.aprovada) === 1) throw new Error('Auditoria já aprovada e concluída. Não é possível editar respostas.');
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(v.tipo_vistoria_id); }) || {};
            let itemObj = null;
            let grupoObj = null;
            (t.grupos || []).forEach(function(g)
            {
                (g.itens || []).forEach(function(it)
                {
                    if (Number(it.id) === Number(data.item_id)) { itemObj = it; grupoObj = g; }
                });
            });
            let prev = v.respostas[data.item_id] || {};
            let respId = prev.id || db.seq.respostas++;
            if (data.plano_acao && data.plano_acao.status === 'Concluída')
            {
                let prevEv = (prev.plano_acao && Array.isArray(prev.plano_acao.evidencias)) ? prev.plano_acao.evidencias : [];
                if (prevEv.length === 0)
                {
                    throw new Error('Anexe pelo menos 1 evidência (foto ou PDF) no Plano de Ação antes de marcá-lo como Concluída.');
                }
            }
            let pa = data.plano_acao
                ? Object.assign(
                    { id: (prev.plano_acao && prev.plano_acao.id) || db.seq.planos++, resposta_id: respId, vistoria_id: v.id, evidencias: (prev.plano_acao && prev.plano_acao.evidencias) || [] },
                    data.plano_acao
                )
                : (prev.plano_acao || null);
            v.respostas[data.item_id] = {
                id: respId,
                grupo_id: grupoObj ? grupoObj.id : (prev.grupo_id || null),
                grupo_codigo_snapshot: grupoObj ? grupoObj.codigo : (prev.grupo_codigo_snapshot || ''),
                grupo_nome_snapshot: grupoObj ? grupoObj.nome : (prev.grupo_nome_snapshot || ''),
                grupo_peso_snapshot: (grupoObj && Number(grupoObj.peso_grupo) > 0) ? Number(grupoObj.peso_grupo) : (prev.grupo_peso_snapshot || null),
                item_id: Number(data.item_id),
                item_codigo_snapshot: itemObj ? itemObj.codigo : (prev.item_codigo_snapshot || ''),
                item_descricao_snapshot: itemObj ? itemObj.descricao : (prev.item_descricao_snapshot || ''),
                peso_snapshot: itemObj ? Number(itemObj.peso || 1) : 1,
                status: data.status,
                observacao: data.observacao || '',
                fotos: prev.fotos || [],
                plano_acao: pa,
                nr28: data.nr28 || prev.nr28 || null
            };
            recalc(v);
            SstDemoStore.saveDb(db);
            return { message: 'Salvo!', resposta_id: respId };
        }
        if (method === 'POST' && p1 === 'foto')
        {
            let v = db.vistorias.find(function(x) { return Number(x.id) === Number(p2); });
            if (!v) throw new Error('Vistoria não encontrada.');
            if (Number(v.aprovada) === 1) throw new Error('Auditoria já aprovada e concluída. Não é possível anexar evidências.');
            if (!v.respostas[data.item_id])
            {
                v.respostas[data.item_id] = { id: db.seq.respostas++, item_id: Number(data.item_id), status: 'pendente_evidencia', observacao: '', fotos: [] };
            }
            let isPdf = String(data.imagem_base64 || '').startsWith('data:application/pdf') || String(data.legenda || '').toLowerCase().endsWith('.pdf');
            let pathUrl = isPdf && !String(data.legenda || '').toLowerCase().endsWith('.pdf')
                ? (data.imagem_base64 || '')
                : (isPdf ? (data.imagem_base64 + '#arquivo.pdf') : data.imagem_base64);
            let foto = { id: db.seq.fotos++, arquivo_path: isPdf ? data.imagem_base64 : data.imagem_base64, nome_original: data.legenda || 'Anexo', legenda: data.legenda || 'Foto', is_pdf: isPdf };
            if (isPdf && !String(foto.arquivo_path).toLowerCase().endsWith('.pdf'))
            {
                // Mantém compatibilidade com SstApi.url mantendo .pdf no hash/legenda quando data URI
                foto.legenda = data.legenda && String(data.legenda).toLowerCase().endsWith('.pdf') ? data.legenda : ((data.legenda || 'documento') + '.pdf');
            }
            v.respostas[data.item_id].fotos.push(foto);
            SstDemoStore.saveDb(db);
            return { message: 'Anexo adicionado!', data: foto };
        }
        if (method === 'DELETE' && p1 === 'foto')
        {
            let alvoAprovado = db.vistorias.some(function(v)
            {
                return Number(v.aprovada) === 1 && Object.values(v.respostas || {}).some(function(r)
                {
                    return (r.fotos || []).some(function(f) { return Number(f.id) === Number(p2); });
                });
            });
            if (alvoAprovado) throw new Error('Auditoria já aprovada e concluída. Não é possível remover anexos.');
            db.vistorias.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    r.fotos = (r.fotos || []).filter(function(f) { return Number(f.id) !== Number(p2); });
                });
            });
            SstDemoStore.saveDb(db);
            return { message: 'Anexo removido.' };
        }
        if (method === 'POST' && p1 === 'duplicar')
        {
            let orig = db.vistorias.find(function(x) { return Number(x.id) === Number(p2); });
            if (!orig) throw new Error('Auditoria original não encontrada.');
            let novoId = db.seq.vistorias++;
            let respostasClonadas = {};
            Object.keys(orig.respostas || {}).forEach(function(itemKey)
            {
                let rOrig = orig.respostas[itemKey];
                if (!rOrig) return;
                let rClone = JSON.parse(JSON.stringify(rOrig));
                let newRespId = db.seq.respostas++;
                rClone.id = newRespId;
                rClone.vistoria_id = novoId;
                rClone.fotos = (rClone.fotos || []).map(function(f)
                {
                    return Object.assign({}, f, { id: db.seq.fotos++, resposta_id: newRespId, vistoria_id: novoId });
                });
                if (rClone.plano_acao)
                {
                    let newPaId = db.seq.planos++;
                    rClone.plano_acao.id = newPaId;
                    rClone.plano_acao.resposta_id = newRespId;
                    rClone.plano_acao.vistoria_id = novoId;
                    rClone.plano_acao.evidencias = (rClone.plano_acao.evidencias || []).map(function(ev)
                    {
                        return Object.assign({}, ev, { id: db.seq.evidencias++, plano_acao_id: newPaId });
                    });
                }
                if (rClone.nr28)
                {
                    rClone.nr28.resposta_id = newRespId;
                    rClone.nr28.vistoria_id = novoId;
                }
                respostasClonadas[itemKey] = rClone;
            });

            let nova = Object.assign({}, JSON.parse(JSON.stringify(orig)), {
                id: novoId,
                situacao: 'em_andamento',
                aprovada: 0,
                aprovada_em: null,
                respostas: respostasClonadas
            });
            recalc(nova);
            db.vistorias.unshift(nova);
            SstDemoStore.saveDb(db);
            return { message: 'Auditoria #' + novoId + ' duplicada com sucesso!', data: enrich(nova) };
        }
        if (method === 'POST' && p1 === 'aprovar')
        {
            let v = db.vistorias.find(function(x) { return Number(x.id) === Number(p2); });
            if (!v) throw new Error('Auditoria não encontrada.');
            if (Number(v.aprovada) === 1) throw new Error('Esta auditoria já foi aprovada e concluída.');
            if (v.situacao !== 'concluida')
            {
                throw new Error('Conclua a auditoria (Situação: Concluída) antes de aprová-la.');
            }
            let abertos = Object.values(v.respostas || {}).filter(function(r)
            {
                return r && r.plano_acao && r.plano_acao.status !== 'Concluída';
            }).length;
            if (abertos > 0)
            {
                throw new Error('Não é possível aprovar esta auditoria: ainda há ' + abertos + ' plano(s) de ação em aberto. Conclua todos os planos de ação primeiro.');
            }
            v.aprovada = 1;
            v.aprovada_em = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' });
            SstDemoStore.saveDb(db);
            return { message: 'Auditoria aprovada e concluída com sucesso! Edição bloqueada.', data: enrich(v) };
        }
        if (method === 'POST')
        {
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(data.tipo_vistoria_id); }) || {};
            let totalItens = (t.grupos || []).reduce(function(acc, g) { return acc + (g.itens || []).length; }, 0);
            let ep = Number(data.efetivo_proprio || 0);
            let et = Number(data.efetivo_terceiro || 0);
            let totalTrab = (data.efetivo_proprio !== undefined || data.efetivo_terceiro !== undefined) ? (ep + et) : (data.qtd_trabalhadores || null);
            let compInf = String(data.competencia || '').trim();
            let compVal = /^\d{4}-(0[1-9]|1[0-2])$/.test(compInf)
                ? compInf
                : String(data.data_vistoria || '').substring(0, 7);
            let nova = {
                id: db.seq.vistorias++,
                tipo_vistoria_id: Number(data.tipo_vistoria_id),
                base_id: Number(data.base_id),
                obra_id: Number(data.obra_id),
                data_vistoria: data.data_vistoria,
                competencia: compVal,
                auditor: data.auditor || '',
                etapa_obra: data.etapa_obra || '',
                turno: data.turno || '',
                efetivo_proprio: ep,
                efetivo_terceiro: et,
                qtd_trabalhadores: totalTrab,
                situacao: data.situacao || 'em_andamento',
                aprovada: 0,
                aprovada_em: null,
                empresa_alojamento: data.empresa_alojamento || '',
                endereco_alojamento: data.endereco_alojamento || '',
                observacoes_gerais: data.observacoes_gerais || '',
                total_itens: totalItens,
                itens_respondidos: 0,
                nota_ponderada: null,
                respostas: {}
            };
            db.vistorias.unshift(nova);
            SstDemoStore.saveDb(db);
            return { message: 'Vistoria iniciada!', data: nova };
        }
        if (method === 'PUT')
        {
            let v = db.vistorias.find(function(x) { return Number(x.id) === Number(p1); });
            if (v)
            {
                if (Number(v.aprovada) === 1) throw new Error('Auditoria já aprovada e concluída. Não é possível editar; apenas excluir.');
                let ep = data.efetivo_proprio !== undefined ? Number(data.efetivo_proprio || 0) : Number(v.efetivo_proprio || 0);
                let et = data.efetivo_terceiro !== undefined ? Number(data.efetivo_terceiro || 0) : Number(v.efetivo_terceiro || 0);
                let totalTrab = (data.efetivo_proprio !== undefined || data.efetivo_terceiro !== undefined) ? (ep + et) : (data.qtd_trabalhadores ?? v.qtd_trabalhadores);
                let novaDataV = data.data_vistoria || v.data_vistoria;
                let compInf = String(data.competencia || '').trim();
                let compVal = /^\d{4}-(0[1-9]|1[0-2])$/.test(compInf)
                    ? compInf
                    : (v.competencia || String(novaDataV || '').substring(0, 7));
                Object.assign(v, {
                    base_id: Number(data.base_id || v.base_id),
                    obra_id: Number(data.obra_id || v.obra_id),
                    data_vistoria: novaDataV,
                    competencia: compVal,
                    auditor: data.auditor ?? v.auditor,
                    etapa_obra: data.etapa_obra ?? v.etapa_obra,
                    turno: data.turno ?? v.turno,
                    efetivo_proprio: ep,
                    efetivo_terceiro: et,
                    qtd_trabalhadores: totalTrab,
                    situacao: data.situacao || v.situacao,
                    empresa_alojamento: data.empresa_alojamento !== undefined ? data.empresa_alojamento : (v.empresa_alojamento || ''),
                    endereco_alojamento: data.endereco_alojamento !== undefined ? data.endereco_alojamento : (v.endereco_alojamento || ''),
                    observacoes_gerais: data.observacoes_gerais ?? v.observacoes_gerais
                });
                recalc(v);
            }
            SstDemoStore.saveDb(db);
            return { message: 'Vistoria salva!' };
        }
        if (method === 'DELETE')
        {
            db.vistorias = db.vistorias.filter(function(x) { return Number(x.id) !== Number(p1); });
            SstDemoStore.saveDb(db);
            return { message: 'Vistoria excluída.' };
        }
    }

    static ensureLembretes(db)
    {
        if (!db.seq) db.seq = {};
        if (!db.seq.lembretes) db.seq.lembretes = 1;
        if (!db.seq.lembretesLogs) db.seq.lembretesLogs = 1;
        if (!Array.isArray(db.lembretes_regras)) db.lembretes_regras = [];
        if (!Array.isArray(db.lembretes_logs)) db.lembretes_logs = [];
        if (!db.smtp_config)
        {
            db.smtp_config = {
                ativo: 0,
                smtp_host: '',
                smtp_port: 587,
                smtp_seguranca: 'tls',
                smtp_usuario: '',
                has_senha: false,
                remetente_email: '',
                remetente_nome: 'LeanApp SST',
                configurado: false
            };
        }
    }

    static listarElegiveisLembretes(db, regraFiltroId = null)
    {
        SstDemoStore.ensureLembretes(db);
        let hoje = SstApi.todayIso();
        let toUtcDay = function(iso)
        {
            let pts = String(iso || '').substring(0, 10).split('-').map(Number);
            if (pts.length !== 3 || !pts[0]) return null;
            return Math.floor(Date.UTC(pts[0], pts[1] - 1, pts[2]) / 86400000);
        };
        let hojeDia = toUtcDay(hoje);
        let planos = SstDemoStore.planos(db, 'GET', null, null, {}, {}).filter(function(p)
        {
            return p.status !== 'Concluída' && p.prazo && toUtcDay(p.prazo) !== null;
        });

        let elegiveis = [];
        db.lembretes_regras.forEach(function(regra)
        {
            if (Number(regra.ativo) !== 1) return;
            if (regraFiltroId !== null && Number(regra.id) !== Number(regraFiltroId)) return;
            let diasAnt = Math.max(0, Number(regra.dias_antecedencia || 0));
            let incAtrasados = Number(regra.incluir_atrasados ?? 1) === 1;
            let regraObraId = regra.obra_id ? Number(regra.obra_id) : null;

            planos.forEach(function(p)
            {
                if (regraObraId !== null && Number(p.obra_id) !== regraObraId) return;
                let prazoDia = toUtcDay(p.prazo);
                let diasRestantes = prazoDia - hojeDia;
                let dentro = (diasRestantes >= 0 && diasRestantes <= diasAnt) || (incAtrasados && diasRestantes < 0);
                if (!dentro) return;

                let jaEnv = db.lembretes_logs.some(function(l)
                {
                    return Number(l.regra_id) === Number(regra.id) &&
                        Number(l.plano_acao_id) === Number(p.id) &&
                        l.data_referencia === hoje &&
                        l.modo_envio !== 'erro';
                });
                elegiveis.push({
                    regra: Object.assign({}, regra),
                    plano: p,
                    dias_restantes: diasRestantes,
                    data_referencia: hoje,
                    ja_enviado_hoje: jaEnv
                });
            });
        });

        return elegiveis;
    }

    static planos(db, method, p1, p2, data, params)
    {
        SstDemoStore.ensureLembretes(db);

        if (method === 'GET' && p1 === 'lembretes')
        {
            let regras = db.lembretes_regras.map(function(r)
            {
                let ob = r.obra_id ? db.obras.find(function(x) { return Number(x.id) === Number(r.obra_id); }) : null;
                let bs = ob ? db.bases.find(function(x) { return Number(x.id) === Number(ob.base_id); }) : null;
                return Object.assign({}, r, {
                    obra_nome: ob ? ob.nome : null,
                    base_codigo: bs ? bs.codigo : null
                });
            });
            return {
                regras: regras,
                elegiveis: SstDemoStore.listarElegiveisLembretes(db),
                logs: db.lembretes_logs.slice(0, 60),
                smtp: Object.assign({}, db.smtp_config)
            };
        }

        if (method === 'POST' && p1 === 'lembrete')
        {
            let raw = String((data && data.email) || '');
            let parts = raw.split(/[,;\s]+/).map(function(s) { return s.trim().toLowerCase(); }).filter(Boolean);
            let validos = Array.from(new Set(parts.filter(function(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); })));
            if (!validos.length) throw new Error('Informe pelo menos um e-mail válido.');

            let dias = Math.max(0, Math.min(365, Number(data.dias_antecedencia ?? 5)));
            let incAtrasados = (data.incluir_atrasados === undefined || data.incluir_atrasados) ? 1 : 0;
            let obraId = data.obra_id ? Number(data.obra_id) : null;
            let nomeDest = (data.nome_destinatario || '').trim() || null;

            validos.forEach(function(em)
            {
                db.lembretes_regras.unshift({
                    id: db.seq.lembretes++,
                    nome_destinatario: nomeDest,
                    email: em,
                    obra_id: obraId,
                    dias_antecedencia: dias,
                    incluir_atrasados: incAtrasados,
                    ativo: 1,
                    created_at: new Date().toISOString()
                });
            });
            SstDemoStore.saveDb(db);
            return {
                message: validos.length + ' regra(s) de lembrete cadastrada(s) com sucesso!',
                regras: SstDemoStore.planos(db, 'GET', 'lembretes', null, {}, {}).regras,
                elegiveis: SstDemoStore.listarElegiveisLembretes(db)
            };
        }

        if (method === 'PUT' && p1 === 'lembrete')
        {
            let alvo = db.lembretes_regras.find(function(x) { return Number(x.id) === Number(p2); });
            if (!alvo) throw new Error('Regra não encontrada.');
            if (data.email !== undefined) alvo.email = String(data.email).trim().toLowerCase();
            if (data.nome_destinatario !== undefined) alvo.nome_destinatario = (data.nome_destinatario || '').trim() || null;
            if (data.obra_id !== undefined) alvo.obra_id = data.obra_id ? Number(data.obra_id) : null;
            if (data.dias_antecedencia !== undefined) alvo.dias_antecedencia = Math.max(0, Math.min(365, Number(data.dias_antecedencia)));
            if (data.incluir_atrasados !== undefined) alvo.incluir_atrasados = data.incluir_atrasados ? 1 : 0;
            if (data.ativo !== undefined) alvo.ativo = data.ativo ? 1 : 0;
            SstDemoStore.saveDb(db);
            return { message: 'Regra atualizada com sucesso!', regras: SstDemoStore.planos(db, 'GET', 'lembretes', null, {}, {}).regras };
        }

        if (method === 'DELETE' && p1 === 'lembrete')
        {
            db.lembretes_regras = db.lembretes_regras.filter(function(x) { return Number(x.id) !== Number(p2); });
            SstDemoStore.saveDb(db);
            return { message: 'Regra removida com sucesso.', regras: SstDemoStore.planos(db, 'GET', 'lembretes', null, {}, {}).regras };
        }

        if (method === 'POST' && p1 === 'processarlembretes')
        {
            let hoje = SstApi.todayIso();
            let forcar = Boolean(data && data.forcar_teste);
            let regraId = (data && data.regra_id) ? Number(data.regra_id) : null;
            let elegiveis = SstDemoStore.listarElegiveisLembretes(db, regraId);
            let simulados = 0, pulados = 0;

            let registrarLog = function(regra, plano, diasRest)
            {
                let prazoBr = SstApi.formatDate(plano.prazo);
                let urgTxt = diasRest < 0
                    ? ('ATRASADO há ' + Math.abs(diasRest) + ' dia(s)')
                    : (diasRest === 0 ? ('VENCE HOJE (' + prazoBr + ')') : ('Vence em ' + diasRest + ' dia(s) (' + prazoBr + ')'));
                let assuntoEmail = (forcar ? '[TESTE] ' : '') + '[LeanApp SST] Lembrete de Prazo (' + urgTxt + ') — ' + (plano.assunto || 'Plano de Ação');
                let corpoResumo = 'Obra: ' + (plano.base_codigo ? plano.base_codigo + ' · ' : '') + (plano.obra_nome || 'Obra') +
                    '\nAssunto: ' + (plano.assunto || '—') +
                    '\nResponsável: ' + (plano.responsavel || '—') +
                    '\nPrazo: ' + prazoBr + ' (' + urgTxt + ')' +
                    '\nAção: ' + (plano.acao_corretiva || '—') +
                    '\nRegra: avisar a partir de ' + regra.dias_antecedencia + ' dia(s) antes do prazo.';
                db.lembretes_logs.unshift({
                    id: db.seq.lembretesLogs++,
                    regra_id: regra.id,
                    plano_acao_id: plano.id || 0,
                    plano_assunto: plano.assunto || '',
                    plano_prazo: plano.prazo || '',
                    obra_nome: plano.obra_nome || '',
                    base_codigo: plano.base_codigo || '',
                    email_destino: regra.email,
                    data_referencia: hoje,
                    dias_restantes: diasRest,
                    assunto_email: assuntoEmail,
                    corpo_resumo: corpoResumo,
                    modo_envio: 'simulado',
                    erro_detalhe: null,
                    created_at: new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' })
                });
                simulados++;
            };

            elegiveis.forEach(function(item)
            {
                if (!forcar && item.ja_enviado_hoje)
                {
                    pulados++;
                    return;
                }
                registrarLog(item.regra, item.plano, item.dias_restantes);
            });

            if (forcar && simulados === 0 && regraId !== null)
            {
                let regAlvo = db.lembretes_regras.find(function(x) { return Number(x.id) === regraId; });
                if (regAlvo)
                {
                    let aberto = SstDemoStore.planos(db, 'GET', null, null, {}, {}).find(function(x) { return x.status !== 'Concluída'; }) || {
                        id: 0,
                        assunto: 'Exemplo de Plano de Ação SST (Teste)',
                        acao_corretiva: 'Regularizar pendência e anexar evidência.',
                        responsavel: 'Equipe SST',
                        obra_nome: 'Obra Exemplo',
                        base_codigo: 'SST',
                        prazo: hoje
                    };
                    registrarLog(regAlvo, aberto, Number(regAlvo.dias_antecedencia || 0));
                }
            }

            SstDemoStore.saveDb(db);
            return {
                data_referencia: hoje,
                total_elegiveis: elegiveis.length,
                enviados_smtp: 0,
                simulados: simulados,
                pulados_duplicidade: pulados,
                erros: 0,
                logs: db.lembretes_logs.slice(0, 60),
                elegiveis: SstDemoStore.listarElegiveisLembretes(db)
            };
        }

        if (method === 'GET' && p1 === 'smtpconfig')
        {
            return Object.assign({}, db.smtp_config);
        }

        if (method === 'POST' && p1 === 'smtpconfig')
        {
            db.smtp_config = Object.assign({}, db.smtp_config, {
                ativo: data.ativo ? 1 : 0,
                smtp_host: data.smtp_host || '',
                smtp_port: Number(data.smtp_port || 587),
                smtp_seguranca: data.smtp_seguranca || 'tls',
                smtp_usuario: data.smtp_usuario || '',
                has_senha: Boolean(data.smtp_senha) || Boolean(db.smtp_config.has_senha),
                remetente_email: data.remetente_email || data.smtp_usuario || '',
                remetente_nome: data.remetente_nome || 'LeanApp SST',
                configurado: Boolean(data.ativo && data.smtp_host && (data.remetente_email || data.smtp_usuario))
            });
            SstDemoStore.saveDb(db);
            return { message: 'Configuração salva no modo demo (envio real requer servidor PHP local).', smtp: db.smtp_config };
        }

        if (method === 'POST' && p1 === 'testarsmtp')
        {
            return { message: 'No modo demo estático não há socket SMTP; para envio real teste no PHP local (http://localhost:3000).' };
        }

        if (method === 'GET' && p1 === 'btn')
        {
            return SstApi.sincronizarBtnMensal(false);
        }

        if (method === 'POST' && p1 === 'btnsincronizar')
        {
            let manual = (data && data.modo === 'manual') ? data : null;
            return SstApi.sincronizarBtnMensal(true, manual);
        }

        if (method === 'POST' && p1 === 'evidencia')
        {
            let planoId = Number(p2);
            let alvo = null;
            let vistAprovada = false;
            db.vistorias.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (r.plano_acao && Number(r.plano_acao.id) === planoId)
                    {
                        alvo = r.plano_acao;
                        if (Number(v.aprovada) === 1) vistAprovada = true;
                    }
                });
            });
            if (!alvo) throw new Error('Plano de ação não encontrado.');
            if (vistAprovada) throw new Error('A auditoria vinculada já está aprovada e concluída; não é possível anexar evidências.');
            if (!Array.isArray(alvo.evidencias)) alvo.evidencias = [];
            let ev = {
                id: db.seq.evidencias++,
                plano_acao_id: planoId,
                arquivo_path: data.arquivo_base64 || '',
                nome_original: data.nome_original || data.legenda || 'Evidência',
                legenda: data.legenda || data.nome_original || 'Evidência'
            };
            alvo.evidencias.unshift(ev);
            SstDemoStore.saveDb(db);
            return { message: 'Evidência anexada ao Plano de Ação!', evidencia: ev, evidencias: alvo.evidencias, qtd_evidencias: alvo.evidencias.length };
        }

        if (method === 'DELETE' && p1 === 'evidencia')
        {
            let evId = Number(p2);
            let alvo = null;
            let vistAprovada = false;
            db.vistorias.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (r.plano_acao && Array.isArray(r.plano_acao.evidencias) && r.plano_acao.evidencias.some(function(e) { return Number(e.id) === evId; }))
                    {
                        if (Number(v.aprovada) === 1) vistAprovada = true;
                    }
                });
            });
            if (vistAprovada) throw new Error('A auditoria vinculada já está aprovada e concluída; não é possível remover evidências.');
            db.vistorias.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (r.plano_acao && Array.isArray(r.plano_acao.evidencias))
                    {
                        let had = r.plano_acao.evidencias.some(function(e) { return Number(e.id) === evId; });
                        if (had)
                        {
                            r.plano_acao.evidencias = r.plano_acao.evidencias.filter(function(e) { return Number(e.id) !== evId; });
                            if (r.plano_acao.evidencias.length === 0 && r.plano_acao.status === 'Concluída')
                            {
                                r.plano_acao.status = 'Em andamento';
                            }
                            alvo = r.plano_acao;
                        }
                    }
                });
            });
            SstDemoStore.saveDb(db);
            let evs = alvo ? (alvo.evidencias || []) : [];
            return { message: 'Evidência removida.', evidencias: evs, qtd_evidencias: evs.length };
        }

        if (method === 'PUT')
        {
            let id = Number(p1);
            let atualizado = null;
            let vistAprovada = false;
            db.vistorias.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (r.plano_acao && Number(r.plano_acao.id) === id && Number(v.aprovada) === 1) vistAprovada = true;
                });
            });
            if (vistAprovada) throw new Error('A auditoria vinculada já está aprovada e concluída; não é possível editar este plano de ação.');
            db.vistorias.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (r.plano_acao && Number(r.plano_acao.id) === id)
                    {
                        let evs = Array.isArray(r.plano_acao.evidencias) ? r.plano_acao.evidencias : [];
                        if (data.status === 'Concluída' && evs.length === 0)
                        {
                            throw new Error('Anexe pelo menos 1 evidência (foto ou PDF) para concluir o Plano de Ação.');
                        }
                        if (data.nr28 && typeof data.nr28 === 'object')
                        {
                            r.nr28 = Object.assign({}, r.nr28 || {}, data.nr28);
                        }
                        let payloadLimpo = Object.assign({}, data);
                        delete payloadLimpo.nr28;
                        if (payloadLimpo.status === 'Concluída' && !payloadLimpo.data_conclusao && !r.plano_acao.data_conclusao)
                        {
                            payloadLimpo.data_conclusao = SstApi.todayIso();
                        }
                        Object.assign(r.plano_acao, payloadLimpo);
                        atualizado = r.plano_acao;
                    }
                });
            });
            SstDemoStore.saveDb(db);
            return { message: 'Plano atualizado!', data: atualizado };
        }

        let lista = [];
        let hoje = SstApi.todayIso();
        let singleId = p1 ? Number(p1) : null;
        db.vistorias.forEach(function(v)
        {
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(v.tipo_vistoria_id); }) || {};
            let b = db.bases.find(function(x) { return Number(x.id) === Number(v.base_id); }) || {};
            let o = db.obras.find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
            Object.values(v.respostas || {}).forEach(function(r)
            {
                if (!r.plano_acao) return;
                let evs = Array.isArray(r.plano_acao.evidencias) ? r.plano_acao.evidencias : [];
                let nr = r.nr28 || {};
                let multa = SstDemoStore.calcularMultaNr28({
                    tipo_sm: nr.tipo_sm,
                    grau_i: nr.grau_i,
                    total_empregados: nr.total_empregados,
                    reincidencia_confirmada: nr.reincidencia_confirmada,
                    norma: nr.norma,
                    subitem_legal: nr.subitem_legal,
                    codigo_infracao: nr.codigo_infracao,
                    assunto: r.plano_acao.assunto,
                    item_descricao_snapshot: r.item_descricao_snapshot,
                    item_status: r.status,
                    peso_snapshot: r.peso_snapshot,
                    qtd_trabalhadores: v.qtd_trabalhadores,
                    efetivo_proprio: v.efetivo_proprio,
                    efetivo_terceiro: v.efetivo_terceiro
                });
                let pa = Object.assign({}, r.plano_acao, {
                    vistoria_id: v.id,
                    data_vistoria: v.data_vistoria,
                    vistoria_competencia: v.competencia || String(v.data_vistoria || '').substring(0, 7),
                    auditor: v.auditor || '',
                    vistoria_nota: v.nota_ponderada !== undefined ? v.nota_ponderada : null,
                    vistoria_situacao: v.situacao || 'em_andamento',
                    vistoria_aprovada: Number(v.aprovada) === 1 ? 1 : 0,
                    base_id: v.base_id,
                    obra_id: v.obra_id,
                    base_codigo: b.codigo || '',
                    base_nome: b.nome || '',
                    obra_nome: o.nome || '',
                    obra_empresa: o.empresa || '',
                    empresa_exibicao: r.plano_acao.empresa || o.empresa || b.nome || b.codigo || '',
                    tipo_nome: t.nome || 'Auditoria',
                    item_codigo_snapshot: r.item_codigo_snapshot || '',
                    item_descricao_snapshot: r.item_descricao_snapshot || '',
                    item_status: r.status,
                    evidencias: evs,
                    qtd_evidencias: evs.length,
                    norma: nr.norma || '',
                    nr_norma: nr.norma || '',
                    nr_subitem_legal: nr.subitem_legal || '',
                    nr_codigo_infracao: nr.codigo_infracao || '',
                    tipo_sm: multa.tipo_sm,
                    grau_i: multa.grau_i,
                    total_empregados: multa.total_empregados,
                    multa_nr28: multa
                });
                if (singleId)
                {
                    if (Number(pa.id) === singleId) lista.push(pa);
                    return;
                }
                if (params.base_id && Number(pa.base_id) !== Number(params.base_id)) return;
                if (params.obra_id && Number(pa.obra_id) !== Number(params.obra_id)) return;
                if (params.competencia && pa.vistoria_competencia !== params.competencia) return;
                if (params.status && pa.status !== params.status) return;
                if (params.atrasados === '1' && (pa.status === 'Concluída' || !pa.prazo || pa.prazo >= hoje)) return;
                lista.push(pa);
            });
        });
        if (singleId) return lista[0] || {};
        return lista;
    }

    static dashboard(db, params)
    {
        let compDe = function(v) { return v.competencia || String(v.data_vistoria || '').substring(0, 7); };
        let vistorias = db.vistorias.filter(function(v)
        {
            if (params.competencia && compDe(v) !== params.competencia) return false;
            if (params.base_id && Number(v.base_id) !== Number(params.base_id)) return false;
            if (params.tipo_vistoria_id && Number(v.tipo_vistoria_id) !== Number(params.tipo_vistoria_id)) return false;
            return true;
        });

        let porObra = {};
        let repObra = {};
        let repEmp = {};
        let repCoord = {};
        let totalReprovados = 0;

        vistorias.forEach(function(v)
        {
            let o = db.obras.find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
            let b = db.bases.find(function(x) { return Number(x.id) === Number(v.base_id); }) || {};
            let coordNome = o.coordenador || 'Sem coordenador';
            if (!porObra[v.obra_id])
            {
                porObra[v.obra_id] = {
                    obra_id: v.obra_id,
                    obra_nome: o.nome || 'Obra',
                    base_codigo: b.codigo || '',
                    coordenador: coordNome,
                    meta_percentual: Number(o.meta_percentual || 95),
                    notas: [],
                    ultima_data: v.data_vistoria,
                    ultimo_auditor: v.auditor || '—'
                };
            }
            if (v.nota_ponderada !== null && v.nota_ponderada !== undefined)
            {
                porObra[v.obra_id].notas.push(Number(v.nota_ponderada));
            }

            Object.values(v.respostas || {}).forEach(function(r)
            {
                if (r.status !== 'nao_conforme' && r.status !== 'reincidente') return;
                totalReprovados++;
                let isNc = r.status === 'nao_conforme' ? 1 : 0;
                let isReinc = r.status === 'reincidente' ? 1 : 0;

                if (!repObra[v.obra_id])
                {
                    repObra[v.obra_id] = { obra_id: v.obra_id, nome: o.nome || 'Obra', base_codigo: b.codigo || '', coordenador: coordNome, nao_conformes: 0, reincidentes: 0, total_reprovados: 0 };
                }
                repObra[v.obra_id].nao_conformes += isNc;
                repObra[v.obra_id].reincidentes += isReinc;
                repObra[v.obra_id].total_reprovados++;

                let empNome = (r.plano_acao && r.plano_acao.empresa) || o.empresa || b.nome || b.codigo || 'Não informada';
                if (!repEmp[empNome])
                {
                    repEmp[empNome] = { nome: empNome, nao_conformes: 0, reincidentes: 0, total_reprovados: 0 };
                }
                repEmp[empNome].nao_conformes += isNc;
                repEmp[empNome].reincidentes += isReinc;
                repEmp[empNome].total_reprovados++;

                if (!repCoord[coordNome])
                {
                    repCoord[coordNome] = { nome: coordNome, nao_conformes: 0, reincidentes: 0, total_reprovados: 0 };
                }
                repCoord[coordNome].nao_conformes += isNc;
                repCoord[coordNome].reincidentes += isReinc;
                repCoord[coordNome].total_reprovados++;
            });
        });

        let desempenho = [];
        let coords = {};
        let soma = 0, comNota = 0, naMeta = 0;

        Object.values(porObra).forEach(function(ob)
        {
            let media = ob.notas.length ? Math.round((ob.notas.reduce(function(a, b) { return a + b; }, 0) / ob.notas.length) * 10) / 10 : null;
            let okMeta = media !== null && media >= ob.meta_percentual;
            if (media !== null)
            {
                soma += media;
                comNota++;
                if (okMeta) naMeta++;
                if (!coords[ob.coordenador]) coords[ob.coordenador] = { coordenador: ob.coordenador, notas: [], obras: [] };
                coords[ob.coordenador].notas.push(media);
                coords[ob.coordenador].obras.push(ob.obra_nome);
            }
            desempenho.push(Object.assign({}, ob, { media_nota: media, na_meta: okMeta }));
        });

        let mediaCoords = Object.values(coords).map(function(c)
        {
            return {
                coordenador: c.coordenador,
                media_nota: Math.round((c.notas.reduce(function(a, b) { return a + b; }, 0) / c.notas.length) * 10) / 10,
                total_obras: c.obras.length,
                obras: c.obras
            };
        });

        let planosAbertos = 0;
        vistorias.forEach(function(v)
        {
            Object.values(v.respostas || {}).forEach(function(r)
            {
                if (r.plano_acao && r.plano_acao.status !== 'Concluída') planosAbertos++;
            });
        });

        let sortDesc = function(arr) { return arr.sort(function(a, b) { return b.total_reprovados - a.total_reprovados; }); };
        let comps = Array.from(new Set(db.vistorias.map(compDe).filter(Boolean))).sort().reverse();

        return {
            kpis: {
                media_mes: comNota > 0 ? Math.round((soma / comNota) * 10) / 10 : null,
                obras_na_meta: naMeta,
                obras_auditadas: desempenho.length,
                total_vistorias: vistorias.length,
                planos_abertos: planosAbertos,
                total_reprovados: totalReprovados,
                meta_mensal: 95
            },
            desempenho_obras: desempenho,
            media_coordenadores: mediaCoords,
            reprovados_por_obra: sortDesc(Object.values(repObra)),
            reprovados_por_empresa: sortDesc(Object.values(repEmp)),
            reprovados_por_coordenador: sortDesc(Object.values(repCoord)),
            competencias: comps
        };
    }
}
