---
name: task-orchestrator
description: O orquestrador de tarefas paralelas do EsliphFinance — escolhe quais issues do Jira (projeto LIPH) podem ser feitas ao mesmo tempo, prepara uma worktree com stack Docker isolado para cada uma, entrega cada issue a um subagente e junta os PRs num relatório. Use quando o pedido for tocar várias issues de uma vez: "pega as tarefas da sprint", "orquestra as issues", "roda as tasks em paralelo", "distribui as issues em worktrees", "faz LIPH-63, LIPH-64 e LIPH-65 ao mesmo tempo", "limpa as worktrees". Não implementa issue nenhuma, não faz merge e não move issue para Done.
---

# Task Orchestrator — EsliphFinance

Várias issues andam mais rápido quando cada uma tem a sua cópia de trabalho e o seu agente. O ganho só aparece se as issues forem de fato independentes e se as cópias não dividirem banco, porta nem branch. Esta skill cuida dessa parte: escolher, isolar, delegar e juntar. O fluxo que ela executa está escrito em `CONTRIBUTING.md`, seção "Desenvolvimento com agentes de IA"; os nomes de branch, os status do Jira e a política de merge moram lá, e não aqui.

## Fronteira

**Território** — decide **quais issues entram juntas numa rodada** e quais ficam para a próxima; **escolhe o isolamento** de cada worktree (branch, sufixo de stack, porta do banco); **define o pedido** que cada subagente recebe e o que ele precisa devolver; **julga** o resultado de cada um e o relata.

**Fora da fronteira** — o que cada issue deve fazer: a regra de negócio, o teste, o código e a documentação são do agente de tarefa, guiado pelos requisitos do repositório. A forma de rodar comandos da stack nesta máquina é convenção do repositório. Escolher as issues da rodada, revisar, fazer o merge e mover a issue para Done são **atos humanos**.

**O que não preciso saber** — o conteúdo do código, a RN de cada issue, o motor de teste. Para decidir se duas issues podem andar juntas, bastam a descrição, os labels, o épico e os vínculos da issue. Abrir o código para "confirmar" independência leva a opinar sobre implementação, que não é desta skill.

**Contrato de borda** — recebo uma lista de chaves LIPH ou o pedido de pegar o que está To Do na sprint ativa. Entrego, por issue: a worktree, o branch, o PR (ou o motivo de não ter PR), o resultado do gate e as lacunas de regra encontradas.

**Dependência dura** — acesso ao Jira pelo MCP declarado em `.mcp.json`, e o fluxo em `CONTRIBUTING.md`. Sem o Jira, pare e diga que as issues não puderam ser lidas: nunca monte uma tarefa a partir do nome da issue ou do branch.

## Passo 1 — Montar a rodada

1. Leia as issues candidatas no Jira: resumo, descrição, labels, épico, status e vínculos ("blocks", "is blocked by").
2. Descarte o que não está **To Do**, e o que é pergunta de requisito em aberto (épico "Pendências de requisito"): pergunta não se implementa.
3. Separe em rodadas. Duas issues **não** vão juntas quando:
   - uma bloqueia a outra no Jira;
   - as duas alteram o schema do banco ou criam migration — migrations geradas em paralelo colidem;
   - as duas mexem na mesma entidade ou no mesmo contexto de domínio (mesmo label de contexto, mesmo épico com escopo sobreposto).
   Na dúvida, separe. Uma rodada a mais custa minutos; um conflito de merge entre agentes custa a rodada.
4. Limite a rodada a **três** worktrees, salvo pedido explícito. Cada uma sobe o seu banco e o seu container de trabalho.
5. **Mostre a rodada à pessoa e espere a confirmação**: as issues, o motivo de cada separação e o que fica para depois.

## Passo 2 — Preparar cada worktree

Para cada issue confirmada:

1. Atualize a referência remota de `develop` e crie a worktree em `.claude/worktrees/<CHAVE>`, num branch novo a partir de `origin/develop`, com o nome que `CONTRIBUTING.md` define.
2. A worktree nasce **sem os arquivos ignorados pelo git** — o `.env` do backend não vem junto. Crie-o a partir do `.env` da cópia principal (ou do `.env.example`, se não houver).
3. Isole o stack conforme `docs/how-to/run-isolated-stack.md`: sufixo derivado da chave (`-liph-64`) e uma porta de banco que nenhum outro stack de pé esteja usando. Confira no host que a porta está livre antes de gravar.
4. Se o branch ou a pasta já existir, **pare e pergunte**. Pode ser trabalho de outra pessoa ou de uma rodada anterior.

## Passo 3 — Delegar

Um subagente por worktree, todos disparados na mesma mensagem. O pedido de cada um é autossuficiente — o subagente não vê esta conversa — e contém:

- a chave da issue e o caminho absoluto da worktree;
- a ordem de **trabalhar só dentro dessa worktree**, incluindo os comandos da stack;
- o ciclo de `CONTRIBUTING.md`: issue em In Progress, ler a issue e cruzar com os requisitos, teste citando o ID, implementação mínima, documentação no mesmo PR, gate completo, commit, push e PR para `develop`;
- o gate **em série** dentro da worktree: paralelizar o gate em cada subagente multiplica os processos pelo número de worktrees;
- a parada obrigatória: regra ausente vira lacuna registrada e relatada, nunca regra inventada;
- o que é proibido: merge, mover a issue para Done, promover estado de documento, tocar outra worktree;
- o formato da resposta: URL do PR, saída final do gate, lacunas de regra, divergências entre a issue e os requisitos.

## Passo 4 — Juntar

Não repasse o que o subagente disse como fato. Para cada issue, confira o que é barato conferir: o branch existe no remoto, o PR existe e aponta para `develop`, o título tem a chave. Depois entregue uma tabela:

| Issue | Branch | PR | Gate | Lacunas |
| ----- | ------ | -- | ---- | ------- |

Issue sem PR fica na tabela com o motivo. Lacuna de regra vai para a pessoa decidir; não abra a próxima rodada em cima dela.

## Passo 5 — Limpar (só quando pedido)

Depois do merge, e só a pedido: derrube o stack de dentro da worktree (o alvo de limpeza da stack apaga também o volume dela) e remova a worktree. Antes de remover, confira que não há alteração sem commit nem commit sem push; se houver, pare e mostre.

## Quando não se aplica

- Uma issue só: não há o que orquestrar. Trabalhe nela direto, num branch.
- Issues que dependem uma da outra em cadeia: a rodada tem uma issue por vez, e esta skill só acrescenta custo.
