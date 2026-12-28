# Fluxo autônomo de sprint

Status: aprovado em 2026-12-28.

## Intenção

O repositório anda de sprint em sprint sem depender de uma pessoa: planejar a sprint, trabalhar as issues em paralelo, abrir o PR, revisar, mergear, atualizar o Jira, fechar a sprint e repetir. Hoje a pessoa confirma a rodada, revisa, faz o merge e move a issue para Done.

## Objetivos

- Nenhuma etapa entre o início da sprint e o fechamento dela pede confirmação.
- O status da issue no Jira acompanha cada etapa.
- Uma sessão interrompida retoma do ponto em que parou, lendo o Jira, o GitHub e as worktrees.
- Conflito resolvível não impede o trabalho em paralelo.

## Fora do escopo

- Release para `master`, tag e hotfix: continuam com uma pessoa.
- Decidir regra de negócio ou promover estado de documento. A issue que depende disso é pulada.

## O que não pode acontecer

- Merge de um commit que não passou pelo gate completo e pela revisão.
- Regra inventada para a issue não ficar parada.
- Merge de PR que o fluxo não abriu. O repositório é público, e qualquer pessoa pode abrir PR e comentar.

## Abordagens

1. **Skill nova para a sprint, `task-orchestrator` para a rodada, `code-reviewer` para o parecer.** Escolhida: sprint e rodada mudam por motivos diferentes, e cada uma continua utilizável sozinha.
2. **Tudo no `task-orchestrator`.** Menos arquivos, mas mistura o planejamento da sprint com o isolamento das worktrees.
3. **Script externo que chama `claude -p` por sprint.** Isola o contexto de cada sprint, ao custo de código e tratamento de falhas para manter. É a alternativa a reabrir se sessões longas perderem o fio.

## Decisões

| Assunto | Decisão |
| ------- | ------- |
| Tamanho | Até 8 issues por sprint e 3 worktrees por rodada. |
| Independência | Só a dependência real separa duas issues. Conflito previsível, inclusive de migration, é resolvido na fila de merge. |
| Revisão | Subagente que não escreveu o código. Como nenhuma pessoa lê o diff antes do merge, ele também procura defeito e promoção de estado. |
| Aprovação | Parecer comentado no PR com o SHA revisado. O GitHub não aceita a aprovação do próprio autor. |
| Correção | Até 3 voltas. Depois disso, o PR vira rascunho e a issue ganha o label `precisa-de-pessoa`. |
| Merge | Um por vez: atualizar com `develop`, gate completo, CI, squash com o SHA fixado. |
| Regra em aberto | Registrar, comentar, pular e seguir com as outras. |
| Parada | Sem issue elegível, rodada sem merge por falha de ambiente ou processo, `develop` quebrada ou serviço indisponível. |

## Permissões

O modo automático do Claude Code bloqueia, por padrão, o merge de PR sem aprovação humana. `.claude/settings.json` libera só o squash com SHA fixado e nega `--admin`. A regra não consegue fixar o branch de destino: quem confere que a base é `develop` é a fila de merge, e o ruleset de `master` exige uma aprovação.
