# Unit of Work — desenho

> Decisão registrada em [ADR-0011](../../adr/ADR-0011-transacao-por-porta-unit-of-work.md) · Requisito: RNF-0008

## Intenção

Garantir que uma operação que grava em mais de uma tabela confirme tudo ou desfaça tudo (RNF-0008). É a única motivação. A Unit of Work é construída **junto do primeiro contexto que gravar em duas tabelas**, e não antes: sem tabela e sem repositório, não há o que provar no e2e.

## Objetivos, não objetivos e antiobjetivos

- **Objetivo:** o caso de uso delimita a operação; `right` confirma, `left` desfaz, exceção desfaz.
- **Não objetivos:** isolamento entre operações simultâneas (lost update de saldo), que se decide com o contexto de _Contas_ e a RN; rastreamento de mudanças à moda do Fowler; transação entre bancos ou serviços; despacho de eventos de domínio (TDR-0001).
- **Antiobjetivos:** o caso de uso importar `nestjs-cls` ou Drizzle; uma escrita escapar da transação sem nenhum erro.

## Restrições

- ADR-0001: nada de framework em `core/` e `domain/`; caso de uso entra por `useFactory` + `inject`.
- ADR-0002: erro de negócio é `left`.
- ADR-0010: toda porta tem a implementação in-memory, em `src/infra/database/in-memory/`, fora de qualquer módulo.
- Versões conferidas em 2026-12-02 no npm: `nestjs-cls` 7.1.0, `@nestjs-cls/transactional` 4.0.4 e `@nestjs-cls/transactional-adapter-drizzle-orm` 2.0.4. Aceitam `@nestjs/*` de 10 a 12 e `drizzle-orm` 0.x; o projeto usa Nest 11.1 e `drizzle-orm` 0.45.2.

## Abordagens

| Abordagem | Troca | Situação |
| --- | --- | --- |
| A. `@nestjs-cls/transactional` + adaptador Drizzle, atrás da nossa porta | Três dependências; propagação testada e mantida por terceiros | **Escolhida** pelo usuário: prefere solução pronta quando ela resolve |
| B. `AsyncLocalStorage` próprio no `DrizzleService` | Zero dependência; ~40 linhas e o aninhamento por nossa conta | Alternativa mais forte; ganharia se zero dependência fosse requisito |
| C. Transação como parâmetro de cada método | Explícito, mas vaza o tipo do Drizzle para as portas | Descartada (ADR-0001) |

A porta e o rollback do `left` são nossos em A e em B: nenhuma biblioteca desfaz a transação por um valor devolvido.

## Desenho

### A porta

`src/core/unit-of-work.ts`:

```ts
import { Either } from '@core/either'

export abstract class UnitOfWork {
  abstract run<L, R>(work: () => Promise<Either<L, R>>): Promise<Either<L, R>>
}
```

Contrato: `right` confirma e é devolvido; `left` desfaz e é devolvido; exceção desfaz e é relançada. Um `run` dentro de outro reaproveita a transação externa (`Propagation.Required`, o padrão da biblioteca); o `left` do interno não desfaz o externo sozinho, quem decide é o que o externo devolver.

### O adaptador

`src/infra/database/drizzle/drizzle-unit-of-work.ts`:

```ts
import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'

import { Either } from '@core/either'
import { UnitOfWork } from '@core/unit-of-work'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'

class BusinessRollback extends Error {}

@Injectable()
export class DrizzleUnitOfWork extends UnitOfWork {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async run<L, R>(work: () => Promise<Either<L, R>>): Promise<Either<L, R>> {
    let result!: Either<L, R>

    try {
      await this.txHost.withTransaction(async () => {
        result = await work()
        // Either não lança: sem isto, um left confirmaria o que foi gravado antes dele.
        if (result.isLeft()) throw new BusinessRollback()
      })
    } catch (error) {
      if (!(error instanceof BusinessRollback)) throw error
    }

    return result
  }
}
```

`DrizzleTransactionalAdapter` é o alias `TransactionalAdapterDrizzleOrm<DrizzleService['db']>`, para que repositórios e adaptador tipem o `tx` igual.

### Registro

- `DatabaseModule` ganha um provider que expõe o cliente por token (`DRIZZLE`, `useFactory: (drizzle: DrizzleService) => drizzle.db`), que é o que o adaptador da biblioteca pede (`drizzleInstanceToken`), e liga `{ provide: UnitOfWork, useClass: DrizzleUnitOfWork }`, exportando a porta.
- `AppModule` importa `ClsModule.forRoot` com `global: true` e o plugin `new ClsPluginTransactional({ imports: [DatabaseModule], adapter: new TransactionalAdapterDrizzleOrm({ drizzleInstanceToken: DRIZZLE }) })`, como na [página do adaptador](https://papooch.github.io/nestjs-cls/plugins/available-plugins/transactional/drizzle-orm-adapter).
- Nenhum middleware de CLS: conferido no `dist/cjs/lib/transaction-host.js` da 4.0.4 que o `withTransaction` abre o contexto com `cls.run({ ifNested: 'inherit' }, …)` quando não há um.

### Repositórios

Todo `Drizzle*Repository` recebe `TransactionHost<DrizzleTransactionalAdapter>` e consulta por `this.txHost.tx`, que fora de transação devolve o cliente comum. Nenhum repositório recebe o `DrizzleService`.

A regra vira barreira no ESLint: `no-restricted-imports` de `@infra/database/drizzle/drizzle.service` em `src/infra/database/drizzle/repositories/**`. A escrita que escapa da transação não dá erro e nenhum teste unitário a vê, então a regra não pode depender só da revisão.

### Casos de uso

O caso de uso que grava em mais de uma tabela recebe `UnitOfWork` pelo `inject` do `useFactory` e envolve a operação inteira num `run`. O que grava uma tabela só não precisa dela.

### In-memory

`src/infra/database/in-memory/in-memory-unit-of-work.ts`, com `extends UnitOfWork`, só executa `work()` e não simula rollback: os unitários testam a regra de negócio, e o rollback é provado no e2e.

## Validação

No PR do primeiro contexto, um e2e do adaptador contra duas tabelas reais desse contexto:

1. `right` depois de gravar nas duas tabelas: as duas linhas existem.
2. `left` depois de gravar na primeira tabela: nenhuma linha existe e o `left` é devolvido.
3. Exceção depois de gravar na primeira tabela: nenhuma linha existe e a exceção chega ao chamador.

E o `make -C server check` passa com a regra de lint ativa.

## Documentação no mesmo PR

- `docs/explanation/persistence.md`: sai a linha "Transação atravessando repositórios" de "O que ainda não existe", entra uma seção que explica a porta, o rollback do `left` e a regra do `txHost.tx`.
- `docs/reference/core.md`: a porta `UnitOfWork` e o contrato dela.
- `docs/reference/project-structure.md`: os arquivos novos.
- `docs/how-to/add-use-case.md`: quando o caso de uso envolve a operação num `run`.
- `docs/adr/ADR-0011`: a pessoa que aceitar o desenho promove o status.

## Fica com quem implementar

- Nome e local do token `DRIZZLE` e do alias `DrizzleTransactionalAdapter`.
- Conferir na primeira subida que o `TransactionHost` resolve dentro do `DatabaseModule` com o `ClsModule` global e o plugin importando o próprio `DatabaseModule`; se o Nest acusar dependência circular, mover o `DrizzleUnitOfWork` para um módulo próprio.
- `test/database/clean-database.ts` continua usando `DrizzleService.db`: é helper de teste, fora da regra de lint.
