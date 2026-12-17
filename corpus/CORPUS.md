# Declaração do corpus

O corpus é o conjunto de documentos que o assistente do EsliphFinance consulta para responder a quem usa o produto. Este arquivo diz onde ele mora, como é escrito, o que é superfície pública e de onde vêm os fatos. Ele não é publicado.

Semeado em 2026-12-03. A primeira extração, a partir dos requisitos, foi feita no mesmo dia e criou os documentos e o registro de fontes. Ainda não há conjunto de perguntas nem divergências.

## Onde mora

| Caminho | O que guarda | Publicado ao assistente |
| --- | --- | --- |
| `corpus/docs/` | Os documentos | sim — o único diretório publicado |
| `corpus/CORPUS.md` | Esta declaração | não |
| `corpus/ledger/sources.md` | Registro de fontes: uma linha por fato | não |
| `corpus/ledger/questions.yaml` | Perguntas reais de quem usa o app | não |
| `corpus/ledger/disagreements.md` | Divergências entre fontes | não |

Os três arquivos de `corpus/ledger/` nascem no primeiro episódio que precisar deles.

## Formato

Markdown com frontmatter YAML, um assunto por documento, cada documento legível sozinho. Nenhuma plataforma de consumo foi definida; vale o formato padrão.

Campos do frontmatter (todos publicados, nenhum interno):

| Campo | Conteúdo |
| --- | --- |
| `id` | Slug em kebab-case; nunca reutilizado |
| `title` | Título em português |
| `type` | `task`, `concept`, `reference` ou `troubleshooting` |
| `surface` | `app` |
| `tags` | Palavras de busca, em português |
| `entities` | Conceitos do domínio pelo **Termo** do glossário — nunca pelo nome no código |
| `language` | `pt-BR` |

Tipos:

- `task` — como fazer algo no app;
- `concept` — o que algo é e como se comporta;
- `reference` — campos, opções e limites;
- `troubleshooting` — um sintoma, a causa como a pessoa a vê e o que fazer.

## Idioma

Português do Brasil em tudo o que a pessoa lê: título, cabeçalhos e corpo. As chaves do frontmatter, as do conjunto de perguntas e os valores de status ficam em inglês.

## Superfícies

### `app`

- **Quem usa:** a pessoa física que controla o próprio dinheiro pelo celular, sem formação contábil (`docs/charter/vision.md`, RNF-0001).
- **O que é público:** o que essa pessoa vê e faz nas telas do app.
- **O que a define hoje:** o app **ainda não foi construído** e não há telas. Enquanto não houver, o comportamento público vem dos requisitos funcionais e das regras de negócio com status `active` em `docs/requirements/`. Passos de tela — nome de botão, menu, caminho de navegação — são lacunas até as telas existirem, e nenhum documento os inventa.
- **Fora da superfície:** a API HTTP (é só o backend do app, não é pública), a estrutura interna do `server/`, ADRs, TDRs e tudo o que só descreve como o sistema é construído.

Nenhuma outra superfície foi declarada.

## Quando um fato está assentado

- Um requisito ou regra entra no corpus só com status `active`. `draft`, `proposed`, `revoked` e `superseded` ficam de fora.
- Um ponto com DA `open` em `docs/open-decisions.md` não tem regra: é lacuna, e o documento não escolhe resposta.
- Quando o comportamento construído no `server/` contradiz a regra, abre-se uma divergência; nenhum dos dois lados é escrito até uma pessoa decidir.

## Fontes

Todas neste repositório:

| Fonte | Para quê |
| --- | --- |
| `docs/requirements/` | O que o app faz (RF, RNF, RN) |
| `docs/glossary.md` | O termo do produto para cada conceito (coluna **Termo**) |
| `docs/open-decisions.md` | O que ainda não foi decidido |
| `docs/charter/vision.md` | Para quem é o produto |
| `server/` | O comportamento já construído por trás do app, quando existir |

Vocabulário de quem usa: ainda não há fonte. Não há pergunta real coletada nem entrevista. Até haver, os documentos usam o termo do produto, e nenhum sinônimo é apresentado como palavra que as pessoas dizem.

## Regras protegidas

Uma regra protegida é escrita só como a pessoa a vê, sem valor e sem motivo.

| Regra | Como a pessoa a vê | Declarada em |
| --- | --- | --- |
| ADR-0007 — resposta que não distingue o caso | Não foi possível entrar; o registro não foi encontrado | 2026-12-03 |
| RN-0179 — acesso já aberto quando a conta de usuário é excluída | A conta excluída não consegue mais entrar, e as sessões dela não podem ser renovadas | 2026-12-17 |

## Regras públicas

Documentadas por inteiro, valor incluído, quando houver.

| Regra | Declarada em |
| --- | --- |
| RN-0003 — tamanho mínimo da senha | 2026-12-03 |
| RN-0005, RN-0006 — prazos de expiração da sessão | 2026-12-03 |
| Limite de tentativas de login | 2026-12-03 |
| RN-0002 — recusa do cadastro por e-mail já em uso | 2026-12-03 |
| RN-0149 — o assistente não recomenda comprar ou vender ativos específicos | 2026-12-03 |
| RN-0152 — o assistente não executa ações de risco | 2026-12-03 |

Os prazos de RN-0005 e RN-0006 não têm valor na regra; o valor vem da fonte que o fixar. O `server/` tem valores padrão configuráveis pelo operador, mas eles não fixam o prazo de produção: os documentos não trazem número até o valor de produção ser fixado (decidido em 2026-12-03). O limite de tentativas de login é público, mas nenhuma regra o define: continua lacuna e não é inventado.

A RN-0014 (o e-mail de um _Usuário_ excluído continua indisponível) e o que acontece com a conta excluída estão sob a DA-0003, que está `open`: até ela ser resolvida, o corpus não diz se a conta excluída pode voltar nem se o e-mail dela pode ser reusado.
