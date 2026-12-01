# Persistência

> **Cobre** `server/src/infra/database`, `server/drizzle.config.ts` · **Requisitos** RNF-0003 · RNF-0004

Como o banco é acessado e como uma entidade atravessa a fronteira do armazenamento. Hoje só a parte de conexão está construída: não há tabela, migration, mapper nem repositório, porque ainda não existe contexto de domínio. O resto desta página explica a forma decidida para eles, que é a que o primeiro contexto vai seguir.

## Um dono só para a conexão

`DrizzleService` é o único lugar que cria o `Pool` do `pg` e chama `drizzle()`. Repositório nenhum abre conexão: todos recebem o serviço e usam `drizzleService.db`. Com um dono só, o tamanho do pool (`DATABASE_POOL_MAX`), o SSL e o ciclo de vida (abrir no start, fechar no shutdown) são decididos em um lugar.

Com `DATABASE_SSL=true`, a conexão exige certificado válido (`rejectUnauthorized: true`). É o modo esperado de uma instância gerenciada em nuvem (RNF-0003). Aceitar qualquer certificado deixaria a conexão cifrada, mas sem garantia de com quem.

O `db` é tipado com o schema inteiro, então as consultas conhecem as colunas em tempo de compilação.

## O schema é a fonte das migrations

A tabela é declarada em TypeScript, em `src/infra/database/drizzle/schemas/`, e o Drizzle Kit gera o SQL a partir dela (ADR-0009). Não se escreve DDL à mão nem se edita uma migration já aplicada. O Drizzle Kit guarda em `migrations/meta/` um snapshot por versão, e mexer no passado desalinha o SQL dos snapshots: a próxima migration gerada parte de um estado que o banco não tem. O corretivo de uma migration errada é uma migration nova.

Três detalhes que custam caro descobrir:

- **Os arquivos de schema importam uns aos outros por caminho relativo** (`./users`), não por alias. O Drizzle Kit lê esses arquivos fora do build do Nest e não resolve os aliases do `tsconfig`. Um alias ali quebra a geração de migration sem quebrar a aplicação, então o erro só aparece na hora de gerar.
- **`schemas/index.ts` tem função em runtime.** É o arquivo que o `drizzle.config.ts` aponta, o que tipa o `db` e o que o helper de teste `cleanDatabase` percorre para truncar as tabelas. Uma tabela fora dele não gera migration e não é limpa entre os testes e2e. Uma tabela dentro dele é limpa sozinha, sem nenhum spec listá-la.
- **`drizzle.config.ts` lê `process.env` direto**, com `dotenv/config`. É a única exceção à regra de que toda variável passa pelo `EnvService`, e pela mesma razão do primeiro item: o Drizzle Kit roda fora do processo do Nest.

Toda coluna monetária usa o helper `moneyAmount(name)`, um `bigint` em modo `number`. Ver [Dinheiro em centavos](money.md).

## Mapper: a entidade não conhece a tabela

Cada agregado vai ter um mapper com dois métodos estáticos e nenhum estado: `toDomain(registro)` e `toPersistence(entidade)`. Os tipos dos dois lados saem da própria tabela (`$inferSelect`, `$inferInsert`). Mudar uma coluna quebra o mapper na compilação, que é onde se quer descobrir.

O mapper existe para que nem a entidade conheça a tabela nem o repositório monte entidade à mão. Ele também absorve a diferença entre os dois mundos: o domínio usa `undefined` para ausência, a coluna usa `NULL`.

## Duas implementações de cada repositório

Cada porta de repositório vai ter duas implementações: a Drizzle, ligada à porta no `DatabaseModule`, e a in-memory, usada nos testes unitários e registrada em módulo nenhum (ADR-0010).

A in-memory não é um detalhe do teste. Ela é o segundo implementador da porta, e é o que prova que a porta é um contrato e não uma descrição da classe Drizzle. Esse papel tem uma consequência: ordenação e filtros fazem parte do contrato e precisam se comportar igual nas duas. Uma listagem ordenada por nome no SQL e sem ordem no in-memory passa no unitário e falha no e2e.

As duas estendem a classe abstrata (`extends`, não `implements`), e assim o compilador cobra a assinatura completa nas duas.

## O que ainda não existe

| Ausente | Consequência |
| ------- | ------------ |
| Tabelas, migrations, mappers, repositórios | O barril `schemas/index.ts` só exporta `moneyAmount` |
| Transação atravessando repositórios | Operação que escreve em duas tabelas não é atômica; RNF-0008 ainda não tem mecanismo |
| Paginação nas portas de listagem | — |
| Exclusão lógica padronizada | Cada contexto vai seguir a RN de exclusão que o rege |
