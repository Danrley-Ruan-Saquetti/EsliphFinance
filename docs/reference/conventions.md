# Convenções de código

> **Cobre** `server/`

## Idioma

| O quê | Idioma |
| ----- | ------ |
| Código, identificadores, nomes de arquivo, `code` de erro | inglês |
| `message` e `details[].message` das respostas da API, mensagens de `InvariantError` e de validação | português |
| Logs e mensagens da validação das variáveis de ambiente | inglês |
| Descrição dos testes (`it('deve …')`) | português |
| Comentários, documentação, mensagens de commit | português |

Erros com mensagem recebem a frase inteira no ponto em que são lançados (`new ResourceNotFoundError('Conta não encontrada')`), nunca um nome de recurso interpolado.

## Nomes de arquivo e de artefato

| Regra | Exemplo |
| ----- | ------- |
| Arquivos em kebab-case, com o papel no sufixo quando há um | `create-account.ts`, `accounts-repository.ts`, `account.controller.ts`, `account-presenter.ts`, `zod-validation-pipe.ts`, `http.module.ts` |
| Um artefato por arquivo; o nome do arquivo é o nome do artefato | `CreateAccountUseCase` em `create-account.ts` |
| Caso de uso: ação no infinitivo, classe com sufixo `UseCase` | `create-account.ts` → `CreateAccountUseCase` |
| Porta de repositório: plural do agregado | `AccountsRepository` |
| Controller: um por entidade, no singular, com um método por rota nomeado pela ação | `account.controller.ts` → `AccountController`, com `create`, `list`, `get`, `update` e `delete` |
| Implementação de porta: prefixo da tecnologia | `DrizzleAccountsRepository`, `InMemoryAccountsRepository`, `BcryptHasher` |
| Contexto de domínio: singular | `src/domain/account` |
| Teste unitário | `<arquivo>.spec.ts` |
| Teste e2e | `<arquivo>.e2e-spec.ts` |
| Factory de teste | `test/factories/make-<entidade>.ts`, assinatura `(override = {}, id?)` |
| Fake de porta que não é repositório | `test/fakes/fake-<porta>.ts`, classe `Fake<Porta>` (`FakeClock`) |

## Imports

| Alias | Aponta para |
| ----- | ----------- |
| `@*` | `src/*` (`@core/either`, `@infra/http/http.module`, `@app.module`) |
| `@tests/*` | `test/*` |

- Import relativo só entre arquivos da mesma pasta.
- Exceção: os arquivos de `src/infra/database/drizzle/schemas/` importam uns aos outros por caminho relativo (`./users`), nunca por alias.
- Testes importam sempre por alias.
- Grupos de import separados por linha em branco: dependências externas, depois o projeto.

## Formatação

Prettier (`server/.prettierrc`) e ESLint com `typescript-eslint` (`server/eslint.config.mjs`). `./spur -C server format` e `./spur -C server lint` aplicam os dois.

| Opção do Prettier | Valor |
| ----------------- | ----- |
| `semi` | `false` |
| `singleQuote` | `true` |
| `printWidth` | `160` |
| `tabWidth` | `2` |
| `arrowParens` | `avoid` |
| `bracketSameLine` | `true` |

## Testes

| Tipo | Local | Configuração | Coleta |
| ---- | ----- | ------------ | ------ |
| Unitário | `test/units/`, no mesmo caminho do arquivo em `src/` | `vitest.config.js` | `test/units/**/*.spec.ts` |
| E2E | `test/e2e/`, no mesmo caminho do arquivo em `src/` (normalmente o controller) | `vitest.config.e2e.js` | `test/e2e/**/*.e2e-spec.ts` |

- Nenhum `*.spec.ts` dentro de `src/`; um arquivo fora dos dois padrões acima não é executado.
- Unitários usam repositórios in-memory, sem NestJS e sem banco.
- E2E sobem a aplicação Nest e usam o PostgreSQL do Compose; os arquivos rodam em série (`fileParallelism: false`).
- `cleanDatabase(app)` (`@tests/database/clean-database`) trunca todas as tabelas exportadas por `src/infra/database/drizzle/schemas/index.ts`, com `RESTART IDENTITY CASCADE`.
- O teste que prova uma regra cita o ID dela (`RN-nnnn`) no nome.
- Caso de uso que lê ou altera registro tem teste de acesso cruzado entre dois usuários, citando RN-0010 e RN-0011.

### Cobertura

Habilitada por padrão nos unitários; relatório em `server/coverage/`.

| Item | Valor |
| ---- | ----- |
| Mínimo (linhas, funções, branches, statements) | 85% — abaixo disso `./spur -C server test` falha |
| Fora da conta | `src/main.ts`, `src/**/*.module.ts`, `drizzle.service.ts`, `drizzle/repositories/**`, `drizzle/schemas/**`, `database/in-memory/**` |
