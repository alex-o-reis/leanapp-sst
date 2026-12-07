# Guia Rápido — Ambiente de Desenvolvimento com IA (Antigravity)

Bem-vindo ao projeto **LeanApp SST**! Este guia prepara sua máquina em poucos minutos para evoluir o sistema com apoio de IA mantendo 100% do padrão visual e arquitetural do **LeanApp** (Kore Framework + SQLite).

---

## 1. Pré-requisitos na Máquina
- **Git**: https://git-scm.com/download/win
- **PHP 8.1+** (com extensão `pdo_sqlite` habilitada — já vem pronta no Laragon/XAMPP ou pacote oficial do PHP).
- **Antigravity IDE** (ou outro editor compatível com `GEMINI.md` e `skills/`).

---

## 2. Primeiro Acesso (5 minutos)

1. Clone o repositório em uma pasta local (ex.: `C:\projetos\leanapp-sst`):
   ```powershell
   git clone https://github.com/alex-o-reis/leanapp-sst.git
   cd leanapp-sst
   ```
2. Execute o configurador automático:
   ```powershell
   .\setup_engenheiro.bat
   ```
   - Informe seu **nome** e cole o **Token de Acesso** (fornecido pela equipe, sem precisar criar conta no GitHub).
   - O script automaticamente posiciona o projeto na branch **`engenheiro`**, cria os `.env` locais e popula o banco **SQLite** com todos os checklists oficiais.
3. Inicie o sistema local:
   ```powershell
   .\kore.bat dev
   ```
4. Acesse no navegador: **http://localhost:3000**

---

## 3. Trabalhando com IA no Antigravity

Basta abrir a pasta `leanapp-sst` no **Antigravity**. O agente carrega automaticamente:
- `GEMINI.md` e `AGENTS.md` — regras do projeto.
- `skills/kore-framework/` — arquitetura e componentes do Kore Framework.
- `skills/leanapp-ui/` — identidade visual `LeanAppRenderer` (cores, toolbars, tabelas, modais).
- `skills/sst-domain/` — regras de negócio, cálculo de nota ponderada, Plano de Ação e NR-28.

### Regras de ouro (para manter tudo compatível com o LeanApp)
- Trabalhe sempre na branch **`engenheiro`** (nunca altere diretamente na `main`).
- Nunca altere arquivos dentro de `kore-api/kore/` ou `kore-front/kore/`.
- Toda alteração de banco deve ser feita via **migration** (`php kore-api\kore.php migrate` + `make:models`).
- Nunca escreva HTML cru em JavaScript — use sempre `UI.*` e `LeanAppRenderer`.

---

## 4. Enviando suas Alterações para Revisão

Sempre que concluir uma melhoria ou nova tela, envie para a branch `engenheiro` (ou peça para o próprio Antigravity fazer):

```powershell
git add .
git commit -m "feat: descreva brevemente a melhoria"
git push origin engenheiro
```

Assim a equipe revisa o histórico de mudanças com segurança e incorpora tudo no **LeanApp**!
