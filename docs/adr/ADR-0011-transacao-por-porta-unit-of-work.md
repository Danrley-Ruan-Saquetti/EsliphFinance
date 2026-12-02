---
status: proposed
date: 2026-12-02
scope: [server/src/core, server/src/infra/database, server/src/app.module.ts]
supersedes:
superseded-by:
related: [RNF-0008, ADR-0001, ADR-0002, ADR-0010]
revisit-when: Um caso de uso precisar de propagação diferente de reaproveitar a transação externa, ou o `@nestjs-cls/transactional` deixar de acompanhar as versões de NestJS e Drizzle usadas aqui.
---

# ADR-0011 — Transação entre repositórios por uma porta `UnitOfWork` sobre o `@nestjs-cls/transactional`

## Contexto

O RNF-0008 exige que operações que afetam o saldo de mais de uma _Conta_ sejam atômicas. Cada repositório Drizzle usa `drizzleService.db`, que pega uma conexão qualquer do pool, e no Postgres a transação pertence à conexão: duas escritas do mesmo caso de uso podem ir por conexões diferentes, sem atomicidade entre elas.

Duas decisões anteriores limitam a solução. O caso de uso não importa framework (ADR-0001), então não pode anotar nem receber nada do Nest ou do Drizzle. E erro de negócio é `left`, não exceção (ADR-0002), enquanto toda transação do Drizzle e de bibliotecas em volta dele só desfaz quando o callback lança.

## Alternativas consideradas

1. **Implementação própria com `AsyncLocalStorage` dentro do `DrizzleService`.** Resolve com cerca de 40 linhas e nenhuma dependência. Descartada pela preferência do projeto por uma solução mantida quando ela resolve o problema: a porta e o rollback do `left` seriam escritos de qualquer forma, e o que sobra é justamente o trecho que a biblioteca já entrega testado.
2. **A transação como parâmetro de cada método de repositório.** Descartada porque o tipo do Drizzle vaza para a porta e, por ela, para o domínio (ADR-0001), e toda assinatura de repositório carrega um parâmetro que só a infraestrutura usa.
3. **`@Transactional()` no caso de uso, ou um interceptor por rota.** Descartada porque o caso de uso passaria a importar a biblioteca (ADR-0001), o decorator não desfaz a transação num `left` (ADR-0002) e o interceptor amarra a fronteira da transação ao HTTP em vez de à operação de negócio.

## Decisão

O caso de uso delimita a operação atômica por uma porta `UnitOfWork`, classe abstrata em `core/`, com um método `run` que recebe o trabalho e devolve o seu `Either`. `right` confirma, `left` desfaz e é devolvido, exceção desfaz e é relançada.

A implementação `DrizzleUnitOfWork` usa o `TransactionHost` do `@nestjs-cls/transactional` com o adaptador `@nestjs-cls/transactional-adapter-drizzle-orm`, e converte o `left` num lançamento interno para que a biblioteca desfaça a transação. Os repositórios Drizzle consultam por `txHost.tx`, que devolve a transação ativa ou, fora dela, o cliente comum, e não recebem o `DrizzleService`. Um `run` dentro de outro reaproveita a transação externa, que é a propagação padrão da biblioteca.

## Consequências

### O que se ganha

- O caso de uso declara a fronteira da operação sem saber que existe conexão, e continua sem importar framework.
- Um `left` desfaz o que foi gravado antes dele, coerente com o ADR-0002.
- Funciona fora do HTTP: o `withTransaction` cria o contexto quando não há um, sem middleware.

### O que se aceita perder

- Três dependências novas no caminho de toda escrita: `nestjs-cls`, `@nestjs-cls/transactional` e o adaptador do Drizzle.
- Um repositório que use o `db` do `DrizzleService` grava fora da transação sem erro nenhum, e o teste unitário não percebe; a proteção é uma regra de lint, não o tipo.
- O `InMemoryUnitOfWork` só executa o trabalho e não desfaz nada: que um `left` ou uma exceção desfazem as escritas, só o e2e prova.
- Atomicidade não é isolamento: duas operações simultâneas ainda podem ler o mesmo saldo e uma sobrescrever a outra. Isso fica para a decisão do contexto de _Contas_.
