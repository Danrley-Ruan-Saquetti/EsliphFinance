# EsliphFinance

Aplicativo de finanças pessoais para quem quer responder com confiança duas perguntas: **quanto eu tenho?** e **posso gastar isso?**

## O problema

O dinheiro de uma pessoa fica espalhado em contas e cartões, e o cartão de crédito desloca o gasto do dia em que ele acontece para o dia em que a fatura é paga. O saldo do banco não é o que sobrou, e o que já foi gasto só aparece quando a fatura fecha.

O EsliphFinance junta contas, cartões e lançamentos num lugar só e mostra o dinheiro como ele realmente está. É pensado para uso no celular, por quem não tem formação contábil nem paciência para vocabulário contábil. A visão completa está em [`docs/charter/vision.md`](docs/charter/vision.md).

## O que o produto vai fazer

- Contas, grupos de contas e cartões, com o saldo de cada uma
- Transações com categorias e tags, incluindo lançamentos que se repetem
- Faturas de cartão de crédito, com cada compra atribuída à fatura certa
- Orçamentos e metas
- Lançamentos favoritos e comprovantes anexados
- Painel com indicadores e relatórios
- Notificações

Cada item é um requisito com ID em [`docs/requirements/`](docs/requirements/).

## Estado atual

O projeto está no começo. A fundação do backend está pronta:

- as camadas e os blocos de construção do domínio;
- o tratamento de requisições e de erros;
- a configuração validada na subida;
- a conexão com o banco;
- os testes unitários no CI.

Os contextos de domínio (contas, transações, faturas…) ainda não foram construídos, e o aplicativo mobile ainda não começou.

## Stack

| Parte | Tecnologia |
| ----- | ---------- |
| API | Node 22, NestJS 11, TypeScript |
| Banco | PostgreSQL 17, Drizzle ORM e Drizzle Kit |
| Validação | Zod |
| Testes | Vitest e Supertest |
| Ambiente | Docker Compose e Makefile; nada roda direto na máquina |
| CI | GitHub Actions |

## Como o projeto é feito

- **A regra vem antes do código.** Todo comportamento parte de um requisito escrito, com ID (`RN-0042`), e o teste que o prova cita esse ID. O que ainda não tem regra fica registrado como decisão em aberto, em vez de ser inventado no código.
- **Decisões têm registro.** Escolhas difíceis de reverter viram ADRs, com as alternativas descartadas e o que se aceitou perder. Atalhos mantidos de propósito viram registros de dívida, com a condição para pagá-los.
- **O domínio não conhece o framework.** Entidades e casos de uso não importam NestJS nem Drizzle, e são testados sem subir servidor nem banco.
- **Dinheiro é inteiro em centavos**, do início ao fim, sem ponto flutuante em nenhum ponto do caminho.
- **Erro de negócio é valor de retorno**, que o compilador obriga a tratar, e não exceção.
- **Registro de outro usuário é tratado como inexistente**, para que a API não confirme a existência de dados alheios.

## Documentação

- [Mapa da documentação](docs/README.md)
- [Como a API é organizada](docs/explanation/architecture.md)
- [Decisões de arquitetura (ADRs)](docs/adr/)
- [Suba a API na sua máquina](docs/tutorials/first-steps.md)
