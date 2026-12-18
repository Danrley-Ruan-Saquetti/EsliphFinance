# Usuários

> **Cobre** `server/src/domain/user`, `server/src/infra/cryptography` · **Requisitos** RF-0001 · RF-0002 · RNF-0005–RNF-0007 · RN-0001–RN-0008 · RN-0012–RN-0014 · RN-0129 · RN-0130 · RN-0177 · RN-0178

O _Usuário_ é o dono de todo registro do sistema (RN-0010). Este contexto guarda quem ele é e como ele prova isso: nome, e-mail, hash da senha, fuso horário e a preferência de criação de _Transações_.

## Cadastro

`POST /users` é público (`@Public()`), porque quem se cadastra ainda não tem credencial. O `RegisterUserUseCase` faz três checagens, nesta ordem:

1. A senha tem pelo menos 8 caracteres (RN-0003). O value object `Password` lança `InvariantError` abaixo disso. O schema HTTP faz a mesma checagem antes, para a resposta sair como `VALIDATION_FAILED` com o campo apontado.
2. Nenhum usuário tem o mesmo e-mail (RN-0002), nem um usuário excluído (RN-0014). A comparação ignora maiúsculas (RN-0177): `User.normalizeEmail` tira os espaços das pontas e passa o e-mail para minúsculas, e o e-mail é guardado assim. A busca por e-mail não filtra excluídos. A coluna `email` tem restrição `UNIQUE` no banco. Ela impede o duplicado quando dois cadastros com o mesmo e-mail chegam juntos, mas nesse caso o segundo responde 500, e não 409.
3. O fuso horário é um identificador IANA válido (RN-0001). Sem fuso, o usuário nasce com `America/Sao_Paulo`.

O e-mail repetido responde `409 EMAIL_ALREADY_IN_USE`. O cadastro revela, então, que o e-mail existe. O ADR-0007 trata de autenticação e de propriedade de registro, e não cobre o cadastro: esconder o e-mail repetido exigiria confirmação por e-mail, que o sistema ainda não envia (DA-0001).

## Senha

A senha nunca é guardada nem devolvida (RNF-0006). O caso de uso recebe a senha em claro, valida, e entrega à porta `Hasher` o que vai para o banco. A implementação é o `BcryptHasher`, com 10 rodadas. O `UserPresenter` não expõe nem a senha nem o hash.

## Login

`POST /sessions` é público e recebe e-mail e senha (RN-0004). O `AuthenticateUserUseCase` responde o mesmo `401 INVALID_CREDENTIALS` para e-mail inexistente, senha errada e usuário excluído (RN-0013, ADR-0007).

Com as credenciais certas, ele emite o par de tokens:

| Token | Forma | Prazo | O que o banco guarda |
| ----- | ----- | ----- | -------------------- |
| Acesso | JWT HS256 assinado com `JWT_SECRET`, `sub` = id do usuário (RNF-0005) | `ACCESS_TOKEN_EXPIRES_IN_SECONDS` (RN-0005) | Nada |
| Renovação | 32 bytes aleatórios em `base64url` (ADR-0008) | `REFRESH_TOKEN_EXPIRES_IN_SECONDS`, sempre maior (RN-0006) | Uma linha em `refresh_tokens` com o SHA-256 do token |

O `TokenPairIssuer` emite o par no login e na renovação. Os dois prazos partem do mesmo instante, lido da porta `Clock`. Por isso o `iat` e o `exp` do JWT saem do relógio do domínio, e não do relógio da biblioteca: um teste com `FakeClock` confere os dois vencimentos.

Cada login cria uma linha em `refresh_tokens`. Cada linha é uma sessão, e o logout de uma sessão não mexe nas outras (RN-0008).

Com `ENFORCE_HTTPS` ligado, o login chamado em HTTP é redirecionado pelo `HttpsRedirectMiddleware` antes de chegar ao controller, e nenhum token sai (RNF-0007).

## Renovação e logout

`POST /sessions/refresh` é público e recebe o token de renovação. O `RefreshSessionUseCase` apaga a linha do token e devolve um par novo, sem pedir credencial (RN-0006). O token usado não renova de novo (RN-0007).

A porta `RefreshTokensRepository.consume` apaga e devolve a linha numa operação só (`DELETE ... RETURNING`). Duas renovações simultâneas com o mesmo token não recebem as duas um par novo: só a primeira encontra a linha.

Token desconhecido, já usado, vencido ou de usuário excluído responde o mesmo `401 INVALID_REFRESH_TOKEN` (ADR-0007, RN-0013).

`POST /sessions/logout` exige o token de acesso e recebe o token de renovação da sessão. O `EndSessionUseCase` apaga só essa linha, e as outras sessões do usuário continuam (RN-0008). Token de outro usuário responde o mesmo 401 e não é tocado (RN-0011).

O token vencido não é apagado do banco quando ninguém o usa. A limpeza das linhas vencidas ainda não existe.

## Perfil

`GET /me` devolve o perfil do usuário do token: nome, e-mail, fuso horário e preferência, sem a senha nem o hash. `PATCH /me` altera o nome, o fuso horário e a preferência. Campo ausente no corpo fica como está. O identificador vem sempre do token, então não existe rota para ler ou alterar o perfil de outro usuário (RN-0011). Usuário excluído responde `404`.

O fuso horário decide o "hoje" das regras (RN-0129): `Clock.today(user.timeZone)`. Trocar o fuso muda a data atual a partir da requisição seguinte.

A preferência `createPastTransactionsAsPlanned` nasce desligada. Ligada, as _Transações_ com data igual ou anterior à atual nascem "Prevista" (RN-0130). Desligada, vale a RN-0049. O `CreateTransactionUseCase` lê a preferência ao decidir a situação inicial. Ver [Transações](transaction.md#situação-inicial).

O e-mail não é alterável (RN-0178): o `PATCH /me` não aceita o campo `email`, e o schema descarta o que chegar.

## Exclusão

A exclusão é lógica (RN-0012): `deletedAt` preenchido marca o usuário excluído, e `isDeleted()` responde por ele. O caso de uso de exclusão ainda não existe.

O e-mail não muda depois do cadastro (RN-0178).
