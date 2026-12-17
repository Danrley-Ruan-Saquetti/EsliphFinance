# Registro de fontes

Uma linha por fato escrito em `corpus/docs/`. `Kind` é `code`, `document`, `interview` ou `decision`. Nos requisitos, o `Anchor` é o identificador do título da seção (`RN-0003` = a seção `### RN-0003 — …`), estável porque um ID nunca é renumerado. No glossário, o `Anchor` é o **Termo** da linha da tabela. `At` é o último commit do arquivo-fonte, ou `pending` para um arquivo ainda não commitado.

O app ainda não tem telas, então os fatos vêm de documentos. Os que o `server/` já constrói e foram conferidos nele têm também uma linha `code` (ver `corpus/CORPUS.md`, "Superfícies").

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
| o-que-e-o-esliphfinance | O que dá para fazer no app | Registrar estornos de despesas | document | docs/requirements/functional.md | RF-0016 | 04b2b8d |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Ajustar o saldo de uma Conta | document | docs/requirements/functional.md | RF-0017 | 04b2b8d |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Conversar com o assistente | document | docs/requirements/functional.md | RF-0018 | c665698 |
| o-que-e-o-esliphfinance | O que dá para fazer no app | Conectar Contas ao banco pelo Open Finance | document | docs/requirements/functional.md | RF-0019 | c665698 |
| cadastro-de-usuario | Criar a conta de usuário no EsliphFinance | Todos os registros pertencem à conta de usuário | document | docs/requirements/rules.md | RN-0010 | 268b31f |
| cadastro-de-usuario | O que o cadastro pede | Nome, e-mail, senha e fuso horário (padrão "America/Sao_Paulo") | document | docs/requirements/rules.md | RN-0001 | 04b2b8d |
| cadastro-de-usuario | O que o cadastro pede | O fuso horário define o dia de hoje | document | docs/requirements/rules.md | RN-0129 | 04b2b8d |
| cadastro-de-usuario | O que o cadastro pede | E-mail único | document | docs/requirements/rules.md | RN-0002 | 268b31f |
| cadastro-de-usuario | O que o cadastro pede | Senha com no mínimo 8 caracteres | document | docs/requirements/rules.md | RN-0003 | 268b31f |
| cadastro-de-usuario | Quando o e-mail já está em uso | Não se cria conta com e-mail que pertence a outra conta | document | docs/requirements/rules.md | RN-0002 | 268b31f |
| cadastro-de-usuario | Quando o e-mail já está em uso | A recusa por e-mail em uso é pública | document | corpus/CORPUS.md | Regras públicas | 7bfdac7 |
| cadastro-de-usuario | O que o cadastro pede | Maiúsculas e minúsculas não diferenciam os e-mails | document | docs/requirements/rules.md | RN-0177 | ccda028 |
| cadastro-de-usuario | O que o cadastro pede | Maiúsculas e minúsculas não diferenciam os e-mails | code | server/src/domain/user/enterprise/entities/user.ts | User.normalizeEmail | b41b271 |
| cadastro-de-usuario | O que o cadastro pede | E-mail não pode ser alterado depois do cadastro | document | docs/requirements/rules.md | RN-0178 | ccda028 |
| cadastro-de-usuario | O que o cadastro pede | E-mail não faz parte do que se altera no perfil | code | server/src/domain/user/application/use-cases/update-profile.ts | UpdateProfileRequest | b41b271 |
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
| grupos-de-contas | O que o cadastro pede | Nome único entre os grupos do usuário, sem distinção de maiúsculas e minúsculas | document | docs/requirements/rules.md | RN-0138 | 04b2b8d |
| grupos-de-contas | Quando o grupo tem Contas | Grupo com Contas não pode ser excluído | document | docs/requirements/rules.md | RN-0017 | 268b31f |
| grupos-de-contas | Quando o grupo tem Contas | Grupo com Contas não pode mudar de tipo | document | docs/requirements/rules.md | RN-0085 | 268b31f |
| contas | Contas, saldo, saldo inicial e arquivamento | Conta é onde o dinheiro está; o tipo do grupo define o funcionamento | document | docs/glossary.md | Conta | 268b31f |
| contas | O que o cadastro pede | Nome, grupo, ícone e cor | document | docs/requirements/rules.md | RN-0018 | ccda028 |
| contas | O que o cadastro pede | Saldo inicial só na Conta de grupo "Padrão", com padrão 0 | document | docs/requirements/rules.md | RN-0180 | ccda028 |
| contas | O que o cadastro pede | Conta de cartão pede limite, dia de fechamento e dia de vencimento | document | docs/requirements/rules.md | RN-0019 | 268b31f |
| contas | O que o cadastro pede | Nome único entre as Contas do usuário, sem distinção de maiúsculas e minúsculas | document | docs/requirements/rules.md | RN-0137 | 04b2b8d |
| contas | Como o saldo é calculado | Saldo = saldo inicial + Transações efetivadas + estornos + ajustes de saldo − pagamentos de Fatura debitados na Conta | document | docs/requirements/rules.md | RN-0021 | 04b2b8d |
| contas | Como o saldo é calculado | "Previstas" entram só no saldo projetado | document | docs/requirements/rules.md | RN-0050 | 268b31f |
| contas | Como o saldo é calculado | Contas de cartão não têm saldo | document | docs/requirements/rules.md | RN-0022 | 268b31f |
| contas | Como o saldo é calculado | Saldo de Conta "Padrão" pode ser negativo | document | docs/requirements/rules.md | RN-0136 | 04b2b8d |
| contas | Como o saldo é calculado | Informar o saldo real de Conta "Padrão" registra um ajuste de saldo com a diferença | document | docs/requirements/rules.md | RN-0132 | 04b2b8d |
| contas | Excluir ou arquivar uma Conta | Conta com Transações, pagamentos de Fatura, ajustes de saldo, Cartões de Débito ou Metas não é excluída, pode ser arquivada | document | docs/requirements/rules.md | RN-0024 | 04b2b8d |
| contas | Excluir ou arquivar uma Conta | Conta arquivada some da seleção e mantém o histórico | document | docs/requirements/rules.md | RN-0025 | 268b31f |
| contas | Excluir ou arquivar uma Conta | Conta "Padrão" só é arquivada com saldo zero | document | docs/requirements/rules.md | RN-0107 | 04b2b8d |
| contas | Excluir ou arquivar uma Conta | Conta de cartão só é arquivada com limite disponível igual ao limite | document | docs/requirements/rules.md | RN-0108 | 04b2b8d |
| contas | Excluir ou arquivar uma Conta | Não é arquivada com "Previstas" ou repetição "Padrão" sem data final ou com data final futura | document | docs/requirements/rules.md | RN-0109 | 04b2b8d |
| contas | Excluir ou arquivar uma Conta | É possível encerrar de uma vez todas as repetições da Conta | document | docs/requirements/rules.md | RN-0110 | 04b2b8d |
| contas | Excluir ou arquivar uma Conta | Conta arquivada pode ser desarquivada | document | docs/requirements/rules.md | RN-0106 | 04b2b8d |
| contas | O que o cadastro pede | Saldo inicial recusado na Conta de cartão | code | server/src/domain/account/application/use-cases/account-fields-by-group-type.ts | findFieldIncompatibleWithGroupType | ccda028 |
| contas | O que o cadastro pede | Saldo inicial da Conta "Padrão" é 0 quando não informado | code | server/src/domain/account/application/use-cases/create-account.ts | CreateAccountUseCase | f44407a |
| contas | O que o cadastro pede | Limite e dias de fechamento e vencimento só na Conta de cartão | document | docs/requirements/rules.md | RN-0185 | ccda028 |
| contas | O que o cadastro pede | Limite e dias recusados na Conta "Padrão" | code | server/src/domain/account/application/use-cases/account-fields-by-group-type.ts | findFieldIncompatibleWithGroupType | ccda028 |
| contas | Mudar o grupo de uma Conta | Grupo só trocado por outro do mesmo tipo | document | docs/requirements/rules.md | RN-0186 | ccda028 |
| contas | Mudar o grupo de uma Conta | Grupo só trocado por outro do mesmo tipo | code | server/src/domain/account/application/use-cases/update-account.ts | UpdateAccountUseCase.resolveTargetGroupId | ccda028 |
| contas | Como o saldo é calculado | Saldo projetado considera as "Previstas" até o fim do mês corrente | document | docs/requirements/rules.md | RN-0205 | ccda028 |
| conta-de-cartao-de-credito | Cartão de crédito no EsliphFinance | Cartão de crédito é Conta de grupo "Cartão de Crédito" | document | docs/glossary.md | Conta | 268b31f |
| conta-de-cartao-de-credito | Cartão de crédito no EsliphFinance | Cartão de Débito é meio de pagamento, não Conta | document | docs/requirements/rules.md | RN-0026 | 268b31f |
| conta-de-cartao-de-credito | O que o cadastro pede | Limite, dia de fechamento e dia de vencimento obrigatórios | document | docs/requirements/rules.md | RN-0019 | 268b31f |
| conta-de-cartao-de-credito | O que o cadastro pede | Dias de 1 a 31, ajustados ao último dia do mês | document | docs/requirements/rules.md | RN-0020 | 268b31f |
| conta-de-cartao-de-credito | O que o cadastro pede | Significado de dia de fechamento e dia de vencimento | document | docs/glossary.md | Dia de fechamento; Dia de vencimento | 268b31f |
| conta-de-cartao-de-credito | Saldo e limite disponível | Sem saldo; controlada por limite e Faturas | document | docs/requirements/rules.md | RN-0022 | 268b31f |
| conta-de-cartao-de-credito | Saldo e limite disponível | Limite disponível = limite − saldo devedor da Fatura "Aberta", das Faturas fechadas não vencidas e das parcelas atribuídas a Faturas futuras | document | docs/requirements/rules.md | RN-0023 | 04b2b8d |
| conta-de-cartao-de-credito | Saldo e limite disponível | Saldo devedor = valor total − pagamentos | document | docs/requirements/rules.md | RN-0091 | 04b2b8d |
| conta-de-cartao-de-credito | O que o cadastro pede | Limite maior que zero | document | docs/requirements/rules.md | RN-0183 | ccda028 |
| conta-de-cartao-de-credito | O que o cadastro pede | Limite maior que zero | code | server/src/domain/account/enterprise/value-objects/credit-card-terms.ts | CreditCardTerms.create | f44407a |
| conta-de-cartao-de-credito | Mudar o dia de fechamento ou o dia de vencimento | Vale a partir da Fatura seguinte à "Aberta"; as demais mantêm período e vencimento | document | docs/requirements/rules.md | RN-0182 | ccda028 |
| cartao-de-debito | Cartão de Débito no EsliphFinance | Meio de pagamento de Conta "Padrão", não é Conta | document | docs/requirements/rules.md | RN-0026 | 268b31f |
| cartao-de-debito | O que o cadastro pede | Nome e conta vinculada | document | docs/requirements/rules.md | RN-0027 | 268b31f |
| cartao-de-debito | Como ele afeta o saldo | Transação no débito afeta o saldo da conta vinculada | document | docs/requirements/rules.md | RN-0028 | 268b31f |
| cartao-de-debito | O que o cadastro pede | Nome único entre os Cartões de Débito do usuário, sem distinção de maiúsculas e minúsculas | document | docs/requirements/rules.md | RN-0139 | 04b2b8d |
| cartao-de-debito | Usar o Cartão de Débito numa despesa | Despesa em Conta "Padrão" pode indicar o Cartão de Débito vinculado a ela | document | docs/requirements/rules.md | RN-0102 | 04b2b8d |
| cartao-de-debito | Excluir, arquivar e desarquivar | Com Transações não é excluído, pode ser arquivado | document | docs/requirements/rules.md | RN-0103 | 04b2b8d |
| cartao-de-debito | Excluir, arquivar e desarquivar | Arquivado some da seleção e mantém o histórico | document | docs/requirements/rules.md | RN-0104 | 04b2b8d |
| cartao-de-debito | Excluir, arquivar e desarquivar | Arquivado pode ser desarquivado | document | docs/requirements/rules.md | RN-0105 | 04b2b8d |
| categorias-e-subcategorias | Categorias, subcategorias e natureza | Receita e Despesa exigem Categoria, exceto a Transação importada "A classificar" | document | docs/requirements/rules.md | RN-0042 | ccda028 |
| categorias-e-subcategorias | O que o cadastro pede | Nome, natureza, ícone e cor | document | docs/requirements/rules.md | RN-0029 | 268b31f |
| categorias-e-subcategorias | Natureza | Naturezas "Receita", "Despesa" e "Ambas" | document | docs/requirements/rules.md | RN-0030 | 268b31f |
| categorias-e-subcategorias | Natureza | A natureza precisa ser compatível com o tipo da Transação | document | docs/requirements/rules.md | RN-0042 | ccda028 |
| categorias-e-subcategorias | Subcategorias | Categoria pode ser subcategoria de outra | document | docs/requirements/rules.md | RN-0031 | 268b31f |
| categorias-e-subcategorias | Subcategorias | Um só nível de subcategoria | document | docs/requirements/rules.md | RN-0032 | 268b31f |
| categorias-e-subcategorias | Subcategorias | Natureza da subcategoria igual à da Categoria; com Categoria "Ambas", qualquer natureza | document | docs/requirements/rules.md | RN-0033 | ccda028 |
| categorias-e-subcategorias | Excluir, arquivar e desarquivar | Com Transações, subcategorias ou Orçamentos não exclui, pode arquivar | document | docs/requirements/rules.md | RN-0034 | 04b2b8d |
| categorias-e-subcategorias | Excluir, arquivar e desarquivar | Arquivada some da seleção e mantém o histórico | document | docs/requirements/rules.md | RN-0035 | 268b31f |
| categorias-e-subcategorias | Excluir, arquivar e desarquivar | Arquivada pode ser desarquivada | document | docs/requirements/rules.md | RN-0083 | 268b31f |
| categorias-e-subcategorias | Excluir, arquivar e desarquivar | Subcategoria de Categoria arquivada some da seleção | document | docs/requirements/rules.md | RN-0084 | 268b31f |
| categorias-e-subcategorias | O que o cadastro pede | Nome único no mesmo nível, sem distinção de maiúsculas e minúsculas | document | docs/requirements/rules.md | RN-0141 | 04b2b8d |
| categorias-e-subcategorias | Categorias, subcategorias e natureza | Importada sem Categoria sugerida fica "A classificar" | document | docs/requirements/rules.md | RN-0164 | ccda028 |
| categorias-e-subcategorias | Subcategorias | Natureza da subcategoria igual à da Categoria; com Categoria "Ambas", qualquer natureza | code | server/src/domain/category/enterprise/entities/category.ts | Category.isSubcategoryNatureCompatible | 7181c7c |
| categorias-e-subcategorias | Natureza | Natureza não muda com Transações ou subcategorias incompatíveis | document | docs/requirements/rules.md | RN-0184 | ccda028 |
| categorias-e-subcategorias | Natureza | Natureza não muda com subcategorias incompatíveis | code | server/src/domain/category/application/use-cases/update-category.ts | UpdateCategoryUseCase.validateHierarchy | 7181c7c |
| tags | O que o cadastro pede | Nome | document | docs/requirements/rules.md | RN-0036 | 268b31f |
| tags | Como as Tags funcionam | Nenhuma, uma ou várias Tags por Transação | document | docs/requirements/rules.md | RN-0037 | 268b31f |
| tags | Como as Tags funcionam | Tags independentes da hierarquia de Categorias | document | docs/requirements/rules.md | RN-0038 | 268b31f |
| tags | O que o cadastro pede | Nome único entre as Tags do usuário, sem distinção de maiúsculas e minúsculas | document | docs/requirements/rules.md | RN-0140 | 04b2b8d |
| tags | Excluir uma Tag | A Tag excluída sai das Transações que a tinham | document | docs/requirements/rules.md | RN-0115 | 04b2b8d |
| transacoes | Os três tipos de Transação | Tipos "Receita", "Despesa" e "Transferência" | document | docs/requirements/rules.md | RN-0039 | 268b31f |
| transacoes | Os três tipos de Transação | Transferência move dinheiro entre Contas do mesmo dono | document | docs/glossary.md | Transferência | 268b31f |
| transacoes | O que a Transação pede | Data, valor, descrição opcional, conta, tipo, situação e origem | document | docs/requirements/rules.md | RN-0040 | ccda028 |
| transacoes | O que a Transação pede | Situações "Prevista" e "Efetivada" | document | docs/requirements/rules.md | RN-0048 | 268b31f |
| transacoes | O que a Transação pede | Valor maior que zero, sinal pelo tipo | document | docs/requirements/rules.md | RN-0041 | 268b31f |
| transacoes | O que a Transação pede | Categoria obrigatória em Receita e Despesa, com natureza compatível, exceto a importada "A classificar" | document | docs/requirements/rules.md | RN-0042 | ccda028 |
| transacoes | O que a Transação pede | Transferência sem Categoria | document | docs/requirements/rules.md | RN-0043 | 268b31f |
| transacoes | O que a Transação pede | Valores exibidos com duas casas decimais | document | docs/requirements/non-functional.md | RNF-0004 | 268b31f |
| transacoes | O que a Transação pede | Tags na Transação | document | docs/requirements/rules.md | RN-0037 | 268b31f |
| transacoes | O que a Transação pede | Anexos na Transação | document | docs/requirements/rules.md | RN-0051 | 268b31f |
| transacoes | Mudar o tipo de uma Transação | Não se muda o tipo de ou para Transferência na edição | document | docs/requirements/rules.md | RN-0089 | 268b31f |
| transacoes | O que a Transação pede | Data é dia do calendário, sem horário | document | docs/requirements/rules.md | RN-0128 | 04b2b8d |
| transacoes | O que a Transação pede | Despesa em Conta "Padrão" pode indicar o Cartão de Débito vinculado a ela | document | docs/requirements/rules.md | RN-0102 | 04b2b8d |
| transacoes | Excluir uma Transação | Exclusão definitiva, que remove estornos e anexos, exceto a da Transação importada | document | docs/requirements/rules.md | RN-0101 | ccda028 |
| transacoes | O que a Transação pede | Origens "Manual", "Assistente" e "Open Finance" | document | docs/requirements/rules.md | RN-0155 | ccda028 |
| transacoes | O que a Transação pede | Origem é o caminho por onde a Transação foi registrada | document | docs/glossary.md | Origem da Transação | ccda028 |
| transacoes | O que a Transação pede | Origem definida na criação e não alterável | document | docs/requirements/rules.md | RN-0156 | ccda028 |
| transacoes | O que a Transação pede | Importada sem Categoria sugerida fica "A classificar" | document | docs/requirements/rules.md | RN-0164 | ccda028 |
| transacoes | Excluir uma Transação | Importada excluída fica ignorada: fora do saldo e dos relatórios, não volta do banco | document | docs/requirements/rules.md | RN-0167 | ccda028 |
| transacoes | Excluir uma Transação | Transação unida a uma importada segue a exclusão da importada | document | docs/requirements/rules.md | RN-0170 | ccda028 |
| transacoes | Mudar o tipo de uma Transação | Tipo de Transação com estornos não pode ser alterado | document | docs/requirements/rules.md | RN-0191 | ccda028 |
| transacoes | Conta, Categoria ou Cartão de Débito arquivado | Não se cria nem se altera Transação para usar item arquivado; os demais dados de quem já o usa podem mudar | document | docs/requirements/rules.md | RN-0188 | ccda028 |
| transacoes | Conta, Categoria ou Cartão de Débito arquivado | Subcategoria de Categoria arquivada segue a mesma restrição | document | docs/requirements/rules.md | RN-0189 | ccda028 |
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
| transacao-prevista-e-efetivada | Situação ao criar a Transação | Data futura → "Prevista"; hoje ou antes → "Efetivada" | document | docs/requirements/rules.md | RN-0049 | 04b2b8d |
| transacao-prevista-e-efetivada | Situação ao criar a Transação | Hoje ou antes pode ser configurada para nascer "Prevista" | document | docs/requirements/rules.md | RN-0130 | 04b2b8d |
| transacao-prevista-e-efetivada | Situação ao criar a Transação | Data futura não pode estar "Efetivada" | document | docs/requirements/rules.md | RN-0131 | 04b2b8d |
| transacao-prevista-e-efetivada | Situação ao criar a Transação | O dia de hoje é o do fuso horário do usuário | document | docs/requirements/rules.md | RN-0129 | 04b2b8d |
| transacao-prevista-e-efetivada | Saldo e saldo projetado | "Efetivadas" no saldo, "Previstas" no saldo projetado | document | docs/requirements/rules.md | RN-0050 | 268b31f |
| transacao-prevista-e-efetivada | Efetivar uma Transação | Efetivar = "Prevista" → "Efetivada" | document | docs/glossary.md | Efetivação | 268b31f |
| transacao-prevista-e-efetivada | Efetivar uma Transação | Só "Prevista" pode ser efetivada | document | docs/requirements/rules.md | RN-0086 | 268b31f |
| transacao-prevista-e-efetivada | Efetivar uma Transação | Data real informada na efetivação | document | docs/requirements/rules.md | RN-0088 | 268b31f |
| transacao-prevista-e-efetivada | Reverter uma Transação | Reverter = "Efetivada" → "Prevista" | document | docs/glossary.md | Reversão | 268b31f |
| transacao-prevista-e-efetivada | Reverter uma Transação | Só "Efetivada" pode ser revertida | document | docs/requirements/rules.md | RN-0087 | 268b31f |
| transacao-prevista-e-efetivada | Saldo e saldo projetado | Saldo projetado considera as "Previstas" até o fim do mês corrente | document | docs/requirements/rules.md | RN-0205 | ccda028 |
| transacao-prevista-e-efetivada | Efetivar uma Transação | Na Conta de cartão não conectada, efetivação automática na data; na "Padrão", manual | document | docs/requirements/rules.md | RN-0187 | ccda028 |
| transacao-prevista-e-efetivada | Reverter uma Transação | Transação com estornos não pode ser revertida | document | docs/requirements/rules.md | RN-0190 | ccda028 |
| faturas-do-cartao-de-credito | Faturas do cartão de crédito | Fatura reúne os lançamentos da Conta de cartão num período de fechamento | document | docs/glossary.md | Fatura | 268b31f |
| faturas-do-cartao-de-credito | Lançamento no cartão de crédito | Lançamento no cartão não afeta saldo e vai para Fatura | document | docs/requirements/rules.md | RN-0052 | 268b31f |
| faturas-do-cartao-de-credito | Em qual Fatura a Transação entra | Fatura pelo período de fechamento; depois do fechamento, a seguinte | document | docs/requirements/rules.md | RN-0053 | 268b31f |
| faturas-do-cartao-de-credito | O que a Fatura mostra | Período, valor total e data de vencimento | document | docs/requirements/rules.md | RN-0054 | 268b31f |
| faturas-do-cartao-de-credito | Situações da Fatura | Aberta, Fechada, Parcialmente Paga, Paga | document | docs/requirements/rules.md | RN-0055 | 268b31f |
| faturas-do-cartao-de-credito | Estorno | Estorno abate o valor total da Fatura cujo período contém a data do estorno | document | docs/requirements/rules.md | RN-0058 | 04b2b8d |
| faturas-do-cartao-de-credito | Situações da Fatura | "Aberta" até o dia de fechamento, "Fechada" no dia seguinte | document | docs/requirements/rules.md | RN-0090 | 04b2b8d |
| faturas-do-cartao-de-credito | Situações da Fatura | Fechada é "Paga" com saldo devedor ≤ 0 e "Parcialmente Paga" com pagamento e saldo devedor positivo | document | docs/requirements/rules.md | RN-0092 | 04b2b8d |
| faturas-do-cartao-de-credito | Saldo devedor e saldo anterior | Saldo devedor = valor total − pagamentos | document | docs/requirements/rules.md | RN-0091 | 04b2b8d |
| faturas-do-cartao-de-credito | Saldo devedor e saldo anterior | Saldo devedor negativo quando o pagamento excede o valor total | document | docs/glossary.md | Saldo devedor | 04b2b8d |
| faturas-do-cartao-de-credito | Saldo devedor e saldo anterior | Saldo devedor da Fatura vencida entra na seguinte como saldo anterior, sem ser Transação | document | docs/requirements/rules.md | RN-0094 | 04b2b8d |
| faturas-do-cartao-de-credito | Saldo devedor e saldo anterior | Saldo anterior como dívida ou crédito | document | docs/glossary.md | Saldo anterior | 04b2b8d |
| faturas-do-cartao-de-credito | Mudar lançamentos de uma Fatura fechada | Lançamentos de Fatura fechada podem mudar, com valor total e situação recalculados | document | docs/requirements/rules.md | RN-0093 | 04b2b8d |
| faturas-do-cartao-de-credito | Quando a Fatura vence | Vence na primeira ocorrência do dia de vencimento depois do fechamento | document | docs/requirements/rules.md | RN-0181 | ccda028 |
| faturas-do-cartao-de-credito | Receita no cartão de crédito | Receita no cartão abate o valor total da Fatura e continua no total de receitas | document | docs/requirements/rules.md | RN-0196 | ccda028 |
| pagar-fatura | Pagar a Fatura do cartão de crédito | É possível ver e pagar Faturas | document | docs/requirements/functional.md | RF-0009 | 268b31f |
| pagar-fatura | Como o pagamento funciona | Operação própria que debita Conta "Padrão" e abate a Fatura; não é Transferência | document | docs/requirements/rules.md | RN-0056 | 268b31f |
| pagar-fatura | Pagamento parcial e antecipado | Pagamento parcial e antecipado | document | docs/requirements/rules.md | RN-0057 | 268b31f |
| pagar-fatura | Como o pagamento funciona | O pagamento sai do saldo da Conta debitada | document | docs/requirements/rules.md | RN-0021 | 04b2b8d |
| pagar-fatura | A situação da Fatura depois do pagamento | "Parcialmente Paga" e "Paga" pelo saldo devedor da Fatura fechada | document | docs/requirements/rules.md | RN-0092 | 04b2b8d |
| pagar-fatura | Pagar mais do que o valor da Fatura | Saldo devedor negativo quando o pagamento excede o valor total | document | docs/glossary.md | Saldo devedor | 04b2b8d |
| pagar-fatura | Pagar mais do que o valor da Fatura | Saldo devedor da Fatura vencida entra na seguinte como saldo anterior | document | docs/requirements/rules.md | RN-0094 | 04b2b8d |
| pagar-fatura | Pagar mais do que o valor da Fatura | Saldo anterior negativo é crédito | document | docs/glossary.md | Saldo anterior | 04b2b8d |
| pagar-fatura | Alterar ou excluir um pagamento | Pagamento pode ser alterado e excluído, com recálculo | document | docs/requirements/rules.md | RN-0195 | ccda028 |
| repeticao-de-transacoes | Repetir uma Transação | Transação pode ser marcada para repetir | document | docs/requirements/rules.md | RN-0059 | 268b31f |
| repeticao-de-transacoes | Repetir uma Transação | Tipos "Padrão" e "Parcelas" | document | docs/requirements/rules.md | RN-0060 | 268b31f |
| repeticao-de-transacoes | Repetir uma Transação | "Padrão" indefinida; "Parcelas" com quantidade definida | document | docs/glossary.md | Parcelamento | 268b31f |
| repeticao-de-transacoes | Repetição do tipo Padrão | Indefinida, com data final opcional | document | docs/requirements/rules.md | RN-0062 | 268b31f |
| repeticao-de-transacoes | Repetição do tipo Padrão | Lista de frequências | document | docs/requirements/rules.md | RN-0061 | 268b31f |
| repeticao-de-transacoes | Editar ou excluir uma ocorrência | Escopos "Somente esta", "Esta e as futuras", "Todas" | document | docs/requirements/rules.md | RN-0066 | 268b31f |
| repeticao-de-transacoes | Editar ou excluir uma ocorrência | Ocorrência editada sozinha é exceção | document | docs/requirements/rules.md | RN-0067 | 268b31f |
| repeticao-de-transacoes | Repetição do tipo Padrão | "Dias da Semana" é de segunda a sexta, inclusive feriados | document | docs/requirements/rules.md | RN-0198 | ccda028 |
| repeticao-de-transacoes | Repetição do tipo Padrão | "Fim de Semana" é sábado e domingo | document | docs/requirements/rules.md | RN-0199 | ccda028 |
| repeticao-de-transacoes | Repetição do tipo Padrão | Dia que não existe no mês vai para o último dia, mantendo o original nas seguintes | document | docs/requirements/rules.md | RN-0200 | ccda028 |
| repeticao-de-transacoes | Repetição do tipo Padrão | Próximas ocorrências contam como "Previstas" em todas as regras | document | docs/requirements/rules.md | RN-0204 | ccda028 |
| parcelamento | Parcelar uma Transação | Parcelar é repetição do tipo "Parcelas" | document | docs/requirements/rules.md | RN-0060 | 268b31f |
| parcelamento | Como o parcelamento funciona | Mínimo de 2 parcelas; cada uma é Transação identificada por número e total | document | docs/requirements/rules.md | RN-0064 | 268b31f |
| parcelamento | Arredondamento | Diferença de arredondamento na primeira parcela | document | docs/requirements/rules.md | RN-0065 | 268b31f |
| parcelamento | Antecipar parcelas | Parcelas podem ser antecipadas e quitadas | document | docs/requirements/rules.md | RN-0068 | 268b31f |
| parcelamento | Data das parcelas | Primeira na data da Transação, as demais no mesmo dia dos meses seguintes, ajustado ao último dia | document | docs/requirements/rules.md | RN-0197 | ccda028 |
| parcelamento | Editar o valor das parcelas | Valor informado é o de cada parcela, sem redistribuir o arredondamento; o total é a soma | document | docs/requirements/rules.md | RN-0201 | ccda028 |
| parcelamento | Antecipar parcelas | Parcelas escolhidas passam à data da operação, separadas; no cartão, à Fatura dessa data | document | docs/requirements/rules.md | RN-0202 | ccda028 |
| parcelamento | Antecipar parcelas | Antecipação admite desconto, abatido do valor das parcelas | document | docs/requirements/rules.md | RN-0203 | ccda028 |
| orcamentos | Orçamento por Categoria | Valor limite mensal de gasto de uma Categoria e suas subcategorias | document | docs/glossary.md | Orçamento | 04b2b8d |
| orcamentos | Orçamento por Categoria | Repete a cada mês a partir do mês de início | document | docs/requirements/rules.md | RN-0120 | 04b2b8d |
| orcamentos | Orçamento por Categoria | Sobra ou excesso não passa para o mês seguinte | document | docs/requirements/rules.md | RN-0124 | 04b2b8d |
| orcamentos | O que o cadastro pede | Categoria, mês de início e valor limite | document | docs/requirements/rules.md | RN-0069 | 04b2b8d |
| orcamentos | O que consome o Orçamento | Despesas "Efetivadas" e "Previstas" da Categoria e subcategorias no mês, com ocorrências das repetições | document | docs/requirements/rules.md | RN-0070 | 04b2b8d |
| orcamentos | O que consome o Orçamento | Transferências não consomem | document | docs/requirements/rules.md | RN-0071 | 268b31f |
| orcamentos | Alertas | Alerta no percentual configurável e ao ultrapassar | document | docs/requirements/rules.md | RN-0072 | 268b31f |
| orcamentos | Alertas | Notificação nos dois casos | document | docs/requirements/rules.md | RN-0082 | 268b31f |
| orcamentos | O que o cadastro pede | Uma Categoria tem no máximo um Orçamento | document | docs/requirements/rules.md | RN-0123 | 04b2b8d |
| orcamentos | O que consome o Orçamento | Estorno abate o consumo no período da data do estorno | document | docs/requirements/rules.md | RN-0100 | 04b2b8d |
| orcamentos | O que consome o Orçamento | O período do Orçamento é o mês do calendário | document | docs/requirements/rules.md | RN-0119 | 04b2b8d |
| orcamentos | O que consome o Orçamento | Ajuste de saldo não consome Orçamento | document | docs/requirements/rules.md | RN-0135 | 04b2b8d |
| orcamentos | Mudar o valor limite | Alteração vale do mês corrente em diante e preserva os meses anteriores | document | docs/requirements/rules.md | RN-0121 | 04b2b8d |
| orcamentos | Mudar o valor limite | Alteração só para um mês específico | document | docs/requirements/rules.md | RN-0122 | 04b2b8d |
| orcamentos | Excluir um Orçamento | Exclusão não afeta as Transações da Categoria | document | docs/requirements/rules.md | RN-0117 | 04b2b8d |
| orcamentos | Excluir um Orçamento | Categoria com Orçamento não é excluída | document | docs/requirements/rules.md | RN-0034 | 04b2b8d |
| metas | Metas | Valor alvo a juntar numa Conta vinculada de grupo "Padrão", exclusiva da Meta | document | docs/glossary.md | Meta | 04b2b8d |
| metas | Metas | Conta vinculada de grupo "Padrão" | document | docs/requirements/rules.md | RN-0125 | 04b2b8d |
| metas | Metas | Uma Conta vinculada a no máximo uma Meta | document | docs/requirements/rules.md | RN-0126 | 04b2b8d |
| metas | O que o cadastro pede | Nome, valor alvo, data alvo opcional, conta vinculada | document | docs/requirements/rules.md | RN-0073 | 268b31f |
| metas | Como o progresso é medido | Saldo da conta vinculada em relação ao valor alvo | document | docs/requirements/rules.md | RN-0074 | 268b31f |
| metas | O que o cadastro pede | Conta vinculada de grupo "Padrão" | document | docs/requirements/rules.md | RN-0125 | 04b2b8d |
| metas | O que o cadastro pede | Conta vinculada a no máximo uma Meta | document | docs/requirements/rules.md | RN-0126 | 04b2b8d |
| metas | Como o progresso é medido | Notificação quando o progresso atinge o valor alvo | document | docs/requirements/rules.md | RN-0127 | 04b2b8d |
| metas | Excluir uma Meta | Exclusão não afeta a conta vinculada nem o saldo dela | document | docs/requirements/rules.md | RN-0116 | 04b2b8d |
| metas | Excluir uma Meta | Conta com Meta não é excluída | document | docs/requirements/rules.md | RN-0024 | 04b2b8d |
| lancamentos-favoritos | Lançamentos Favoritos | Guarda dados pré-preenchidos para registro rápido | document | docs/requirements/rules.md | RN-0075 | 268b31f |
| lancamentos-favoritos | Lançamentos Favoritos | Transação gerada pode ser editada antes da confirmação | document | docs/requirements/rules.md | RN-0076 | 268b31f |
| lancamentos-favoritos | Lançamentos Favoritos | Exclusão não afeta as Transações geradas | document | docs/requirements/rules.md | RN-0118 | 04b2b8d |
| comprovantes | Anexar comprovantes às Transações | É possível anexar comprovantes | document | docs/requirements/functional.md | RF-0013 | 268b31f |
| comprovantes | Anexar comprovantes às Transações | Transação pode ter anexos | document | docs/requirements/rules.md | RN-0051 | 268b31f |
| comprovantes | Anexar comprovantes às Transações | A exclusão definitiva da Transação remove os anexos; a importada não é excluída de vez | document | docs/requirements/rules.md | RN-0101 | ccda028 |
| comprovantes | Anexar comprovantes às Transações | Importada excluída fica ignorada | document | docs/requirements/rules.md | RN-0167 | ccda028 |
| painel-e-relatorios | Painel e relatórios | Painel com indicadores e relatórios | document | docs/requirements/functional.md | RF-0014 | 268b31f |
| painel-e-relatorios | O que o painel mostra | Saldo consolidado | document | docs/requirements/rules.md | RN-0078 | 04b2b8d |
| painel-e-relatorios | O que o painel mostra | Receitas e despesas do mês selecionado, efetivado separado do previsto | document | docs/requirements/rules.md | RN-0142 | 04b2b8d |
| painel-e-relatorios | O que o painel mostra | Gastos por Categoria do mês selecionado, efetivado separado do previsto | document | docs/requirements/rules.md | RN-0143 | 04b2b8d |
| painel-e-relatorios | O que o painel mostra | Evolução mensal das receitas e das despesas | document | docs/requirements/rules.md | RN-0144 | 04b2b8d |
| painel-e-relatorios | Saldo consolidado | Soma dos saldos das Contas não arquivadas de grupos "Padrão" | document | docs/requirements/rules.md | RN-0077 | 268b31f |
| painel-e-relatorios | Saldo consolidado | Contas de cartão não têm saldo | document | docs/requirements/rules.md | RN-0022 | 268b31f |
| painel-e-relatorios | Transferências nos relatórios | Fora dos totais de receita e despesa | document | docs/requirements/rules.md | RN-0047 | 268b31f |
| painel-e-relatorios | Projeção de fluxo de caixa | Considera "Previstas" e ocorrências futuras das repetições | document | docs/requirements/rules.md | RN-0079 | 268b31f |
| painel-e-relatorios | Estornos e ajustes de saldo nos relatórios | Estorno abate as despesas da Categoria no período da sua data e fica fora das receitas | document | docs/requirements/rules.md | RN-0099 | 04b2b8d |
| painel-e-relatorios | Estornos e ajustes de saldo nos relatórios | Ajuste de saldo fora dos totais de receita e despesa | document | docs/requirements/rules.md | RN-0134 | 04b2b8d |
| painel-e-relatorios | Transações "A classificar" nos relatórios | Importada sem Categoria sugerida fica "A classificar" | document | docs/requirements/rules.md | RN-0164 | ccda028 |
| painel-e-relatorios | Transações "A classificar" nos relatórios | "A classificar" à parte nos totais por Categoria | document | docs/requirements/rules.md | RN-0165 | ccda028 |
| painel-e-relatorios | O que o painel mostra | Gastos da subcategoria somados aos da Categoria, com detalhe por subcategoria | document | docs/requirements/rules.md | RN-0211 | ccda028 |
| painel-e-relatorios | O que o painel mostra | Evolução mensal: mês corrente e 5 anteriores | document | docs/requirements/rules.md | RN-0210 | ccda028 |
| painel-e-relatorios | Projeção de fluxo de caixa | Cobre o mês corrente e os 5 seguintes | document | docs/requirements/rules.md | RN-0206 | ccda028 |
| painel-e-relatorios | Projeção de fluxo de caixa | Parte do saldo consolidado | document | docs/requirements/rules.md | RN-0207 | ccda028 |
| painel-e-relatorios | Projeção de fluxo de caixa | Saldo devedor da Fatura como saída no vencimento | document | docs/requirements/rules.md | RN-0208 | ccda028 |
| painel-e-relatorios | Projeção de fluxo de caixa | Saldo devedor é o valor que falta pagar na Fatura | document | docs/glossary.md | Saldo devedor | ccda028 |
| painel-e-relatorios | Projeção de fluxo de caixa | Lançamentos de cartão não entram um a um | document | docs/requirements/rules.md | RN-0209 | ccda028 |
| notificacoes | Notificações do EsliphFinance | Vencimento de Faturas | document | docs/requirements/rules.md | RN-0080 | 268b31f |
| notificacoes | Notificações do EsliphFinance | Transações "Previstas" do dia | document | docs/requirements/rules.md | RN-0081 | 268b31f |
| notificacoes | Notificações do EsliphFinance | Orçamento no percentual ou ultrapassado | document | docs/requirements/rules.md | RN-0082 | 268b31f |
| notificacoes | Notificações do EsliphFinance | Meta que atingiu o valor alvo | document | docs/requirements/rules.md | RN-0127 | 04b2b8d |
| notificacoes | Notificações do EsliphFinance | Fim da validade do consentimento de uma conexão, 7 dias antes | document | docs/requirements/rules.md | RN-0176 | ccda028 |
| estornos | Estorno de uma despesa | Devolução total ou parcial de uma Despesa, ligada a ela e na mesma Conta | document | docs/requirements/rules.md | RN-0095 | 04b2b8d |
| estornos | Estorno de uma despesa | Não é receita nem reversão | document | docs/glossary.md | Estorno | 04b2b8d |
| estornos | Estorno de uma despesa | Reverter = "Efetivada" → "Prevista" | document | docs/glossary.md | Reversão | 268b31f |
| estornos | O que o estorno pede | Data, valor e transação estornada | document | docs/requirements/rules.md | RN-0096 | 04b2b8d |
| estornos | O que o estorno pede | Data é dia do calendário, sem horário | document | docs/requirements/rules.md | RN-0128 | 04b2b8d |
| estornos | Quando é possível estornar | Só despesa "Efetivada" | document | docs/requirements/rules.md | RN-0097 | 04b2b8d |
| estornos | Quando é possível estornar | Soma dos estornos ≤ valor da despesa | document | docs/requirements/rules.md | RN-0098 | 04b2b8d |
| estornos | O que o estorno muda | Estorno soma ao saldo da Conta | document | docs/requirements/rules.md | RN-0021 | 04b2b8d |
| estornos | O que o estorno muda | Abate o valor total da Fatura cujo período contém a data do estorno | document | docs/requirements/rules.md | RN-0058 | 04b2b8d |
| estornos | O que o estorno muda | Abate as despesas da Categoria no período da sua data e fica fora das receitas | document | docs/requirements/rules.md | RN-0099 | 04b2b8d |
| estornos | O que o estorno muda | Abate o consumo do Orçamento no período da sua data | document | docs/requirements/rules.md | RN-0100 | 04b2b8d |
| estornos | O que o estorno muda | O período do Orçamento é o mês do calendário | document | docs/requirements/rules.md | RN-0119 | 04b2b8d |
| estornos | Excluir a despesa estornada | Exclusão definitiva da Transação remove os estornos; a importada não é excluída de vez | document | docs/requirements/rules.md | RN-0101 | ccda028 |
| estornos | Excluir a despesa estornada | Importada excluída fica ignorada | document | docs/requirements/rules.md | RN-0167 | ccda028 |
| estornos | Alterar ou excluir um estorno | Estorno pode ser alterado e excluído, com recálculo | document | docs/requirements/rules.md | RN-0193 | ccda028 |
| estornos | Mudar a despesa estornada | Despesa com estornos não pode ser revertida | document | docs/requirements/rules.md | RN-0190 | ccda028 |
| estornos | Mudar a despesa estornada | Tipo da despesa com estornos não pode ser alterado | document | docs/requirements/rules.md | RN-0191 | ccda028 |
| estornos | Mudar a despesa estornada | Valor da despesa não fica abaixo da soma dos estornos | document | docs/requirements/rules.md | RN-0192 | ccda028 |
| ajuste-de-saldo | Ajustar o saldo de uma Conta para o saldo real | Informar o saldo real de Conta "Padrão" registra um ajuste com a diferença | document | docs/requirements/rules.md | RN-0132 | 04b2b8d |
| ajuste-de-saldo | Ajustar o saldo de uma Conta para o saldo real | Contas de cartão não têm saldo | document | docs/requirements/rules.md | RN-0022 | 268b31f |
| ajuste-de-saldo | O que o ajuste de saldo guarda | Data, conta e valor da diferença | document | docs/requirements/rules.md | RN-0133 | 04b2b8d |
| ajuste-de-saldo | Como o ajuste de saldo se comporta | O ajuste entra no saldo | document | docs/requirements/rules.md | RN-0021 | 04b2b8d |
| ajuste-de-saldo | Como o ajuste de saldo se comporta | Não muda o saldo inicial; sem Categoria, ao contrário da Transação | document | docs/glossary.md | Ajuste de saldo | 04b2b8d |
| ajuste-de-saldo | Como o ajuste de saldo se comporta | Fora dos totais de receita e despesa | document | docs/requirements/rules.md | RN-0134 | 04b2b8d |
| ajuste-de-saldo | Como o ajuste de saldo se comporta | Não consome Orçamento | document | docs/requirements/rules.md | RN-0135 | 04b2b8d |
| ajuste-de-saldo | Como o ajuste de saldo se comporta | Saldo de Conta "Padrão" pode ser negativo | document | docs/requirements/rules.md | RN-0136 | 04b2b8d |
| ajuste-de-saldo | Como o ajuste de saldo se comporta | Conta com ajustes não é excluída, pode ser arquivada | document | docs/requirements/rules.md | RN-0024 | 04b2b8d |
| ajuste-de-saldo | Ajuste ao conectar a Conta ao banco | Ao fim da primeira importação, ajuste com a diferença entre o saldo do banco e o calculado | document | docs/requirements/rules.md | RN-0162 | ccda028 |
| ajuste-de-saldo | Alterar ou excluir um ajuste de saldo | Ajuste pode ser alterado e excluído, com recálculo | document | docs/requirements/rules.md | RN-0194 | ccda028 |
| encerrar-repeticoes-da-conta | Encerrar todas as repetições de uma Conta de uma vez | Encerrar numa só operação todas as repetições da Conta | document | docs/requirements/rules.md | RN-0110 | 04b2b8d |
| encerrar-repeticoes-da-conta | O que o encerramento faz | Repetições "Padrão" ganham data final na data da operação | document | docs/requirements/rules.md | RN-0111 | 04b2b8d |
| encerrar-repeticoes-da-conta | O que o encerramento faz | Parcelas "Previstas" com data futura são excluídas | document | docs/requirements/rules.md | RN-0112 | 04b2b8d |
| encerrar-repeticoes-da-conta | Confirmação | O encerramento é ação de risco | document | docs/requirements/rules.md | RN-0113 | 04b2b8d |
| encerrar-repeticoes-da-conta | Confirmação | Ação de risco exige confirmação explícita | document | docs/requirements/rules.md | RN-0114 | 04b2b8d |
| encerrar-repeticoes-da-conta | Encerramento e arquivamento da Conta | Não é arquivada com "Previstas" ou repetição "Padrão" sem data final ou com data final futura | document | docs/requirements/rules.md | RN-0109 | 04b2b8d |
| encerrar-repeticoes-da-conta | Encerramento e arquivamento da Conta | O encerramento só destrava o arquivamento | document | docs/glossary.md | Encerramento das repetições | 04b2b8d |
| datas-e-fuso-horario | Data da Transação e do estorno | Datas de calendário, sem horário | document | docs/requirements/rules.md | RN-0128 | 04b2b8d |
| datas-e-fuso-horario | Data da Transação e do estorno | Não sofrem conversão de fuso | document | docs/glossary.md | Data de calendário | 04b2b8d |
| datas-e-fuso-horario | O dia de hoje | O dia de hoje é o do fuso horário do usuário | document | docs/requirements/rules.md | RN-0129 | 04b2b8d |
| datas-e-fuso-horario | O dia de hoje | Exemplo: data futura → "Prevista"; hoje ou antes → "Efetivada" | document | docs/requirements/rules.md | RN-0049 | 04b2b8d |
| datas-e-fuso-horario | Fuso horário da conta de usuário | Informado no cadastro, padrão "America/Sao_Paulo" | document | docs/requirements/rules.md | RN-0001 | 04b2b8d |
| assistente | Assistente do EsliphFinance | Assistente que responde dúvidas e faz operações no app | document | docs/requirements/functional.md | RF-0018 | c665698 |
| assistente | Dúvidas sobre como o app funciona | Responde com base na documentação publicada | document | docs/requirements/rules.md | RN-0145 | ccda028 |
| assistente | Dúvidas sobre como o app funciona | Fora da documentação, diz que não sabe | document | docs/requirements/rules.md | RN-0146 | ccda028 |
| assistente | Dúvidas sobre o seu dinheiro | Responde sobre os registros, só os do próprio usuário | document | docs/requirements/rules.md | RN-0147 | ccda028 |
| assistente | Dúvidas sobre o seu dinheiro | Valores informados são os calculados pelo app | document | docs/requirements/rules.md | RN-0148 | ccda028 |
| assistente | Dúvidas sobre o seu dinheiro | Não recomenda comprar ou vender ativo específico | document | docs/requirements/rules.md | RN-0149 | ccda028 |
| assistente | Operações pelo assistente | Executa as operações que o usuário pode fazer, com as mesmas regras | document | docs/requirements/rules.md | RN-0150 | ccda028 |
| assistente | Operações pelo assistente | Mostra o que vai fazer e só executa após confirmação | document | docs/requirements/rules.md | RN-0151 | ccda028 |
| assistente | Operações pelo assistente | Transação registrada pelo assistente tem origem "Assistente" | document | docs/requirements/rules.md | RN-0155 | ccda028 |
| assistente | Operações pelo assistente | Origem é o caminho por onde a Transação foi registrada | document | docs/glossary.md | Origem da Transação | ccda028 |
| assistente | Operações pelo assistente | Não executa ações de risco | document | docs/requirements/rules.md | RN-0152 | ccda028 |
| assistente | Operações pelo assistente | Encerrar todas as repetições de uma Conta é ação de risco | document | docs/requirements/rules.md | RN-0113 | 04b2b8d |
| assistente | Operações pelo assistente | O usuário encerra as repetições de uma Conta no app | document | docs/requirements/rules.md | RN-0110 | 04b2b8d |
| assistente | Consentimento para usar o assistente | Consentimento prévio ao envio dos dados ao provedor do modelo | document | docs/requirements/rules.md | RN-0153 | ccda028 |
| assistente | Consentimento para usar o assistente | Revogar a qualquer momento desativa o assistente | document | docs/requirements/rules.md | RN-0154 | ccda028 |
| conectar-conta-ao-banco | Conectar uma Conta ao banco pelo Open Finance | Conta pode ser conectada à instituição pelo Open Finance | document | docs/requirements/rules.md | RN-0157 | ccda028 |
| conectar-conta-ao-banco | Conectar uma Conta ao banco pelo Open Finance | Movimentações trazidas automaticamente como Transações | document | docs/requirements/functional.md | RF-0019 | c665698 |
| conectar-conta-ao-banco | Como a conexão funciona | Consentimento dado na própria instituição | document | docs/requirements/rules.md | RN-0157 | ccda028 |
| conectar-conta-ao-banco | Como a conexão funciona | O app não guarda credenciais bancárias | document | docs/requirements/non-functional.md | RNF-0010 | c665698 |
| conectar-conta-ao-banco | Como a conexão funciona | Data inicial escolhida, padrão o dia da conexão | document | docs/requirements/rules.md | RN-0160 | ccda028 |
| conectar-conta-ao-banco | Como a conexão funciona | Sincronização automática ao menos uma vez por dia | document | docs/requirements/non-functional.md | RNF-0009 | c665698 |
| conectar-conta-ao-banco | Como a conexão funciona | Chegam como "Efetivadas", origem "Open Finance" | document | docs/requirements/rules.md | RN-0161 | ccda028 |
| conectar-conta-ao-banco | Como a conexão funciona | Ajuste de saldo ao fim da primeira importação | document | docs/requirements/rules.md | RN-0162 | ccda028 |
| conectar-conta-ao-banco | Validade do consentimento | Para de trazer ao fim da validade, até renovar | document | docs/requirements/rules.md | RN-0158 | ccda028 |
| conectar-conta-ao-banco | Validade do consentimento | Aviso 7 dias antes do fim da validade | document | docs/requirements/rules.md | RN-0176 | ccda028 |
| conectar-conta-ao-banco | Desconectar | Desconectar a qualquer momento, importadas continuam | document | docs/requirements/rules.md | RN-0159 | ccda028 |
| transacoes-trazidas-do-banco | Transações trazidas do banco pelo Open Finance | Têm origem "Open Finance" | document | docs/requirements/rules.md | RN-0161 | ccda028 |
| transacoes-trazidas-do-banco | Categoria | Recebe a Categoria da última Transação de mesma descrição e tipo | document | docs/requirements/rules.md | RN-0163 | ccda028 |
| transacoes-trazidas-do-banco | Categoria | Sem sugestão, fica "A classificar" | document | docs/requirements/rules.md | RN-0164 | ccda028 |
| transacoes-trazidas-do-banco | Categoria | Única Receita ou Despesa sem Categoria | document | docs/requirements/rules.md | RN-0042 | ccda028 |
| transacoes-trazidas-do-banco | Categoria | "A classificar" à parte nos totais por Categoria | document | docs/requirements/rules.md | RN-0165 | ccda028 |
| transacoes-trazidas-do-banco | Edição | Valor, data e Conta não podem ser alterados | document | docs/requirements/rules.md | RN-0166 | ccda028 |
| transacoes-trazidas-do-banco | Exclusão | Exclusão da importada não é definitiva | document | docs/requirements/rules.md | RN-0101 | ccda028 |
| transacoes-trazidas-do-banco | Exclusão | Ignorada: fora do saldo e dos relatórios, não volta do banco | document | docs/requirements/rules.md | RN-0167 | ccda028 |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Une com a existente de mesmo valor e tipo, data até 3 dias | document | docs/requirements/rules.md | RN-0168 | ccda028 |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Prevista unida passa a Efetivada com a data do banco | document | docs/requirements/rules.md | RN-0169 | ccda028 |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Unida segue edição e exclusão da importada | document | docs/requirements/rules.md | RN-0170 | ccda028 |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Débito e crédito iguais na mesma data entre conectadas viram Transferência | document | docs/requirements/rules.md | RN-0171 | ccda028 |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Débito na Padrão e crédito de pagamento no cartão viram pagamento da Fatura | document | docs/requirements/rules.md | RN-0172 | ccda028 |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Débito igual ao saldo devedor de Fatura fechada não vencida vira pagamento | document | docs/requirements/rules.md | RN-0173 | ccda028 |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Saldo devedor é o valor que falta pagar na Fatura | document | docs/glossary.md | Saldo devedor | 04b2b8d |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Crédito no cartão que não é pagamento vira estorno da despesa de mesma descrição | document | docs/requirements/rules.md | RN-0174 | ccda028 |
| transacoes-trazidas-do-banco | Conciliação: quando o app une lançamentos | Conciliação pode ser desfeita | document | docs/requirements/rules.md | RN-0175 | ccda028 |
