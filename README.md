# LeanApp SST — Sistema de Auditorias e Vistorias de SST

Módulo de gestão de auditorias e vistorias de Segurança e Saúde do Trabalho (SST), construído com **Kore Framework (KKF)**, banco **SQLite** zero-config e identidade visual oficial **LeanAppRenderer**.

> **Licença:** Este repositório é público apenas para visualização (**Proprietary — All Rights Reserved / Source-Available Read-Only**). Consulte o arquivo [LICENSE](LICENSE).

## Funcionalidades Principais

- **Visão Geral (`#/dashboard`)**: KPIs de média do período, obras na meta (`95%`), vistorias lançadas, planos de ação abertos, gráfico por obra e média por coordenador.
- **Tipos de Vistoria Dinâmicos (`#/tipos-vistoria`)**: Cadastre quantos modelos de checklist desejar (grupos, itens, pesos `1` ou `2`, norma de referência), com **duplicação** e **importação/exportação JSON**.
  - Já vem populado com **Avaliação por critério** (71 grupos / 445 itens) e **Vistoria de Alojamento** (12 grupos / 70 itens).
- **Vistorias (`#/vistorias` e `#/vistoria-form`)**:
  - Listagem em DataTable com filtros por **Tipo de Vistoria**, **Base**, **Obra**, **Período** e **Situação** (`Em andamento` / `Concluídas`).
  - **Auto-save contínuo** por item, **snapshot imutável** de critérios/pesos, nota ponderada em tempo real, filtros rápidos (*Só não respondidos*, *Só não conformes*), upload de fotos, **Plano de Ação**, **Enquadramento NR-28** e **Impressão / PDF limpo**.
- **Central de Planos de Ação (`#/planos-acao`)**: Gestão consolidada de todas as não conformidades abertas e prazos.
- **Bases e Obras (`#/obras`)**: Cadastro completo de bases, obras, coordenadores, gerentes e metas.

## Como Rodar Localmente (SQLite — Zero Configuração)

Pré-requisito: **PHP 8.1+** com extensão `pdo_sqlite` habilitada.

```powershell
# 1. Configure o ambiente (se ainda não existir .env)
Copy-Item kore-api\.env.example kore-api\.env
Copy-Item kore-front\.env.example kore-front\.env

# 2. Crie o banco SQLite, gere os Models e popule os checklists oficiais
php kore-api\kore.php migrate
php kore-api\kore.php make:models
php kore-api\kore.php seed

# 3. Suba Backend (:8000) e Frontend (:3000)
.\kore.bat dev
```

Acesse: **http://localhost:3000**

## Trabalhando com IA neste Projeto

Este repositório já inclui **regras e skills estruturadas** para que assistentes de IA evoluam o sistema sem quebrar o padrão arquitetural:
- `GEMINI.md` e `AGENTS.md` — Regras de ouro do projeto.
- `skills/kore-framework/` — Referência completa do Kore Framework.
- `skills/leanapp-ui/` — Guia do `LeanAppRenderer` e design tokens do LeanApp.
- `skills/sst-domain/` — Regras de negócio, cálculo de nota ponderada e API REST do SST.
