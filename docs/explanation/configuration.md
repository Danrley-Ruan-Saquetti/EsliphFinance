# Configuração

> **Cobre** `server/src/infra/env` · **Requisitos** RNF-0003 · RNF-0007

Toda a configuração vem de variáveis de ambiente, validadas uma vez no bootstrap e lidas por um único serviço tipado. Esta página explica por que é assim. A lista de variáveis e as regras de validação estão em [Variáveis de ambiente](../reference/environment-variables.md).

## Falhar no start, não na requisição

`validateEnv` roda antes de o Nest montar qualquer módulo. Variável ausente ou inválida derruba o processo com a lista completa de problemas, e não há aviso nem valor de emergência. Um processo que sobe com configuração errada parece saudável até a primeira requisição que usa o valor. Nesse momento o erro aparece longe da causa, e às vezes em produção.

O schema **transforma** além de validar. `ENFORCE_HTTPS` chega como `boolean`, `CORS_ORIGINS` como `string[]`, os números como `number`. Quem lê nunca converte, então a conversão não se espalha nem diverge pelo código.

A mensagem de falha é em inglês, a exceção consciente à regra de que tudo que chega a uma pessoa é em português. É diagnóstico de quem opera a aplicação e sai no log antes de existir qualquer usuário.

## Produção é mais estrita

Duas regras só valem com `NODE_ENV=production`: HTTPS não pode ser desligado, e `CORS_ORIGINS` não pode ser `*`. Em desenvolvimento, as duas atrapalhariam sem proteger nada.

Para a primeira funcionar, `ENFORCE_HTTPS` precisa distinguir "não declarado" de "declarado como `false`". Por isso o schema o deixa sem valor e só no fim o resolve para `NODE_ENV === 'production'`. Não declarar em produção liga o HTTPS. Declarar `false` em produção derruba o processo.

## Uma forma de ler

`EnvService.get('CHAVE')` é o único acesso. O retorno é tipado pela chave, então errar o nome ou o tipo não compila. `process.env` espalhado pelo código passaria por fora da validação e da tipagem.

A exceção é `drizzle.config.ts`, que lê `process.env` porque o Drizzle Kit roda fora do Nest. Ver [Persistência](persistence.md).

O caso de uso nunca recebe o `EnvService`: recebe o valor já resolvido, na fábrica do provider (ver [Módulos e injeção de dependência](modules-and-di.md)). Assim a camada de aplicação continua sem conhecer a infraestrutura de configuração.

## Segredos

Nenhum segredo é versionado. `.env` está no `.gitignore`, e só o `.env.example` vai para o repositório, com valores de desenvolvimento. Em produção, os valores vêm do ambiente do processo. Não há integração com cofre de segredos.
