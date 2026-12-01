# Variáveis de ambiente

> **Cobre** `server/src/infra/env`, `server/docker-compose.yml`, `server/.env.example` · **Requisitos** RNF-0003 · RNF-0005 · RNF-0007 · RN-0005 · RN-0006

O schema fica em `server/src/infra/env/env.ts`. A aplicação lê os valores por `EnvService.get('CHAVE')`, já convertidos para o tipo da coluna **Tipo**.

## Variáveis da aplicação

| Variável | Tipo | Padrão no schema | Padrão no Compose | Descrição |
| -------- | ---- | ---------------- | ----------------- | --------- |
| `NODE_ENV` | `'development' \| 'test' \| 'production'` | `development` | `development` | Ambiente de execução |
| `PORT` | `number` (inteiro positivo) | `3000` | `3000` | Porta HTTP da API |
| `DATABASE_URL` | `string` (URL) | obrigatória | `postgresql://postgres:postgres@database:5432/esliph_finance` | Conexão com o PostgreSQL |
| `DATABASE_SSL` | `boolean` (`"true"` \| `"false"`) | `false` | `false` | Conexão TLS com certificado verificado (RNF-0003) |
| `DATABASE_POOL_MAX` | `number` (inteiro positivo) | `10` | `10` | Tamanho máximo do pool de conexões |
| `CORS_ORIGINS` | `string[]` | `*` | `*` | Origens aceitas, separadas por vírgula; espaços e itens vazios são descartados |
| `ENFORCE_HTTPS` | `boolean` (`"true"` \| `"false"`) | `true` se `NODE_ENV=production`, senão `false` | `false` | Redirecionamento HTTP → HTTPS e header HSTS (RNF-0007) |
| `HSTS_MAX_AGE` | `number` (inteiro ≥ 0) | `31536000` | `31536000` | `max-age`, em segundos, do `Strict-Transport-Security` |
| `JWT_SECRET` | `string` (mínimo 32 caracteres) | obrigatória | `esliph-finance-development-secret-key` | Segredo de assinatura dos tokens (RNF-0005) |
| `ACCESS_TOKEN_EXPIRES_IN_SECONDS` | `number` (inteiro positivo) | `900` | `900` | Validade do token de acesso (RN-0005) |
| `REFRESH_TOKEN_EXPIRES_IN_SECONDS` | `number` (inteiro positivo) | `2592000` | `2592000` | Validade do token de renovação (RN-0006) |

`JWT_SECRET`, `ACCESS_TOKEN_EXPIRES_IN_SECONDS` e `REFRESH_TOKEN_EXPIRES_IN_SECONDS` são validadas no bootstrap, mas nenhum código as lê nesta versão.

## Restrições entre variáveis

| Condição recusada | Quando |
| ----------------- | ------ |
| `REFRESH_TOKEN_EXPIRES_IN_SECONDS` ≤ `ACCESS_TOKEN_EXPIRES_IN_SECONDS` | Sempre |
| `ENFORCE_HTTPS="false"` | `NODE_ENV="production"` |
| `*` em `CORS_ORIGINS` | `NODE_ENV="production"` |

## Falha de validação

A aplicação não sobe. A mensagem é em inglês, com uma linha por problema:

```
Invalid environment variables:
  - DATABASE_URL is required
  - PORT: Too small: expected number to be >0
```

| Formato da linha | Quando |
| ---------------- | ------ |
| `<VARIÁVEL> is required` | A variável não foi definida |
| `<VARIÁVEL>: <motivo>` | A variável foi definida com valor inválido |

## Variáveis do ambiente Docker

Lidas só pelo `docker-compose.yml` e pelo `Makefile`; a aplicação não as conhece.

| Variável | Padrão | Descrição |
| -------- | ------ | --------- |
| `POSTGRES_USER` | `postgres` | Usuário do PostgreSQL |
| `POSTGRES_PASSWORD` | `postgres` | Senha do PostgreSQL |
| `POSTGRES_DB` | `esliph_finance` | Nome do banco |
| `POSTGRES_PORT` | `5432` | Porta do PostgreSQL publicada no host |
| `STACK_SUFFIX` | vazio | Sufixo do nome do projeto no Compose (`esliph-finance<sufixo>`); muda o nome dos containers, do volume e da rede |
| `STUDIO_PORT` | `4983` | Porta do Drizzle Studio publicada no host; variável do `make`, não do `.env` (`make db-studio STUDIO_PORT=4984`) |

## Arquivos

| Arquivo | Versionado | Conteúdo |
| ------- | ---------- | -------- |
| `server/.env.example` | sim | Todas as variáveis, com os valores de desenvolvimento |
| `server/.env` | não (`.gitignore`) | Valores locais; o Compose o lê automaticamente |
| `server/test/factories/make-env.ts` | sim | Objeto `Env` completo usado pelos testes |

Para acrescentar uma variável: [Como adicionar uma variável de ambiente](../how-to/add-environment-variable.md).
