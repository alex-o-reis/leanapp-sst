# Skill: Domínio SST (`sst-domain`)

## Propósito
Documenta a arquitetura de dados, endpoints REST e regras de negócio do módulo **LeanApp SST (Auditorias e Vistorias)**.

## Entidades Principais (SQLite / MySQL)
- `bases` — Bases operacionais (`MC3`, `IGN`, etc.).
- `obras` — Obras vinculadas a uma base, com `coordenador`, `gerente` e `meta_percentual` (padrão `95.00`).
- `tipos_vistoria` — Modelos dinâmicos de vistoria configuráveis pelo usuário (seed inicial: *Avaliação por critério* com 71 grupos / 445 itens e *Vistoria de Alojamento* com 12 grupos / 70 itens).
- `tipos_vistoria_grupos` e `tipos_vistoria_itens` — Estrutura hierárquica de seções e critérios com `peso` (`1` ou `2`) e `norma_referencia`.
- `vistorias` — Cabeçalho da vistoria em campo (`situacao`: `em_andamento` ou `concluida`, `competencia`: `YYYY-MM`, `nota_ponderada`).
- `vistoria_respostas` — Respostas por item com **snapshot imutável** (`grupo_nome_snapshot`, `item_descricao_snapshot`, `peso_snapshot`) para que futuras edições em `tipos_vistoria` nunca alterem notas históricas.
- `vistoria_fotos` — Evidências fotográficas salvas em `kore-api/uploads/vistorias/`.
- `planos_acao` — Planos de ação vinculados a itens `nao_conforme` ou `reincidente`.
- `enquadramentos_nr28` — Dados indicativos de enquadramento NR-28 (Anexo I/II).

## Regras de Negócio Críticas
1. **Cálculo da Nota Ponderada Parcial**:
   - `conforme` = `100%` do `peso_snapshot` (entra no denominador).
   - `parcial` = `peso_parcial_fator` (padrão `50%`) do `peso_snapshot` (entra no denominador).
   - `nao_conforme` e `reincidente` = `0%` do `peso_snapshot` (entram no denominador).
   - `na`, `nao_verificado` e `pendente_evidencia` = **excluídos** do denominador.
2. **Auto-save contínuo**: ao avaliar qualquer item em `#/vistoria-form`, o frontend garante a criação do cabeçalho via `POST /vistorias` e salva o item imediatamente via `POST /vistorias/responder/{id}`.
3. **Preservação de Histórico**: ao editar grupos/itens de um Tipo de Vistoria, itens removidos recebem `ativo = 0` (soft-disable) e respostas antigas mantêm seu snapshot.
4. **Endpoints REST principais**:
   - `GET/POST/PUT/DELETE /bases` e `/obras`
   - `GET/POST/PUT/DELETE /tiposvistoria`, `POST /tiposvistoria/duplicar/{id}`, `GET /tiposvistoria/exportar/{id}`, `POST /tiposvistoria/importar`
   - `GET/POST/PUT/DELETE /vistorias`, `POST /vistorias/responder/{id}`, `POST /vistorias/foto/{id}`, `DELETE /vistorias/foto/{fotoId}`
   - `GET/PUT /planosacao`
   - `GET /dashboard`
