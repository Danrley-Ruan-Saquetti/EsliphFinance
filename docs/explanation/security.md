# Segurança

> **Cobre** `server/src/infra/auth`, `server/src/infra/http/middlewares`, `server/src/core/risky-action.ts` · **Requisitos** RNF-0005 · RNF-0006 · RNF-0007 · RN-0004–RN-0011 · RN-0114 · RN-0152

Três perguntas definem a segurança da API: o canal é seguro, quem está pedindo e o que essa pessoa pode alcançar. Nesta versão só a primeira tem resposta completa no código. As outras duas têm a decisão tomada (nos requisitos e nos ADRs) e só pedaços construídos. Esta página separa o que já existe do que é a forma decidida.

## O canal: HTTPS e headers

O TLS termina no proxy à frente da API, e o processo Node atende em HTTP dentro da rede privada. A API não pode, então, olhar para o próprio socket para saber se o cliente usou HTTPS. Ela confia no header `x-forwarded-proto` que o proxy escreve. Com `ENFORCE_HTTPS` ligado, o que chega em HTTP é redirecionado com 308, e o HSTS diz ao navegador para nunca mais tentar HTTP naquele domínio (RNF-0007).

O HSTS só é enviado com `ENFORCE_HTTPS` ligado. Em desenvolvimento, em HTTP, ele não teria efeito e ainda travaria o domínio local no navegador.

Os headers de segurança partem de uma política fechada (`default-src 'none'`, sem frames) porque a API só responde JSON e não serve página nenhuma para o navegador interpretar. Por que cada middleware roda na posição em que roda está em [Ciclo de vida da requisição](request-lifecycle.md).

## Quem está pedindo: rota protegida por padrão

A decisão (ADR-0006) é inverter o padrão do Nest: **toda rota nasce autenticada**, e abrir uma rota é um ato explícito com `@Public()`. O motivo é o custo do esquecimento. Se proteger fosse o ato explícito, esquecer um decorator expunha dados. Com a inversão, esquecer o `@Public()` só faz uma rota pública pedir credencial, e isso aparece no primeiro teste.

O `JwtAuthGuard` é registrado como `APP_GUARD` e roda em toda rota. Ele lê a marca `@Public()` e, sem ela, exige o token de acesso JWT no header `Authorization: Bearer` (RNF-0005). Qualquer falha (header ausente, esquema errado, assinatura inválida, token vencido, `sub` que não é UUID) responde o mesmo 401, sem dizer qual foi (ADR-0007). Com o token válido, o guard grava `{ id: sub }` na requisição, e o `@CurrentUser()` entrega esse valor ao controller. Hoje são públicas `GET /status`, `POST /users` e `POST /sessions`.

O vencimento é conferido pelo relógio da porta `Clock`, o mesmo que assina o token no login. Assim os dois lados concordam sobre "agora", e o teste controla o tempo com o `FakeClock`.

O guard não consulta o banco. Um token de acesso emitido antes da exclusão do usuário vale até vencer (RN-0179). O prazo curto do token (RN-0005) limita essa janela. O token de renovação não é JWT: é um segredo opaco cujo hash fica no banco, rotacionado a cada uso (ADR-0008, RN-0006–RN-0009). Senha é guardada com hash irreversível (RNF-0006).

## O que a pessoa pode alcançar: isolamento por usuário

Todo registro pertence a um usuário, e só ele o lê ou altera (RN-0010, RN-0011). É um dos princípios da [constituição](../charter/constitution.md). Nenhum caso de uso existe ainda, mas a forma de garantir isso está decidida e vale para o primeiro que nascer.

**O dono nunca vem do cliente.** Não há `ownerId` em corpo, query nem caminho; o identificador chega pelo `@CurrentUser()`. Aceitá-lo do cliente deixaria qualquer usuário autenticado escrever no acervo alheio. Duas camadas garantem isso:

1. O schema Zod não declara o campo, então o pipe descarta um `ownerId` enviado no corpo.
2. O controller monta a entrada com o spread **antes** do valor do token: `{ ...body, ownerId: currentUser.id }`. Se a primeira camada falhar, o valor do token ainda vence a chave repetida.

A ordem do spread importa porque o schema pode mudar sem que ninguém lembre da segunda camada.

**Quem confere a propriedade é o caso de uso**, não o guard nem um filtro escondido no repositório. Ele busca o registro e compara o dono antes de ler ou alterar. Assim a regra fica visível no lugar em que é testada.

**Registro de outro usuário responde 404, não 403** (ADR-0007). Responder 403 confirmaria que o registro existe. O caso de uso junta as duas condições numa guarda só:

```ts
const account = await this.accountsRepository.findById(accountId)

if (!account || !account.isOwnedBy(ownerId)) {
  return left(new ResourceNotFoundError('Conta não encontrada'))
}
```

`NotAllowedError` (403) fica para a operação que o dono não pode fazer sobre o que é dele, e nunca para propriedade.

## O que exige confirmação: ação de risco

A **ação de risco** só é executada depois da confirmação explícita do _Usuário_ (RN-0114). Quais operações são de risco, os requisitos dizem; a primeira é o [encerramento das repetições de uma _Conta_](domains/transaction.md#encerramento-das-repetições-da-conta) (RN-0113).

A marca é o tipo do caso de uso: ele estende `RiskyAction`, em `core/`, e escreve a operação em `executeConfirmed`. Quem chama só alcança o `execute`, que confere se o campo `confirmed` é exatamente `true` e, com qualquer outro valor, devolve `RiskyActionNotConfirmedError` antes de ler ou gravar qualquer coisa. Por vir antes da busca, a recusa é a mesma para o registro do _Usuário_, o alheio e o inexistente, e não revela qual é o caso (ADR-0007).

A conferência fica no caso de uso, e não num guard ou decorator da rota, porque a rota não vai ser o único caminho: o assistente vai chamar os mesmos casos de uso (RN-0150), e uma trava no HTTP não o alcançaria. O assistente também não pode executar ações de risco (RN-0152). A classe não impõe essa segunda regra, já que ele poderia enviar `confirmed: true`, mas a marca no tipo permite reconhecer a ação de risco com `instanceof RiskyAction` e deixá-la fora das ferramentas dele.

A confirmação é um campo na própria requisição, `{ "confirmed": true }`, e a ausência dele vale como não confirmado. Uma confirmação em dois passos, com um token emitido pela API, foi descartada: exigiria guardar e vencer o token para provar apenas que o cliente fez duas chamadas, e não que a pessoa leu o aviso. Mostrar o aviso e só enviar o campo depois da resposta da pessoa é responsabilidade do cliente. A escolha deve ser revista se a confirmação precisar provar o que foi mostrado, como a lista das parcelas que serão excluídas.

## O que ainda não existe

| Ausente | Consequência |
| ------- | ------------ |
| Limite de tentativas | Nada freia força bruta no login |
| Papéis além de "dono" | `NotAllowedError` existe, mas nada o produz |
| Auditoria de acesso | Não há registro de quem leu ou alterou o quê |
