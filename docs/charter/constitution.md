# Constitution

O que é inviolável no EsliphFinance: os critérios que nenhum plano pode quebrar. Cada princípio diz o que o verifica; princípio sem verificação é slogan, e fica apontado como tal até ganhar uma. Regra do domínio mora em `docs/requirements/`; decisão técnica pontual, em `docs/adr/`.

Versão: 4

## Princípios

### 1. Todo registro pertence a um Usuário, e só ele o alcança

O dono nunca vem do cliente, e o acesso a registro alheio responde como registro inexistente. RN-0010 e RN-0011 são a regra; este princípio é a garantia de que ela não depende de o autor lembrar.

Verificado por: revisão (`code-reviewer`), que procura a conferência de propriedade dentro do caso de uso e o teste de acesso cruzado entre dois usuários que ADR-0006 e ADR-0007 exigem.

### 2. Regra de negócio não se inventa

Comportamento que nenhuma RN cobre não é decidido em silêncio, nem no código nem no teste. A lacuna vira uma DA em `docs/open-decisions.md`, e o trabalho segue sem chutar a resposta.

Verificado por: revisão (`code-reviewer`), que trata regra implementada sem RN, ou sobre uma DA aberta, como achado de especificação.

### 3. Dinheiro nunca circula como ponto flutuante

Todo valor monetário é inteiro em centavos dentro de `Money`, da entrada à persistência, e as duas casas existem só na exibição. RNF-0004 é a regra; ADR-0003 é como ela se cumpre.

Verificado por: o `InvariantError` que `Money` lança para qualquer coisa que não seja inteiro seguro, e os testes unitários de `Money`, que rodam em `server-tests.yml`.

### 4. O framework não entra no domínio

Nenhum arquivo de `src/core` ou `src/domain` importa `@nestjs/*`, `drizzle-orm` ou tipos de `express`. ADR-0001 registra a decisão e o que ela custa.

Verificado por: revisão (`code-reviewer`), pelo import, que é o que torna a violação visível sem interpretar intenção.

### 5. O que a pessoa lê é português; o que a máquina consome é inglês

Mensagem de resposta, mensagem de validação e texto de erro exibível saem em português; identificador, `code` de erro e log ficam em inglês. ADR-0004 fixa o contrato.

Verificado por: revisão (`code-reviewer`) e os testes do `AllExceptionsFilter`, que afirmam `code` e mensagem.

### 6. A documentação muda com o código, e decisão implementada não se reescreve

O documento que descreve o que o código tocou muda no mesmo PR. Um ADR é editável até ser marcado `implemented`; dali em diante, um ADR errado ganha um ADR novo que o supersede, e não se corrige no lugar.

Verificado por: revisão (`code-reviewer`, eixo de documentação), cujo parecer é condição do merge em `develop`.

### 7. Nenhum agente promove estado

Aceitar ou implementar um ADR, ativar um requisito, resolver uma DA, pagar uma dívida e emendar esta constituição são atos humanos. O agente registra o item novo como `draft`, `proposed` ou `open` e muda o status só a pedido.

Verificado por: revisão (`code-reviewer`, eixo de documentação), que reprova o diff em que um status muda sem a decisão da pessoa.

## Governança

Em conflito com um ADR, um requisito ou uma convenção, o princípio prevalece; quem precisa do contrário emenda o princípio, não o contorna. A emenda é deliberada, nunca efeito colateral de outra tarefa: sobe a versão em um e acrescenta uma linha ao log. Princípio revogado continua listado, com o que o revogou.

## Log de emendas

| Data | Versão | Mudança | Por quê |
| --- | --- | --- | --- |
| 2026-09-02 | 1 | Criação inicial. | — |
| 2026-09-03 | 2 | Substituição do princípio-exemplo da semente pelos sete princípios que o repositório já praticava sem os ter escrito aqui. Nenhum princípio novo foi criado: os itens 1, 3 e 5 vinham da prosa de `CLAUDE.md`, os itens 4 e 6 de `docs/architecture/` e do índice de documentação viva, e os itens 2 e 7 já eram cobrados por hook. | O enforcement de cada um foi conferido contra o que existe hoje — por isso os itens 1, 4 e 5 nomeiam revisão, e não CI: `server-tests.yml` roda apenas os testes unitários. |
| 2026-12-01 | 3 | Troca do toolkit de documentação viva pelo `kanon`. Os itens 2, 6 e 7 deixam de citar hooks e checks que não existem mais e passam a ser verificados por revisão. O item 2 troca "a implementação para ali" por "o trabalho segue sem chutar a resposta"; o item 6 congela o ADR `implemented`, e não mais o `accepted`. Cada princípio ganha a linha "Verificado por", e o arquivo ganha a seção de governança. | O toolkit novo orienta, confere e relata, e nunca bloqueia; princípio que citava um bloqueio inexistente afirmava uma verificação que ninguém faz. |
| 2026-12-28 | 4 | Os itens 6 e 7 trocam a revisão humana do diff pelo parecer do `code-reviewer` na linha "Verificado por". Nenhum princípio mudou. | O fluxo de agentes passou a fazer o merge em `develop` sem leitura humana antes; o princípio afirmava uma verificação que deixou de existir. |
