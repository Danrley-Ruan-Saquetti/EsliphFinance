# Registro de fontes

Uma linha por fato escrito em `corpus/docs/`. `Kind` é `code`, `document`, `interview` ou `decision`. Nos requisitos, o `Anchor` é o identificador do título da seção (`RN-0003` = a seção `### RN-0003 — …`), estável porque um ID nunca é renumerado. No glossário, o `Anchor` é o **Termo** da linha da tabela. `At` é o último commit do arquivo-fonte, ou `pending` para um arquivo ainda não commitado.

Todos os fatos abaixo vêm de documentos: o app ainda não tem telas e o `server/` ainda não constrói o domínio, então nenhum fato foi confirmado em código (ver `corpus/CORPUS.md`, "Superfícies").

| Document | Section | Fact | Kind | Source | Anchor | At |
| --- | --- | --- | --- | --- | --- | --- |
| o-que-e-o-esliphfinance | O que é o EsliphFinance | É um app de finanças pessoais para celular | document | docs/requirements/non-functional.md | RNF-0001 | 268b31f |
| o-que-e-o-esliphfinance | O que é o EsliphFinance | É para a pessoa que controla o próprio dinheiro | document | docs/charter/vision.md | Para quem | 268b31f |
| o-que-e-o-esliphfinance | O que é o EsliphFinance | Responde a "quanto eu tenho?" e "posso gastar isso?" | document | docs/charter/vision.md | Problema | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Criar a conta de usuário | document | docs/requirements/functional.md | RF-0001 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Entrar com a conta | document | docs/requirements/functional.md | RF-0002 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Grupos de Contas | document | docs/requirements/functional.md | RF-0003 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Contas | document | docs/requirements/functional.md | RF-0004 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Contas de cartão de crédito | document | docs/requirements/rules.md | RN-0015 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Cartões de Débito | document | docs/requirements/functional.md | RF-0005 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Categorias | document | docs/requirements/functional.md | RF-0006 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Tags | document | docs/requirements/functional.md | RF-0007 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Transações | document | docs/requirements/functional.md | RF-0008 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Receitas, despesas e transferências | document | docs/requirements/rules.md | RN-0039 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Ver e pagar Faturas | document | docs/requirements/functional.md | RF-0009 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Orçamentos | document | docs/requirements/functional.md | RF-0010 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Metas | document | docs/requirements/functional.md | RF-0011 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Lançamentos Favoritos | document | docs/requirements/functional.md | RF-0012 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Anexar comprovantes | document | docs/requirements/functional.md | RF-0013 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Painel com indicadores e relatórios | document | docs/requirements/functional.md | RF-0014 | 268b31f |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Notificações | document | docs/requirements/functional.md | RF-0015 | 268b31f |
| cadastro-de-usuario | Criar a conta de usuário no EsliphFinance | Todos os registros pertencem à conta de usuário | document | docs/requirements/rules.md | RN-0010 | 268b31f |
| cadastro-de-usuario | O que o cadastro pede | Nome, e-mail e senha | document | docs/requirements/rules.md | RN-0001 | 268b31f |
| cadastro-de-usuario | O que o cadastro pede | E-mail único | document | docs/requirements/rules.md | RN-0002 | 268b31f |
| cadastro-de-usuario | O que o cadastro pede | Senha com no mínimo 8 caracteres | document | docs/requirements/rules.md | RN-0003 | 268b31f |
| cadastro-de-usuario | Quando o e-mail já está em uso | Não se cria conta com e-mail que pertence a outra conta | document | docs/requirements/rules.md | RN-0002 | 268b31f |
| cadastro-de-usuario | Quando o e-mail já está em uso | A recusa por e-mail em uso é pública | document | corpus/CORPUS.md | Regras públicas | pending |
| entrar-e-sessao | Como entrar | Entrar com e-mail e senha abre uma sessão | document | docs/requirements/rules.md | RN-0004 | 268b31f |
| entrar-e-sessao | Quando não é possível entrar | A falha de login não diz o motivo | document | corpus/CORPUS.md | Regras protegidas | 747fa3c |
| entrar-e-sessao | Quando não é possível entrar | A falha de login não diz o motivo | document | docs/adr/ADR-0007-resposta-que-nao-distingue-o-caso.md | Decisão | 268b31f |
| entrar-e-sessao | Quando não é possível entrar | Conta de usuário excluída não entra | document | docs/requirements/rules.md | RN-0013 | 268b31f |
| entrar-e-sessao | Por quanto tempo a sessão vale | A sessão expira e precisa de renovação | document | docs/requirements/rules.md | RN-0005 | 268b31f |
| entrar-e-sessao | Por quanto tempo a sessão vale | A renovação dispensa e-mail e senha enquanto a sessão longa vale | document | docs/requirements/rules.md | RN-0006 | 268b31f |
| entrar-e-sessao | Sair | Sair encerra a sessão daquele acesso | document | docs/requirements/rules.md | RN-0008 | 268b31f |
| alterar-senha | O que é preciso | A alteração exige a senha atual | document | docs/requirements/rules.md | RN-0009 | 268b31f |
| alterar-senha | O que é preciso | A nova senha tem no mínimo 8 caracteres | document | docs/requirements/rules.md | RN-0003 | 268b31f |
| alterar-senha | O que acontece com as sessões abertas | As sessões abertas deixam de ser renovadas | document | docs/requirements/rules.md | RN-0009 | 268b31f |
| excluir-conta-de-usuario | Excluir a conta de usuário | A pessoa pode excluir a própria conta | document | docs/requirements/functional.md | RF-0001 | 268b31f |
| excluir-conta-de-usuario | O que acontece depois da exclusão | Conta excluída não entra; as sessões deixam de ser renovadas | document | docs/requirements/rules.md | RN-0013 | 268b31f |
| privacidade-dos-registros | Quem pode ver e alterar os seus registros no EsliphFinance | Todo registro pertence à conta de usuário | document | docs/requirements/rules.md | RN-0010 | 268b31f |
| privacidade-dos-registros | Quem pode ver e alterar os seus registros no EsliphFinance | Só o dono vê e altera os registros | document | docs/requirements/rules.md | RN-0011 | 268b31f |
| grupos-de-contas | Grupos de Contas e os tipos Padrão e Cartão de Crédito | O tipo do grupo define como as Contas funcionam | document | docs/glossary.md | Grupo de Contas | 268b31f |
| grupos-de-contas | Os dois tipos de Grupo de Contas | Tipos "Padrão" e "Cartão de Crédito" | document | docs/requirements/rules.md | RN-0015 | 268b31f |
| grupos-de-contas | Os dois tipos de Grupo de Contas | Contas de cartão não têm saldo e usam limite e Faturas | document | docs/requirements/rules.md | RN-0022 | 268b31f |
| grupos-de-contas | Os dois tipos de Grupo de Contas | Contas "Padrão" têm saldo | document | docs/glossary.md | Conta | 268b31f |
| grupos-de-contas | O que o cadastro pede | Nome e tipo, com "Padrão" como padrão | document | docs/requirements/rules.md | RN-0016 | 268b31f |
| grupos-de-contas | Quando o grupo tem Contas | Grupo com Contas não pode ser excluído | document | docs/requirements/rules.md | RN-0017 | 268b31f |
| grupos-de-contas | Quando o grupo tem Contas | Grupo com Contas não pode mudar de tipo | document | docs/requirements/rules.md | RN-0085 | 268b31f |
| contas | Contas, saldo, saldo inicial e arquivamento | Conta é onde o dinheiro está; o tipo do grupo define o funcionamento | document | docs/glossary.md | Conta | 268b31f |
| contas | O que o cadastro pede | Nome, grupo, saldo inicial (padrão 0), ícone e cor | document | docs/requirements/rules.md | RN-0018 | 268b31f |
| contas | O que o cadastro pede | Conta de cartão pede limite, dia de fechamento e dia de vencimento | document | docs/requirements/rules.md | RN-0019 | 268b31f |
| contas | Como o saldo é calculado | Saldo = saldo inicial + Transações efetivadas | document | docs/requirements/rules.md | RN-0021 | 268b31f |
| contas | Como o saldo é calculado | "Previstas" entram só no saldo projetado | document | docs/requirements/rules.md | RN-0050 | 268b31f |
| contas | Como o saldo é calculado | Contas de cartão não têm saldo | document | docs/requirements/rules.md | RN-0022 | 268b31f |
| contas | Excluir ou arquivar uma Conta | Conta com Transações não é excluída, pode ser arquivada | document | docs/requirements/rules.md | RN-0024 | 268b31f |
| contas | Excluir ou arquivar uma Conta | Conta arquivada some da seleção e mantém o histórico | document | docs/requirements/rules.md | RN-0025 | 268b31f |
| conta-de-cartao-de-credito | Cartão de crédito no EsliphFinance | Cartão de crédito é Conta de grupo "Cartão de Crédito" | document | docs/glossary.md | Conta | 268b31f |
| conta-de-cartao-de-credito | Cartão de crédito no EsliphFinance | Cartão de Débito é meio de pagamento, não Conta | document | docs/requirements/rules.md | RN-0026 | 268b31f |
| conta-de-cartao-de-credito | O que o cadastro pede | Limite, dia de fechamento e dia de vencimento obrigatórios | document | docs/requirements/rules.md | RN-0019 | 268b31f |
| conta-de-cartao-de-credito | O que o cadastro pede | Dias de 1 a 31, ajustados ao último dia do mês | document | docs/requirements/rules.md | RN-0020 | 268b31f |
| conta-de-cartao-de-credito | O que o cadastro pede | Significado de dia de fechamento e dia de vencimento | document | docs/glossary.md | Dia de fechamento; Dia de vencimento | 268b31f |
| conta-de-cartao-de-credito | Saldo e limite disponível | Sem saldo; controlada por limite e Faturas | document | docs/requirements/rules.md | RN-0022 | 268b31f |
| conta-de-cartao-de-credito | Saldo e limite disponível | Limite disponível = limite − Faturas em aberto − não faturados | document | docs/requirements/rules.md | RN-0023 | 268b31f |
| cartao-de-debito | Cartão de Débito no EsliphFinance | Meio de pagamento de Conta "Padrão", não é Conta | document | docs/requirements/rules.md | RN-0026 | 268b31f |
| cartao-de-debito | O que o cadastro pede | Nome e conta vinculada | document | docs/requirements/rules.md | RN-0027 | 268b31f |
| cartao-de-debito | Como ele afeta o saldo | Transação no débito afeta o saldo da conta vinculada | document | docs/requirements/rules.md | RN-0028 | 268b31f |
| categorias-e-subcategorias | Categorias, subcategorias e natureza | Receita e Despesa exigem Categoria | document | docs/requirements/rules.md | RN-0042 | 268b31f |
| categorias-e-subcategorias | O que o cadastro pede | Nome, natureza, ícone e cor | document | docs/requirements/rules.md | RN-0029 | 268b31f |
| categorias-e-subcategorias | Natureza | Naturezas "Receita", "Despesa" e "Ambas" | document | docs/requirements/rules.md | RN-0030 | 268b31f |
| categorias-e-subcategorias | Natureza | A natureza precisa ser compatível com o tipo da Transação | document | docs/requirements/rules.md | RN-0042 | 268b31f |
| categorias-e-subcategorias | Subcategorias | Categoria pode ser subcategoria de outra | document | docs/requirements/rules.md | RN-0031 | 268b31f |
| categorias-e-subcategorias | Subcategorias | Um só nível de subcategoria | document | docs/requirements/rules.md | RN-0032 | 268b31f |
| categorias-e-subcategorias | Subcategorias | Natureza da subcategoria compatível com a da Categoria | document | docs/requirements/rules.md | RN-0033 | 268b31f |
| categorias-e-subcategorias | Excluir, arquivar e desarquivar | Com Transações ou subcategorias não exclui, pode arquivar | document | docs/requirements/rules.md | RN-0034 | 268b31f |
| categorias-e-subcategorias | Excluir, arquivar e desarquivar | Arquivada some da seleção e mantém o histórico | document | docs/requirements/rules.md | RN-0035 | 268b31f |
| categorias-e-subcategorias | Excluir, arquivar e desarquivar | Arquivada pode ser desarquivada | document | docs/requirements/rules.md | RN-0083 | 268b31f |
| categorias-e-subcategorias | Excluir, arquivar e desarquivar | Subcategoria de Categoria arquivada some da seleção | document | docs/requirements/rules.md | RN-0084 | 268b31f |
| tags | O que o cadastro pede | Nome | document | docs/requirements/rules.md | RN-0036 | 268b31f |
| tags | Como as Tags funcionam | Nenhuma, uma ou várias Tags por Transação | document | docs/requirements/rules.md | RN-0037 | 268b31f |
| tags | Como as Tags funcionam | Tags independentes da hierarquia de Categorias | document | docs/requirements/rules.md | RN-0038 | 268b31f |
| transacoes | Os três tipos de Transação | Tipos "Receita", "Despesa" e "Transferência" | document | docs/requirements/rules.md | RN-0039 | 268b31f |
| transacoes | Os três tipos de Transação | Transferência move dinheiro entre Contas do mesmo dono | document | docs/glossary.md | Transferência | 268b31f |
| transacoes | O que a Transação pede | Data, valor, descrição opcional, conta, tipo e situação | document | docs/requirements/rules.md | RN-0040 | 268b31f |
| transacoes | O que a Transação pede | Situações "Prevista" e "Efetivada" | document | docs/requirements/rules.md | RN-0048 | 268b31f |
| transacoes | O que a Transação pede | Valor maior que zero, sinal pelo tipo | document | docs/requirements/rules.md | RN-0041 | 268b31f |
| transacoes | O que a Transação pede | Categoria obrigatória em Receita e Despesa, com natureza compatível | document | docs/requirements/rules.md | RN-0042 | 268b31f |
| transacoes | O que a Transação pede | Transferência sem Categoria | document | docs/requirements/rules.md | RN-0043 | 268b31f |
| transacoes | O que a Transação pede | Valores exibidos com duas casas decimais | document | docs/requirements/non-functional.md | RNF-0004 | 268b31f |
| transacoes | O que a Transação pede | Tags na Transação | document | docs/requirements/rules.md | RN-0037 | 268b31f |
| transacoes | O que a Transação pede | Anexos na Transação | document | docs/requirements/rules.md | RN-0051 | 268b31f |
| transacoes | Mudar o tipo de uma Transação | Não se muda o tipo de ou para Transferência na edição | document | docs/requirements/rules.md | RN-0089 | 268b31f |
| transferencias | Transferência entre Contas | Move dinheiro entre Contas do mesmo dono | document | docs/glossary.md | Transferência | 268b31f |
| transferencias | O que a Transferência pede | Conta de origem e conta de destino | document | docs/requirements/rules.md | RN-0044 | 268b31f |
| transferencias | O que a Transferência pede | As duas Contas de grupo "Padrão" | document | docs/requirements/rules.md | RN-0045 | 268b31f |
| transferencias | O que a Transferência pede | Origem e destino diferentes | document | docs/requirements/rules.md | RN-0046 | 268b31f |
| transferencias | O que a Transferência pede | Sem Categoria | document | docs/requirements/rules.md | RN-0043 | 268b31f |
| transferencias | Como a Transferência se comporta | Acontece por inteiro ou não acontece | document | docs/requirements/non-functional.md | RNF-0008 | 268b31f |
| transferencias | Como a Transferência se comporta | Fora dos totais de receita e despesa | document | docs/requirements/rules.md | RN-0047 | 268b31f |
| transferencias | Como a Transferência se comporta | Não consome Orçamento | document | docs/requirements/rules.md | RN-0071 | 268b31f |
| transferencias | Como a Transferência se comporta | Tipo não muda de ou para Transferência na edição | document | docs/requirements/rules.md | RN-0089 | 268b31f |
| transferencias | Transferência não paga Fatura | Pagamento de Fatura é operação própria, não Transferência | document | docs/requirements/rules.md | RN-0056 | 268b31f |
| transacao-prevista-e-efetivada | Transação Prevista e Efetivada | Situações "Prevista" e "Efetivada" | document | docs/requirements/rules.md | RN-0048 | 268b31f |
| transacao-prevista-e-efetivada | Situação ao criar a Transação | Data futura → "Prevista"; hoje ou antes → "Efetivada"; padrão configurável | document | docs/requirements/rules.md | RN-0049 | 268b31f |
| transacao-prevista-e-efetivada | Saldo e saldo projetado | "Efetivadas" no saldo, "Previstas" no saldo projetado | document | docs/requirements/rules.md | RN-0050 | 268b31f |
| transacao-prevista-e-efetivada | Efetivar uma Transação | Efetivar = "Prevista" → "Efetivada" | document | docs/glossary.md | Efetivação | 268b31f |
| transacao-prevista-e-efetivada | Efetivar uma Transação | Só "Prevista" pode ser efetivada | document | docs/requirements/rules.md | RN-0086 | 268b31f |
| transacao-prevista-e-efetivada | Efetivar uma Transação | Data real informada na efetivação | document | docs/requirements/rules.md | RN-0088 | 268b31f |
| transacao-prevista-e-efetivada | Reverter uma Transação | Reverter = "Efetivada" → "Prevista" | document | docs/glossary.md | Reversão | 268b31f |
| transacao-prevista-e-efetivada | Reverter uma Transação | Só "Efetivada" pode ser revertida | document | docs/requirements/rules.md | RN-0087 | 268b31f |
| faturas-do-cartao-de-credito | Faturas do cartão de crédito | Fatura reúne os lançamentos da Conta de cartão num período de fechamento | document | docs/glossary.md | Fatura | 268b31f |
| faturas-do-cartao-de-credito | Lançamento no cartão de crédito | Lançamento no cartão não afeta saldo e vai para Fatura | document | docs/requirements/rules.md | RN-0052 | 268b31f |
| faturas-do-cartao-de-credito | Em qual Fatura a Transação entra | Fatura pelo período de fechamento; depois do fechamento, a seguinte | document | docs/requirements/rules.md | RN-0053 | 268b31f |
| faturas-do-cartao-de-credito | O que a Fatura mostra | Período, valor total e data de vencimento | document | docs/requirements/rules.md | RN-0054 | 268b31f |
| faturas-do-cartao-de-credito | Situações da Fatura | Aberta, Fechada, Parcialmente Paga, Paga | document | docs/requirements/rules.md | RN-0055 | 268b31f |
| faturas-do-cartao-de-credito | Estorno | Estorno abate o valor total da Fatura | document | docs/requirements/rules.md | RN-0058 | 268b31f |
| pagar-fatura | Pagar a Fatura do cartão de crédito | É possível ver e pagar Faturas | document | docs/requirements/functional.md | RF-0009 | 268b31f |
| pagar-fatura | Como o pagamento funciona | Operação própria que debita Conta "Padrão" e abate a Fatura; não é Transferência | document | docs/requirements/rules.md | RN-0056 | 268b31f |
| pagar-fatura | Pagamento parcial e antecipado | Pagamento parcial e antecipado | document | docs/requirements/rules.md | RN-0057 | 268b31f |
| repeticao-de-transacoes | Repetir uma Transação | Transação pode ser marcada para repetir | document | docs/requirements/rules.md | RN-0059 | 268b31f |
| repeticao-de-transacoes | Repetir uma Transação | Tipos "Padrão" e "Parcelas" | document | docs/requirements/rules.md | RN-0060 | 268b31f |
| repeticao-de-transacoes | Repetir uma Transação | "Padrão" indefinida; "Parcelas" com quantidade definida | document | docs/glossary.md | Parcelamento | 268b31f |
| repeticao-de-transacoes | Repetição do tipo Padrão | Indefinida, com data final opcional | document | docs/requirements/rules.md | RN-0062 | 268b31f |
| repeticao-de-transacoes | Repetição do tipo Padrão | Lista de frequências | document | docs/requirements/rules.md | RN-0061 | 268b31f |
| repeticao-de-transacoes | Editar ou excluir uma ocorrência | Escopos "Somente esta", "Esta e as futuras", "Todas" | document | docs/requirements/rules.md | RN-0066 | 268b31f |
| repeticao-de-transacoes | Editar ou excluir uma ocorrência | Ocorrência editada sozinha é exceção | document | docs/requirements/rules.md | RN-0067 | 268b31f |
| parcelamento | Parcelar uma Transação | Parcelar é repetição do tipo "Parcelas" | document | docs/requirements/rules.md | RN-0060 | 268b31f |
| parcelamento | Como o parcelamento funciona | Mínimo de 2 parcelas; cada uma é Transação identificada por número e total | document | docs/requirements/rules.md | RN-0064 | 268b31f |
| parcelamento | Arredondamento | Diferença de arredondamento na primeira parcela | document | docs/requirements/rules.md | RN-0065 | 268b31f |
| parcelamento | Antecipar parcelas | Parcelas podem ser antecipadas e quitadas | document | docs/requirements/rules.md | RN-0068 | 268b31f |
| orcamentos | Orçamento por Categoria | Valor limite de gasto de uma Categoria num período | document | docs/glossary.md | Orçamento | 268b31f |
| orcamentos | O que o cadastro pede | Categoria, período e valor limite | document | docs/requirements/rules.md | RN-0069 | 268b31f |
| orcamentos | O que consome o Orçamento | Despesas da Categoria e subcategorias no período | document | docs/requirements/rules.md | RN-0070 | 268b31f |
| orcamentos | O que consome o Orçamento | Transferências não consomem | document | docs/requirements/rules.md | RN-0071 | 268b31f |
| orcamentos | Alertas | Alerta no percentual configurável e ao ultrapassar | document | docs/requirements/rules.md | RN-0072 | 268b31f |
| orcamentos | Alertas | Notificação nos dois casos | document | docs/requirements/rules.md | RN-0082 | 268b31f |
| metas | Metas | Valor alvo a juntar numa Conta vinculada | document | docs/glossary.md | Meta | 268b31f |
| metas | O que o cadastro pede | Nome, valor alvo, data alvo opcional, conta vinculada | document | docs/requirements/rules.md | RN-0073 | 268b31f |
| metas | Como o progresso é medido | Saldo da conta vinculada em relação ao valor alvo | document | docs/requirements/rules.md | RN-0074 | 268b31f |
| lancamentos-favoritos | Lançamentos Favoritos | Guarda dados pré-preenchidos para registro rápido | document | docs/requirements/rules.md | RN-0075 | 268b31f |
| lancamentos-favoritos | Lançamentos Favoritos | Transação gerada pode ser editada antes da confirmação | document | docs/requirements/rules.md | RN-0076 | 268b31f |
| comprovantes | Anexar comprovantes às Transações | É possível anexar comprovantes | document | docs/requirements/functional.md | RF-0013 | 268b31f |
| comprovantes | Anexar comprovantes às Transações | Transação pode ter anexos | document | docs/requirements/rules.md | RN-0051 | 268b31f |
| painel-e-relatorios | Painel e relatórios | Painel com indicadores e relatórios | document | docs/requirements/functional.md | RF-0014 | 268b31f |
| painel-e-relatorios | O que o painel mostra | Saldo consolidado, receitas e despesas do período, gastos por Categoria, evolução mensal | document | docs/requirements/rules.md | RN-0078 | 268b31f |
| painel-e-relatorios | Saldo consolidado | Soma dos saldos das Contas não arquivadas de grupos "Padrão" | document | docs/requirements/rules.md | RN-0077 | 268b31f |
| painel-e-relatorios | Saldo consolidado | Contas de cartão não têm saldo | document | docs/requirements/rules.md | RN-0022 | 268b31f |
| painel-e-relatorios | Transferências nos relatórios | Fora dos totais de receita e despesa | document | docs/requirements/rules.md | RN-0047 | 268b31f |
| painel-e-relatorios | Projeção de fluxo de caixa | Considera "Previstas" e ocorrências futuras das repetições | document | docs/requirements/rules.md | RN-0079 | 268b31f |
| notificacoes | Notificações do EsliphFinance | Vencimento de Faturas | document | docs/requirements/rules.md | RN-0080 | 268b31f |
| notificacoes | Notificações do EsliphFinance | Transações "Previstas" do dia | document | docs/requirements/rules.md | RN-0081 | 268b31f |
| notificacoes | Notificações do EsliphFinance | Orçamento no percentual ou ultrapassado | document | docs/requirements/rules.md | RN-0082 | 268b31f |
