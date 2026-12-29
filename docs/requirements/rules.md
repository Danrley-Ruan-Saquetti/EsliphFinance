# Regras de negócio

## Usuários

### RN-0001 — O cadastro do _Usuário_ deve conter o **nome**, o **e-mail**, a **senha** e o **fuso horário** (Default: "America/Sao_Paulo").

- **status:** active

### RN-0002 — O **e-mail** do _Usuário_ deve ser único no sistema.

- **status:** active

### RN-0003 — A **senha** do _Usuário_ deve conter no mínimo 8 caracteres.

- **status:** active

### RN-0004 — A autenticação do _Usuário_ é realizada por **e-mail** e **senha**, resultando na emissão de um **token de acesso** e de um **token de renovação**.

- **status:** active

### RN-0005 — O **token de acesso** possui prazo de expiração curto, exigindo renovação após o seu vencimento.

- **status:** active

### RN-0006 — O **token de renovação** possui prazo de expiração superior ao do **token de acesso** e permite a emissão de um novo **token de acesso** sem a informação das credenciais.

- **status:** active

### RN-0007 — O **token de renovação** é invalidado após a sua utilização, sendo emitido um novo **token de renovação** em conjunto com o novo **token de acesso**.

- **status:** active

### RN-0008 — O encerramento da sessão pelo _Usuário_ deve invalidar o **token de renovação** correspondente.

- **status:** active

### RN-0009 — A alteração da **senha** exige a informação da **senha** atual e deve invalidar os **tokens de renovação** ativos do _Usuário_.

- **status:** active

### RN-0010 — Todos os registros do sistema pertencem a um _Usuário_.

- **status:** active

### RN-0011 — O _Usuário_ só pode consultar e manipular os registros dos quais é dono.

- **status:** active

### RN-0012 — A exclusão do _Usuário_ é lógica, preservando os registros vinculados a ele.

- **status:** active

### RN-0013 — O _Usuário_ excluído não pode se autenticar e deve ter os seus **tokens de renovação** invalidados.

- **status:** active

### RN-0014 — O **e-mail** de um _Usuário_ excluído permanece indisponível para novos cadastros.

- **status:** active

### RN-0177 — A unicidade do **e-mail** do _Usuário_ desconsidera a diferença entre letras maiúsculas e minúsculas.

- **status:** active

Decidida em 2026-12-15 na pergunta Q01 (LIPH-18). O **e-mail** é guardado em minúsculas, sem espaços nas pontas.

### RN-0178 — O **e-mail** do _Usuário_ não pode ser alterado após o cadastro.

- **status:** active

Decidida em 2026-12-15 na pergunta Q01 (LIPH-18).

### RN-0179 — O **token de acesso** emitido antes da exclusão do _Usuário_ permanece válido até o seu vencimento.

- **status:** active

Decidida em 2026-12-15 na pergunta Q02 (LIPH-19). A RN-0013 recusa o _Usuário_ excluído no login e na renovação; o **token de acesso** já emitido não é revogado, e o prazo curto (RN-0005) limita a janela.

## Datas e fuso horário

### RN-0128 — A **data** da _Transação_ e a do _Estorno_ são datas de calendário, sem horário.

- **status:** active

### RN-0129 — A data atual considerada pelas regras de negócio é a do **fuso horário** do _Usuário_.

- **status:** active

## Grupos de Contas

### RN-0015 — Os _Grupos de Contas_ podem ser do **tipo** "Padrão" ou "Cartão de Crédito".

- **status:** active

### RN-0016 — O cadastro do _Grupo de Contas_ deve conter o **nome** e o **tipo** (Default: Padrão).

- **status:** active

### RN-0017 — O _Grupo de Contas_ não pode ser excluído quando possuir _Contas_ vinculadas.

- **status:** active

### RN-0085 — O _Grupo de Contas_ não pode ter o **tipo** alterado quando possuir _Contas_ vinculadas.

- **status:** active

### RN-0138 — O **nome** do _Grupo de Contas_ deve ser único entre os _Grupos de Contas_ do _Usuário_, sem distinção entre maiúsculas e minúsculas.

- **status:** active

## Contas

### RN-0018 — O cadastro da _Conta_ deve conter o **nome**, o **grupo** (referente à _Grupo de Contas_), o **ícone** e a **cor**.

- **status:** active

Alterada em 2026-12-16 na pergunta Q05 (LIPH-22): o **saldo inicial** saiu do cadastro comum e passou para a RN-0180.

### RN-0180 — O **saldo inicial** (Default: 0) só pode ser informado na _Conta_ de um **grupo** do **tipo** "Padrão".

- **status:** active

Decidida em 2026-12-16 na pergunta Q05 (LIPH-22). A _Conta_ de cartão não possui **saldo** (RN-0022), e o valor informado nela é recusado em vez de ignorado.

### RN-0019 — Quando a _Conta_ for de um **grupo** do **tipo** "Cartão de Crédito", deve-se informar o **limite**, o **dia de fechamento** e o **dia de vencimento**.

- **status:** active

### RN-0020 — O **dia de fechamento** e o **dia de vencimento** devem estar entre 1 e 31, sendo ajustados para o último dia do mês quando o mês não possuir o dia informado.

- **status:** active

### RN-0183 — O **limite** da _Conta_ de um **grupo** do **tipo** "Cartão de Crédito" deve ser maior que zero.

- **status:** active

Decidida em 2026-12-16 na pergunta Q07 (LIPH-24). A alteração do **limite** não exige regra própria: o **limite disponível** é sempre recalculado (RN-0023).

### RN-0185 — O **limite**, o **dia de fechamento** e o **dia de vencimento** só podem ser informados na _Conta_ de um **grupo** do **tipo** "Cartão de Crédito".

- **status:** active

Decidida em 2026-12-17, fechando a DA-0006 (LIPH-135). O valor informado na _Conta_ "Padrão" é recusado em vez de ignorado, como na RN-0180.

### RN-0186 — O **grupo** da _Conta_ só pode ser alterado para outro do mesmo **tipo**.

- **status:** active

Decidida em 2026-12-17, fechando a DA-0007 (LIPH-136). Segue a intenção da RN-0085, que preserva a natureza operacional das _Contas_ já cadastradas.

### RN-0021 — O **saldo** de uma _Conta_ é o **saldo inicial** acrescido das _Transações_ efetivadas vinculadas a ela, dos _Estornos_ e dos **ajustes de saldo**, e subtraído dos **pagamentos** de _Fatura_ debitados nela.

- **status:** active

### RN-0022 — _Contas_ de um **grupo** do **tipo** "Cartão de Crédito" não possuem **saldo**, sendo controladas por **limite** e _Faturas_.

- **status:** active

### RN-0023 — O **limite disponível** de uma _Conta_ do **tipo** "Cartão de Crédito" é o **limite** subtraído do **saldo devedor** da _Fatura_ "Aberta", das _Faturas_ fechadas ainda não vencidas e das parcelas atribuídas a _Faturas_ futuras.

- **status:** active

### RN-0024 — A _Conta_ não pode ser excluída quando possuir _Transações_, **pagamentos** de _Fatura_, **ajustes de saldo**, _Cartões de Débito_ ou _Metas_ vinculados, podendo ser arquivada.

- **status:** active

### RN-0025 — A _Conta_ arquivada não deve ser exibida para seleção em novos lançamentos, preservando o histórico existente.

- **status:** active

### RN-0106 — A _Conta_ arquivada pode ser desarquivada, voltando a ser exibida para seleção em novos lançamentos.

- **status:** active

### RN-0107 — A _Conta_ de um **grupo** do **tipo** "Padrão" só pode ser arquivada com **saldo** igual a zero.

- **status:** active

### RN-0108 — A _Conta_ de um **grupo** do **tipo** "Cartão de Crédito" só pode ser arquivada quando o **limite disponível** for igual ao **limite**.

- **status:** active

### RN-0109 — A _Conta_ não pode ser arquivada enquanto possuir _Transações_ "Previstas" ou repetições do **tipo** "Padrão" sem **data final** ou com **data final** futura.

- **status:** active

### RN-0110 — O _Usuário_ pode encerrar, em uma única operação, todas as repetições vinculadas a uma _Conta_.

- **status:** active

### RN-0111 — O encerramento das repetições de uma _Conta_ fixa a **data final** das repetições do **tipo** "Padrão" na data da operação.

- **status:** active

### RN-0112 — O encerramento das repetições de uma _Conta_ exclui as parcelas "Previstas" com **data** futura.

- **status:** active

### RN-0113 — O encerramento das repetições de uma _Conta_ é uma **ação de risco**.

- **status:** active

### RN-0132 — O _Usuário_ pode informar o **saldo** real de uma _Conta_ de um **grupo** do **tipo** "Padrão", sendo registrado um **ajuste de saldo** com a diferença em relação ao **saldo** calculado.

- **status:** active

### RN-0133 — O cadastro do **ajuste de saldo** deve conter a **data**, a **conta** (referente à _Conta_) e o **valor** da diferença.

- **status:** active

### RN-0134 — O **ajuste de saldo** não compõe os totais de receita e despesa nos relatórios.

- **status:** active

### RN-0135 — O **ajuste de saldo** não consome _Orçamento_.

- **status:** active

### RN-0194 — O **ajuste de saldo** pode ser alterado e excluído, sendo recalculados os valores que dependem dele.

- **status:** active

Decidida em 2026-12-17 na pergunta Q11 (LIPH-28).

### RN-0136 — O **saldo** de uma _Conta_ de um **grupo** do **tipo** "Padrão" pode ser negativo.

- **status:** active

### RN-0137 — O **nome** da _Conta_ deve ser único entre as _Contas_ do _Usuário_, sem distinção entre maiúsculas e minúsculas.

- **status:** active

## Cartões de Débito

### RN-0026 — O _Cartão de Débito_ é um meio de pagamento vinculado a uma _Conta_ de um **grupo** do **tipo** "Padrão", não constituindo uma _Conta_.

- **status:** active

### RN-0027 — O cadastro do _Cartão de Débito_ deve conter o **nome** e a **conta vinculada**.

- **status:** active

### RN-0028 — A _Transação_ realizada por meio de um _Cartão de Débito_ afeta diretamente o **saldo** da **conta vinculada**.

- **status:** active

### RN-0103 — O _Cartão de Débito_ não pode ser excluído quando possuir _Transações_ vinculadas, podendo ser arquivado.

- **status:** active

### RN-0104 — O _Cartão de Débito_ arquivado não deve ser exibido para seleção em novos lançamentos, preservando o histórico existente.

- **status:** active

### RN-0105 — O _Cartão de Débito_ arquivado pode ser desarquivado, voltando a ser exibido para seleção em novos lançamentos.

- **status:** active

### RN-0139 — O **nome** do _Cartão de Débito_ deve ser único entre os _Cartões de Débito_ do _Usuário_, sem distinção entre maiúsculas e minúsculas.

- **status:** active

### RN-0212 — A **conta vinculada** do _Cartão de Débito_ não pode ser alterada quando ele possuir _Transações_ vinculadas.

- **status:** active

Decidida em 2026-12-18, fechando a DA-0011 (LIPH-140). Para usar outra _Conta_, o _Usuário_ arquiva o cartão (RN-0103) e cadastra outro, o que preserva o **saldo** das duas _Contas_ (RN-0028) e mantém válida a RN-0102 nas _Transações_ existentes.

## Categorias

### RN-0029 — O cadastro de _Categorias_ deve conter o **nome**, a **natureza**, o **ícone** e a **cor**.

- **status:** active

### RN-0030 — A **natureza** da _Categoria_ pode ser "Receita", "Despesa" ou "Ambas".

- **status:** active

### RN-0031 — As _Categorias_ podem ser classificadas como subcategorias, sendo vinculadas à outra **categoria**.

- **status:** active

### RN-0032 — Uma _Categoria_ não pode ser subcategoria de outra subcategoria, nem ser movida para tornar-se subcategoria de uma subcategoria.

- **status:** active

### RN-0033 — A **natureza** da subcategoria deve ser igual à da **categoria** à qual está vinculada, exceto quando a **natureza** da **categoria** for "Ambas", caso em que a subcategoria admite qualquer **natureza**.

- **status:** active

Alterada em 2026-12-16 na pergunta Q04 (LIPH-21), que definiu o que é **natureza** "compatível". Uma subcategoria "Ambas" sob uma **categoria** "Despesa" é recusada, porque deixaria entrar receita numa **categoria** de despesa e quebraria o consumo do _Orçamento_ (RN-0070).

### RN-0184 — A **natureza** da _Categoria_ não pode ser alterada quando possuir _Transações_ ou subcategorias incompatíveis com a nova **natureza**.

- **status:** active

Decidida em 2026-12-16, fechando a DA-0002 (LIPH-49). A compatibilidade segue a RN-0042 para as _Transações_ e a RN-0033 para as subcategorias.

### RN-0034 — A _Categoria_ não pode ser excluída quando possuir _Transações_, subcategorias ou _Orçamentos_ vinculados, podendo ser arquivada.

- **status:** active

### RN-0035 — A _Categoria_ arquivada não deve ser exibida para seleção em novos lançamentos, preservando o histórico existente.

- **status:** active

### RN-0083 — A _Categoria_ arquivada pode ser desarquivada, voltando a ser exibida para seleção em novos lançamentos.

- **status:** active

### RN-0084 — A subcategoria de uma _Categoria_ arquivada não deve ser exibida para seleção em novos lançamentos, ainda que não esteja arquivada.

- **status:** active

### RN-0141 — O **nome** da _Categoria_ deve ser único entre as _Categorias_ do _Usuário_ vinculadas à mesma **categoria**, ou entre as que não possuem **categoria**, sem distinção entre maiúsculas e minúsculas.

- **status:** active

## Tags

### RN-0036 — O cadastro de _Tags_ deve conter o **nome**.

- **status:** active

### RN-0037 — Uma _Transação_ pode possuir nenhuma ou várias _Tags_.

- **status:** active

### RN-0038 — As _Tags_ são independentes da hierarquia de _Categorias_.

- **status:** active

### RN-0115 — A exclusão da _Tag_ a remove das _Transações_ que a possuem.

- **status:** active

### RN-0140 — O **nome** da _Tag_ deve ser único entre as _Tags_ do _Usuário_, sem distinção entre maiúsculas e minúsculas.

- **status:** active

## Transações

### RN-0039 — As _Transações_ podem ser do **tipo** "Receita", "Despesa" ou "Transferência".

- **status:** active

### RN-0040 — Uma _Transação_ deve conter a **data**, o **valor**, **descrição** (opcional), **conta** (referente à _Conta_), o **tipo**, a **situação** e a **origem**.

- **status:** active

### RN-0041 — O **valor** da _Transação_ deve ser maior que zero, sendo o sinal derivado do **tipo**.

- **status:** active

### RN-0042 — As _Transações_ do **tipo** "Receita" e "Despesa" devem conter a **categoria** (referente à _Categoria_), cuja **natureza** deve ser compatível com o **tipo** da _Transação_, exceto a _Transação_ importada "A classificar".

- **status:** active

### RN-0043 — A _Transação_ do **tipo** "Transferência" não possui **categoria**.

- **status:** active

### RN-0044 — Quando a _Transação_ for do **tipo** "Transferência", deve-se informar a **conta de origem** (referente à _Conta_) e **conta de destino** (referente à _Conta_).

- **status:** active

### RN-0045 — A **conta de origem** e **conta de destino** de uma _Transação_ do **tipo** "Transferência" devem pertencer a um **grupo** do **tipo** "Padrão".

- **status:** active

### RN-0046 — A **conta de origem** e a **conta de destino** de uma _Transação_ do **tipo** "Transferência" não podem ser a mesma.

- **status:** active

### RN-0047 — As _Transações_ do **tipo** "Transferência" não compõem os totais de receita e despesa nos relatórios.

- **status:** active

### RN-0048 — A **situação** da _Transação_ pode ser "Prevista" ou "Efetivada".

- **status:** active

### RN-0049 — A _Transação_ com **data** futura é criada como "Prevista", e a _Transação_ com **data** igual ou anterior à atual, como "Efetivada".

- **status:** active

### RN-0130 — O _Usuário_ pode configurar que as _Transações_ com **data** igual ou anterior à atual sejam criadas como "Prevista".

- **status:** active

### RN-0131 — A _Transação_ com **data** futura não pode estar "Efetivada".

- **status:** active

### RN-0187 — A _Transação_ "Prevista" de uma _Conta_ não conectada de um **grupo** do **tipo** "Cartão de Crédito" é efetivada automaticamente na sua **data**.

- **status:** active

Decidida em 2026-12-17, fechando a DA-0004 (LIPH-51). Na _Conta_ "Padrão" a efetivação continua manual (RN-0086), e na _Conta_ conectada ela vem da conciliação (RN-0169).

### RN-0050 — Apenas as _Transações_ "Efetivadas" compõem o **saldo** da _Conta_; as _Transações_ "Previstas" compõem o **saldo projetado**.

- **status:** active

### RN-0205 — O **saldo projetado** considera as _Transações_ "Previstas" com **data** até o fim do mês corrente.

- **status:** active

Decidida em 2026-12-17 na pergunta Q20 (LIPH-37).

### RN-0051 — A _Transação_ pode conter **anexos**.

- **status:** active

### RN-0086 — A efetivação da _Transação_ só é permitida quando a sua **situação** for "Prevista", sendo rejeitada quando já estiver "Efetivada".

- **status:** active

### RN-0087 — A reversão da _Transação_ só é permitida quando a sua **situação** for "Efetivada", sendo rejeitada quando já estiver "Prevista".

- **status:** active

### RN-0088 — A efetivação da _Transação_ permite informar a **data** em que ela efetivamente ocorreu, atualizando a **data** da _Transação_.

- **status:** active

### RN-0089 — A alteração do **tipo** da _Transação_ de ou para "Transferência" não é permitida na edição, sendo necessário excluir e criar um novo lançamento.

- **status:** active

### RN-0101 — A exclusão da _Transação_ é definitiva, removendo também os seus _Estornos_ e **anexos**, exceto a da _Transação_ de **origem** "Open Finance".

- **status:** active

### RN-0102 — A _Transação_ do **tipo** "Despesa" lançada em uma _Conta_ de um **grupo** do **tipo** "Padrão" pode conter o **cartão de débito** (referente ao _Cartão de Débito_) vinculado a essa _Conta_.

- **status:** active

### RN-0188 — A _Transação_ não pode ser criada com uma _Conta_, _Categoria_ ou _Cartão de Débito_ arquivado, nem alterada para passar a usá-lo.

- **status:** active

Decidida em 2026-12-17 na pergunta Q06 (LIPH-23). A alteração dos demais dados de uma _Transação_ que já usa o item arquivado continua permitida.

### RN-0189 — A subcategoria de uma _Categoria_ arquivada segue a restrição da RN-0188, ainda que não esteja arquivada.

- **status:** active

Decidida em 2026-12-17 na pergunta Q06 (LIPH-23). Mesmo critério da RN-0084.

### RN-0216 — A ocorrência da repetição que já usava a _Categoria_ ou o _Cartão de Débito_ antes do arquivamento pode ser editada e efetivada com ele.

- **status:** active

Decidida em 2026-12-29, fechando a DA-0008 (LIPH-137). Mesmo critério da RN-0188, que preserva o uso existente do item arquivado. Vale também para a subcategoria de uma _Categoria_ arquivada (RN-0189).

### RN-0155 — A **origem** da _Transação_ pode ser "Manual", "Assistente" ou "Open Finance".

- **status:** active

### RN-0156 — A **origem** da _Transação_ é definida na criação e não pode ser alterada.

- **status:** active

## Estornos

### RN-0095 — O _Estorno_ é a devolução, total ou parcial, de uma _Transação_ do **tipo** "Despesa", registrado vinculado a ela e na mesma **conta**.

- **status:** active

### RN-0096 — O cadastro do _Estorno_ deve conter a **data**, o **valor** e a **transação estornada** (referente à _Transação_).

- **status:** active

### RN-0097 — O _Estorno_ só pode ser registrado para uma _Transação_ "Efetivada".

- **status:** active

### RN-0098 — A soma dos **valores** dos _Estornos_ de uma _Transação_ não pode ultrapassar o **valor** dela.

- **status:** active

### RN-0190 — A _Transação_ que possui _Estornos_ não pode ser revertida para "Prevista".

- **status:** active

Decidida em 2026-12-17 na pergunta Q09 (LIPH-26). O _Estorno_ só existe para _Transação_ "Efetivada" (RN-0097).

### RN-0191 — O **tipo** da _Transação_ que possui _Estornos_ não pode ser alterado.

- **status:** active

Decidida em 2026-12-17 na pergunta Q10 (LIPH-27). O _Estorno_ só existe para _Transação_ do **tipo** "Despesa" (RN-0095).

### RN-0192 — O **valor** da _Transação_ não pode ser reduzido abaixo da soma dos **valores** dos seus _Estornos_.

- **status:** active

Decidida em 2026-12-17 na pergunta Q10 (LIPH-27). Estende a RN-0098 à edição da _Transação_.

### RN-0193 — O _Estorno_ pode ser alterado e excluído, sendo recalculados os valores que dependem dele.

- **status:** active

Decidida em 2026-12-17 na pergunta Q11 (LIPH-28).

### RN-0215 — A **data** do _Estorno_ não pode ser anterior à **data** da _Transação_ estornada nem posterior à data atual.

- **status:** active

Decidida em 2026-12-28 pelo responsável pelo produto, fechando a DA-0013 (LIPH-79). A data atual é a do fuso do _Usuário_ (RN-0129), e a **data** igual à da _Transação_ estornada ou à atual é aceita. Como o _Estorno_ não tem data futura, todo _Estorno_ registrado compõe o **saldo** (RN-0021).

### RN-0099 — O _Estorno_ abate o total de despesas da **categoria** da _Transação_ estornada no período da sua **data**, não compondo o total de receitas.

- **status:** active

### RN-0100 — O _Estorno_ abate o consumo do _Orçamento_ da **categoria** da _Transação_ estornada no período da sua **data**.

- **status:** active

## Faturas de Cartão de Crédito

### RN-0052 — A _Transação_ lançada em uma _Conta_ do **tipo** "Cartão de Crédito" não afeta **saldo**, sendo atribuída a uma _Fatura_.

- **status:** active

### RN-0053 — A _Transação_ é atribuída à _Fatura_ cujo período de fechamento contém a sua **data**; lançamentos com **data** posterior ao **dia de fechamento** são atribuídos à _Fatura_ seguinte.

- **status:** active

### RN-0054 — A _Fatura_ deve conter o **período**, o **valor total** e a **data de vencimento**.

- **status:** active

### RN-0181 — A **data de vencimento** da _Fatura_ é a primeira ocorrência do **dia de vencimento** posterior à data de fechamento do seu **período**.

- **status:** active

Decidida em 2026-12-16 na pergunta Q07 (LIPH-24). Quando o **dia de vencimento** é menor ou igual ao **dia de fechamento**, o vencimento cai no mês seguinte ao fechamento.

### RN-0182 — A alteração do **dia de fechamento** ou do **dia de vencimento** vale a partir da _Fatura_ seguinte à "Aberta", preservando o **período** e a **data de vencimento** da _Fatura_ "Aberta" e das _Faturas_ fechadas.

- **status:** active

Decidida em 2026-12-16 na pergunta Q07 (LIPH-24).

### RN-0213 — Depois da alteração do **dia de fechamento**, o **período** da _Fatura_ seguinte à "Aberta" começa no dia posterior ao fechamento da "Aberta" e termina na primeira ocorrência do novo **dia de fechamento** a partir desse início.

- **status:** active

Decidida em 2026-12-18, fechando a DA-0012 (LIPH-140). O **período** pode ficar mais curto ou mais longo que um mês: com fechamento alterado do dia 10 para o 20 e a "Aberta" de 11/11 a 10/12, a seguinte vai de 11/12 a 20/12.

### RN-0214 — O **período** de uma _Fatura_ anterior a outra já existente termina no dia anterior ao início do **período** da existente.

- **status:** active

Decidida em 2026-12-18, fechando a DA-0012 (LIPH-140). Vale para a compra antiga lançada depois da alteração do **dia de fechamento**, cuja _Fatura_ ainda não existia.

### RN-0055 — A **situação** da _Fatura_ pode ser "Aberta", "Fechada", "Parcialmente Paga" ou "Paga".

- **status:** active

### RN-0056 — O **pagamento** da _Fatura_ é uma operação própria que debita uma _Conta_ de um **grupo** do **tipo** "Padrão" e abate o saldo devedor da _Fatura_, não constituindo uma _Transação_ do **tipo** "Transferência".

- **status:** active

### RN-0057 — A _Fatura_ admite **pagamento** parcial e **pagamento** antecipado.

- **status:** active

### RN-0195 — O **pagamento** da _Fatura_ pode ser alterado e excluído, sendo recalculados os valores que dependem dele.

- **status:** active

Decidida em 2026-12-17 na pergunta Q11 (LIPH-28).

### RN-0058 — O _Estorno_ de uma _Transação_ lançada em uma _Conta_ do **tipo** "Cartão de Crédito" abate o **valor total** da _Fatura_ cujo período contém a **data** do _Estorno_.

- **status:** active

### RN-0196 — A _Transação_ do **tipo** "Receita" lançada em uma _Conta_ de um **grupo** do **tipo** "Cartão de Crédito" abate o **valor total** da _Fatura_ à qual é atribuída.

- **status:** active

Decidida em 2026-12-17 na pergunta Q29 (LIPH-46). Ela continua compondo o total de receitas.

### RN-0090 — A _Fatura_ permanece "Aberta" até o **dia de fechamento** do seu **período**, passando a "Fechada" no dia seguinte.

- **status:** active

### RN-0091 — O **saldo devedor** da _Fatura_ é o **valor total** subtraído dos **pagamentos** realizados.

- **status:** active

### RN-0092 — A _Fatura_ fechada é "Paga" quando o **saldo devedor** for igual ou inferior a zero, e "Parcialmente Paga" quando houver **pagamento** e o **saldo devedor** for positivo.

- **status:** active

### RN-0093 — Os lançamentos atribuídos a uma _Fatura_ fechada podem ser incluídos, alterados ou excluídos, sendo o **valor total** e a **situação** da _Fatura_ recalculados.

- **status:** active

### RN-0094 — O **saldo devedor** de uma _Fatura_ vencida, positivo ou negativo, compõe o **valor total** da _Fatura_ seguinte como **saldo anterior**, sem constituir uma _Transação_.

- **status:** active

## Repetição de Transações

### RN-0059 — A _Transação_ pode ser marcada para repetir.

- **status:** active

### RN-0060 — A configuração da repetição da _Transação_ pode ser de dois **tipos**: "Padrão" ou "Parcelas".

- **status:** active

### RN-0061 — Quando a repetição da _Transação_ for do **tipo** "Padrão", deverá ser selecionada a frequência da repetição: "Diária", "Dias da Semana", "Fim de Semana", "Semanalmente", "A cada 2 semanas", "A cada 4 semanas", "Mensalmente", "Fim do mês", "A cada 2 meses", "A cada 3 meses", "A cada 4 meses", "A cada 6 meses", "Anualmente".

- **status:** active

### RN-0198 — A frequência "Dias da Semana" gera ocorrências de segunda a sexta-feira, inclusive nos feriados.

- **status:** active

Decidida em 2026-12-17 na pergunta Q13 (LIPH-30).

### RN-0199 — A frequência "Fim de Semana" gera ocorrências no sábado e no domingo.

- **status:** active

Decidida em 2026-12-17 na pergunta Q13 (LIPH-30).

### RN-0200 — A ocorrência cujo dia não existe no mês é ajustada para o último dia do mês, mantendo o dia original nas ocorrências seguintes.

- **status:** active

Decidida em 2026-12-17 na pergunta Q13 (LIPH-30). Mesmo critério da RN-0020.

### RN-0062 — A repetição do **tipo** "Padrão" é indefinida, admitindo **data final** opcional.

- **status:** active

### RN-0063 — As ocorrências da repetição do **tipo** "Padrão" devem ser geradas sob demanda, sendo persistidas apenas quando editadas ou efetivadas.

- **status:** active

### RN-0204 — A ocorrência ainda não persistida da repetição do **tipo** "Padrão" é considerada _Transação_ "Prevista" em todas as regras.

- **status:** active

Decidida em 2026-12-17 na pergunta Q08 (LIPH-25).

### RN-0064 — Quando a repetição da _Transação_ for do **tipo** "Parcelas", deverá ser informada a **quantidade de parcelas** (mínimo de 2), gerando _Transações_ vinculadas e identificadas pelo número da parcela e pelo total.

- **status:** active

### RN-0065 — A diferença de arredondamento na divisão do **valor** entre as parcelas deve ser aplicada na primeira parcela.

- **status:** active

### RN-0197 — A primeira parcela tem a **data** da _Transação_, e cada parcela seguinte, o mesmo dia do mês subsequente, ajustado para o último dia quando o mês não o possuir.

- **status:** active

Decidida em 2026-12-17 na pergunta Q12 (LIPH-29). Vale para _Contas_ de **grupos** dos dois **tipos**.

### RN-0066 — A edição e a exclusão de uma ocorrência de repetição devem permitir o escopo "Somente esta", "Esta e as futuras" ou "Todas".

- **status:** active

### RN-0067 — A ocorrência editada individualmente é tratada como exceção e não deve ser sobrescrita por alterações posteriores na série.

- **status:** active

### RN-0201 — O **valor** informado na edição de parcelas é o de cada parcela do escopo, sem redistribuição da diferença de arredondamento.

- **status:** active

Decidida em 2026-12-17 na pergunta Q14 (LIPH-31). O total do parcelamento passa a ser a soma das parcelas.

### RN-0068 — As parcelas podem ser antecipadas, permitindo a quitação do valor restante.

- **status:** active

### RN-0202 — A antecipação altera a **data** das parcelas escolhidas para a data da operação, mantendo-as como _Transações_ separadas.

- **status:** active

Decidida em 2026-12-17 na pergunta Q15 (LIPH-32). Na _Conta_ de cartão, as parcelas passam à _Fatura_ dessa data (RN-0053).

### RN-0203 — A antecipação admite desconto, abatido do **valor** das parcelas antecipadas.

- **status:** active

Decidida em 2026-12-17 na pergunta Q15 (LIPH-32).

## Orçamentos

### RN-0069 — O cadastro do _Orçamento_ deve conter a **categoria** (referente à _Categoria_), o **mês de início** e o **valor limite**.

- **status:** active

### RN-0217 — O _Orçamento_ não pode ser criado em _Categoria_ de **natureza** "Receita".

- **status:** active

Decidida em 2026-12-29 na pergunta Q16 (LIPH-33). Só as _Despesas_ consomem o _Orçamento_ (RN-0070), que ficaria sempre em zero.

### RN-0070 — O consumo do _Orçamento_ corresponde às _Transações_ do **tipo** "Despesa", "Efetivadas" e "Previstas", da **categoria** e de suas subcategorias dentro do mês, incluindo as ocorrências das repetições.

- **status:** active

### RN-0119 — O período do _Orçamento_ é o mês do calendário.

- **status:** active

### RN-0120 — O _Orçamento_ se repete a cada mês a partir do **mês de início**.

- **status:** active

### RN-0121 — A alteração do **valor limite** do _Orçamento_ vale a partir do mês corrente, preservando o **valor limite** dos meses anteriores.

- **status:** active

### RN-0122 — O **valor limite** do _Orçamento_ pode ser alterado para um mês específico, sem afetar os demais meses.

- **status:** active

### RN-0219 — A alteração geral do **valor limite** do _Orçamento_ não altera o mês que possui **valor limite** específico.

- **status:** active

Decidida em 2026-12-29 na pergunta Q17 (LIPH-34). Mesmo critério da RN-0067: o que foi ajustado para um mês não é sobrescrito.

### RN-0123 — Uma _Categoria_ pode possuir no máximo um _Orçamento_.

- **status:** active

### RN-0218 — A subcategoria pode possuir _Orçamento_ próprio, ainda que a sua **categoria** também possua um.

- **status:** active

Decidida em 2026-12-29 na pergunta Q16 (LIPH-33). A mesma _Despesa_ consome os dois _Orçamentos_ (RN-0070), que por isso não devem ser somados.

### RN-0124 — O valor não consumido ou excedido em um mês do _Orçamento_ não é transferido para o mês seguinte.

- **status:** active

### RN-0071 — As _Transações_ do **tipo** "Transferência" não consomem _Orçamento_.

- **status:** active

### RN-0072 — O _Orçamento_ deve gerar alerta ao atingir um percentual configurável do **valor limite** e ao ultrapassá-lo.

- **status:** active

### RN-0117 — A exclusão do _Orçamento_ não afeta as _Transações_ da sua **categoria**.

- **status:** active

## Metas

### RN-0073 — O cadastro da _Meta_ deve conter o **nome**, o **valor alvo**, a **data alvo** (opcional) e a **conta vinculada** (referente à _Conta_).

- **status:** active

### RN-0074 — O progresso da _Meta_ corresponde ao **saldo** da **conta vinculada** em relação ao **valor alvo**.

- **status:** active

### RN-0125 — A **conta vinculada** da _Meta_ deve pertencer a um **grupo** do **tipo** "Padrão".

- **status:** active

### RN-0126 — Uma _Conta_ pode ser a **conta vinculada** de no máximo uma _Meta_.

- **status:** active

### RN-0116 — A exclusão da _Meta_ não afeta a **conta vinculada** nem o seu **saldo**.

- **status:** active

## Lançamentos Favoritos

### RN-0075 — O _Lançamento Favorito_ armazena os dados pré-preenchidos de uma _Transação_ para registro rápido.

- **status:** active

### RN-0076 — A _Transação_ gerada a partir de um _Lançamento Favorito_ pode ser editada antes da confirmação.

- **status:** active

### RN-0118 — A exclusão do _Lançamento Favorito_ não afeta as _Transações_ geradas a partir dele.

- **status:** active

## Painel e Relatórios

### RN-0077 — O **saldo consolidado** corresponde à soma dos **saldos** das _Contas_ não arquivadas pertencentes a **grupos** do **tipo** "Padrão".

- **status:** active

### RN-0078 — O painel deve apresentar o **saldo consolidado**.

- **status:** active

### RN-0142 — O painel deve apresentar o total de receitas e o de despesas do mês selecionado, separando o efetivado do previsto.

- **status:** active

### RN-0143 — O painel deve apresentar os gastos por _Categoria_ do mês selecionado, separando o efetivado do previsto.

- **status:** active

### RN-0211 — Nos gastos por _Categoria_ do painel, os gastos da subcategoria são somados aos da **categoria** à qual está vinculada, podendo ser detalhados por subcategoria.

- **status:** active

Decidida em 2026-12-17 na pergunta Q19 (LIPH-36). Mesmo critério do consumo do _Orçamento_ (RN-0070).

### RN-0144 — O painel deve apresentar a evolução mensal das receitas e das despesas.

- **status:** active

### RN-0210 — A evolução mensal do painel apresenta o mês corrente e os 5 anteriores.

- **status:** active

Decidida em 2026-12-17 na pergunta Q20 (LIPH-37).

### RN-0079 — A projeção de fluxo de caixa deve considerar as _Transações_ "Previstas" e as ocorrências futuras das repetições.

- **status:** active

### RN-0206 — A projeção de fluxo de caixa cobre o mês corrente e os 5 seguintes.

- **status:** active

Decidida em 2026-12-17 na pergunta Q20 (LIPH-37).

### RN-0207 — A projeção de fluxo de caixa parte do **saldo consolidado**.

- **status:** active

Decidida em 2026-12-17 na pergunta Q20 (LIPH-37).

### RN-0208 — O **saldo devedor** de cada _Fatura_ entra na projeção de fluxo de caixa como saída na sua **data de vencimento**.

- **status:** active

Decidida em 2026-12-17 na pergunta Q20 (LIPH-37).

### RN-0209 — Os lançamentos de _Contas_ de um **grupo** do **tipo** "Cartão de Crédito" não entram individualmente na projeção de fluxo de caixa.

- **status:** active

Decidida em 2026-12-17 na pergunta Q20 (LIPH-37). Eles já entram pela _Fatura_ (RN-0208); somar os dois contaria a compra duas vezes.

## Notificações

### RN-0080 — O sistema deve notificar o usuário sobre o vencimento de _Faturas_.

- **status:** active

### RN-0081 — O sistema deve notificar o usuário sobre as _Transações_ "Previstas" do dia.

- **status:** active

### RN-0082 — O sistema deve notificar o usuário quando um _Orçamento_ atingir o percentual configurado ou for ultrapassado.

- **status:** active

### RN-0127 — O sistema deve notificar o usuário quando o progresso da _Meta_ atingir o **valor alvo**.

- **status:** active

### RN-0176 — O sistema deve notificar o usuário 7 dias antes do fim da validade do consentimento de uma conexão.

- **status:** active

## Ações de risco

### RN-0114 — A **ação de risco** deve exigir a confirmação explícita do _Usuário_ antes de ser executada.

- **status:** active

## Assistente

### RN-0145 — O assistente responde dúvidas sobre o funcionamento do aplicativo com base na documentação publicada do produto.

- **status:** active

### RN-0146 — O assistente não deve afirmar sobre o funcionamento do aplicativo o que não constar da documentação publicada, informando ao _Usuário_ que não sabe a resposta.

- **status:** active

### RN-0147 — O assistente responde dúvidas sobre os registros do _Usuário_, consultando apenas os registros dos quais ele é dono.

- **status:** active

### RN-0148 — Os valores informados pelo assistente devem ser os calculados pelas regras do sistema.

- **status:** active

### RN-0149 — O assistente não deve recomendar a compra ou a venda de ativos financeiros específicos.

- **status:** active

### RN-0150 — O assistente executa, a pedido do _Usuário_, as operações que o _Usuário_ pode executar no aplicativo, sujeitas às mesmas regras.

- **status:** active

### RN-0151 — A operação que altera registros, solicitada ao assistente, só é executada após a confirmação do _Usuário_ sobre o que será feito.

- **status:** active

### RN-0152 — O assistente não executa **ações de risco**.

- **status:** active

### RN-0153 — O uso do assistente exige o consentimento prévio do _Usuário_ ao envio dos seus dados ao provedor do modelo.

- **status:** active

### RN-0154 — O _Usuário_ pode revogar o consentimento a qualquer momento, desativando o assistente.

- **status:** active

## Open Finance

### RN-0157 — A _Conta_ pode ser conectada a uma conta de instituição financeira pelo Open Finance, mediante consentimento do _Usuário_ na instituição.

- **status:** active

### RN-0158 — A conexão deixa de importar ao fim da validade do consentimento, até que o _Usuário_ o renove.

- **status:** active

### RN-0159 — O _Usuário_ pode desconectar a _Conta_ a qualquer momento, preservando as _Transações_ já importadas.

- **status:** active

### RN-0160 — Ao conectar a _Conta_, o _Usuário_ escolhe a data inicial da importação, sendo a data da conexão o padrão.

- **status:** active

### RN-0161 — As movimentações da conta conectada são importadas como _Transações_ "Efetivadas" de **origem** "Open Finance".

- **status:** active

### RN-0162 — Ao concluir a primeira importação, é registrado um **ajuste de saldo** com a diferença entre o saldo informado pela instituição e o **saldo** calculado da _Conta_.

- **status:** active

### RN-0163 — A _Transação_ importada recebe a **categoria** que o _Usuário_ atribuiu à última _Transação_ de mesma **descrição** e **tipo**.

- **status:** active

### RN-0164 — A _Transação_ importada sem **categoria** sugerida é registrada sem **categoria**, ficando "A classificar" até que o _Usuário_ a classifique.

- **status:** active

### RN-0165 — As _Transações_ "A classificar" são apresentadas à parte nos totais por _Categoria_.

- **status:** active

### RN-0166 — O **valor**, a **data** e a **conta** da _Transação_ importada não podem ser alterados.

- **status:** active

### RN-0167 — A _Transação_ importada excluída é mantida como ignorada, sem compor **saldo** nem relatórios, e não é importada novamente.

- **status:** active

### RN-0168 — A _Transação_ importada é conciliada com a _Transação_ existente da mesma _Conta_ de mesmo **valor**, mesmo **tipo** e **data** com até 3 dias de diferença, em vez de gerar uma nova _Transação_.

- **status:** active

### RN-0169 — A conciliação com uma _Transação_ "Prevista" a efetiva com a **data** importada.

- **status:** active

### RN-0170 — A _Transação_ conciliada passa a seguir as restrições de edição e de exclusão da _Transação_ importada.

- **status:** active

### RN-0171 — Um débito e um crédito importados de mesmo **valor** e mesma **data**, entre duas _Contas_ conectadas do _Usuário_, são registrados como uma _Transação_ do **tipo** "Transferência".

- **status:** active

### RN-0172 — Um débito importado de uma _Conta_ de um **grupo** do **tipo** "Padrão" e um crédito de pagamento importado de uma _Conta_ do **tipo** "Cartão de Crédito", conectadas, de mesmo **valor** e mesma **data**, são registrados como **pagamento** da _Fatura_.

- **status:** active

### RN-0173 — O débito importado de **valor** igual ao **saldo devedor** de uma _Fatura_ fechada e não vencida do _Usuário_ é registrado como **pagamento** dessa _Fatura_.

- **status:** active

### RN-0174 — O crédito importado em uma _Conta_ do **tipo** "Cartão de Crédito", que não seja pagamento, é registrado como _Estorno_ da _Transação_ do **tipo** "Despesa" da mesma _Conta_ de mesma **descrição** e **valor** igual ou superior, quando houver.

- **status:** active

### RN-0175 — A conciliação pode ser desfeita pelo _Usuário_, restaurando as _Transações_ envolvidas como eram antes dela.

- **status:** active
