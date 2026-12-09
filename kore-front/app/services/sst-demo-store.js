/**
 * SstDemoStore — Backend simulado em localStorage para demonstração estática (GitHub Pages).
 * Ativado somente quando window.KORE_STATIC_DEMO === true.
 * Mantém 100% da interface REST do kore-api para que o engenheiro teste todas as telas online.
 */
class SstDemoStore
{
    static STORAGE_KEY = 'leanapp_sst_demo_db_v5';
    static _initPromise = null;
    static _snapshots = null;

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
                        return parsed;
                    }
                }
                catch (e) {}
            }

            // Carrega os dois checklists reais e os snapshots dos módulos SST
            let [secCrit, secAloj, snaps] = await Promise.all([
                fetch('data/avaliacao_criterio.json').then(function(r) { return r.json(); }),
                fetch('data/vistoria_alojamento.json').then(function(r) { return r.json(); }),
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
                seq: { bases: 3, obras: 5, tipos: 3, grupos: nextGroupId, itens: nextItemId, vistorias: 1, respostas: 1, fotos: 1, planos: 1 },
                bases: [
                    { id: 1, codigo: 'MC3', nome: 'Base MC3', logo_path: 'templates/leanapp/img/bases/logo-mc3.svg', logo_url: 'templates/leanapp/img/bases/logo-mc3.svg', ativo: 1 },
                    { id: 2, codigo: 'IGN', nome: 'Base IGN', logo_path: 'templates/leanapp/img/bases/logo-ign.svg', logo_url: 'templates/leanapp/img/bases/logo-ign.svg', ativo: 1 }
                ],
                obras: [
                    { id: 1, base_id: 1, nome: 'Morada do Sol', coordenador: 'Carlos Alexandre Azevedo Genovez', gerente: 'Gerente Morada do Sol', meta_percentual: 95, ativo: 1 },
                    { id: 2, base_id: 1, nome: 'Parque Pontal', coordenador: 'Carlos Alexandre Azevedo Genovez', gerente: 'Gerente Parque Pontal', meta_percentual: 95, ativo: 1 },
                    { id: 3, base_id: 1, nome: 'Unik Imigrantes', coordenador: 'Carlos Alexandre Azevedo Genovez', gerente: 'Gerente Unik Imigrantes', meta_percentual: 95, ativo: 1 },
                    { id: 4, base_id: 2, nome: 'Lumy Brick', coordenador: 'Coordenação IGN', gerente: 'Gerente Lumy Brick', meta_percentual: 95, ativo: 1 }
                ],
                tipos_vistoria: [
                    {
                        id: 1,
                        codigo: 'avaliacao_criterio',
                        nome: 'Avaliação por critério',
                        descricao: 'Checklist completo de segurança da obra (71 grupos e 445 critérios).',
                        permite_nr28: 1,
                        permite_plano_acao: 1,
                        peso_parcial_fator: 0.5,
                        ativo: 1,
                        grupos: mapSections(secCrit)
                    },
                    {
                        id: 2,
                        codigo: 'vistoria_alojamento',
                        nome: 'Vistoria de Alojamento',
                        descricao: 'Checklist dedicado para auditoria de alojamentos (12 grupos e 70 critérios).',
                        permite_nr28: 1,
                        permite_plano_acao: 1,
                        peso_parcial_fator: 0.5,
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
        if (resource === 'planosacao')    return SstDemoStore.planos(db, method, p1, data, params);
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
        if (method === 'GET' && p1 === 'dashboard')
        {
            return snaps.acidentes_dashboard || { ano: 2026, anos: ['2026'], hht_configurado: false, tf_media: 0, kpis: {}, piramide_bird: {}, cruz_verde: { dias: [], historico: [] }, serie_mensal: [], por_obra: [] };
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
        if (method === 'GET' && p1)
        {
            if (Number(p1) === 1 && db.acidente_detalhe_1) return db.acidente_detalhe_1;
            return (db.acidentes || []).find(function(a) { return Number(a.id) === Number(p1); }) || {};
        }
        if (method === 'GET')
        {
            return db.acidentes || [];
        }
        if (method === 'POST' || method === 'PUT')
        {
            return { message: 'Salvo no modo demonstração!', data: Object.assign({ id: p1 ? Number(p1) : Date.now() }, data) };
        }
        if (method === 'DELETE')
        {
            db.acidentes = (db.acidentes || []).filter(function(a) { return Number(a.id) !== Number(p1); });
            SstDemoStore.saveDb(db);
            return { message: 'Removido no modo demonstração.' };
        }
        return {};
    }

    static incidentes(db, method, p1, p2, data, params)
    {
        let snaps = db.snapshots || {};
        if (method === 'GET' && p1 === 'dashboard')
        {
            return snaps.incidentes_dashboard || { ano: 2026, anos: ['2026'], total: 0, por_mes: [], por_obra: [], por_fase: [] };
        }
        if (method === 'GET' && p1)
        {
            return (db.incidentes || []).find(function(i) { return Number(i.id) === Number(p1); }) || {};
        }
        if (method === 'GET')
        {
            return db.incidentes || [];
        }
        if (method === 'POST')
        {
            let novo = Object.assign({ id: Date.now(), anexos: [] }, data);
            db.incidentes = db.incidentes || [];
            db.incidentes.unshift(novo);
            SstDemoStore.saveDb(db);
            return { message: 'Incidente registrado no modo demonstração!', data: novo };
        }
        if (method === 'PUT')
        {
            return { message: 'Incidente atualizado!', data: data };
        }
        if (method === 'DELETE')
        {
            db.incidentes = (db.incidentes || []).filter(function(i) { return Number(i.id) !== Number(p1); });
            SstDemoStore.saveDb(db);
            return { message: 'Incidente removido.' };
        }
        return {};
    }

    static alojamento(db, method, p1, params)
    {
        let snaps = db.snapshots || {};
        if (p1 === 'relatorio')
        {
            return snaps.alojamento_relatorio || { vistorias: [], competencias: [] };
        }
        return snaps.alojamento_dashboard || { kpis: {}, por_obra: [], por_grupo: [], competencias: [] };
    }

    static efetivo(db, method, p1, data, params)
    {
        if (method === 'GET' && p1)
        {
            if (Number(p1) === 4 && db.efetivo_4) return db.efetivo_4;
            let ob = (db.obras || []).find(function(o) { return Number(o.id) === Number(p1); }) || {};
            let b = (db.bases || []).find(function(x) { return Number(x.id) === Number(ob.base_id); }) || {};
            return { obra: Object.assign({}, ob, { base_codigo: b.codigo || '', base_logo_url: b.logo_url || '' }), meses: [], criado_por: '' };
        }
        if (method === 'GET')
        {
            return (db.efetivo_lista || []).filter(function(r)
            {
                if (params.base_id && Number(r.base_id) !== Number(params.base_id)) return false;
                if (params.obra_id && Number(r.obra_id) !== Number(params.obra_id)) return false;
                return true;
            });
        }
        return { message: 'Efetivo salvo no modo demonstração!' };
    }

    static nrs(db, method, p1, params)
    {
        let snaps = db.snapshots || {};
        if (p1 === 'geral')     return snaps.nrs_geral || {};
        if (p1 === 'detalhado') return snaps.nrs_detalhado || {};
        if (p1 === 'matriz')    return snaps.nrs_matriz || {};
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
            let item = { id: db.seq.bases++, codigo: String(data.codigo || '').toUpperCase(), nome: data.nome || '', ativo: 1 };
            db.bases.push(item);
            SstDemoStore.saveDb(db);
            return { message: 'Base cadastrada!', data: item };
        }
        if (method === 'PUT')
        {
            let b = db.bases.find(function(x) { return Number(x.id) === Number(id); });
            if (b) Object.assign(b, { codigo: String(data.codigo || b.codigo).toUpperCase(), nome: data.nome || b.nome, ativo: Number(data.ativo ?? b.ativo) });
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
            return Object.assign({}, t, { total_grupos: (t.grupos || []).length, total_itens: totalItens });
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
                .map(resumoTipo);
        }
        if (method === 'POST' && p1 === 'duplicar')
        {
            let orig = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(p2); });
            let clone = JSON.parse(JSON.stringify(orig));
            clone.id = db.seq.tipos++;
            clone.nome = orig.nome + ' (Cópia)';
            clone.codigo = orig.codigo + '_copia_' + clone.id;
            (clone.grupos || []).forEach(function(g)
            {
                g.id = db.seq.grupos++;
                (g.itens || []).forEach(function(it) { it.id = db.seq.itens++; it.grupo_id = g.id; });
            });
            db.tipos_vistoria.push(clone);
            SstDemoStore.saveDb(db);
            return { message: 'Duplicado!', data: clone };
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
                ativo: Number(data.ativo ?? 1),
                grupos: (data.grupos || []).map(function(g, gi)
                {
                    let gid = db.seq.grupos++;
                    return {
                        id: gid,
                        codigo: g.codigo || String(gi + 1).padStart(2, '0'),
                        nome: g.nome || 'Grupo',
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
            return Object.assign({}, v, {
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
            let resps = Object.values(v.respostas || {});
            let obt = 0, apl = 0, conf = 0, parc = 0, nc = 0, reinc = 0;
            resps.forEach(function(r)
            {
                let p = Number(r.peso_snapshot || 1);
                if (r.status === 'conforme') { conf++; obt += p; apl += p; }
                else if (r.status === 'parcial') { parc++; obt += p * fator; apl += p; }
                else if (r.status === 'nao_conforme') { nc++; apl += p; }
                else if (r.status === 'reincidente') { reinc++; apl += p; }
            });
            v.itens_respondidos = resps.length;
            v.itens_conformes = conf;
            v.itens_parciais = parc;
            v.itens_nao_conformes = nc;
            v.itens_reincidentes = reinc;
            v.nota_ponderada = apl > 0 ? Math.round((obt / apl) * 10000) / 100 : null;
        };

        if (method === 'GET')
        {
            if (p1) return enrich(db.vistorias.find(function(x) { return Number(x.id) === Number(p1); }) || {});
            return db.vistorias.filter(function(v)
            {
                if (params.tipo_vistoria_id && Number(v.tipo_vistoria_id) !== Number(params.tipo_vistoria_id)) return false;
                if (params.base_id && Number(v.base_id) !== Number(params.base_id)) return false;
                if (params.obra_id && Number(v.obra_id) !== Number(params.obra_id)) return false;
                if (params.situacao && v.situacao !== params.situacao) return false;
                if (params.data_inicio && v.data_vistoria < params.data_inicio) return false;
                if (params.data_fim && v.data_vistoria > params.data_fim) return false;
                return true;
            }).map(enrich);
        }
        if (method === 'POST' && p1 === 'responder')
        {
            let v = db.vistorias.find(function(x) { return Number(x.id) === Number(p2); });
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(v.tipo_vistoria_id); }) || {};
            let itemObj = null;
            (t.grupos || []).forEach(function(g)
            {
                (g.itens || []).forEach(function(it) { if (Number(it.id) === Number(data.item_id)) itemObj = it; });
            });
            let prev = v.respostas[data.item_id] || {};
            let respId = prev.id || db.seq.respostas++;
            let pa = data.plano_acao ? Object.assign({ id: (prev.plano_acao && prev.plano_acao.id) || db.seq.planos++, resposta_id: respId, vistoria_id: v.id }, data.plano_acao) : (prev.plano_acao || null);
            v.respostas[data.item_id] = {
                id: respId,
                item_id: Number(data.item_id),
                item_descricao_snapshot: itemObj ? itemObj.descricao : '',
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
            if (!v.respostas[data.item_id])
            {
                v.respostas[data.item_id] = { id: db.seq.respostas++, item_id: Number(data.item_id), status: 'pendente_evidencia', observacao: '', fotos: [] };
            }
            let foto = { id: db.seq.fotos++, arquivo_path: data.imagem_base64, legenda: data.legenda || 'Foto' };
            v.respostas[data.item_id].fotos.push(foto);
            SstDemoStore.saveDb(db);
            return { message: 'Foto anexada!', data: foto };
        }
        if (method === 'DELETE' && p1 === 'foto')
        {
            db.vistorias.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    r.fotos = (r.fotos || []).filter(function(f) { return Number(f.id) !== Number(p2); });
                });
            });
            SstDemoStore.saveDb(db);
            return { message: 'Foto removida.' };
        }
        if (method === 'POST')
        {
            let t = db.tipos_vistoria.find(function(x) { return Number(x.id) === Number(data.tipo_vistoria_id); }) || {};
            let totalItens = (t.grupos || []).reduce(function(acc, g) { return acc + (g.itens || []).length; }, 0);
            let nova = {
                id: db.seq.vistorias++,
                tipo_vistoria_id: Number(data.tipo_vistoria_id),
                base_id: Number(data.base_id),
                obra_id: Number(data.obra_id),
                data_vistoria: data.data_vistoria,
                competencia: String(data.data_vistoria || '').substring(0, 7),
                auditor: data.auditor || '',
                etapa_obra: data.etapa_obra || '',
                frente_local: data.frente_local || '',
                turno: data.turno || '',
                qtd_trabalhadores: data.qtd_trabalhadores || null,
                situacao: data.situacao || 'em_andamento',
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
                Object.assign(v, {
                    base_id: Number(data.base_id || v.base_id),
                    obra_id: Number(data.obra_id || v.obra_id),
                    data_vistoria: data.data_vistoria || v.data_vistoria,
                    competencia: String(data.data_vistoria || v.data_vistoria).substring(0, 7),
                    auditor: data.auditor ?? v.auditor,
                    etapa_obra: data.etapa_obra ?? v.etapa_obra,
                    frente_local: data.frente_local ?? v.frente_local,
                    turno: data.turno ?? v.turno,
                    qtd_trabalhadores: data.qtd_trabalhadores ?? v.qtd_trabalhadores,
                    situacao: data.situacao || v.situacao,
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

    static planos(db, method, id, data, params)
    {
        if (method === 'PUT')
        {
            db.vistorias.forEach(function(v)
            {
                Object.values(v.respostas || {}).forEach(function(r)
                {
                    if (r.plano_acao && Number(r.plano_acao.id) === Number(id))
                    {
                        Object.assign(r.plano_acao, data);
                    }
                });
            });
            SstDemoStore.saveDb(db);
            return { message: 'Plano atualizado!' };
        }

        let lista = [];
        let hoje = SstApi.todayIso();
        db.vistorias.forEach(function(v)
        {
            let b = db.bases.find(function(x) { return Number(x.id) === Number(v.base_id); }) || {};
            let o = db.obras.find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
            Object.values(v.respostas || {}).forEach(function(r)
            {
                if (!r.plano_acao) return;
                let pa = Object.assign({}, r.plano_acao, {
                    vistoria_id: v.id,
                    base_id: v.base_id,
                    obra_id: v.obra_id,
                    base_codigo: b.codigo || '',
                    obra_nome: o.nome || '',
                    item_descricao_snapshot: r.item_descricao_snapshot || ''
                });
                if (params.base_id && Number(pa.base_id) !== Number(params.base_id)) return;
                if (params.obra_id && Number(pa.obra_id) !== Number(params.obra_id)) return;
                if (params.status && pa.status !== params.status) return;
                if (params.atrasados === '1' && (pa.status === 'Concluída' || !pa.prazo || pa.prazo >= hoje)) return;
                lista.push(pa);
            });
        });
        return lista;
    }

    static dashboard(db, params)
    {
        let vistorias = db.vistorias.filter(function(v)
        {
            if (params.competencia && v.competencia !== params.competencia) return false;
            if (params.base_id && Number(v.base_id) !== Number(params.base_id)) return false;
            if (params.tipo_vistoria_id && Number(v.tipo_vistoria_id) !== Number(params.tipo_vistoria_id)) return false;
            return true;
        });

        let porObra = {};
        vistorias.forEach(function(v)
        {
            let o = db.obras.find(function(x) { return Number(x.id) === Number(v.obra_id); }) || {};
            let b = db.bases.find(function(x) { return Number(x.id) === Number(v.base_id); }) || {};
            if (!porObra[v.obra_id])
            {
                porObra[v.obra_id] = {
                    obra_id: v.obra_id,
                    obra_nome: o.nome || 'Obra',
                    base_codigo: b.codigo || '',
                    coordenador: o.coordenador || 'Sem coordenador',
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
        db.vistorias.forEach(function(v)
        {
            Object.values(v.respostas || {}).forEach(function(r)
            {
                if (r.plano_acao && r.plano_acao.status !== 'Concluída') planosAbertos++;
            });
        });

        let comps = Array.from(new Set(db.vistorias.map(function(v) { return v.competencia; }).filter(Boolean))).sort().reverse();

        return {
            kpis: {
                media_mes: comNota > 0 ? Math.round((soma / comNota) * 10) / 10 : null,
                obras_na_meta: naMeta,
                obras_auditadas: desempenho.length,
                total_vistorias: vistorias.length,
                planos_abertos: planosAbertos,
                meta_mensal: 95
            },
            desempenho_obras: desempenho,
            media_coordenadores: mediaCoords,
            competencias: comps
        };
    }
}
