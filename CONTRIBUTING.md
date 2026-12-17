# Como se contribui

O trabalho nasce de uma issue no Jira, vive num branch do gitflow e entra em
`develop` por um PR revisado por uma pessoa. Este arquivo diz como cada passo
acontece, para pessoas e para agentes.

## Antes de começar

1. **Docker** instalado. O backend roda só em container, e os comandos são alvos
   do `server/Spurfile`; veja `server/CLAUDE.md`. O executor, `./spur`, já vem no
   repositório. No Windows, use o Git Bash: no PowerShell ele não executa.
2. **Acesso ao Jira** do projeto **LIPH** em `esliph.atlassian.net`.
3. **MCP do Jira no Claude Code.** O servidor já está declarado em `.mcp.json`
   e liberado em `.claude/settings.json`. Na primeira sessão no repositório,
   rode `/mcp`, escolha `atlassian` e faça o login no navegador. Cada pessoa
   entra com a própria conta Atlassian; nenhum token fica no repositório.

## O ciclo de uma tarefa

1. **A issue existe.** Todo trabalho tem uma issue LIPH (Story, Task ou Bug).
   Sem issue, abra uma antes de criar o branch.
2. **A regra antes do código.** O comportamento novo começa por um requisito
   com ID em `docs/requirements/`. Se a regra não existe e ninguém sabe qual é,
   registre uma `DA-nnnn` em `docs/open-decisions.md` e siga com o que tem
   regra, sem chutar a resposta. A pergunta aberta também vira uma Task no épico
   **Pendências de requisito** do Jira.
3. **Branch a partir de `develop`** e issue em **In Progress**.
4. **Teste citando o ID** do requisito que ele cobre.
5. **Implementação mínima.** O que não tem requisito não é escopo.
6. **Commit citando o ID afetado.**
7. **PR para `develop`**, com a chave da issue no título.
8. **A Definition of Done** (`docs/definition-of-done.md`) diz quando acabou.
9. **Squash merge** feito por uma pessoa, e a issue vai para **Done**.

## Gitflow

| Branch                 | Sai de    | Entra em               | Para quê                         |
| ---------------------- | --------- | ---------------------- | -------------------------------- |
| `master`               | —         | —                      | O que foi lançado. Cada merge recebe uma tag `vX.Y.Z`. |
| `develop`              | `master`  | —                      | Integração da próxima versão.    |
| `feature/LIPH-NN-slug` | `develop` | `develop`              | Story ou Task.                   |
| `bugfix/LIPH-NN-slug`  | `develop` | `develop`              | Bug que ainda não foi lançado.   |
| `release/X.Y.Z`        | `develop` | `master` e `develop`   | Preparar a versão: só correções e documentação. |
| `hotfix/LIPH-NN-slug`  | `master`  | `master` e `develop`   | Bug em produção.                 |

- A chave vai em maiúsculo (`feature/LIPH-64-account-crud`). Assim o Jira liga o
  branch, os commits e o PR à issue sem nada a mais.
- O slug é curto, em inglês, em kebab-case.
- Ninguém faz commit direto em `master` nem em `develop`.

### Merge

- **`feature/` e `bugfix/` → `develop`: squash merge.** Um commit por issue. O
  título do squash segue o padrão de commit e termina com a chave:
  `feat: Cadastrando Conta com saldo inicial (LIPH-64)`.
- **`release/` e `hotfix/`: merge commit**, primeiro em `master`, depois em
  `develop`. O squash aqui faria `master` e `develop` divergirem.
- Depois do merge em `master`, crie a tag `vX.Y.Z` no commit de merge.

### Commits

Prefixo de tipo em minúsculo e descrição capitalizada, em português:
`feat: Validando a natureza da categoria na transação`. Cite no corpo o ID que o
commit afeta (`RN-0042`, `DA-0007`, `ADR-0003`).

Tipos: `feat`, `fix`, `refactor`, `test`, `docs`, `config`, `chore`.

### Pull request

- Título: o mesmo do squash, com a chave da issue.
- Corpo: link da issue, IDs de requisito cobertos e o que a revisão deve olhar.
- O CI (`server-tests.yml`) roda os testes unitários nos PRs para `master` e
  `develop`. O resto do gate é local: `./spur -C server check`.
- A revisão por IA (`ai-review.yml`) roda em todo PR para `master` e `develop`
  que não seja rascunho, com os critérios do agente `code-reviewer`. Ela publica
  os achados em uma review que aprova o PR ou pede mudanças, e deixa o check
  verde ou vermelho. Não faz merge e não substitui a revisão da pessoa que o faz.
- PR de fork ou do Dependabot não recebe a chave da API, e o check dele fica
  vermelho. A pessoa revisa e decide.

## Jira

| Status          | Quando                                              | Quem move          |
| --------------- | --------------------------------------------------- | ------------------ |
| **To Do**       | A issue está pronta para ser pega.                  | —                  |
| **In Progress** | O branch foi criado.                                | Quem pegou a issue, pessoa ou agente. |
| **Done**        | O PR entrou em `develop` (ou em `master`, no hotfix). | A pessoa que fez o merge. |

- Uma issue, um branch, um PR. Issue grande demais vira subtarefas no Jira, não
  um PR gigante.
- A issue é material de origem, não especificação. Quando ela diverge de
  `docs/requirements/`, quem vale é o requisito, e a divergência vira conversa
  (DA ou mudança de RN), não código.
- O agente lê a issue com a skill `jira-ticket-context` antes de procurar a RN.

## Desenvolvimento com agentes de IA

Para andar mais rápido com agentes, use **um orquestrador e uma worktree por
tarefa**. Cada tarefa ganha uma cópia de trabalho isolada (`git worktree`), com
branch, stack Docker e banco próprios. Um agente trabalha em cada uma ao mesmo
tempo.

### Papéis

- **Orquestrador.** É a sessão do Claude Code aberta na raiz do repositório, em
  `develop` atualizado. Ele escolhe as issues, cria as worktrees, entrega uma
  tarefa a cada agente e junta os resultados. Ele não escreve código de tarefa
  e não faz merge. A skill `task-orchestrator` executa este papel: peça
  "orquestra as issues da sprint" ou cite as chaves.
- **Agente de tarefa.** Trabalha numa worktree só, numa issue só, e entrega um
  PR para `develop`.
- **Pessoa.** Escolhe o que entra na rodada, revisa e faz o merge de cada PR, e
  move a issue para **Done**.

### Passo a passo do orquestrador

1. **Escolher as issues.** Busque no Jira as issues **To Do** da sprint ativa
   (`project = LIPH AND sprint in openSprints() AND status = "To Do"`). Confirme
   a lista com a pessoa antes de começar.
2. **Conferir a independência.** Só vão juntas issues que não mexem nos mesmos
   arquivos. Issues que criam migration ou alteram o schema do banco vão uma por
   vez: duas migrations geradas em paralelo entram em conflito.
3. **Criar uma worktree por issue**, a partir de `develop`:

   ```sh
   git fetch origin
   git worktree add .claude/worktrees/LIPH-64 -b feature/LIPH-64-account-crud origin/develop
   ```

   `.claude/worktrees/` já está no `.gitignore`.
4. **Isolar o stack de cada worktree.** Em `server/.env` da worktree, defina
   `STACK_SUFFIX` e uma `POSTGRES_PORT` única. O passo a passo está em
   [Como rodar um stack isolado por worktree](docs/how-to/run-isolated-stack.md).
5. **Entregar a tarefa** a um subagente por worktree, em paralelo. O pedido diz
   a chave da issue, o caminho da worktree e o ciclo deste arquivo. O agente
   não sai da worktree dele.
6. **Juntar o resultado.** Para cada issue: o PR aberto, o resultado do
   `./spur -C server check` e as DAs ou divergências encontradas. Entregue isso à
   pessoa.
7. **Limpar** depois do merge:

   ```sh
   ./spur -C .claude/worktrees/LIPH-64/server clean
   git worktree remove .claude/worktrees/LIPH-64
   ```

### O que o agente de tarefa faz

1. Move a issue para **In Progress**.
2. Lê a issue (`jira-ticket-context`) e localiza a RN (`business-analyst`).
3. Segue o ciclo: teste citando o ID, implementação mínima, documentação no
   mesmo PR.
4. Roda `./spur -C server check` na própria worktree.
5. Faz os commits, dá push do branch e abre o PR para `develop`.
6. Para e relata quando falta regra: registra a DA e não inventa a resposta.

### Limites

- **Nenhum agente faz merge** nem move a issue para **Done**.
- **Nenhum agente promove estado** de documento: aceitar ADR, ativar requisito,
  resolver DA e pagar dívida são atos humanos.
- Comece com poucas worktrees ao mesmo tempo (duas ou três). Cada uma sobe um
  Postgres e um container de workspace.

## Onde a verdade mora

| Pergunta                                  | Artefato                     |
| ----------------------------------------- | ---------------------------- |
| O que é inviolável; para quem é o produto | `docs/charter/`              |
| O que um termo do domínio significa       | `docs/glossary.md`           |
| Qual é a regra de X                       | `docs/requirements/`         |
| Por que foi feito assim                   | `docs/adr/`                  |
| O que ainda não foi decidido              | `docs/open-decisions.md`     |
| O que se aceitou dever                    | `docs/decisions/debt/`       |
| O que está construído                     | `docs/reference/`, `docs/explanation/` |
| Como se faz X no código                   | `docs/how-to/`, `docs/tutorials/` |
| Quando está pronto                        | `docs/definition-of-done.md` |
| O que está sendo feito agora              | Jira, projeto LIPH           |

Nenhuma dessas respostas é copiada para outro lugar. O plugin `kanon` decide em
qual desses artefatos um fato novo entra e o escreve no formato que o arquivo já
usa; ele orienta e relata o que conferiu, e não bloqueia nada.

## Quando alguém erra por falta de contexto

Falta uma linha em algum destes documentos. A correção é acrescentá-la: no
`CLAUDE.md` se for política de trabalho ou índice, no artefato onde o fato mora
se for regra.
