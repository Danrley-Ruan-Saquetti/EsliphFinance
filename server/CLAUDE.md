# EsliphFinance — Server

API do EsliphFinance (NestJS + PostgreSQL). Este arquivo cobre só o backend; o contexto geral do repositório (domínio, requisitos, convenções de idioma e commits) está no `CLAUDE.md` da raiz.

> Estado atual: a fundação está implementada (`core/`, pipeline HTTP, configuração, conexão com o banco). Os contextos de domínio são o de usuários (cadastro e login), o de contas (_Grupo de Contas_, _Conta_ e _Cartão de Débito_), o de categorias, o de tags, o de transações, o de faturas (período, atribuição do lançamento, pagamento e consulta), o de metas, o de orçamentos e o do painel (saldo consolidado, receitas e despesas do mês, evolução mensal, gastos por categoria e projeção de fluxo de caixa). Toda rota sem `@Public()` passa pelo `JwtAuthGuard`. O resumo do que existe e do que falta está em [`../docs/explanation/architecture.md`](../docs/explanation/architecture.md#o-que-está-construído-hoje).

## Execução

**Nunca rodar `npm`, `node` ou `npx` na máquina host.** Tudo executa dentro do container `workspace`, por um alvo do `Spurfile`: `./spur -C server <alvo>` a partir da raiz, e `./spur -C server` lista todos. A execução é da skill `stack-runner`, que conhece o que cada alvo exige, o que é destrutivo e as armadilhas. **Use-a sempre que for rodar qualquer coisa da stack.**

Comando novo vira alvo no `Spurfile` (com a descrição `##` na linha do nome), nunca um comando cru na conversa.

## Onde está cada coisa

A documentação segue o Diátaxis; o mapa completo está em [`../docs/README.md`](../docs/README.md). Leia a página do assunto **antes** de varrer `src/`, e atualize-a no mesmo passo do código.

| Para | Leia |
| ---- | ---- |
| Onde cada arquivo fica e onde entra um contexto novo | [`reference/project-structure.md`](../docs/reference/project-structure.md) |
| Nomes, aliases, idioma das mensagens, layout dos testes, cobertura | [`reference/conventions.md`](../docs/reference/conventions.md) |
| Rotas, middlewares, headers, pipe de validação, decorators de auth | [`reference/http-pipeline.md`](../docs/reference/http-pipeline.md) |
| Corpo de erro, mapa `code` → status, classes de erro | [`reference/api-errors.md`](../docs/reference/api-errors.md) |
| Contratos de `Entity`, `ValueObject`, `Either`, `Money`, `LocalDate`, `TimeZone`, `Clock` | [`reference/core.md`](../docs/reference/core.md) |
| Variáveis de ambiente | [`reference/environment-variables.md`](../docs/reference/environment-variables.md) |
| Passo a passo: caso de uso, schema, variável, testes, worktree | [`how-to/`](../docs/how-to/) |
| Por que é assim: camadas, DI, persistência, segurança, dinheiro | [`explanation/`](../docs/explanation/) |

## Regras que valem em toda tarefa

- **O domínio não importa framework.** Nada de `@nestjs/*`, `drizzle-orm`, `zod` ou tipos de `express` em `src/core` ou `src/domain` (ADR-0001). Caso de uso não leva `@Injectable()`: entra no `HttpModule` por `useFactory` + `inject`.
- **Erro de negócio é `left`, não exceção** (ADR-0002). Exceção fica para invariante violada (`InvariantError`) e falha inesperada.
- **Erro vira resposta em um lugar só.** O controller lança o erro do `Either`, e o `AllExceptionsFilter` responde. Nada de montar status no controller (ADR-0004).
- **O dono do registro vem do token, nunca do cliente.** Use `{ ...body, ownerId: currentUser.id }`, nessa ordem. Registro alheio responde **404**, nunca 403 (RN-0010, RN-0011, ADR-0007).
- **Dinheiro é `Money`**, inteiro em centavos, e coluna `moneyAmount` (RNF-0004, ADR-0003).
- **Schema Drizzle é a fonte das migrations.** Nada de DDL manual nem de edição de migration aplicada (ADR-0009).
- **Mensagem que chega ao usuário é em português**, com a frase inteira no ponto do lançamento; `code`, logs e validação de ambiente são em inglês.
- **Exclusão:** confira a RN antes de implementar um delete; a maioria é lógica ou bloqueada por vínculo.

## Testes

Padrão de escrita, edge cases do domínio e checklist dos specs são da skill `spec-writer`. Onde cada teste fica e o que a cobertura exige está em [`reference/conventions.md`](../docs/reference/conventions.md#testes); como rodar, em [`how-to/run-tests.md`](../docs/how-to/run-tests.md). Caso de uso novo entra com teste que cita a RN, e todo caso de uso que lê ou altera registro tem o teste de acesso cruzado entre dois usuários (RN-0010, RN-0011).

O CI (`.github/workflows/server-tests.yml`) roda só os unitários, sem Docker. Ao levar um alvo para o CI, acrescente o script npm equivalente e o passo no workflow, e, se ele precisar de banco, o Postgres como _service container_.
