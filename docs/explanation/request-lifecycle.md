# Ciclo de vida da requisição

> **Cobre** `server/src/infra/http` · **Requisitos** RNF-0007

Uma requisição passa por cinco responsáveis. O transporte é dos middlewares, a identidade é do guard, a forma da entrada é do pipe, a regra é do caso de uso e o erro é do filtro. Cada um faz uma coisa só, e por isso a ordem e as fronteiras entre eles importam. Os valores exatos (headers, códigos, status) estão em [Pipeline HTTP](../reference/http-pipeline.md) e [Erros da API](../reference/api-errors.md).

## O caminho de sucesso

| Etapa | Quem | O que decide |
| ----- | ---- | ------------ |
| 1 | Middlewares | Transporte: origem, headers de segurança, identificador da requisição, HTTPS |
| 2 | Guard | Quem está pedindo: libera a rota `@Public()` ou valida o token de acesso |
| 3 | Pipe | Se a entrada tem a forma certa, e a converte para o tipo que o controller espera |
| 4 | Controller | Nada de regra: traduz HTTP para o caso de uso e de volta |
| 5 | Caso de uso | A regra de negócio; devolve `Either` |
| 6 | Presenter | Entidade → JSON |

`POST /users` segue as seis etapas. O guard roda antes do pipe, então uma rota protegida recusa a requisição sem token antes de olhar o corpo.

O controller é fino de propósito e tem uma forma fixa: executa o caso de uso e, se o resultado for `left`, **lança o erro** em vez de montar a resposta.

```ts
const result = await this.createAccount.execute({ ...body, ownerId: currentUser.id })

if (result.isLeft()) {
  throw result.value
}

return { account: AccountPresenter.toHTTP(result.value.account) }
```

Lançar parece contradizer o ADR-0002 ("erro de negócio é retorno, não exceção"), mas a regra vale para dentro da aplicação. Lá, o retorno obriga o chamador a tratar o caso. No controller, o tratamento já aconteceu (o `if`), e falta só traduzir para HTTP. Essa tradução mora em um lugar só, o filtro global (ADR-0004). Se cada controller montasse o próprio status, o mesmo `code` acabaria com status diferentes em rotas diferentes.

## A ordem dos middlewares

A ordem é comportamento, não estilo. Cada posição responde a uma pergunta:

1. **CORS primeiro**, porque o navegador manda o preflight `OPTIONS` antes da requisição real. Se qualquer coisa antes dele rejeitasse o preflight, o cliente veria um erro de CORS no lugar do erro verdadeiro.
2. **Headers de segurança em segundo**, para valerem em toda resposta que vem depois, inclusive no redirecionamento e nos erros.
3. **`x-request-id` em terceiro**, porque o redirecionamento e o filtro de erro precisam do identificador já gravado.
4. **Redirecionamento HTTPS por último**, porque é o único que interrompe a requisição. Tudo que precisa valer na resposta dele já rodou.

O redirecionamento usa **308**, não 301 nem 302, porque o 308 obriga o cliente a repetir o mesmo método com o mesmo corpo. Um `POST` redirecionado continua `POST`. A decisão de "é seguro?" vem do header `x-forwarded-proto` porque o TLS termina no proxy à frente da API, e o Node só vê HTTP. Isso exige que o proxy **sobrescreva** esse header: se ele repassar o valor do cliente, qualquer um forja `https`.

O CORS roda sem credenciais (`credentials: false`) porque a autenticação prevista é por token no header `Authorization` (RNF-0005), não por cookie.

## Validação na borda, por parâmetro

O `ZodValidationPipe` recebe o schema no construtor e é aplicado **no parâmetro**, não globalmente (ADR-0005). Assim cada rota declara exatamente o que aceita em corpo, query e params, e o schema mora ao lado do controller que o usa. O tipo do parâmetro sai do próprio schema (`z.infer`), então validação e tipo não divergem.

O pipe **transforma**, não só valida. `moneySchema` devolve um `Money`, não um número, e o controller recebe o Value Object pronto.

Validar na borda não substitui a invariante do domínio. O schema recusa o que está malformado (um texto onde se esperava número), e a entidade recusa o que é inválido como negócio (um dia de fechamento 32). Os dois existem porque a entidade não pode confiar que toda entrada passou por HTTP.

## O caminho de erro

Toda exceção, de qualquer camada, chega ao `AllExceptionsFilter`, que é o único que escreve uma resposta de erro (ADR-0004). O cliente recebe sempre o mesmo corpo e decide pelo `code`, que é estável e em inglês. Nunca decide pela `message`, que é texto de tela em português e pode mudar.

Erros 5xx não devolvem a mensagem original nem o stack: o cliente vê `Erro interno do servidor` e o detalhe vai para o log, com o `requestId` que liga os dois. Erros 4xx não são logados, porque são o sistema funcionando. A consequência é que uma requisição bem-sucedida não deixa rastro nenhum, e essa dívida está registrada em TDR-0003.

O `requestId` do corpo de erro vem do header que o terceiro middleware gravou. Se a exceção acontecer antes dele (dentro do CORS ou dos headers de segurança), a resposta sai sem o header `x-request-id`, e o corpo leva o valor que o cliente enviou, sem tratamento, ou um UUID novo.
