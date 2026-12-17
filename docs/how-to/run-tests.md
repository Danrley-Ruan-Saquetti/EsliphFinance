# Como rodar os testes

Os comandos rodam a partir da raiz do repositório, dentro do container. Onde cada tipo de teste fica e o que cobre está em [Convenções de código](../reference/conventions.md#testes).

## Antes de abrir um PR

```sh
./spur -C server check
```

Roda, em ordem, `typecheck`, `lint`, os unitários e os e2e, e para no primeiro que falhar.

## Testes unitários

```sh
./spur -C server test
```

A cobertura roda junto. Se todos os testes passarem e a saída terminar com uma linha `ERROR: Coverage for …`, nenhum teste quebrou: a cobertura ficou abaixo de 85%. O relatório fica em `server/coverage/`.

## Um arquivo ou um caso

```sh
./spur -C server test-file test/units/core/value-objects/money.spec.ts
./spur -C server test-name "RN-0065"
```

`test-file` aceita caminhos ou padrões. `test-name` filtra pelo texto da descrição do teste. Como os testes citam a regra que provam, o ID da regra seleciona todos os testes dela. Os dois alvos só alcançam os **unitários**: apontados para um `*.e2e-spec.ts`, respondem `No test files found`.

## Em modo watch

```sh
./spur -C server test-watch
```

Roda até ser interrompido com `Ctrl+C`.

## Testes e2e

Os e2e usam o banco de verdade, com o schema aplicado:

```sh
./spur -C server db-migrate
./spur -C server test-e2e
```

Rode `db-migrate` na primeira vez e depois de cada migration nova. Sem ele, os testes quebram com tabela inexistente. Não há alvo para um e2e isolado: `test-e2e` roda todos.

Cada spec trunca as tabelas que usa. Duas suítes e2e rodando ao mesmo tempo contra o mesmo banco apagam os dados uma da outra. Para trabalhar em duas cópias do repositório ao mesmo tempo, veja [Como rodar um stack isolado por worktree](run-isolated-stack.md).

## No CI

O workflow `.github/workflows/server-tests.yml` roda só os unitários (`npm ci` e `npm test`, sem Docker), em push e pull request para `master` e `develop` que toquem em `server/`. Typecheck, lint e e2e só rodam no `./spur -C server check` local.
