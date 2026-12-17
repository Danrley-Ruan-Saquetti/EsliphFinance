# Suba a API e faça a primeira requisição

Neste tutorial você vai subir o backend do EsliphFinance na sua máquina, rodar os testes e fazer duas requisições à API: uma que funciona e uma que dá erro. No fim, você terá visto o ambiente inteiro funcionando e o formato das respostas da API.

Não é preciso ter Node instalado: tudo roda dentro de containers Docker.

## Antes de começar

Você precisa de:

- Docker com Docker Compose (Docker Desktop no Windows e no macOS), aberto e rodando;
- um terminal POSIX (no Windows, o Git Bash: o `spur`, o executor de comandos do projeto, não roda no PowerShell);
- `git`;
- uma cópia do repositório.

## 1. Entre no diretório do servidor

```sh
cd server
```

Todos os comandos deste tutorial rodam a partir daqui.

## 2. Instale as dependências

```sh
../spur deps
```

Na primeira vez, o Docker baixa as imagens do Node e do PostgreSQL, e isso leva alguns minutos. O comando termina com o resumo do npm (`added … packages`), e agora existe uma pasta `node_modules/` dentro de `server/`.

## 3. Rode os testes

```sh
../spur test
```

O PostgreSQL sobe sozinho antes dos testes. A saída termina com o resumo e uma tabela de cobertura:

```
 Test Files  19 passed (19)
      Tests  116 passed (116)
```

Os números crescem conforme o projeto ganha código. O que importa é que nenhum teste aparece como `failed`.

## 4. Abra um terminal dentro do container

```sh
../spur cli
```

O prompt muda para algo como `root@3f2a9c1b7e04:/workspace#`. Você está dentro do container `workspace`, onde o Node está instalado. Nos próximos passos, os comandos `npm` e `curl` rodam aqui dentro, e não na sua máquina.

## 5. Suba a API

```sh
npm run start &
```

O `&` deixa a API rodando em segundo plano, liberando o terminal. A compilação pode levar até três minutos. Quando terminar, aparece:

```
[Nest] LOG [RouterExplorer] Mapped {/status, GET} route
[Nest] LOG [DrizzleService] Database connection established
[Nest] LOG [NestApplication] Nest application successfully started
```

Se a última linha ainda não apareceu, espere mais um pouco antes do próximo passo.

## 6. Faça a primeira requisição

```sh
curl -i localhost:3000/status
```

A resposta é:

```
HTTP/1.1 200 OK
Access-Control-Allow-Origin: *
Content-Security-Policy: default-src 'none';base-uri 'self';...
X-Frame-Options: DENY
x-request-id: f343c07e-ce95-4004-8cec-2af13950ef8b
Content-Type: application/json; charset=utf-8

{"status":true}
```

O corpo `{"status":true}` diz que a API está no ar. Repare nos headers: os de segurança e o `x-request-id` vêm em toda resposta.

## 7. Provoque um erro

```sh
curl -i localhost:3000/nao-existe
```

A resposta é:

```
HTTP/1.1 404 Not Found

{"statusCode":404,"code":"NOT_FOUND","message":"Cannot GET /nao-existe","path":"/nao-existe","timestamp":"2026-12-01T19:45:08.189Z","requestId":"0290b308-3486-4f76-95de-f8b21a34ce3e"}
```

Toda resposta de erro da API tem esse mesmo formato. O campo `requestId` é o mesmo valor do header `x-request-id`, e é ele que liga uma resposta ao log do servidor.

## 8. Desligue tudo

Saia do container:

```sh
exit
```

A API para junto com o container. De volta à sua máquina, derrube o banco:

```sh
../spur down
```

Os dados do banco são preservados para a próxima vez.

## O que você fez

Você instalou as dependências e rodou os testes sem instalar nada além do Docker. Depois subiu a API dentro do container e viu uma resposta de sucesso e uma de erro.

## Próximos passos

- Por que a API é organizada assim: [Como a API é organizada](../explanation/architecture.md).
- O formato completo dos erros: [Erros da API](../reference/api-errors.md).
- Todos os comandos disponíveis: `../spur`, dentro de `server/`.
- Escrever o primeiro caso de uso: [Como adicionar um caso de uso](../how-to/add-use-case.md).
