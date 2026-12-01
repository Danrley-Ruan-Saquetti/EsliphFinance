# Como rodar um stack isolado por worktree

Este guia dá a uma segunda cópia de trabalho (um `git worktree`) containers, banco e rede próprios, para que ela não compartilhe dados com a cópia principal.

Sem isso, as duas cópias usam o mesmo PostgreSQL. Como cada spec e2e trunca as tabelas, uma suíte rodando numa cópia apaga os dados da suíte que roda na outra.

## 1. Crie o `.env` do worktree

Em `server/.env` **do worktree**, a partir do `.env.example`, defina:

```sh
STACK_SUFFIX="-liph-46"
POSTGRES_PORT="5441"
```

- `STACK_SUFFIX` muda o nome do projeto no Compose para `esliph-finance-liph-46`, e com ele o nome dos containers, do volume (`esliph-finance-liph-46_postgres-data`) e da rede.
- `POSTGRES_PORT` precisa ser diferente em cada stack que estiver de pé ao mesmo tempo, porque é a porta publicada no host.

## 2. Use os alvos normalmente

```sh
make -C server db-migrate
make -C server test-e2e
```

O banco do worktree começa vazio: aplique as migrations antes do primeiro e2e.

## Drizzle Studio em duas cópias

O Studio publica uma porta fixa. Para abri-lo em duas cópias ao mesmo tempo, passe uma porta diferente:

```sh
make -C server db-studio STUDIO_PORT=4984
```

## Ao remover o worktree

`make -C server clean`, rodado dentro do worktree, derruba os containers dele e apaga o volume dele. O stack da cópia principal não é afetado, porque tem outro nome de projeto.
