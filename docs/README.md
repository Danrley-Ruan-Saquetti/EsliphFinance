# Documentação do EsliphFinance

A documentação tem duas partes:

- **O que o sistema deve fazer, e por quê.** Requisitos, decisões e vocabulário, identificados por ID. É a fonte de verdade: o código e os testes se medem por ela.
- **Como o sistema está construído e como se trabalha nele.** Organizada pelo [Diátaxis](https://diataxis.fr/): quatro tipos de página, cada um para uma necessidade.

Para uma visão geral do projeto, comece pelo [README do repositório](../README.md).

## Como se trabalha no código

| Pasta | Tipo | Leia quando |
| ----- | ---- | ----------- |
| [`tutorials/`](tutorials/) | Tutorial | É o seu primeiro contato e você quer aprender fazendo |
| [`how-to/`](how-to/) | Guia prático | Você sabe o que quer fazer e precisa dos passos |
| [`reference/`](reference/) | Referência | Você precisa consultar um fato: uma variável, um código de erro, uma convenção |
| [`explanation/`](explanation/) | Explicação | Você quer entender por que o sistema é como é |

### Tutoriais

- [Suba a API e faça a primeira requisição](tutorials/first-steps.md)

### Guias práticos

- [Como adicionar um caso de uso](how-to/add-use-case.md)
- [Como alterar o schema do banco](how-to/change-database-schema.md)
- [Como adicionar uma variável de ambiente](how-to/add-environment-variable.md)
- [Como rodar os testes](how-to/run-tests.md)
- [Como rodar um stack isolado por worktree](how-to/run-isolated-stack.md)

### Referência

- [Variáveis de ambiente](reference/environment-variables.md)
- [Erros da API](reference/api-errors.md)
- [Pipeline HTTP](reference/http-pipeline.md): rotas, middlewares, headers, validação
- [Blocos de `core/`](reference/core.md): `Entity`, `ValueObject`, `Either`, `Money`, `LocalDate`, `TimeZone`, `Clock`
- [Convenções de código](reference/conventions.md)
- [Estrutura do projeto](reference/project-structure.md)
- Comandos: `./spur -C server`

### Explicação

- [Como a API é organizada](explanation/architecture.md): camadas, o que está construído, onde está o porquê de cada decisão
- [Ciclo de vida da requisição](explanation/request-lifecycle.md)
- [Módulos e injeção de dependência](explanation/modules-and-di.md)
- [Persistência](explanation/persistence.md)
- [Segurança](explanation/security.md)
- [Configuração](explanation/configuration.md)
- [Dinheiro em centavos](explanation/money.md)
- [Datas e fuso horário](explanation/dates-and-time-zones.md)
- Domínios: [Usuários](explanation/domains/user.md), [Grupos de Contas](explanation/domains/account.md), [Categorias](explanation/domains/category.md), [Tags](explanation/domains/tag.md), [Transações](explanation/domains/transaction.md), [Faturas](explanation/domains/invoice.md), [Metas](explanation/domains/goal.md), [Orçamentos](explanation/domains/budget.md), [Painel](explanation/domains/dashboard.md)

## A fonte de verdade

| Pergunta | Onde |
| -------- | ---- |
| O que é inviolável aqui? Para quem é o produto? | [`charter/constitution.md`](charter/constitution.md), [`charter/vision.md`](charter/vision.md) |
| O que este termo do domínio significa? | [`glossary.md`](glossary.md) |
| Qual é a regra? | [`requirements/`](requirements/): `RF-nnnn`, `RNF-nnnn`, `RN-nnnn` |
| Por que isto e não aquilo? | [`adr/`](adr/): `ADR-nnnn` |
| O que ainda não foi decidido? | [`open-decisions.md`](open-decisions.md): `DA-nnnn` |
| Que dívida assumimos de propósito? | [`decisions/debt/`](decisions/debt/): `TDR-nnnn` |
| Quando uma mudança está pronta? | [`definition-of-done.md`](definition-of-done.md) |

## O corpus do assistente

Os documentos que o assistente do app consulta para responder a quem usa o produto ficam fora de `docs/`, em [`corpus/`](../corpus/). Eles descrevem só o que a pessoa vê no app, em português e sem detalhe interno. A declaração, em [`corpus/CORPUS.md`](../corpus/CORPUS.md), diz o que é público, de onde vem cada fato e quais regras são protegidas.

## Onde um fato novo entra

- **Uma regra, uma decisão, um termo, uma lacuna** vai para a fonte de verdade, no artefato da tabela acima. Comportamento sem regra escrita vira uma `DA`, e não uma regra inventada no código.
- **Uma mudança em `server/src/core` ou `server/src/infra`** muda, no mesmo PR, a página de `reference/` que lista o fato e, se o motivo mudou, a de `explanation/`.
- **Um passo a passo que se repete** vira um guia em `how-to/`.
- **Um contexto de domínio novo** ganha a sua página em `explanation/domains/<contexto>.md` quando nascer.

Cada página tem um tipo só. A referência lista fatos sem justificar, a explicação justifica sem dar passos, e o guia dá passos sem explicar. Quando uma precisa da outra, aponta com um link em vez de repetir. Cada fato mora num lugar só.
