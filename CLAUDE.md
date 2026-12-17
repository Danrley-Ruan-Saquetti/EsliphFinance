# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Visão geral

EsliphFinance é um aplicativo de finanças pessoais. O repositório é um monorepo sem ferramenta de workspaces — cada diretório é um projeto independente, com o seu próprio `package.json`, lockfile e toolchain. Não há build nem script que amarre os projetos: eles são desenvolvidos e executados separadamente, a partir de dentro do respectivo diretório. O CI é por projeto — um workflow em `.github/workflows/` por diretório, disparado apenas pelas alterações naquele caminho. A exceção é a revisão por IA, que vale para o repositório inteiro.

| Diretório | O que é |
| --------- | ------- |
| `server/` | API backend (NestJS + PostgreSQL, tudo via Docker; nada de `npm` no host — os comandos são alvos do `Spurfile`, e `./spur -C server` lista todos; a execução é da skill `stack-runner`). **Tem o seu próprio `CLAUDE.md`** com as regras do backend e onde está cada documento — leia-o antes de mexer em qualquer coisa aqui. |
| `docs/`   | Documentação. A fonte de verdade (requisitos, ADRs, DAs, TDRs, glossário, charter) é mantida com o plugin `kanon` (`esliph/agent-plugins`, habilitado em `.claude/settings.json`); o que está construído e como se trabalha nele segue o Diátaxis (`tutorials/`, `how-to/`, `reference/`, `explanation/`). O mapa é `docs/README.md`. |
| `corpus/` | Corpus do assistente do app: os documentos que ele consulta para responder a quem usa o produto. Só `corpus/docs/` é publicado; a declaração (`corpus/CORPUS.md`) diz a superfície, as fontes e as regras protegidas, e o registro de fontes, as perguntas e as divergências ficam em `corpus/ledger/`. É mantido com a skill `corpus`. |
| `.github/workflows/` | Pipelines do GitHub Actions. `server-tests.yml` roda só os testes unitários do backend (`npm test`, com o relatório de cobertura publicado como artefato) nos pushes e pull requests para `master` e `develop` que tocam `server/`, direto no Node 22 do runner, sem Docker e sem banco. Typecheck, lint e e2e não rodam no CI: ficam no `./spur -C server check` local. `ai-review.yml` revisa com o Claude os pull requests para `master` e `develop`, pelos critérios de `.claude/agents/code-reviewer.md`: publica os achados em uma review que aprova o PR ou pede mudanças, e reprova o check no segundo caso, mas não faz merge. Exige o secret `ANTHROPIC_API_KEY`. |

## `docs/requirements/` é a fonte de verdade

Todo o domínio está especificado em `docs/requirements/`, em português, com identificadores estáveis:

- **RF-0001…** requisitos funcionais
- **RNF-0001…** requisitos não funcionais
- **RN-0001…** regras de negócio (a maior parte do documento, agrupada por contexto: usuários, contas, categorias, transações, faturas, repetições, orçamentos, metas, relatórios, notificações)

Antes de implementar qualquer comportamento, localize a RN correspondente — ela costuma conter restrições que não são óbvias pelo nome da feature (exclusão lógica vs. arquivamento, compatibilidade de natureza entre categoria e transação, atribuição de lançamentos a faturas, escopo de edição de séries repetidas). Ao escrever código ou testes, referencie a RN. Se o requisito não cobrir o caso, pergunte em vez de inventar a regra: os pontos ainda indefinidos ficam em `docs/open-decisions.md`, identificados por **DA-00xx**, e um item `open` ainda não tem regra — o trabalho em volta segue, citando a DA, sem chutar a resposta.

Esses documentos têm dois papéis distintos, e confundi-los é a origem de meia dúzia de discussões: **o que a regra diz** é da skill `business-analyst` — use-a para localizar, interpretar, propor ou alterar um requisito; **onde e como ela é gravada** (em qual artefato o fato entra, o identificador, o status, a estrutura da seção) é da skill `kanon`, que adota o formato que cada arquivo já usa, confere o que é barato conferir e relata, sem bloquear.

O que está construído no backend está em `docs/reference/` (os fatos) e `docs/explanation/` (o porquê); `server/CLAUDE.md` diz qual página consultar para cada assunto. Cada contexto de domínio ganha a sua página em `docs/explanation/domains/` quando nascer.

Regras que valem sempre:

- Valores monetários são inteiros em centavos (RNF-0004); a formatação com 2 casas é só na exibição.
- Todo registro pertence a um usuário e só pode ser lido ou alterado por ele (RN-0010, RN-0011).
- Autenticação por par de tokens JWT, com o token de renovação rotacionado e invalidado a cada uso (RNF-0005, RN-0004–RN-0009).

## Índice da documentação viva

Cada fato mora em exatamente um arquivo; este índice só diz qual artefato responde a quê. Nunca copie conteúdo para cá: duplicata apodrece. Os caminhos e prefixos são os do projeto, e o `kanon` os adota como estão — os padrões dele (`docs/decisions/adrs/`, `OD`, `TD`, `FR`, `BR`) não se aplicam aqui.

| Pergunta | Artefato |
| -------- | -------- |
| O que é inviolável aqui? Para quem é o produto? | `docs/charter/constitution.md`, `docs/charter/vision.md` |
| O que este termo do domínio significa? | `docs/glossary.md` |
| Por que isto e não aquilo? | `docs/adr/` (**ADR-nnnn**) |
| O que ainda **não** foi decidido? | `docs/open-decisions.md` (**DA-nnnn**) |
| Que dívida assumimos de propósito, e quando se paga? | `docs/decisions/debt/` (**TDR-nnnn**) |
| Qual é a regra? | `docs/requirements/` (**RF/RNF/RN-nnnn**) |
| O que **está** construído? | `docs/reference/` (os fatos), `docs/explanation/` (o porquê) |
| Como faço X no código? | `docs/how-to/`, `docs/tutorials/` |
| Como se trabalha aqui? Quando está pronto? | `CONTRIBUTING.md`, `docs/definition-of-done.md` |

Combinados que valem para pessoa e agente — nenhum é bloqueio automático; a revisão é quem os confere:

- **Regra não se inventa.** Comportamento sem RN escrita vira uma **DA**; o trabalho segue sem chutar a resposta.
- **ADR é editável até `implemented`.** Depois disso ele não se corrige: um ADR novo o supersede e explica o erro, e o antigo vira `superseded` quando o novo for aceito.
- **Nenhum agente promove estado.** Aceitar ou implementar um ADR, ativar um requisito, resolver uma DA, pagar uma dívida e emendar a constituição são atos humanos; o item novo nasce `draft`, `proposed` ou `open`.
- **A documentação muda no mesmo PR que o código que ela descreve.**
- **ID nunca é reciclado nem renumerado.** Item revogado, resolvido, superseded ou pago fica no lugar, com o status.

## Convenções do repositório

- **Idioma**: código, nomes de arquivos e identificadores em inglês; documentação, requisitos, comentários e mensagens de commit em português.
- **Idioma das mensagens**: todo texto que chega ao usuário é em **português** — o `message` e o `details[].message` das respostas da API, os erros de validação de entrada e de invariante de domínio. Continuam em inglês apenas o que não é exibido: identificadores, códigos de erro (`RESOURCE_NOT_FOUND`), logs e as mensagens de falha na validação das variáveis de ambiente, que são diagnóstico de quem opera a aplicação.
- **Commits**: prefixo de tipo em minúsculo seguido de descrição capitalizada — `config: Configurando Vitest com coverage para testes`, `refactor: Alterando para usar o nome do banco definido na variável de ambiente`.
- **Branches e fluxo**: gitflow com issues do Jira (projeto LIPH). Tarefa em `feature/LIPH-NN-slug` a partir de `develop`, squash merge no PR; `release/` e `hotfix/` entram em `master` e `develop` por merge commit. Com agentes, um orquestrador cria uma worktree por tarefa. As regras estão em `CONTRIBUTING.md`.
- **MCP do Jira**: o servidor `atlassian` está em `.mcp.json`; cada pessoa autentica com `/mcp`.
- **Variáveis de ambiente**: cada projeto tem o seu `.env` (ignorado pelo git) e um `.env.example` versionado. Ao introduzir uma variável nova, atualize o `.env.example` correspondente.
