# Definition of Done

Uma mudança está pronta quando os itens abaixo valem para ela. Cada item diz como
se confere; o que nenhum comando confere fica com a revisão.

- [ ] O comportamento novo tem requisito com ID em `docs/requirements/`; a lacuna sem resposta virou `DA-nnnn` em `docs/open-decisions.md`, sem regra chutada no código — revisão.
- [ ] O teste que prova uma regra cita o ID dela — revisão.
- [ ] Todo ID citado no código, nos testes e nos documentos existe — o `kanon` confere ao escrever um artefato; a revisão confere no diff.
- [ ] A escolha custosa de reverter virou ADR; o atalho mantido de propósito virou `TDR-nnnn` com um gatilho de pagamento observável — revisão.
- [ ] O documento que descreve o que o código tocou mudou no mesmo PR (`docs/reference/`, `docs/explanation/`, `docs/how-to/`, `docs/requirements/`, `docs/glossary.md`) — revisão (`code-reviewer`, eixo de documentação).
- [ ] Nenhum ADR `implemented` teve a decisão reescrita; a mudança de rumo é um ADR novo que o supersede — revisão.
- [ ] `./spur -C server check` passou (typecheck, lint, testes unitários e e2e); o CI (`server-tests.yml`) repete os unitários.
- [ ] A mensagem de commit cita o ID afetado — revisão.
- [ ] Quem revisou não escreveu o código, e o parecer aprovado está no PR com o SHA revisado — quem faz o merge confere antes do squash (`CONTRIBUTING.md`).
