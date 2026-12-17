# Módulos e injeção de dependência

> **Cobre** `server/src/app.module.ts`, `server/src/main.ts`, os `*.module.ts` de `server/src/infra`

A aplicação usa o container de injeção do NestJS, mas o domínio e os casos de uso não podem saber que ele existe (ADR-0001). Esta página explica como as duas coisas convivem: o que cada módulo faz, por que o caso de uso é montado à mão e o que acontece no bootstrap.

## O grafo de hoje

| Módulo | Importa | Provê e exporta |
| ------ | ------- | --------------- |
| `AppModule` | `ClsModule.forRoot` (global, com o `ClsPluginTransactional` sobre o `DatabaseModule`), `EnvModule`, `DatabaseModule`, `HttpModule` | — |
| `EnvModule` (`@Global()`) | `ConfigModule.forRoot({ validate: validateEnv })` | `EnvService` |
| `DatabaseModule` | `EnvModule` | `DrizzleService`, `DRIZZLE_CLIENT` (o `db` do serviço, que o adaptador de transação pede), `UnitOfWork` → `DrizzleUnitOfWork` e cada porta de repositório → `Drizzle<Agregado>Repository` |
| `ClockModule` | — | `Clock` → `SystemClock` |
| `CryptographyModule` | `JwtModule` (segredo `JWT_SECRET`, HS256) | `Hasher` → `BcryptHasher`, `AccessTokenSigner` → `JwtAccessTokenSigner`, `RefreshTokenGenerator` → `CryptoRefreshTokenGenerator` |
| `HttpModule` | `ClockModule`, `CryptographyModule`, `DatabaseModule` | Os controllers, os casos de uso por `useFactory`, `JwtAuthGuard` como `APP_GUARD`, `AllExceptionsFilter` como `APP_FILTER`, a cadeia de middlewares |

`EnvModule` é global porque configuração é a dependência que todo mundo tem. Marcá-lo `@Global()` evita que cada módulo o importe só para ler uma variável.

## Porta como token

A porta é uma **classe abstrata** declarada no domínio, e ela mesma é o token de injeção. Não há string nem `Symbol`:

```ts
{ provide: AccountsRepository, useClass: DrizzleAccountsRepository }
```

Interfaces do TypeScript somem na compilação e não servem de token. Uma classe abstrata existe em runtime, então pode ser token e tipo ao mesmo tempo, e o domínio não precisa importar nada do Nest para declará-la. Quem consome declara o tipo abstrato no construtor e nunca sabe que implementação recebeu. É o que permite trocar Drizzle por in-memory no teste sem tocar no código de produção.

Quando uma classe atende a duas portas (um hasher que gera e compara), as duas apontam para a mesma instância com `useExisting`. Usar `useClass` duas vezes criaria dois objetos, o que é inofensivo num hasher sem estado e caro em qualquer coisa que guarde conexão.

## Caso de uso por `useFactory`

O caso de uso não recebe `@Injectable()`, porque a camada de aplicação não importa nada do NestJS. Em troca, cada um é registrado à mão como provider no `HttpModule`:

```ts
{
  provide: CreateAccountUseCase,
  useFactory: (accountsRepository: AccountsRepository, accountGroupsRepository: AccountGroupsRepository) =>
    new CreateAccountUseCase(accountsRepository, accountGroupsRepository),
  inject: [AccountsRepository, AccountGroupsRepository],
}
```

Dois cuidados que o compilador não cobra:

- **A ordem de `inject` é a ordem dos parâmetros da fábrica.** Trocar duas dependências do mesmo tipo compila e quebra em execução.
- **O caso de uso recebe o valor da configuração, não o `EnvService`.** Se precisa da validade de um token, a fábrica lê o `EnvService` e passa o número. Assim o caso de uso continua sem depender da infraestrutura e testável sem montar ambiente.

Concentrar todos os casos de uso no `HttpModule` é uma dívida assumida: o arquivo cresce a cada feature e vira ponto de conflito em merge. O gatilho para pagá-la está em TDR-0002. Hoje nenhum caso de uso está registrado, porque ainda não existe nenhum.

## O que acontece no bootstrap

| Momento | O que acontece |
| ------- | -------------- |
| Importação do `EnvModule` | `ConfigModule` roda `validateEnv`. Variável ausente ou inválida derruba a aplicação com a lista de problemas, antes de qualquer conexão |
| `NestFactory.create` | `DrizzleService` cria o pool `pg` no construtor |
| `app.enableShutdownHooks()` | Liga os hooks de desligamento. Sem esta linha, `onApplicationShutdown` nunca roda e o pool não é fechado |
| `onModuleInit` | `DrizzleService` pega e devolve uma conexão. O objetivo é falhar no start, e não na primeira requisição, se o banco não responder |
| `app.listen` | Porta lida do `EnvService` |
| `onApplicationShutdown` | `DrizzleService` encerra o pool |

As duas falhas cedo (configuração e banco) têm a mesma razão: um processo que sobe mal configurado parece saudável até a primeira requisição real, e aí o erro aparece longe da causa.
