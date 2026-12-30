# Decisões em Aberto

Pontos do domínio ainda **não decididos**. Enquanto um item estiver `open`, não existe regra de negócio sobre ele em `docs/requirements/`: o trabalho que o toca segue, cita a DA e não chuta a resposta.

Quando a decisão é tomada, uma pessoa marca o item `resolved` e acrescenta **Fechada por** com a RN (política) ou o ADR (escolha técnica) que o respondeu, e essa RN ou esse ADR cita a DA de volta. A pergunta que deixou de importar vira `dropped`. Em qualquer caso o item fica neste arquivo, e um identificador **DA-nnnn** nunca é reaproveitado.

## DA-0001 — Recuperação de senha

- **status:** open

**Contexto**: O sistema não oferece a recuperação de senha ("esqueci minha senha"). A alteração da senha exige a informação da senha atual (RN-0009), de modo que o _Usuário_ que a perde fica sem acesso à sua conta e aos seus registros, sem caminho de retorno.

**Impacto**: RF-0002, RN-0009.

**Alternativas**:

1. Envio de um link de redefinição por e-mail, com token de uso único e prazo de expiração curto.
2. Envio de um código numérico por e-mail, informado pelo _Usuário_ no aplicativo.

**Recomendação do analista**: Link de redefinição por e-mail, invalidando os **tokens de renovação** ativos do _Usuário_ no momento da redefinição, pelo mesmo motivo que a RN-0009 já os invalida na troca de senha — a perda da senha é indistinguível de um comprometimento da conta.

**Situação**: Em stand by, aguardando a definição da estratégia de envio de e-mails.

## DA-0002 — Alteração da natureza de Categoria com lançamentos existentes

- **status:** resolved
- **Fechada por:** RN-0184 (2026-12-16)

**Contexto**: A RN-0042 exige que a **natureza** da _Categoria_ seja compatível com o **tipo** da _Transação_ no momento do lançamento, mas nenhuma regra diz o que ocorre quando a **natureza** é alterada depois, deixando de suportar _Transações_ já existentes.

**Impacto**: RF-0006, RN-0030, RN-0033, RN-0042.

**Alternativas**:

1. Bloquear a alteração quando houver _Transações_ da **natureza** que deixaria de ser suportada.
2. Permitir a alteração, preservando as _Transações_ existentes e restringindo apenas os novos lançamentos.
3. Permitir apenas a ampliação para "Ambas", bloqueando qualquer restrição.

**Recomendação do analista**: Alternativa 1. A alternativa 2 deixa _Transações_ cuja **categoria** contradiz o seu **tipo**, o que quebra os gastos por _Categoria_ do painel (RN-0078) e qualquer total agrupado por **natureza**. A alternativa 3 é um caso particular da 1, mais restritivo sem ganho: ampliar nunca deixa lançamento órfão, e restringir é seguro quando não há lançamento incompatível.

**Situação**: Bloqueada até a existência do contexto de _Transações_, sem o qual a regra não é verificável.

## DA-0003 — Retorno do Usuário excluído e destino do seu e-mail

- **status:** open

**Contexto**: A exclusão do _Usuário_ é lógica (RN-0012), o _Usuário_ excluído não pode se autenticar (RN-0013) e o seu **e-mail** permanece indisponível para novos cadastros (RN-0014). Nenhuma regra prevê a reativação da conta, de modo que quem a exclui, inclusive por engano, perde em definitivo o acesso aos seus registros e o próprio **e-mail** no aplicativo. Os dados pessoais do _Usuário_ excluído também ficam retidos sem prazo, o que tensiona o direito do titular à eliminação dos seus dados (LGPD, art. 18).

**Impacto**: RF-0001, RN-0002, RN-0012, RN-0013, RN-0014.

**Alternativas**:

1. Manter as regras atuais: o **e-mail** do _Usuário_ excluído fica indisponível para sempre e a conta não pode ser reativada.
2. Permitir a reativação da conta pelo próprio _Usuário_ dentro de um prazo de carência após a exclusão; ao fim do prazo, os dados pessoais são anonimizados e o **e-mail** volta a ficar disponível para novos cadastros.
3. Anonimizar os dados pessoais no momento da exclusão, liberando o **e-mail** de imediato, sem possibilidade de reativação.

**Recomendação do analista**: Alternativa 2, com prazo de carência de 30 dias. Ela protege contra a exclusão por engano, que a alternativa 3 torna irreversível, e não retém dados pessoais sem prazo, como faz a alternativa 1. É a convenção dos aplicativos de mercado. A reativação precisa ser uma operação própria, e não uma exceção à RN-0013, para que a autenticação continue recusando o _Usuário_ excluído. A RN-0014 passa a valer apenas durante a carência, e os registros financeiros preservados pela RN-0012 continuam ligados ao _Usuário_ anonimizado.

**Situação**: Aguardando a decisão do responsável pelo produto, que inclui a duração da carência. A alternativa 2 não depende do envio de e-mails: a reativação pode ser feita no próprio aplicativo, com **e-mail** e **senha**.

## DA-0004 — Efetivação automática de Transações Previstas cuja data chegou

- **status:** resolved
- **Fechada por:** RN-0187 (2026-12-17)

**Contexto**: A situação da _Transação_ é definida na criação (RN-0049, RN-0130), e uma _Transação_ com **data** futura não pode estar "Efetivada" (RN-0131). As parcelas futuras (RN-0064) e as ocorrências de repetição nascem "Previstas", e nenhuma regra diz o que ocorre quando a **data** delas chega: continuam "Previstas" até a efetivação manual (RN-0086). Como o consumo do _Orçamento_ (RN-0070) e o painel (RN-0142, RN-0143) passaram a separar ou somar o previsto, a parcela de março do cartão continuaria aparecendo como "prevista" em abril, e o **saldo** de uma conta "Padrão" não refletiria o débito automático que de fato ocorreu. Nas _Contas_ conectadas pelo Open Finance, a conciliação já efetiva a _Transação_ "Prevista" correspondente (RN-0169); esta decisão vale para as _Contas_ não conectadas.

**Impacto**: RF-0008, RN-0049, RN-0050, RN-0063, RN-0064, RN-0081, RN-0086, RN-0131, RN-0142, RN-0143.

**Alternativas**:

1. Efetivar automaticamente, na sua **data**, as _Transações_ "Previstas" de _Contas_ de um **grupo** do **tipo** "Cartão de Crédito", mantendo manual a efetivação nas _Contas_ "Padrão".
2. Efetivar automaticamente, na sua **data**, as _Transações_ "Previstas" de todas as _Contas_.
3. Manter a efetivação sempre manual, apoiada pela notificação das _Transações_ "Previstas" do dia (RN-0081).

**Recomendação do analista**: Alternativa 1. No cartão, a compra parcelada já aconteceu e a parcela apenas cai na _Fatura_: não há o que confirmar, e exigir efetivação mensal é atrito puro. Na conta "Padrão", a efetivação é justamente o momento em que o usuário confere que o dinheiro saiu, e efetivar sozinho faria o **saldo** mostrar um débito que pode não ter ocorrido. A alternativa 2 erra nesse ponto; a 3 mantém o problema da parcela de cartão eternamente "prevista".

**Situação**: Aguardando a decisão do responsável pelo produto.

## DA-0005 — Forma de acesso ao Open Finance

- **status:** open

**Contexto**: As regras de importação (RF-0019, RN-0157 a RN-0175) supõem acesso aos dados das contas do _Usuário_ pelo Open Finance Brasil. Receber esses dados exige ser instituição participante autorizada pelo Banco Central ou contratar um agregador que o seja. A escolha não muda nenhuma regra de negócio, mas trava a implementação e define custo, prazo e quais instituições ficam disponíveis.

**Impacto**: RF-0019, RNF-0009, RNF-0010, RN-0157, RN-0158, RN-0161.

**Alternativas**:

1. Tornar-se instituição participante do Open Finance, com autorização própria junto ao Banco Central.
2. Contratar um agregador autorizado, que intermedeia o consentimento e entrega as movimentações por API.

**Recomendação do analista**: Alternativa 2. A autorização própria é um processo regulatório e de certificação desproporcional para um aplicativo de finanças pessoais, e o agregador já resolve o consentimento por redirecionamento à instituição, que é o que a RNF-0010 exige. O custo é a dependência de um fornecedor e a cobrança por conexão, que precisa ser comparada entre os agregadores antes da escolha.

**Situação**: Aguardando a pesquisa de agregadores (cobertura de instituições, preço por conexão, cartão de crédito incluso) e a decisão do responsável pelo produto. A escolha do fornecedor, quando tomada, é registrada como ADR.

## DA-0006 — Limite e dias de fechamento e vencimento informados numa Conta "Padrão"

- **status:** resolved
- **Fechada por:** RN-0185 (2026-12-17)

**Contexto**: A RN-0019 exige o **limite**, o **dia de fechamento** e o **dia de vencimento** na _Conta_ de cartão, e o glossário define o **limite** como o teto de crédito dessa _Conta_. Nenhuma regra diz o que ocorre quando esses dados chegam no cadastro ou na edição de uma _Conta_ de **grupo** "Padrão". A RN-0180 decidiu o caso inverso (o **saldo inicial** informado na _Conta_ de cartão é recusado, e não ignorado), mas não este.

**Impacto**: RF-0004, RN-0018, RN-0019, RN-0180.

**Alternativas**:

1. Recusar o cadastro ou a edição da _Conta_ "Padrão" que informa o **limite**, o **dia de fechamento** ou o **dia de vencimento**.
2. Ignorar esses dados na _Conta_ "Padrão".

**Recomendação do analista**: Alternativa 1, pelo mesmo motivo da RN-0180: ignorar em silêncio deixa o _Usuário_ acreditar que o dado foi gravado.

**Situação**: Aguardando a decisão do responsável pelo produto. A T12 (LIPH-64) recusa esses dados, de forma provisória, com `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE`.

## DA-0007 — Troca do Grupo de Contas de uma Conta para um grupo de outro tipo

- **status:** resolved
- **Fechada por:** RN-0186 (2026-12-17)

**Contexto**: O **grupo** faz parte do cadastro da _Conta_ (RN-0018) e define se ela tem **saldo** ou **limite** e _Faturas_ (RN-0015, RN-0022). A RN-0085 impede que o próprio _Grupo de Contas_ troque de **tipo** quando possui _Contas_, mas nenhuma regra diz se a _Conta_ pode passar para um **grupo** de outro **tipo** na edição. A troca faria a _Conta_ perder o **saldo inicial** (RN-0180) ou ganhar **limite** e dias que não foram informados (RN-0019), e mais adiante afetaria as _Transações_, as _Faturas_ e os _Cartões de Débito_ já vinculados.

**Impacto**: RF-0004, RN-0018, RN-0019, RN-0022, RN-0085, RN-0180.

**Alternativas**:

1. Permitir a troca só entre **grupos** do mesmo **tipo**.
2. Permitir a troca para um **grupo** de outro **tipo** enquanto a _Conta_ não tiver movimentações vinculadas, exigindo os dados do novo **tipo** na mesma operação.

**Recomendação do analista**: Alternativa 1. Ela segue a intenção da RN-0085, que preserva a natureza operacional das _Contas_ já cadastradas; quem precisa de uma _Conta_ do outro **tipo** cadastra uma nova.

**Situação**: Aguardando a decisão do responsável pelo produto. A T12 (LIPH-64) permite a troca só entre **grupos** do mesmo **tipo**, de forma provisória, e recusa a outra com `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE`.

## DA-0008 — Efetivação de ocorrência de repetição com item arquivado

- **status:** resolved
- **Fechada por:** RN-0216 (2026-12-29)

**Contexto**: A RN-0188 recusa a criação de _Transação_ com _Categoria_ ou _Cartão de Débito_ arquivado. A ocorrência da repetição do **tipo** "Padrão" só é persistida quando editada ou efetivada (RN-0063), e nenhuma regra diz se essa persistência conta como criação. A _Conta_ não tem esse problema, porque não pode ser arquivada com repetição em andamento (RN-0109); a _Categoria_ e o _Cartão de Débito_ não têm essa restrição.

**Impacto**: RN-0035, RN-0063, RN-0084, RN-0104, RN-0188, RN-0189, RN-0204.

**Alternativas**:

1. Permitir: a ocorrência de uma repetição que já usava o item antes do arquivamento pode ser editada e efetivada com ele.
2. Recusar a efetivação até que o _Usuário_ troque o item arquivado na repetição.
3. Impedir o arquivamento da _Categoria_ e do _Cartão de Débito_ usados por repetição em andamento, como a RN-0109 faz com a _Conta_.

**Recomendação do analista**: Alternativa 1. A repetição já usava o item quando ele foi arquivado, e a RN-0188 preserva o uso existente. A alternativa 2 impede o _Usuário_ de registrar uma conta que ele de fato pagou, e a 3 acrescenta uma etapa ao arquivamento.

**Situação**: O responsável pelo produto escolheu a alternativa 1 em 2026-12-29, registrada na RN-0216.

## DA-0009 — Divisão do desconto da antecipação entre as parcelas

- **status:** open

**Contexto**: A RN-0203 admite desconto na antecipação, abatido do **valor** das parcelas antecipadas, mas não diz como ele se divide entre elas nem qual é o seu máximo. O **valor** da _Transação_ deve ser maior que zero (RN-0041), de modo que o desconto não pode zerar uma parcela.

**Impacto**: RN-0041, RN-0065, RN-0068, RN-0202, RN-0203.

**Alternativas**:

1. Dividir o desconto igualmente entre as parcelas antecipadas, com a diferença de arredondamento na primeira delas.
2. Dividir o desconto na proporção do **valor** de cada parcela, com a diferença de arredondamento na primeira delas.
3. Abater o desconto inteiro da última parcela antecipada.

**Recomendação do analista**: Alternativa 2, recusando o desconto que deixe alguma parcela com **valor** igual ou inferior a zero. Com parcelas iguais ela dá o mesmo resultado da alternativa 1, e continua correta quando uma parcela foi editada (RN-0067). A alternativa 3 falha quando o desconto passa do **valor** da última parcela.

**Situação**: Aguardando a decisão do responsável pelo produto.

## DA-0010 — Transação "Prevista" de cartão com data que já passou

- **status:** open

**Contexto**: A RN-0187 efetiva a _Transação_ "Prevista" do cartão automaticamente na sua **data**. Duas situações produzem uma _Transação_ "Prevista" cuja **data** já chegou ou passou: a criação com a configuração da RN-0130 e a reversão (RN-0087). Nenhuma regra diz se elas são efetivadas automaticamente ou se esperam o _Usuário_.

**Impacto**: RN-0086, RN-0087, RN-0130, RN-0187.

**Alternativas**:

1. Manter "Prevista" até a efetivação manual: a efetivação automática só alcança a _Transação_ cuja **data** era futura.
2. Efetivar automaticamente toda _Transação_ "Prevista" do cartão com **data** igual ou anterior à atual.

**Recomendação do analista**: Alternativa 1. Nos dois casos o _Usuário_ escolheu deixar a _Transação_ "Prevista", e a alternativa 2 desfaria essa escolha logo em seguida, o que anularia a reversão e a configuração da RN-0130 no cartão.

**Situação**: Aguardando a decisão do responsável pelo produto.

## DA-0011 — Troca da conta vinculada do Cartão de Débito com Transações

- **status:** resolved
- **Fechada por:** RN-0212 (2026-12-18)

**Contexto**: A RN-0027 põe a **conta vinculada** no cadastro do _Cartão de Débito_, e a edição do cartão hoje troca essa conta livremente. A RN-0102 só aceita na "Despesa" o **cartão de débito** vinculado à _Conta_ da própria _Transação_, e a RN-0028 diz que a _Transação_ com o cartão afeta o **saldo** da **conta vinculada**. Nenhuma regra diz o que acontece com as _Transações_ que já usam o cartão quando a **conta vinculada** dele muda: elas ficariam com um cartão vinculado a outra _Conta_, contrariando a RN-0102, ou mudariam de _Conta_ e alterariam o **saldo** de duas _Contas_ no passado.

**Impacto**: RN-0027, RN-0028, RN-0102, RN-0103.

**Alternativas**:

1. Impedir a troca da **conta vinculada** quando o cartão possuir _Transações_, como a RN-0103 faz com a exclusão; o _Usuário_ arquiva o cartão e cadastra outro.
2. Permitir a troca só para as _Transações_ futuras: as existentes mantêm a _Conta_ e o cartão, e a RN-0102 passa a valer apenas no momento do lançamento.
3. Permitir a troca levando as _Transações_ do cartão para a nova **conta vinculada**.

**Recomendação do analista**: Alternativa 1. Ela preserva o histórico e o **saldo** das duas _Contas_ e segue o mesmo raciocínio da RN-0103. A alternativa 2 deixa _Transações_ que a RN-0102 recusaria na criação, e a 3 reescreve o **saldo** passado de duas _Contas_ sem o _Usuário_ editar nenhum lançamento.

**Situação**: Aguardando a decisão do responsável pelo produto.

## DA-0012 — Período da Fatura aberta depois da alteração do dia de fechamento

- **status:** resolved
- **Fechada por:** RN-0213, RN-0214 (2026-12-18)

**Contexto**: A RN-0182 faz a alteração do **dia de fechamento** valer a partir da _Fatura_ seguinte à "Aberta", preservando o **período** da "Aberta" e das fechadas. Ela não diz qual é o **período** da primeira _Fatura_ com o dia novo. Com fechamento no dia 10 alterado para o dia 20, a "Aberta" vai de 11/11 a 10/12, e o **período** de 21/11 a 20/12, que o dia novo daria, invade o dela. Também não diz o **período** de uma _Fatura_ anterior que ainda não existia quando o dia mudou, como a de uma compra antiga lançada depois da alteração: a regra não guarda o dia que valia na época.

**Impacto**: RN-0020, RN-0053, RN-0181, RN-0182.

**Alternativas**:

1. A primeira _Fatura_ com o dia novo começa no dia seguinte ao fechamento da "Aberta" e fecha na primeira ocorrência do dia novo depois disso, ainda que o **período** fique mais curto ou mais longo que um mês (11/12 a 20/12 no exemplo). A _Fatura_ anterior a uma já existente fecha no dia anterior ao início dela.
2. A primeira _Fatura_ com o dia novo fecha na primeira ocorrência do dia novo que deixe o **período** com pelo menos um mês, juntando os dias que sobrarem (11/12 a 20/01 no exemplo).
3. Guardar o histórico do **dia de fechamento** na _Conta_ e calcular o **período** das _Faturas_ passadas com o dia que valia na época.

**Recomendação do analista**: Alternativa 1, que é o que a RN-0053 já indica: o lançamento com **data** posterior ao fechamento vai para a _Fatura_ seguinte, e a seguinte fecha no primeiro **dia de fechamento** que vier. A alternativa 2 adia o fechamento além do que o _Usuário_ configurou, e a 3 cobre um caso raro com um histórico que nenhuma outra regra pede.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, `findOrOpenInvoice` recorta o **período** calculado com o dia atual para não invadir a _Fatura_ gravada vizinha, o que coincide com a alternativa 1 (ADR-0013).

## DA-0013 — Data do Estorno futura ou anterior à da Transação estornada

- **status:** resolved
- **Fechada por:** RN-0215 (2026-12-28)

**Contexto**: A RN-0096 exige a **data** do _Estorno_, e a RN-0099 e a RN-0100 o fazem valer no período dessa **data**, que pode ser outro mês que o da _Transação_ estornada. Nenhuma regra diz se a **data** do _Estorno_ pode ser anterior à da _Transação_ estornada, nem se pode ser futura. A _Transação_ tem situação, e só a "Efetivada" compõe o saldo (RN-0050), mas o _Estorno_ não tem: um _Estorno_ com **data** futura entraria no saldo antes de acontecer.

**Impacto**: RN-0021, RN-0096, RN-0097, RN-0099, RN-0100, RN-0205.

**Alternativas**:

1. Nenhuma restrição: o _Estorno_ aceita qualquer **data** e compõe o saldo desde o registro.
2. A **data** do _Estorno_ não pode ser anterior à da _Transação_ estornada nem posterior à data atual no fuso do _Usuário_ (RN-0129).
3. A **data** não pode ser anterior à da _Transação_, e o _Estorno_ com **data** futura compõe só o saldo projetado até chegar a data.

**Recomendação do analista**: Alternativa 2. O estorno é a devolução de um valor já pago, então ele acontece depois da despesa e não pode ser agendado, como a despesa "Efetivada" não pode ter **data** futura (RN-0131). A alternativa 3 dá ao _Estorno_ a situação que ele não tem.

**Situação**: O responsável pelo produto escolheu a alternativa 2 em 2026-12-28, registrada na RN-0215.

## DA-0014 — Data inicial da Repetição que não pertence à frequência

- **status:** open

**Contexto**: A _Transação_ marcada para repetir (RN-0059) tem a sua própria **data**, e a frequência gera as ocorrências (RN-0061). Em três frequências, essa **data** pode não ser um dia que a frequência gera: um sábado em "Dias da Semana" (RN-0198), uma quarta-feira em "Fim de Semana" (RN-0199) e o dia 10 em "Fim do mês". Nenhuma regra diz o que acontece com a _Transação_ marcada nesse caso.

**Impacto**: RN-0059, RN-0061, RN-0063, RN-0198, RN-0199.

**Alternativas**:

1. Aceitar: a _Transação_ marcada mantém a **data** informada, como primeiro lançamento da série, e as seguintes seguem a frequência.
2. Recusar a repetição até que o _Usuário_ informe uma **data** que pertença à frequência.
3. Mover a **data** da _Transação_ para o primeiro dia que a frequência gera.

**Recomendação do analista**: Alternativa 1. A **data** da _Transação_ é um fato que o _Usuário_ informou, e a repetição só diz o que vem depois dela. A alternativa 2 impede o _Usuário_ de registrar hoje uma despesa que passa a se repetir no fim do mês, e a 3 altera um lançamento que pode já estar "Efetivado".

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a criação da repetição (LIPH-87) recusa essa **data**, de forma provisória, com `422 RECURRENCE_START_OUTSIDE_FREQUENCY`. A recusa não é uma regra: ela só evita gravar séries que a resposta possa contradizer, e sai de um ponto só, `validateRecurrenceStart`.

## DA-0015 — Quantidade máxima de parcelas

- **status:** open

**Contexto**: A RN-0064 fixa o mínimo de 2 parcelas e não diz o máximo. Cada parcela é uma _Transação_ gravada na criação, então uma quantidade sem limite permite que uma única requisição gere um volume de registros que o sistema não atende.

**Impacto**: RF-0008, RN-0064.

**Alternativas**:

1. Fixar um máximo que cubra o financiamento mais longo do mercado: 420 parcelas (35 anos) no crédito imobiliário.
2. Fixar um máximo menor, próximo do parcelamento de compra no cartão, e tratar o financiamento como repetição do **tipo** "Padrão" com **data final**.
3. Não fixar máximo como regra de negócio, mantendo só um limite técnico.

**Recomendação do analista**: Alternativa 1. O _Usuário_ que registra um financiamento espera ver "parcela 37 de 360", e a alternativa 2 perde essa identificação. A alternativa 3 deixa o _Usuário_ esbarrar num limite que nenhuma regra explica.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a API recusa mais de 480 parcelas por requisição. É um limite técnico de proteção, com valor inicial não medido e acima da alternativa 1, e não uma regra de negócio.

## DA-0016 — Data futura na alteração do ajuste de saldo

- **status:** open

**Contexto**: O **ajuste de saldo** tem **data** (RN-0133) e pode ser alterado (RN-0194). No registro, a **data** é a atual, porque o **saldo** real informado é o de agora. Na alteração, nenhuma regra limita a **data** nova. O ajuste não tem situação, como o _Estorno_, e compõe o **saldo** desde o registro (RN-0021): com uma **data** futura, ele entraria no **saldo** antes da própria **data**.

**Impacto**: RN-0021, RN-0129, RN-0133, RN-0194, RN-0205.

**Alternativas**:

1. Nenhuma restrição: o ajuste aceita qualquer **data** e compõe o **saldo** desde o registro.
2. A **data** do ajuste não pode ser posterior à data atual no fuso do _Usuário_ (RN-0129).
3. O ajuste com **data** futura compõe só o **saldo projetado** até a **data** chegar.

**Recomendação do analista**: Alternativa 2. O ajuste registra uma diferença já constatada, então não há o que agendar, e a regra fica igual à do _Estorno_ (RN-0215). A alternativa 3 dá ao ajuste a situação que ele não tem.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a alteração aceita qualquer **data** do calendário, e o ajuste segue no **saldo**, como a RN-0021 diz.

## DA-0017 — Troca da Conta do ajuste de saldo

- **status:** open

**Contexto**: O **ajuste de saldo** guarda a **data**, a **conta** e o **valor** (RN-0133) e pode ser alterado (RN-0194), sem que a regra diga quais dados. O **valor** é a diferença medida contra o **saldo** calculado de uma _Conta_ (RN-0132). Levado para outra _Conta_, ele deixa de corresponder a uma diferença constatada nela.

**Impacto**: RN-0021, RN-0132, RN-0133, RN-0194.

**Alternativas**:

1. A **conta** do ajuste não muda: para corrigir a _Conta_ errada, o _Usuário_ exclui o ajuste e informa o **saldo** real na certa.
2. A **conta** pode ser trocada por outra de um **grupo** do **tipo** "Padrão", com o mesmo **valor**.
3. A **conta** pode ser trocada, e o **valor** é recalculado a partir do **saldo** real informado na origem.

**Recomendação do analista**: Alternativa 1. A alternativa 2 move um número que não quer dizer nada na _Conta_ de destino, e a 3 exige guardar o **saldo** real informado, que nenhuma regra pede.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a alteração cobre só o **valor** e a **data**.

## DA-0018 — Fatura do pagamento antecipado depois da alteração dos dias da Conta

- **status:** open

**Contexto**: A RN-0057 admite o **pagamento** antecipado, inclusive de uma _Fatura_ posterior à "Aberta", como a de uma parcela futura. A RN-0182 e a RN-0213 mudam o **período** dessas _Faturas_ quando o **dia de fechamento** da _Conta_ muda, e a correspondência entre as antigas e as novas não é de uma para uma: uma _Fatura_ paga pode se dividir em duas ou se juntar com outra. Nenhuma regra diz a qual _Fatura_ o **pagamento** passa a pertencer.

**Impacto**: RN-0056, RN-0057, RN-0091, RN-0092, RN-0182, RN-0195, RN-0213.

**Alternativas**:

1. O **pagamento** passa à _Fatura_ nova que contém o meio do **período** da _Fatura_ que foi paga.
2. O **pagamento** acompanha os lançamentos da _Fatura_ que foi paga, dividido entre as _Faturas_ novas em que eles caíram.
3. Recusar a alteração dos dias enquanto houver **pagamento** de _Fatura_ posterior à "Aberta".

**Recomendação do analista**: Alternativa 1. O **pagamento** continua inteiro, como o _Usuário_ o vê no extrato do banco, e volta à _Fatura_ original se os dias voltarem antes de ela ficar "Aberta". O custo é que a compra e o **pagamento** podem ficar em _Faturas_ vizinhas: com fechamento alterado do dia 3 para o 10, a parcela de 10/01 vai para a _Fatura_ que fecha em 10/01, e o **pagamento** da antiga, de 04/01 a 03/02, vai para a que fecha em 10/02. A alternativa 2 divide um débito único em partes que o _Usuário_ não registrou, e a 3 impede uma alteração que a RN-0182 permite.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória (ADR-0017): nenhum **pagamento** é apagado nem alterado, e o **saldo** da _Conta_ pagadora não muda. O _Usuário_ que discordar da _Fatura_ resultante pode excluir o **pagamento** e registrá-lo em outra (RN-0195).

## DA-0019 — Data futura no pagamento da Fatura

- **status:** open

**Contexto**: Nenhuma regra lista os dados do **pagamento** da _Fatura_ nem diz se a sua data pode ser futura. A RN-0172 e a RN-0173 supõem que ele tem **valor** e **data**, e a RN-0021 o subtrai do **saldo** sem condição. Como o **pagamento** não tem situação, um com data futura diminuiria o **saldo** antes de o dinheiro sair. O **pagamento** antecipado da RN-0057 é outro caso: ele é feito hoje, para uma _Fatura_ que ainda não fechou.

**Impacto**: RN-0021, RN-0056, RN-0057, RN-0091, RN-0129, RN-0172, RN-0195, RN-0205.

**Alternativas**:

1. A data do **pagamento** não pode ser posterior à data atual no fuso do _Usuário_, como a do _Estorno_ (RN-0215).
2. Aceitar a data futura, como agendamento: o **pagamento** compõe só o **saldo projetado** e não abate o **saldo devedor** até a data chegar.
3. Aceitar qualquer data, debitando o **saldo** no registro.

**Recomendação do analista**: Alternativa 1, pelo mesmo motivo da RN-0215. A alternativa 2 é útil, mas cria no **pagamento** uma situação que nenhuma regra descreve, e pode vir depois sem invalidar os registros da 1. A 3 deixa o **saldo** diferente do extrato do banco.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a API segue a alternativa 1, de forma provisória, e recusa a data futura com `422 INVOICE_PAYMENT_WITH_FUTURE_DATE`. Não há data mínima.

## DA-0020 — Fatura do mês em que só cai ocorrência não persistida

- **status:** open

**Contexto**: A RN-0204 trata a ocorrência não persistida da repetição do **tipo** "Padrão" como _Transação_ "Prevista" em todas as regras, e a RN-0053 atribui a _Transação_ de cartão à _Fatura_ cujo **período** contém a sua **data**. A RN-0063, por outro lado, só persiste a ocorrência quando ela é editada ou efetivada, e a repetição pode não ter **data final** (RN-0062). Atribuir cada ocorrência a uma _Fatura_ daria uma lista de _Faturas_ sem fim, e nenhuma regra diz até quando elas são mostradas nem se existem antes do primeiro lançamento persistido. Uma despesa mensal de R$ 100,00 lançada no cartão em 10/12/2026 tem a ocorrência de 10/01/2027, mas a _Fatura_ de janeiro só existe se outro lançamento cair nela.

**Impacto**: RN-0052, RN-0053, RN-0054, RN-0057, RN-0062, RN-0063, RN-0204, RN-0208.

**Alternativas**:

1. Mostrar também as _Faturas_ calculadas, sem persistir, até a que contém o fim de um horizonte fixo, como os 5 meses seguintes da projeção de fluxo de caixa (RN-0206).
2. Mostrar as _Faturas_ calculadas só até a "Aberta", e deixar as futuras para a projeção de fluxo de caixa.
3. Mostrar só as _Faturas_ persistidas: a ocorrência entra no **valor total** quando outro lançamento abrir a _Fatura_.

**Recomendação do analista**: Alternativa 1. O _Usuário_ que tem uma assinatura no cartão espera ver as próximas _Faturas_ com ela, e o horizonte da RN-0206 já é o que a projeção vai precisar para somar o **saldo devedor** de cada _Fatura_ (RN-0208). A alternativa 2 esconde a _Fatura_ futura, que as parcelas já mostram. A 3 deixa sem _Fatura_ um lançamento que a listagem de _Transações_ mostra. Nas alternativas 1 e 2 falta dizer se a _Fatura_ calculada aceita o **pagamento** antecipado da RN-0057, que precisa de uma _Fatura_ persistida.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 3, de forma provisória: a ocorrência compõe o **valor total** e o detalhe das _Faturas_ persistidas, e o mês em que só ela cai não aparece na listagem de _Faturas_.

## DA-0021 — Intervalo máximo da listagem de Transações

- **status:** open

**Contexto**: A listagem de _Transações_ exige um intervalo de datas, e nenhuma regra diz o tamanho máximo dele. A repetição do **tipo** "Padrão" sem **data final** (RN-0062) gera ocorrências sob demanda (RN-0063) até onde o intervalo pedir. Uma série "Diária" consultada em mil anos devolveria mais de 365 mil ocorrências numa única requisição.

**Impacto**: RF-0008, RN-0061, RN-0062, RN-0063, RN-0204.

**Alternativas**:

1. Fixar um máximo como regra de negócio, comunicado ao _Usuário_, como 5 anos.
2. Não fixar máximo como regra de negócio, mantendo só um limite técnico, maior que qualquer consulta de uso comum.
3. Aceitar qualquer intervalo e devolver o resultado em páginas.

**Recomendação do analista**: Alternativa 2. Nenhum objetivo do produto depende de um máximo, e o limite só protege o sistema. A alternativa 1 recusa o _Usuário_ que consulta um histórico longo sem ganho para ele. A 3 atende a qualquer intervalo, mas muda o contrato da listagem, e pode vir depois sem invalidar a 2.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a API recusa o intervalo maior que 20 anos com `422 VALIDATION_FAILED`. É um limite técnico de proteção, com valor inicial não medido, e não uma regra de negócio.

## DA-0023 — Saldo anterior quando o período seguinte não tem Fatura

- **status:** open

**Contexto**: A RN-0094 leva o **saldo devedor** da _Fatura_ vencida para a _Fatura_ seguinte. A _Fatura_ só é gravada quando um lançamento cai no seu período (ADR-0013), então o período seguinte pode não ter nenhuma. O _Usuário_ que deixa de usar o cartão com uma _Fatura_ vencida em aberto não tem _Fatura_ que receba a dívida; se a próxima compra vier três meses depois, a dívida aparece só na _Fatura_ dela. Nenhuma regra diz se o **saldo anterior** basta para existir uma _Fatura_. A DA-0020 é a pergunta vizinha: o período em que só cai uma ocorrência não persistida também não tem _Fatura_, então essa ocorrência não entra em nenhum **saldo anterior** até a _Fatura_ existir.

**Impacto**: RN-0023, RN-0053, RN-0054, RN-0094, RN-0108, RN-0208. O **limite disponível** soma a _Fatura_ "Aberta", as fechadas ainda não vencidas e as parcelas futuras, e não as vencidas: sem uma _Fatura_ que receba a dívida, ela deixa de reduzir o limite, e a RN-0108 deixa arquivar a _Conta_ de cartão com essa dívida em aberto.

**Alternativas**:

1. O **saldo anterior** passa à próxima _Fatura_ gravada, qualquer que seja o período dela, e fica só na vencida enquanto não houver outra.
2. O período sem lançamentos passa a ter _Fatura_ enquanto houver **saldo anterior** diferente de zero, até a "Aberta".

**Recomendação do analista**: Alternativa 2, que é o que o banco faz: a dívida não paga chega na fatura do mês seguinte mesmo sem compras, e o _Usuário_ a paga ali. O custo é decidir quem abre essa _Fatura_, já que o vencimento passa sem nenhuma operação do _Usuário_ e a consulta não grava nada. A alternativa 1 não perde a dívida, mas a mostra na _Fatura_ errada, ou em nenhuma além da vencida.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a consulta de _Faturas_ segue a alternativa 1, de forma provisória. Nada é gravado, então a troca para a alternativa 2 não exige corrigir registros.

## DA-0024 — Lançamentos e pagamentos da Fatura futura no limite disponível

- **status:** open

**Contexto**: A RN-0023 subtrai do **limite** o **saldo devedor** da _Fatura_ "Aberta" e das fechadas não vencidas, mas, das _Faturas_ futuras, só as parcelas. Uma _Fatura_ futura também pode ter uma despesa "Prevista" avulsa, uma ocorrência não persistida da repetição do **tipo** "Padrão" (RN-0204), o **saldo anterior** de uma vencida, quando não há _Fatura_ entre as duas (DA-0023), e **pagamento** antecipado (RN-0057). O texto não cita os três primeiros, e nenhuma regra diz como o **pagamento** afeta o **limite disponível** quando ele os cobre. Deixar o **saldo anterior** de fora faz a dívida sumir do cálculo: com uma vencida de R$ 1.000,00 cuja seguinte gravada é futura, o **limite disponível** ficaria igual ao **limite**, e pagar os R$ 1.000,00 o elevaria acima dele. Uma _Fatura_ futura com uma parcela de R$ 100,00 e uma despesa avulsa de R$ 50,00 reduz o **limite disponível** em R$ 100,00; paga antes por R$ 150,00, ela não reduz nada, e falta dizer se os R$ 50,00 restantes o aumentam.

**Impacto**: RN-0023, RN-0057, RN-0091, RN-0094, RN-0108, RN-0204. A RN-0108 só permite arquivar a _Conta_ quando o **limite disponível** é igual ao **limite**, então uma sobra de **pagamento** impede o arquivamento.

**Alternativas**:

1. Subtrair as parcelas e o **saldo anterior**, e devolver o **pagamento** inteiro, mesmo acima deles, como crédito.
2. Subtrair as parcelas e o **saldo anterior**, e devolver o **pagamento** até o valor deles; a sobra só conta quando a _Fatura_ ficar "Aberta".
3. Subtrair o **saldo devedor** da _Fatura_ futura, com todos os seus lançamentos, como na "Aberta".

**Recomendação do analista**: Alternativa 1. O dinheiro pago já saiu da _Conta_ pagadora e está no cartão, qualquer que seja o lançamento que ele cobre, e a "Aberta" já trata a sobra como crédito. A alternativa 2 esconde esse crédito até a _Fatura_ abrir. A 3 é a mais simples de explicar, mas muda a RN-0023 e reduz o limite por compras que ainda não foram feitas, o que o banco não faz.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória. Nada é gravado, então a troca não exige corrigir registros.

## DA-0025 — Valor alvo zero ou negativo na Meta

- **status:** open

**Contexto**: A RN-0073 exige o **valor alvo** no cadastro da _Meta_, e nenhuma regra diz se ele pode ser zero ou negativo. O **valor** da _Transação_ (RN-0041) e o **limite** do cartão (RN-0183) têm essa regra. O progresso é o **saldo** em relação ao **valor alvo** (RN-0074), e essa relação não existe quando o **valor alvo** é zero.

**Impacto**: RF-0011, RN-0073, RN-0074.

**Alternativas**:

1. O **valor alvo** deve ser maior que zero.
2. O **valor alvo** pode ser zero, para a _Meta_ de sair do **saldo** negativo, e o progresso dela é medido de outra forma.

**Recomendação do analista**: Alternativa 1, igual à RN-0041 e à RN-0183. A _Meta_ é um valor a acumular, e a alternativa 2 pede um ponto de partida que o cadastro da RN-0073 não tem.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a API segue a alternativa 1, de forma provisória, e recusa o valor com `422 INVARIANT_VIOLATION`.

## DA-0026 — Data alvo da Meta no passado

- **status:** open

**Contexto**: A **data alvo** da _Meta_ é opcional (RN-0073), e nenhuma regra diz se ela pode ser anterior à data atual, no cadastro ou na alteração. Também não há regra para a _Meta_ cuja **data alvo** passa sem que o **saldo** chegue ao **valor alvo**.

**Impacto**: RF-0011, RN-0073, RN-0129.

**Alternativas**:

1. Nenhuma restrição: a **data alvo** é informativa e aceita qualquer data do calendário.
2. A **data alvo** informada, no cadastro ou na alteração, não pode ser anterior à data atual no fuso do _Usuário_ (RN-0129). A _Meta_ que já passou da data continua como está.

**Recomendação do analista**: Alternativa 2. Uma **data alvo** já vencida no momento em que é informada quase sempre é erro de digitação, e a recusa o mostra na hora.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a API segue a alternativa 1, de forma provisória.

## DA-0027 — Progresso da Meta com saldo negativo ou acima do valor alvo

- **status:** open

**Contexto**: O progresso da _Meta_ é o **saldo** da **conta vinculada** em relação ao **valor alvo** (RN-0074). O **saldo** pode ser negativo (RN-0136) e pode passar do **valor alvo**. Nenhuma regra diz se o progresso tem piso e teto: com **valor alvo** de R$ 1.000,00, o **saldo** de −R$ 100,00 dá −10%, e o de R$ 1.500,00 dá 150%.

**Impacto**: RN-0074, RN-0136.

**Alternativas**:

1. O progresso é a relação sem limites, negativa ou acima de 100%.
2. O progresso fica entre 0% e 100%, e o **saldo** continua visível ao lado dele.
3. O progresso tem piso em 0% e não tem teto.

**Recomendação do analista**: Alternativa 1. É o que o texto da RN-0074 diz, e quem exibe pode limitar a barra sem perder o número. As alternativas 2 e 3 escondem que a _Conta_ está negativa.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a API segue a alternativa 1, de forma provisória. Nada é gravado, então a troca não exige corrigir registros.

## DA-0028 — Conta arquivada como conta vinculada da Meta

- **status:** open

**Contexto**: A _Conta_ arquivada não é exibida para seleção em novos lançamentos (RN-0025), e a RN-0188 recusa o seu uso na _Transação_. Nenhuma regra trata da _Meta_: se uma _Conta_ arquivada pode virar **conta vinculada**, nem o que acontece com a _Meta_ quando a sua _Conta_ é arquivada. A _Conta_ "Padrão" só é arquivada com **saldo** zero (RN-0107), então o progresso dessa _Meta_ é 0% no momento do arquivamento. Ele pode mudar depois: a RN-0188 só recusa a _Transação_ que passa a usar a _Conta_ arquivada, e alterar o **valor** da que já a usava altera o **saldo**.

**Impacto**: RF-0011, RN-0025, RN-0073, RN-0074, RN-0107, RN-0125, RN-0188.

**Alternativas**:

1. A _Conta_ arquivada não pode ser informada como **conta vinculada**, e a _Meta_ da _Conta_ que é arquivada depois continua, com o progresso acompanhando o **saldo**, que é zero no momento do arquivamento.
2. A _Conta_ arquivada não pode ser informada como **conta vinculada**, e a _Conta_ com _Meta_ não pode ser arquivada até a _Meta_ ser excluída ou passar para outra _Conta_.
3. Nenhuma restrição.

**Recomendação do analista**: Alternativa 1. Ela segue a RN-0188, que recusa o uso novo e preserva o existente, e o desarquivamento (RN-0106) devolve a _Meta_ sem perda. A alternativa 2 cria um impedimento que a RN-0107 e a RN-0109 não listam.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o cadastro e a alteração da _Meta_ não consultam o arquivamento da _Conta_, como na alternativa 3, de forma provisória.

## DA-0029 — Nome repetido entre as Metas do Usuário

- **status:** open

**Contexto**: O **nome** é obrigatório na _Meta_ (RN-0073), e nenhuma regra diz se ele é único. A _Conta_ (RN-0137), o _Cartão de Débito_ (RN-0139) e a _Tag_ (RN-0140) têm **nome** único por _Usuário_, sem distinguir maiúsculas.

**Impacto**: RF-0011, RN-0073, RN-0126.

**Alternativas**:

1. O **nome** pode se repetir.
2. O **nome** é único entre as _Metas_ do _Usuário_, sem distinguir maiúsculas.

**Recomendação do analista**: Alternativa 1. A _Meta_ não é escolhida por nome em nenhum lançamento, e a **conta vinculada**, que é exclusiva (RN-0126), já distingue duas _Metas_ de mesmo nome.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a API segue a alternativa 1, de forma provisória.

## DA-0030 — Operações na Conta arquivada além de criar e mover Transação

- **status:** open

**Contexto**: A RN-0188 impede criar uma _Transação_ na _Conta_ arquivada ou alterá-la para passar a usá-la, e permite alterar os demais dados das que já a usam. Nenhuma regra trata das outras operações que alcançam essa _Conta_: o **pagamento** de _Fatura_ debitado nela, o **ajuste de saldo**, o _Estorno_, a reversão para "Prevista", a exclusão de _Transações_, a alteração do **valor** delas, a do **saldo inicial** ou do **limite**, e o vínculo de um _Cartão de Débito_. A RN-0025 fala em "novos lançamentos", sem dizer se o **pagamento** é um deles. Cada uma dessas operações pode deixar a _Conta_ arquivada com o que o arquivamento exige que ela não tenha: **saldo** diferente de zero (RN-0107), **limite disponível** diferente do **limite** (RN-0108) ou _Transação_ "Prevista" (RN-0109). Uma _Conta_ arquivada com **saldo** zero que paga uma _Fatura_ de R$ 200,00 fica com R$ 200,00 negativos.

**Impacto**: RN-0025, RN-0057, RN-0077, RN-0087, RN-0107, RN-0108, RN-0109, RN-0132, RN-0188. O **saldo consolidado** só soma as _Contas_ não arquivadas (RN-0077), então esse valor negativo não aparece nele.

**Alternativas**:

1. Recusar toda operação que altere o **saldo**, o **limite disponível** ou a **situação** de _Transação_ da _Conta_ arquivada; o _Usuário_ a desarquiva antes.
2. Recusar só as operações novas, que são o **pagamento**, o **ajuste de saldo**, o _Estorno_ e o vínculo de _Cartão de Débito_, e aceitar as correções do histórico.
3. Aceitar todas: as condições valem só no momento de arquivar.

**Recomendação do analista**: Alternativa 2. Ela estende às demais operações o que a RN-0188 já faz com a _Transação_: o uso novo é recusado, e o histórico continua corrigível. A alternativa 1 mantém as condições sempre verdadeiras, mas contraria a permissão que a RN-0188 dá para alterar o **valor** de uma _Transação_ que já usa a _Conta_. A 3 deixa dinheiro fora do **saldo consolidado** sem o _Usuário_ perceber.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 3, de forma provisória: só a criação de _Transação_ na _Conta_ arquivada e a alteração para passar a usá-la são recusadas (RN-0188).

## DA-0031 — Cartão de Débito ativo de Conta arquivada na seleção de novos lançamentos

- **status:** open

**Contexto**: A RN-0104 omite da seleção o _Cartão de Débito_ arquivado. Nenhuma regra trata do cartão que não está arquivado, mas cuja **conta vinculada** está. Arquivar a _Conta_ não arquiva os cartões dela. A _Transação_ com esse cartão é recusada de qualquer forma, porque usa a **conta vinculada** (RN-0102) e ela está arquivada (RN-0188). Para as subcategorias, a situação equivalente tem regra (RN-0084).

**Impacto**: RN-0025, RN-0102, RN-0104, RN-0105, RN-0106, RN-0188.

**Alternativas**:

1. Omitir da seleção o cartão cuja **conta vinculada** está arquivada, ainda que ele não esteja; ele volta quando a _Conta_ é desarquivada.
2. Manter o cartão na seleção, e recusar o lançamento por causa da _Conta_.
3. Arquivar os cartões junto com a _Conta_.

**Recomendação do analista**: Alternativa 1. É o mesmo critério da RN-0084, e a seleção deixa de oferecer um item que sempre leva a uma recusa. A alternativa 3 perde a informação de quais cartões já estavam arquivados antes, necessária ao desarquivar a _Conta_.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 2, de forma provisória: a seleção omite só o cartão arquivado, como a RN-0104 diz.

## DA-0032 — Transação futura da repetição "Padrão" no encerramento das repetições da Conta

- **status:** open

**Contexto**: O encerramento das repetições de uma _Conta_ fixa a **data final** das repetições do **tipo** "Padrão" (RN-0111) e exclui as parcelas "Previstas" com **data** futura (RN-0112). A repetição "Padrão" não tem parcelas, mas pode ter _Transação_ "Prevista" gravada com **data** futura: a que foi marcada para repetir, quando a série começa depois da data atual, e a ocorrência editada, que passa a ser gravada (RN-0063). Nenhuma regra diz se o encerramento também exclui essas _Transações_. Um aluguel mensal cadastrado hoje para começar no mês que vem perde as ocorrências, e o primeiro lançamento continua "Previsto".

**Impacto**: RN-0059, RN-0063, RN-0067, RN-0109, RN-0110, RN-0111, RN-0112. A RN-0109 impede arquivar a _Conta_ com _Transações_ "Previstas", então a que permanece ainda a impede. A _Ocorrência_ não gravada até a data atual é outro impedimento (RN-0204), que nenhuma das alternativas abaixo retira.

**Alternativas**:

1. Manter essas _Transações_: o encerramento exclui só as parcelas, e o _Usuário_ exclui as demais uma a uma.
2. Excluir também as _Transações_ "Previstas" com **data** futura das repetições "Padrão" da _Conta_, como as parcelas.

**Recomendação do analista**: Alternativa 2. A **data final** na data da operação diz que nada da série acontece depois dela, e a _Transação_ que sobra contradiz isso. O custo é apagar um lançamento que o _Usuário_ pode ter editado à mão, o que a confirmação da **ação de risco** (RN-0113) já avisa.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória: nada é apagado além do que a RN-0112 diz, e o _Usuário_ ainda pode excluir a _Transação_.

## DA-0034 — Exclusão da Conta cuja Repetição ainda é a de uma Transação de outra Conta

- **status:** open

**Contexto**: A _Repetição_ "Padrão" guarda a _Conta_ das suas _Ocorrências_, e a edição da _Transação_ marcada não a altera (ADR-0018). O _Usuário_ pode levar essa _Transação_ para outra _Conta_ e ficar com uma _Repetição_ que aponta para a primeira, sem nenhuma _Ocorrência_ quando a **data final** é anterior à segunda data. Nesse caso a primeira _Conta_ não tem nenhum dos vínculos que a RN-0024 lista, mas a _Transação_ que está na outra ainda é identificada como parte dessa _Repetição_ (RN-0059). Nenhuma regra diz se isso impede a exclusão da _Conta_, nem o que acontece com a _Repetição_.

**Impacto**: RN-0024, RN-0059, RN-0063, RN-0066.

**Alternativas**:

1. Excluir a _Conta_ e a _Repetição_, e a _Transação_ da outra _Conta_ deixa de pertencer a uma _Repetição_.
2. Recusar a exclusão enquanto a _Transação_ existir, indicando o arquivamento.
3. Levar a _Repetição_ junto quando a _Transação_ marcada muda de _Conta_.

**Recomendação do analista**: Alternativa 1. A _Conta_ não tem vínculo da RN-0024, e uma _Repetição_ sem _Ocorrências_ não informa mais nada ao _Usuário_. A alternativa 2 o impede de excluir uma _Conta_ que ele vê vazia. A 3 muda o alcance da edição de uma ocorrência, que é assunto da RN-0066.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 2, de forma provisória, porque ela não altera nenhum registro.

## DA-0035 — Categoria com Orçamento que muda a natureza para "Receita"

- **status:** open

**Contexto**: O _Orçamento_ não pode ser criado em _Categoria_ de **natureza** "Receita" (RN-0217), mas nenhuma regra diz o que acontece quando a _Categoria_ que já possui um _Orçamento_ muda a **natureza** para "Receita". A RN-0184 só impede a mudança por causa das _Transações_ e das subcategorias incompatíveis. Sem elas, a mudança é aceita, e o _Orçamento_ fica numa _Categoria_ em que ele não poderia ser criado, com o consumo sempre em zero (RN-0070).

**Impacto**: RF-0006, RF-0010, RN-0070, RN-0123, RN-0184, RN-0217.

**Alternativas**:

1. Recusar a mudança da **natureza** para "Receita" enquanto a _Categoria_ possuir _Orçamento_.
2. Aceitar a mudança e excluir o _Orçamento_, com a confirmação do _Usuário_.
3. Aceitar a mudança e manter o _Orçamento_, sem consumo.

**Recomendação do analista**: Alternativa 1. Ela segue a RN-0184, que já recusa a **natureza** incompatível com o que está vinculado à _Categoria_, e o _Usuário_ pode excluir o _Orçamento_ antes sem afetar as _Transações_ (RN-0117). A alternativa 2 apaga um registro como efeito de outra edição, e a 3 mantém o estado que a RN-0217 quis evitar.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a alteração da _Categoria_ não consulta o _Orçamento_, como na alternativa 3, de forma provisória.

## DA-0036 — Valor limite zero ou negativo no Orçamento

- **status:** open

**Contexto**: A RN-0069 exige o **valor limite** no cadastro do _Orçamento_, e nenhuma regra diz se ele pode ser zero ou negativo. O **valor** da _Transação_ (RN-0041) e o **limite** do cartão (RN-0183) têm essa regra. O alerta da RN-0072 é um percentual do **valor limite**, que não existe quando ele é zero.

**Impacto**: RF-0010, RN-0069, RN-0072, RN-0121, RN-0122.

**Alternativas**:

1. O **valor limite** deve ser maior que zero.
2. O **valor limite** pode ser zero, para a _Categoria_ em que o _Usuário_ não quer gastar nada, e qualquer _Despesa_ o ultrapassa.

**Recomendação do analista**: Alternativa 1, igual à RN-0041 e à RN-0183. A alternativa 2 tem uso, sobretudo num mês específico (RN-0122), mas pede uma regra própria para o alerta percentual.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, a API segue a alternativa 1, de forma provisória, e recusa o valor com `422 INVARIANT_VIOLATION`.

## DA-0037 — Categoria arquivada no Orçamento

- **status:** open

**Contexto**: A _Categoria_ arquivada não é exibida para seleção em novos lançamentos (RN-0035), nem a subcategoria dela (RN-0084). Nenhuma regra trata do _Orçamento_: se ele pode ser criado numa _Categoria_ arquivada, nem o que acontece com o _Orçamento_ quando a sua _Categoria_ é arquivada.

**Impacto**: RF-0010, RN-0035, RN-0069, RN-0083, RN-0084.

**Alternativas**:

1. A _Categoria_ arquivada não pode receber um _Orçamento_, e o _Orçamento_ da que é arquivada depois continua.
2. A _Categoria_ arquivada não pode receber um _Orçamento_, e o da que é arquivada depois deixa de valer até o desarquivamento.
3. Nenhuma restrição.

**Recomendação do analista**: Alternativa 1. Ela recusa o uso novo e preserva o existente, como a RN-0035 faz com os lançamentos, e o desarquivamento (RN-0083) devolve a _Categoria_ sem perda. A _Categoria_ arquivada ainda pode ter _Despesas_ "Previstas" no mês, que consomem o _Orçamento_ (RN-0070).

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o cadastro e a alteração do _Orçamento_ não consultam o arquivamento da _Categoria_, como na alternativa 3, de forma provisória.

## DA-0038 — Valores limite já gravados quando o Orçamento muda de mês de início ou de categoria

- **status:** open

**Contexto**: O **valor limite** do _Orçamento_ passou a variar por mês: a alteração geral preserva os meses anteriores (RN-0121), e um mês pode ter um valor específico (RN-0122). O _Usuário_ também pode alterar o **mês de início** e a **categoria**, e nenhuma regra diz o que acontece com os valores presos a meses. Adiar o **mês de início** tira o _Orçamento_ de meses que já passaram, com os valores que tinham. Antecipá-lo o faz aparecer em meses passados que nunca tiveram **valor limite**. Trocar a **categoria** leva o histórico para a _Categoria_ nova e o tira da antiga.

**Impacto**: RF-0010, RN-0069, RN-0120, RN-0121, RN-0122, RN-0219.

**Alternativas**:

1. Manter os valores nos seus meses. O que fica antes do **mês de início** não aparece, e os meses acrescentados usam o **valor limite** do cadastro.
2. Apagar os valores dos meses que ficam antes do novo **mês de início**, e todos eles quando a **categoria** muda.
3. Recusar a alteração do **mês de início** e da **categoria** depois que o _Orçamento_ começou. Para mudar, o _Usuário_ exclui o _Orçamento_ e cadastra outro.

**Recomendação do analista**: Alternativa 1. Ela não apaga nada, e o _Usuário_ que erra o **mês de início** o corrige sem perder os valores. A alternativa 2 perde o histórico por causa de uma edição que não fala dele. A 3 protege os meses passados, mas obriga a refazer o _Orçamento_ para corrigir um engano de cadastro.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória, porque ela não apaga nenhum registro.

## DA-0039 — Remoção do valor limite específico de um mês

- **status:** open

**Contexto**: O **valor limite** pode ser alterado para um mês específico (RN-0122), e a alteração geral não o sobrescreve (RN-0219). Nenhuma regra diz se o _Usuário_ pode desfazer essa escolha e devolver o mês ao **valor limite** geral. Informar no mês o mesmo valor do geral não é equivalente: o mês continua específico e não acompanha a próxima alteração geral.

**Impacto**: RF-0010, RN-0121, RN-0122, RN-0219.

**Alternativas**:

1. O _Usuário_ pode remover o **valor limite** específico, e o mês volta a seguir o geral.
2. O **valor limite** específico não pode ser removido, só alterado para outro valor.

**Recomendação do analista**: Alternativa 1. Sem ela, um engano num mês futuro só se corrige com o cuidado de repetir naquele mês cada alteração geral.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema não oferece a remoção, como na alternativa 2, de forma provisória.

## DA-0040 — Alteração da data na edição da série

- **status:** open

**Contexto**: A edição de uma _Ocorrência_ tem três escopos (RN-0066), e a RN-0201 define o que acontece com o **valor** nos escopos que alcançam mais de uma. Nenhuma regra define o que acontece com a **data**. Uma data única não serve a todas as _Ocorrências_, e a data delas sai da data inicial e da **frequência** (RN-0061, RN-0200) ou, nas parcelas, do mesmo dia dos meses seguintes (RN-0197). O caso típico é o aluguel que passa do dia 5 para o dia 10. O que deve acontecer quando o _Usuário_ altera a **data** com o escopo "Esta e as futuras" ou "Todas"?

**Impacto**: RN-0053, RN-0061, RN-0063, RN-0066, RN-0131, RN-0197, RN-0200, DA-0014.

**Alternativas**:

1. Levar a série para a nova data: a _Ocorrência_ editada vai para ela, e as demais do escopo seguem a **frequência** a partir dela.
2. Deslocar cada item do escopo pela mesma quantidade de dias.
3. Não permitir: a **data** só muda com "Somente esta", e para mudar o dia da série o _Usuário_ a encerra e cria outra.

**Recomendação do analista**: Alternativa 1. É o que o _Usuário_ espera ao mudar o dia do aluguel, e mantém o mesmo dia em todos os meses, o que a 2 não garante, porque os meses têm tamanhos diferentes. A decisão precisa dizer também o que fazer em "Todas" com as _Transações_ "Efetivadas", que não podem ter **data** futura (RN-0131), e com a data fora da **frequência** (DA-0014).

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 3, de forma provisória, porque ela não altera nenhum registro.

## DA-0041 — Edição da série a partir de uma ocorrência que é exceção

- **status:** open

**Contexto**: A ocorrência editada individualmente é uma exceção e não deve ser sobrescrita por alterações posteriores na série (RN-0067). O _Usuário_ pode abrir essa mesma ocorrência e editá-la com o escopo "Esta e as futuras" ou "Todas" (RN-0066). A RN-0066 inclui no escopo a ocorrência de onde a edição parte, e a RN-0067 não prevê ressalva para ela. A edição da série que parte de uma exceção altera também essa exceção?

**Impacto**: RN-0066, RN-0067.

**Alternativas**:

1. Alterar a exceção de onde a edição parte, que continua exceção, e preservar as demais.
2. Preservar também a exceção de onde a edição parte: só as outras ocorrências do escopo mudam.
3. Alterar a exceção de onde a edição parte, que deixa de ser exceção e volta a acompanhar a série.

**Recomendação do analista**: Alternativa 1. O _Usuário_ está vendo a ocorrência e pediu "Esta" ou "Todas", então deixá-la como estava pareceria falha. A 2 segue a RN-0067 ao pé da letra, mas contradiz o nome do escopo. A 3 perde a proteção dos outros campos que o _Usuário_ ajustou só nela.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória.

## DA-0042 — Consumo do Orçamento quando os Estornos superam as Despesas do mês

- **status:** open

**Contexto**: O _Estorno_ abate o consumo do _Orçamento_ no mês da sua **data** (RN-0100), que pode ser posterior ao da _Despesa_ estornada. Quando os _Estornos_ do mês superam as _Despesas_ dele, a conta dá um consumo negativo. Uma compra de R$ 300,00 em novembro, estornada em dezembro, num mês com R$ 100,00 de _Despesas_, resulta em consumo de -R$ 200,00. Nenhuma regra diz se o consumo pode ser negativo, o que deixaria o _Usuário_ gastar no mês mais que o **valor limite** sem ultrapassá-lo, nem se ele para em zero.

**Impacto**: RF-0010, RN-0070, RN-0072, RN-0100, RN-0124.

**Alternativas**:

1. O consumo pode ser negativo, e o que o _Estorno_ devolveu a mais aumenta o que ainda se pode gastar naquele mês.
2. O consumo é no mínimo zero, e o que o _Estorno_ excede não tem efeito em mês nenhum.

**Recomendação do analista**: Alternativa 1. A soma fecha com a dos gastos por _Categoria_ do painel (RN-0143), que também fica negativa, e o _Usuário_ encontra no _Orçamento_ todo o valor que foi devolvido. A alternativa 2 evita um número que estranha à primeira vista, mas esconde parte do _Estorno_ e faz o painel e o _Orçamento_ divergirem no mesmo mês.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória, porque ela só aplica a RN-0100, sem acrescentar um piso que nenhuma regra pede.

## DA-0043 — Exclusão da Categoria de uma repetição cuja Transação mudou de Categoria

- **status:** open

**Contexto**: A _Categoria_ com _Transações_, subcategorias ou _Orçamentos_ vinculados não pode ser excluída (RN-0034), e a _Ocorrência_ não gravada conta como _Transação_ (RN-0204). Uma repetição "Padrão" encerrada pode não ter mais nenhuma _Ocorrência_ não gravada e ainda apontar para a _Categoria_, enquanto a _Transação_ que saiu dela foi movida para outra. A _Categoria_ fica sem nenhum dos vínculos da RN-0034, mas excluí-la exige decidir o que fazer com a repetição, à qual a _Transação_ ainda pertence. A _Categoria_ pode ser excluída nesse caso?

**Impacto**: RF-0006, RN-0034, RN-0204.

**Alternativas**:

1. Recusar a exclusão, como se a _Transação_ ainda estivesse vinculada. A _Categoria_ pode ser arquivada.
2. Excluir a _Categoria_ e a repetição, e a _Transação_ deixa de pertencer a uma série.
3. Excluir a _Categoria_ e manter a repetição encerrada sem **categoria**.

**Recomendação do analista**: Alternativa 1. O caso é raro, o arquivamento já tira a _Categoria_ de uso, e nenhuma informação se perde. A alternativa 2 apaga o histórico da série por causa de uma _Categoria_ que a _Transação_ não usa mais, e a 3 cria uma repetição de _Receita_ ou _Despesa_ sem **categoria**.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória, porque ela não apaga nenhum registro.

## DA-0044 — Exclusão da série que alcança uma ocorrência que é exceção

- **status:** open

**Contexto**: A ocorrência editada individualmente é uma exceção e não deve ser sobrescrita por alterações posteriores na série (RN-0067). A exclusão com o escopo "Esta e as futuras" ou "Todas" (RN-0066) pode alcançar uma dessas exceções. A RN-0067 fala em sobrescrever, e não diz se a exclusão da série conta como alteração. O _Usuário_ que ajustou o aluguel de março e depois exclui a série inteira perde também a _Transação_ de março?

**Impacto**: RN-0066, RN-0067, RN-0101.

**Alternativas**:

1. Excluir as exceções do escopo junto com as outras ocorrências.
2. Preservar as exceções, que continuam gravadas depois que a série é excluída ou encerrada.

**Recomendação do analista**: Alternativa 1. A RN-0067 protege os dados ajustados de serem trocados pelos da série, e quem pede "Todas" espera que nada da série permaneça. A 2 deixaria lançamentos de uma série que não existe mais, e o _Usuário_ teria de excluí-los um a um.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória, porque é a leitura literal do escopo da RN-0066. A exclusão é definitiva: se a decisão for a 2, as exceções já excluídas não voltam.

## DA-0045 — Fatura vencida sem seguinte, de mês anterior, na projeção de fluxo de caixa

- **status:** open

**Contexto**: A RN-0208 põe o **saldo devedor** de cada _Fatura_ na projeção na **data de vencimento**, e a RN-0206 cobre do mês corrente em diante. A _Fatura_ vencida que tem uma seguinte entra por ela, como **saldo anterior** (RN-0094). A que venceu antes do mês corrente e não tem seguinte fica com a data fora da projeção, e a dívida não aparece em mês nenhum. A DA-0023 pergunta se o **saldo anterior** basta para existir a _Fatura_ seguinte; esta pergunta o que a projeção faz enquanto ela não existe. O caso vizinho também acontece: a _Fatura_ vencida que tem seguinte some da projeção quando a seguinte vence depois do sexto mês, porque a dívida já passou para ela.

**Impacto**: RN-0094, RN-0206, RN-0208.

**Alternativas**:

1. Deixar a dívida fora da projeção: só entra o que tem data dentro dos 6 meses.
2. Somar a dívida no mês corrente, como a _Transação_ "Prevista" com data passada.

**Recomendação do analista**: Alternativa 2. A dívida continua em aberto, e deixá-la de fora mostra um saldo projetado maior do que o _Usuário_ terá se a pagar.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória, porque é a leitura literal da RN-0206 e da RN-0208.

## DA-0046 — Fatura com saldo devedor negativo na projeção de fluxo de caixa

- **status:** open

**Contexto**: O **pagamento** acima do total e o _Estorno_ deixam o **saldo devedor** negativo (RN-0091). A RN-0208 diz que ele "entra como saída" na **data de vencimento**, e uma saída negativa seria uma entrada de dinheiro, que não acontece: o crédito abate a _Fatura_ seguinte (RN-0094), e só depois do vencimento.

**Impacto**: RN-0091, RN-0094, RN-0208.

**Alternativas**:

1. Não somar nada no vencimento: o crédito só reduz a saída da _Fatura_ que o recebe como **saldo anterior**.
2. Abater o crédito, já na projeção, da saída da próxima _Fatura_ da _Conta_, mesmo antes do vencimento.

**Recomendação do analista**: Alternativa 2. O crédito já pertence ao _Usuário_ e vai reduzir o que ele paga na fatura seguinte.

**Situação**: Aguardando a decisão do responsável pelo produto. Enquanto isso, o sistema segue a alternativa 1, de forma provisória, porque não move dinheiro para o saldo e usa o mesmo transporte de **saldo anterior** da consulta de _Faturas_.
