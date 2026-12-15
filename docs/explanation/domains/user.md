# Usuários

> **Cobre** `server/src/domain/user`, `server/src/infra/cryptography` · **Requisitos** RF-0001 · RNF-0006 · RN-0001–RN-0003 · RN-0012 · RN-0014 · RN-0177 · RN-0178

O _Usuário_ é o dono de todo registro do sistema (RN-0010). Este contexto guarda quem ele é e como ele prova isso: nome, e-mail, hash da senha e fuso horário.

## Cadastro

`POST /users` é público (`@Public()`), porque quem se cadastra ainda não tem credencial. O `RegisterUserUseCase` faz três checagens, nesta ordem:

1. A senha tem pelo menos 8 caracteres (RN-0003). O value object `Password` lança `InvariantError` abaixo disso. O schema HTTP faz a mesma checagem antes, para a resposta sair como `VALIDATION_FAILED` com o campo apontado.
2. Nenhum usuário tem o mesmo e-mail (RN-0002), nem um usuário excluído (RN-0014). A comparação ignora maiúsculas (RN-0177): `User.normalizeEmail` tira os espaços das pontas e passa o e-mail para minúsculas, e o e-mail é guardado assim. A busca por e-mail não filtra excluídos. A coluna `email` tem restrição `UNIQUE` no banco. Ela impede o duplicado quando dois cadastros com o mesmo e-mail chegam juntos, mas nesse caso o segundo responde 500, e não 409.
3. O fuso horário é um identificador IANA válido (RN-0001). Sem fuso, o usuário nasce com `America/Sao_Paulo`.

O e-mail repetido responde `409 EMAIL_ALREADY_IN_USE`. O cadastro revela, então, que o e-mail existe. O ADR-0007 trata de autenticação e de propriedade de registro, e não cobre o cadastro: esconder o e-mail repetido exigiria confirmação por e-mail, que o sistema ainda não envia (DA-0001).

## Senha

A senha nunca é guardada nem devolvida (RNF-0006). O caso de uso recebe a senha em claro, valida, e entrega à porta `Hasher` o que vai para o banco. A implementação é o `BcryptHasher`, com 10 rodadas. O `UserPresenter` não expõe nem a senha nem o hash.

## Exclusão

A exclusão é lógica (RN-0012): `deletedAt` preenchido marca o usuário excluído, e `isDeleted()` responde por ele. O caso de uso de exclusão ainda não existe.

O e-mail não muda depois do cadastro (RN-0178).
