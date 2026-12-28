# Como se contribui

O trabalho nasce de uma issue no Jira, vive num branch do gitflow e entra em
`develop` por um PR revisado por quem não o escreveu. Este arquivo diz como cada passo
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
9. **Revisão independente**, com a issue em **In Review**.
10. **Squash merge**, e a issue vai para **Done**.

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

## Jira

| Status          | Quando                                              | Quem move          |
| --------------- | --------------------------------------------------- | ------------------ |
| **To Do**       | A issue está pronta para ser pega.                  | —                  |
| **In Progress** | O branch foi criado, ou a revisão pediu mudanças.   | Quem pegou a issue; no fluxo de agentes, o orquestrador. |
| **In Review**   | O PR está aberto e espera revisão ou merge.         | O mesmo.           |
| **Done**        | O PR entrou em `develop` (ou em `master`, no hotfix). | Quem fez o merge. |

- Uma issue, um branch, um PR. Issue grande demais vira subtarefas no Jira, não
  um PR gigante.
- A issue é material de origem, não especificação. Quando ela diverge de
  `docs/requirements/`, quem vale é o requisito, e a divergência vira conversa
  (DA ou mudança de RN), não código.
- O agente lê a issue com a skill `jira-ticket-context` antes de procurar a RN.

## Desenvolvimento com agentes de IA

O fluxo padrão é autônomo: os agentes planejam a sprint, trabalham as issues em
paralelo, revisam, fazem o merge em `develop` e começam a próxima. Peça "roda a
sprint" ao Claude Code, aberto na raiz do repositório em `develop`. Para parar no
fim da sprint atual, peça "roda só uma sprint".

### Papéis

- **Condutor da sprint** (skill `sprint-runner`). Escolhe as issues, inicia e
  fecha a sprint, e decide quando o ciclo para.
- **Orquestrador da rodada** (skill `task-orchestrator`). Cria uma worktree por
  issue, delega, conduz a revisão e a fila de merge, e é o único que move o
  status da issue.
- **Agente de tarefa.** Trabalha numa worktree só, numa issue só, e entrega um PR
  para `develop`.
- **Revisor** (subagente `code-reviewer`). Lê o PR sem ter escrito o código e dá
  o parecer.
- **Pessoa.** Responde às DAs, promove o estado dos documentos, resolve as issues
  com o label `precisa-de-pessoa` e lança a versão em `master`.

### O ciclo

1. **Planejar.** Até oito issues elegíveis com um objetivo comum. Issue que
   depende de pergunta em aberto fica de fora.
2. **Rodada.** Até três worktrees ao mesmo tempo, cada uma com branch, stack
   Docker e banco próprios
   ([como isolar o stack](docs/how-to/run-isolated-stack.md)). Conflito
   previsível não impede o paralelismo; dependência real impede.
3. **Revisão.** O parecer vai como comentário no PR, com o SHA revisado, porque o
   GitHub não aceita a aprovação do próprio autor. São até três voltas.
4. **Fila de merge.** Um PR por vez, nas condições abaixo.
5. **Fechar a sprint e repetir.** O ciclo para quando não há issue elegível, quando
   uma rodada termina sem merge por falha de ambiente ou de processo, quando o CI de `develop` está vermelho ou
   quando Jira, GitHub ou Docker não respondem.

O estado fica no Jira, no GitHub e nas worktrees. Uma sessão interrompida retoma
com o mesmo pedido. Rode uma sessão por vez.

### Condições para o merge em `develop`

- O branch contém o `develop` atual, atualizado por merge, sem force push.
- `./spur -C server check` passou no commit que será mergeado, e a árvore
  continuou limpa depois dele (o lint corrige arquivos sozinho).
- O parecer é **aprovado**. Um merge limpo de `develop` preserva o parecer;
  conflito resolvido ou código corrigido pede outra revisão.
- O CI está verde. PR que não toca `server/` nem o workflow não o dispara.
- O squash fixa o SHA (`--match-head-commit`) e nunca usa `--admin`.

### Conflitos esperados

- **Migration.** A que ainda não entrou em `develop` é gerada de novo por cima da
  que entrou: [como alterar o schema](docs/how-to/change-database-schema.md).
- **ID de documento.** Dois branches podem pegar o mesmo número de ADR, DA, TDR ou
  requisito. O ID só é definitivo quando entra em `develop`: quem entra depois
  pega o próximo livre e troca todas as citações no próprio branch.

### O que o agente de tarefa faz

1. Lê a issue (`jira-ticket-context`) e localiza a RN (`business-analyst`).
2. Segue o ciclo: teste citando o ID, implementação mínima, documentação no
   mesmo PR.
3. Roda `./spur -C server check` na própria worktree.
4. Faz os commits, dá push do branch e abre o PR para `develop`.
5. Quando falta regra, registra a DA e não inventa a resposta. Se a issue não puder
   ser cumprida sem ela, para e relata.

### Quando a issue não conclui

O PR fica em rascunho, a issue ganha o label `precisa-de-pessoa` e um comentário
diz o que falta decidir. O ciclo segue com as outras. Depois de resolver, a pessoa
remove o label, e a issue volta a ser elegível.

### Limites

- **Nenhum agente promove estado** de documento: aceitar ADR, ativar requisito,
  resolver DA e pagar dívida são atos humanos.
- **Nenhum agente faz merge em `master`**, cria tag ou publica versão.
- **Nenhum agente faz merge de PR que o fluxo não abriu.** O repositório é
  público, e o que vem de fora é revisado por uma pessoa.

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
