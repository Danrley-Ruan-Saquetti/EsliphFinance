# Como adicionar uma variável de ambiente

Este guia leva uma variável nova do schema até o ambiente de testes e o CI. Ele pressupõe que você já sabe que valor a aplicação precisa ler e qual requisito o motiva.

Os comandos rodam a partir da raiz do repositório.

## 1. Declare a variável no schema

Em `server/src/infra/env/env.ts`, acrescente a chave ao `envSchema`, com o tipo, o padrão e a conversão:

```ts
NOTIFICATIONS_BATCH_SIZE: z.coerce.number().int().positive().default(50),
```

- Use `z.coerce.number()` para números e `z.enum(['true', 'false']).transform(...)` para booleanos, como as variáveis vizinhas, porque toda variável de ambiente chega como texto.
- Sem `.default(...)`, a variável é obrigatória e a aplicação não sobe sem ela.
- Uma regra que envolve mais de uma variável vai no `superRefine` do mesmo arquivo.

O tipo `Env` é derivado do schema, então `EnvService.get('NOTIFICATIONS_BATCH_SIZE')` já devolve `number`.

## 2. Atualize a factory de testes

Acrescente a chave ao objeto de `server/test/factories/make-env.ts`. A factory devolve um `Env` completo, e sem a chave o typecheck falha:

```ts
NOTIFICATIONS_BATCH_SIZE: 50,
```

## 3. Documente o valor de desenvolvimento

Em `server/.env.example`, acrescente a variável na seção correspondente, com um comentário dizendo para que serve e o requisito que a motiva:

```sh
## Quantidade de notificações enviadas por lote (RN-nnnn)
NOTIFICATIONS_BATCH_SIZE="50"
```

## 4. Repasse a variável ao container

Em `server/docker-compose.yml`, acrescente a variável ao `environment` do serviço `workspace`, com o mesmo padrão:

```yaml
NOTIFICATIONS_BATCH_SIZE: ${NOTIFICATIONS_BATCH_SIZE:-50}
```

Faça o mesmo no serviço `migrate` só se as migrations precisarem dela.

## 5. Leia o valor

Leia por `EnvService.get('NOTIFICATIONS_BATCH_SIZE')`, nunca por `process.env`. Se quem precisa do valor é um caso de uso, a fábrica do provider lê o `EnvService` e passa o número ao construtor. Ver [Módulos e injeção de dependência](../explanation/modules-and-di.md#caso-de-uso-por-usefactory).

## 6. Confira

```sh
./spur -C server typecheck
./spur -C server test
```

Se a variável for obrigatória e o CI precisar subir a aplicação (hoje ele só roda os testes unitários), acrescente-a também ao `.github/workflows/server-tests.yml`.

Por último, acrescente a linha na tabela de [Variáveis de ambiente](../reference/environment-variables.md).
