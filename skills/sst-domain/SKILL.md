---
name: sst-domain
description: >-
  Data model, weighted scoring rules, snapshot immutability, auto-save flow,
  and REST endpoints for the LeanApp SST inspection module.
---

# SST Domain Reference

## Database Tables (`kore-api/app/migrations/20260401_000001_CreateSstTables.php`)
- `bases` (`codigo`, `nome`, `ativo`)
- `obras` (`base_id`, `nome`, `coordenador`, `gerente`, `meta_percentual` default `95.00`, `ativo`)
- `tipos_vistoria` (`codigo`, `nome`, `descricao`, `permite_nr28`, `permite_plano_acao`, `peso_parcial_fator` default `0.50`, `ativo`)
- `tipos_vistoria_grupos` (`tipo_vistoria_id`, `codigo`, `nome`, `ordem`, `ativo`)
- `tipos_vistoria_itens` (`grupo_id`, `codigo`, `descricao`, `peso`, `norma_referencia`, `ordem`, `ativo`)
- `vistorias` (`tipo_vistoria_id`, `base_id`, `obra_id`, `data_vistoria`, `competencia`, `auditor`, `etapa_obra`, `frente_local`, `turno`, `qtd_trabalhadores`, `situacao` [`em_andamento|concluida`], `nota_ponderada`, counters, `observacoes_gerais`)
- `vistoria_respostas` (`vistoria_id`, `grupo_id`, `item_id`, `*_snapshot`, `peso_snapshot`, `status`, `observacao`)
- `vistoria_fotos` (`resposta_id`, `vistoria_id`, `arquivo_path`, `legenda`)
- `planos_acao` (`resposta_id`, `vistoria_id`, `assunto`, `responsavel`, `descricao_achado`, `acao_corretiva`, `prazo`, `data_conclusao`, `status`, `observacoes_fechamento`)
- `enquadramentos_nr28` (`resposta_id`, `vistoria_id`, `norma`, `subitem_legal`, `codigo_infracao`, `tipo_sm`, `grau_i`, `total_empregados`, `reincidencia_confirmada`, `validador`, `data_validacao`, `fonte_tabela`)

## Critical Business Rules
- **Weighted score (`nota_ponderada`)**:
  - `conforme`: `+peso_snapshot` / denominator `+peso_snapshot`
  - `parcial`: `+(peso_snapshot * peso_parcial_fator)` / denominator `+peso_snapshot`
  - `nao_conforme`, `reincidente`: `+0` / denominator `+peso_snapshot`
  - `na`, `nao_verificado`, `pendente_evidencia`: excluded from denominator
- **Snapshot immutability**: Always store `grupo_*_snapshot`, `item_*_snapshot`, and `peso_snapshot` on `vistoria_respostas`. Soft-disable (`ativo = 0`) removed template items; never break historical inspections.
- **Auto-save**: Create `vistorias` header on first answered item if unsaved, then persist each item via `POST /vistorias/responder/{id}`.
- **Timezone**: Always `America/Sao_Paulo` (`UTC-3`).

## REST Endpoints (`kore-api/app/controllers/`)
- `bases`: `GET`, `POST`, `PUT /{id}`, `DELETE /{id}`
- `obras`: `GET [?base_id]`, `POST`, `PUT /{id}`, `DELETE /{id}`
- `tiposvistoria`: `GET`, `GET /{id}`, `POST`, `PUT /{id}`, `DELETE /{id}`, `POST /duplicar/{id}`, `GET /exportar/{id}`, `POST /importar`
- `vistorias`: `GET [?tipo_vistoria_id&base_id&obra_id&data_inicio&data_fim&situacao]`, `GET /{id}`, `POST`, `PUT /{id}`, `DELETE /{id}`, `POST /responder/{id}`, `POST /foto/{id}`, `DELETE /foto/{fotoId}`
- `planosacao`: `GET [?base_id&obra_id&status&atrasados=1]`, `PUT /{id}`
- `dashboard`: `GET [?competencia&base_id&tipo_vistoria_id]`
