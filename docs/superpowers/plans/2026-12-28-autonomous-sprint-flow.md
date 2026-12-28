# Plano: fluxo autônomo de sprint

**Objetivo:** pôr em prática o [design](../specs/2026-12-28-autonomous-sprint-flow-design.md).

**Restrições:** documentação em português; skill não cita outra skill pelo nome; fato do repositório mora em `CONTRIBUTING.md` e nos guias, não na skill; a constituição não é alterada sem pedido.

- [x] **1. Processo.** `CONTRIBUTING.md` (ciclo, status, papéis, revisão, fila de merge, limites), `CLAUDE.md`, `docs/definition-of-done.md` e `docs/how-to/change-database-schema.md` (migration que colide com a de `develop`). Conferir: nenhum trecho ainda exige pessoa no merge para `develop`.
- [x] **2. Rodada.** `task-orchestrator`: sem confirmação, até o merge e a limpeza. Conferir: toda issue termina em Done ou com o motivo registrado.
- [x] **3. Parecer.** `code-reviewer`: eixos de correção e de promoção de estado, parecer com SHA. Conferir: a resposta tem um parecer só, sem meio-termo.
- [x] **4. Sprint.** `sprint-runner`: retomar, planejar, iniciar, rodar, fechar, repetir, parar. Conferir: existe saída para cada parada do design.
- [x] **5. Permissões.** `.claude/settings.json`. Conferir: o JSON é válido e `--admin` é negado.
- [x] **6. Ensaio sem escrita.** Aplicar a seleção da próxima sprint ao backlog real, só leitura, e corrigir a skill onde o critério for ambíguo.
