# Frente 4: método de previsão e planejamento

Pesquisa feita em 24/12/2026. Marcação usada no texto: **[fato]** tem fonte aberta e lida; **[cálculo]** é conta minha sobre dado público; **[inferência]** é julgamento meu, sem fonte direta.

## Resposta curta

Para a primeira versão, usar **linha de base recente × fator da data**, comparando sempre com "igual ao ano passado":

```
previsão da data = venda normal recente (mesmos dias da semana) × fator da data
fator da data    = venda na janela da data em anos anteriores ÷ venda normal daquele ano
```

Com um só ano de histórico, isso é o mesmo que "ano passado × crescimento recente". Cabe numa planilha e o lojista consegue conferir.

- Em 17 dezembros de dados do IBGE, com dados até novembro, esse cálculo errou em média 1,2% em supermercados e 2,4% em vestuário. Repetir o ano anterior errou 8,2% e 6,0%. Holt-Winters errou 1,7% e 3,6% (seção 1.3).
- Esses erros são do **setor inteiro, por mês**. Por produto e loja o erro é muito maior: num supermercado médio brasileiro, redes neurais tiveram erro médio de 43,94% (seção 1.2).
- O método falha em produto novo, item de venda baixa, ruptura não registrada, promoção diferente da anterior e mudança na loja ou na concorrência. Nesses casos a ferramenta deve mostrar uma faixa e pedir a decisão do lojista.

## 1. Qual método de previsão usar

### 1.1 Comparação

A coluna "Serve para a v1?" é **[inferência]**, apoiada nas evidências de 1.2 e 1.3.

| Método | Do que precisa | Problema com 1 a 3 ocorrências por ano | Serve para a v1? |
|---|---|---|---|
| Igual ao ano anterior | 1 ocorrência | Ignora crescimento, inflação e mudança de dia da semana | Só como régua |
| Ano anterior × crescimento recente | 1 ocorrência + semanas recentes dos dois anos | Repete qualquer anomalia do ano anterior | Sim, com 1 ano de dados |
| Linha de base × fator da data | 1 a 3 ocorrências + semanas recentes | Fator instável com poucos anos | **Sim, principal** |
| Média móvel | Semanas recentes | Não enxerga o pico | Só para a linha de base |
| Holt-Winters | Pelo menos 2 ciclos anuais (mais, na prática) | Aprende o mês, não a data móvel | Não |
| Prophet | Série diária + lista de datas | O efeito da data é estimado com as mesmas poucas ocorrências | Não |
| Gradient boosting (LightGBM) | Muitas séries, preço, promoção, calendário | Uma loja pequena tem poucos exemplos de cada data | Não; reavaliar com dados de muitas lojas |

### 1.2 O que a literatura diz

**A favor do complexo, em grande escala**

- **[fato]** Na competição M5 (Walmart, EUA, 30.490 séries produto-loja, mais de 5 anos de histórico), os 50 melhores superaram a melhor referência simples em mais de 14%, e o vencedor em 22,4%. LightGBM dominou. [Makridakis et al., artigo da M5](https://statmodeling.stat.columbia.edu/wp-content/uploads/2021/10/M5_accuracy_competition.pdf)
- **[fato]** Incluir promoções e eventos melhorou os próprios métodos simples: 6% na suavização exponencial e 13% no ARIMA (mesmo artigo). Portanto, **informar a data ao modelo vale mais do que a sofisticação** — esta última frase é **[inferência]**.
- **[fato]** Numa rede de padarias, com foco em datas especiais, aprendizado de máquina superou os métodos estabelecidos. Só li o [resumo de Huber e Stuckenschmidt, 2020](https://ideas.repec.org/a/eee/intfor/v36y2020i4p1420-1438.html); o texto completo não abriu, então não sei a margem.

**A favor do simples, em pequena escala**

- **[fato]** Só 7,5% das 5.507 equipes da M5 venceram a melhor referência, uma suavização exponencial. A maioria perdeu para um método simples.
- **[fato]** O ganho médio dos 50 melhores foi de 40% no total da empresa, mas de cerca de 3% nos níveis mais detalhados, como produto-loja. É nesse nível que o lojista compra.
- **[fato]** Em dados de um supermercado médio brasileiro, redes neurais recorrentes tiveram erro percentual médio (MAPE) de 43,94% no conjunto dos produtos e 17,20% no melhor quarto deles. [Perin et al., 2025](https://scitepress.org/publishedPapers/2025/136498/pdf/index.html)
- **[fato]** Com séries curtas, quase sempre são necessárias bem mais observações do que parâmetros, e nem há dados para separar um teste. [Hyndman e Athanasopoulos, seção 13.7](https://otexts.com/fpp3/long-short-ts.html)

**Sobre "base × fator"**

- **[fato]** É prática comum no varejo, com o nome *base-times-lift*. A revisão acadêmica é crítica: atribui o uso em parte ao software já instalado, não à eficácia comprovada, e mostra que modelos com variáveis causais superam referências simples quando há dados. [Fildes, Ma e Kolassa, seção 5.2](https://mpra.ub.uni-muenchen.de/89356/1/MPRA_paper_89356.pdf)
- **[fato]** A mesma revisão relata que ajustes manuais num varejista não alimentar foram enviesados e não agregaram valor. A ferramenta deve registrar previsão e ajuste separadamente, para medir os dois.

### 1.3 Teste com dados brasileiros

**[cálculo]** Usei os índices mensais da Pesquisa Mensal de Comércio do IBGE ([tabela 8882](https://servicodados.ibge.gov.br/api/v3/agregados/8882/metadados), sem ajuste sazonal, Brasil). Previ cada dezembro de 2009 a 2025 usando só o que se sabia antes. Erro percentual absoluto médio, receita nominal:

| Segmento | Igual ao ano anterior | Média de set-nov | Ano anterior × crescimento | Base × fator (média de 3 anos) | Holt-Winters |
|---|---|---|---|---|---|
| Hiper e supermercados | 8,2% | 19,7% | **1,2%** | 1,3% | 1,7% |
| Vestuário e calçados | 6,0% | 49,1% | **2,4%** | 2,7% | 3,6% |
| Móveis e eletrodomésticos | 8,1% | 22,1% | 4,3% | **4,2%** | 5,5% |
| Farmácia e perfumaria | 10,7% | 10,4% | **2,3%** | 2,7% | 2,7% |
| Outros artigos pessoais e domésticos | 7,6% | 28,8% | **3,6%** | 4,2% | 5,3% |

Se a previsão é feita em agosto, quando a compra de Natal precisa ser decidida, a vantagem sobre o Holt-Winters some:

| Segmento (dados até agosto) | Igual ao ano anterior | Ano anterior × crescimento | Base × fator (3 anos) | Holt-Winters |
|---|---|---|---|---|
| Hiper e supermercados | 8,2% | 2,1% | **1,9%** | 2,0% |
| Vestuário e calçados | 6,0% | 4,5% | 4,7% | **3,9%** |
| Móveis e eletrodomésticos | 8,1% | **4,9%** | **4,9%** | 5,4% |
| Farmácia e perfumaria | 10,7% | **3,0%** | 3,1% | 3,1% |
| Outros artigos pessoais e domésticos | 7,6% | **5,0%** | 5,5% | 5,5% |

Leitura:

- O ajuste pelo crescimento recente traz quase todo o ganho. Os métodos ajustados empatam ou ficam perto uns dos outros.
- A média de três fatores não foi melhor que o último ano no agregado. Por produto, onde o ruído é maior, espero que a média ajude **[inferência, a testar]**.
- Vale prever cedo para o pedido grande e refazer perto da data para a reposição.

Limites do teste:

- É dado agregado e mensal. Não mede produto, loja, dia nem datas como Mães e Namorados.
- A pesquisa cobre empresas comerciais com 20 ou mais pessoas ocupadas, além de menores que atuam em mais de um estado ([IBGE, caderno de out/2026](https://ftp.ibge.gov.br/Comercio_e_Servicos/Pesquisa_Mensal_de_Comercio/Fasciculo_Indicadores_IBGE/pmc_202610caderno.pdf)). O mercadinho de bairro fica em geral fora.
- O Holt-Winters foi uma versão minha, multiplicativa, com busca simples de parâmetros e 6 anos de histórico. Uma implementação melhor pode errar menos. Não testei Prophet nem LightGBM.

**Tamanho do pico [cálculo, IBGE, receita nominal, dezembro de 2025 sobre novembro]:** supermercados 1,14; vestuário 1,63; farmácia 1,03; móveis e eletro 1,01, porque novembro já traz a Black Friday. A CNC citava em 2023 altas de 34% nos mercados e 90% no vestuário entre novembro e dezembro ([Mercado & Consumo, 2023](https://mercadoeconsumo.com.br/13/11/2023/gestao/fim-de-ano-deve-ter-maior-numero-de-vagas-temporarias-desde-2013/)), bem acima do que calculei. Não encontrei a metodologia que explique a diferença. **Não usar fator de setor como se fosse da loja.**

### 1.4 Datas móveis e dia da semana

**Páscoa [cálculo].** Previ março do volume de supermercados a partir de janeiro-fevereiro e da relação do ano anterior (2009 a 2026, sem 2020 e 2021):

- Nos 12 anos em que 4 ou mais dos 7 dias pré-Páscoa trocaram de mês, o erro médio foi de 5,5%. Nos outros 4 anos, 1,8%.
- O sinal do erro foi o esperado em 12 de 12 casos. Exemplo: Páscoa em 1º/04/2018, com as compras em março, e previsão 12% abaixo do real.
- O corte de 4 dias foi escolhido depois de ver os dados, e a amostra é pequena.
- **Efeito em 2027:** a Páscoa é em 28/03 e os 7 dias anteriores caem todos em março. Em 2026 foram 3 de 7. Comparar março com março vai subestimar março de 2027 e superestimar abril.

**Regras para a ferramenta [inferência]:**

1. Alinhar por **dias até a data** (D-7, D-1, D), nunca por dia do mês.
2. Calcular o fator contra o **mesmo dia da semana** em semanas normais. Um sábado de Namorados se compara com sábados comuns.
3. Prever a **janela inteira** e depois distribuir por dia. Na Páscoa, supermercadistas esperavam 48% do consumo uma semana antes e 34% na véspera ([ABRAS, 2024](https://static.abras.com.br/pdf/pesquisa-de-pascoa-2024.pdf); expectativa declarada, amostra de supermercados de vários portes).
4. Datas de domingo fixo (Mães, Pais, Páscoa) e a Black Friday são comparáveis entre anos. Datas de dia fixo mudam de dia da semana:

| Data | 2025 | 2026 | 2027 |
|---|---|---|---|
| Namorados (12/06) | quinta | sexta | **sábado** |
| Crianças (12/10) | domingo | segunda | **terça** |
| Véspera de Natal (24/12) | quarta | quinta | **sexta** |
| Dias entre Black Friday e Natal | 27 | 28 | **29** |

## 2. Armadilhas do histórico

| Armadilha | O que acontece | Tratamento na v1 [inferência] |
|---|---|---|
| Ruptura | Venda registrada fica menor que a demanda, e o substituto parece vender mais | Marcar "acabou às __h" e corrigir ou excluir o dia |
| Promoção | O pico da data se mistura com o do desconto | Marcar dias de promoção; tirá-los da base; guardar o preço |
| Produto novo | Não há fator | Usar o fator da categoria ou de um item parecido escolhido pelo lojista, com faixa larga |
| Inflação | Faturamento sobe sem vender mais unidades | Trabalhar em unidades; se não houver, corrigir pelo preço |

- **Ruptura [fato]:** a revisão de Fildes et al. confirma o viés para baixo no item em falta e para cima nos substitutos. Em produtos perecíveis na China, corrigir a ruptura reduziu a subestimação de 7,37% para perto de zero e melhorou a precisão em 2,73% ([FreshRetailNet-50K, 2025](https://arxiv.org/pdf/2505.16319v2); autores ligados ao varejista que cedeu os dados). Gestores também tendem a subestimar a demanda quando não veem a venda perdida ([Tong et al., 2018](https://scholars.duke.edu/publication/1175830)).
- **Conta da ruptura:** vendeu 90 unidades e acabou às 16h, horário em que normalmente já saíram 60% das vendas do dia. Demanda estimada = 90 ÷ 0,60 = **150**. É grosseira, porque supõe que o dia de pico tem o mesmo ritmo do dia normal.
- **Produto novo [fato]:** a revisão encontrou pouca evidência sobre a eficácia dos métodos. A prática é julgamento apoiado em produtos análogos.
- **Inflação [cálculo]:** com faturamento +12% e preços +5%, o volume cresceu 1,12 ÷ 1,05 − 1 = **6,7%**, não 7%. No teste do IBGE, "igual ao ano anterior" subestimou o faturamento de dezembro em supermercados em 8,2% em média, contra 2,2% em volume. Usar o preço da própria loja quando houver; índice geral esconde altas localizadas, como os ovos de Páscoa 16% a 23% mais caros em 2024 (ABRAS).

## 3. Da previsão à ação

Um exemplo único: item de padaria para uma data. Todos os números são hipotéticos e as contas foram conferidas por programa.

### 3.1 Previsão

- Base recente, mesmos dias da semana, sem ruptura nem promoção: 120 unidades.
- Fatores dos três anos anteriores: 2,6; 2,9; 3,0. Média = 2,83.
- **Previsão = 120 × 2,83 = 340.** Faixa pelos fatores observados: 312 a 360. Três anos não cobrem o risco real, então a faixa é um mínimo.

### 3.2 Perecível: modelo do jornaleiro

Serve para compra ou produção única, em que a sobra perde valor.

```
Cf = custo da falta = preço − custo
Cs = custo da sobra = custo − valor recuperado
razão crítica = Cf ÷ (Cf + Cs)
Q = previsão + z(razão crítica) × desvio do erro
```

Fonte: [MIT CTL, conceitos-chave SC1x](https://courses.edx.org/asset-v1:MITx+CTL.SC1x_2+1T2016+type@asset+block/SC1x_KeyConceptDocument_v5_1_Complete.pdf). A forma com z supõe erro com distribuição normal.

Preço R$ 20, custo R$ 8, previsão 340, desvio do erro 51 (15%):

| Situação | Cf | Cs | Razão crítica | z | Quantidade |
|---|---|---|---|---|---|
| Sobra vai para o lixo | 12 | 8 | 0,60 | 0,253 | **353** |
| Sobra vendida a R$ 4 | 12 | 4 | 0,75 | 0,674 | **374** |

Conferi testando todas as quantidades de 250 a 449: os lucros máximos caem em 353 e 374. Se a margem for menor que o custo da sobra, a razão fica abaixo de 0,50 e o certo é produzir **menos** que a previsão.

### 3.3 Não perecível: estoque de segurança

```
estoque de segurança = z × √(L × σd² + d² × σL²)
ponto de pedido      = d × L + estoque de segurança
```

d = venda média por dia; σd = desvio da venda diária; L = prazo do fornecedor; σL = desvio do prazo. O MIT CTL dá a forma z × desvio da demanda no prazo; a abertura com prazo variável é a fórmula padrão para demanda e prazo independentes, que não consegui confirmar numa fonte primária aberta.

Exemplo: d = 80, σd = 20, L = 5 dias, σL = 1 dia, nível de 95% (z = 1,645).

- Estoque de segurança = 1,645 × √(5 × 400 + 6.400 × 1) = 1,645 × 91,65 = **151**.
- Ponto de pedido = 400 + 151 = **551**.
- Se o fornecedor nunca atrasasse, o estoque de segurança seria 74. **Metade da proteção vem do atraso**, então registrar a entrega real vale tanto quanto prever melhor.
- Usar d e σd **do período de pico**, não os da média do ano.

### 3.4 Produção por hora

```
unidades na hora = previsão × participação da hora
fornadas         = arredondar para cima (unidades na hora ÷ capacidade da fornada)
```

Com 22% das vendas na hora mais forte: 340 × 0,22 = 75 unidades. Com fornada de 30: 75 ÷ 30 = 2,5, portanto **3 fornadas** prontas antes dessa hora. Se o forno não alcança, antecipar a produção ou abrir encomenda.

### 3.5 Caixas e pessoas

```
carga R = clientes por hora × minutos por atendimento ÷ 60
caixas  ≈ R + β√R      (β perto de 1 como ponto de partida)
```

A regra da raiz quadrada vem da teoria de filas ([Technion, notas de aula](https://serveng.technion.ac.il/files/Lectures/1_1_QED_lecture_Introduction_2011W.pdf)). O valor de β é escolha de serviço.

Com 120 clientes por hora e 3 minutos cada, R = 6. A regra dá 6 + √6 = 8,4. Pelo cálculo exato (Erlang C):

| Caixas abertos | Ocupação | Espera média | Esperam mais de 5 min |
|---|---|---|---|
| 6 | 100% | A fila só cresce | — |
| 7 | 86% | 1,8 min | 11,6% |
| **8** | 75% | 0,5 min | 1,3% |
| 9 | 67% | 0,2 min | 0,1% |

Um caixa a mais, de 7 para 8, corta a espera em mais de dois terços. O cálculo supõe fila única e chegada aleatória; filas separadas esperam mais. Somar pausas e faltas para passar de caixas a pessoas escaladas.

## 4. Calendário de picos de 2027

Dias da semana e datas móveis calculados por programa. A Páscoa foi validada contra 2024, 2025 e 2026, e Carnaval, Sexta-feira Santa, Páscoa, Mães, Corpus Christi, Namorados e Pais batem com o [levantamento do Sebrae para 2027](https://agenciasebrae.com.br/economia-e-politica/como-preparar-o-negocio-para-aproveitar-as-oportunidades-comerciais-de-2027/).

"Compra" é a data para ter o pedido grande decidido. **S** = antecedência do Sebrae; **I** = inferência minha. O Sebrae fala em início do planejamento, que uso aqui como limite para a compra.

| Data | 2027 | Dia | Compra até | Equipe definida até (I, 45 dias) | Teste de produção até (I, 14 dias) |
|---|---|---|---|---|---|
| Carnaval | 09/02 | terça | 11/12/2026 (I, 60 dias, **já passou**) | 26/12/2026 | 26/01 |
| Dia da Mulher | 08/03 | segunda | 06/02 (I, 30 dias) | 22/01 | 22/02 |
| Dia do Consumidor | 15/03 | segunda | 13/02 (I, 30 dias) | 29/01 | 01/03 |
| Sexta-feira Santa | 26/03 | sexta | 25/01 (S, 2 meses) | 09/02 | 12/03 |
| **Páscoa** | 28/03 | domingo | 27/01 (S, 2 meses) | 11/02 | 14/03 |
| **Dia das Mães** | 09/05 | domingo | 08/02 (S, 3 meses, regra geral) | 25/03 | 25/04 |
| **Dia dos Namorados** | 12/06 | sábado | 13/04 (I, 60 dias) | 28/04 | 29/05 |
| São João | 24/06 | quinta | 25/04 (I, 60 dias) | 10/05 | 10/06 |
| **Dia dos Pais** | 08/08 | domingo | 09/06 (I, 60 dias) | 24/06 | 25/07 |
| Dia do Cliente | 15/09 | quarta | 16/08 (I, 30 dias) | 01/08 | 01/09 |
| **Dia das Crianças** | 12/10 | terça | 14/07 (S, 3 meses) | 28/08 | 28/09 |
| **Black Friday** | 26/11 | sexta | 28/08 (S, ver abaixo) | 12/10 | 12/11 |
| Cyber Monday | 29/11 | segunda | junto com a Black Friday | 15/10 | 15/11 |
| **Natal** | 25/12 | sábado | 26/09 (S, 3 meses) | 10/11 | 11/12 |
| Réveillon | 31/12 | sexta | junto com o Natal | 16/11 | 17/12 |

Outros feriados nacionais que mudam o fluxo: 01/01 sexta, 21/04 quarta, 01/05 sábado, 07/09 terça, 02/11 terça, 15/11 segunda, 20/11 sábado. Não encontrei a portaria federal de 2027 com os pontos facultativos (Carnaval, Corpus Christi em 27/05). Feriados locais precisam ser cadastrados pela loja.

Em 2027 há ainda a Copa do Mundo Feminina, de 24/06 a 25/07 (levantamento do Sebrae). Ela começa no São João e não tem ano anterior comparável, então o fator da data não serve **[inferência]**.

**O que as fontes dizem sobre antecedência [fato]:**

- Sebrae-SP (2020, pequenos negócios): pelo menos 3 meses para as datas de maior impacto, citando Crianças e Natal; 2 meses para Páscoa. [Agência Sebrae](https://agenciasebrae.com.br/economia-e-politica/planejamento-para-um-feliz-ano-novo/)
- Black Friday: o Sebrae-RN sugere análise em julho, confirmação com fornecedor em agosto, reposição em setembro e treinamento em outubro ([Sebrae-RN](https://blog.rn.sebrae.com.br/black-friday-2025-dicas-varejo-rn/)). O Sebrae nacional trabalha com ofertas fechadas 45 dias antes, testes a 15 dias e equipe pronta a 7 ([cronograma 2026](https://sebrae.com.br/empreendedores/conteudos/gerenciar/cronograma-black-friday)).
- Páscoa: a indústria começa a produzir em agosto do ano anterior, segundo a Abicab ([InfoMoney, 2026](https://www.infomoney.com.br/economia/preco-ovo-pascoa-2026-cacau-acucar/)). Um supermercado de João Pessoa pediu os ovos antes do Carnaval ([A União, 2026](https://www.auniao.pb.gov.br/noticias/economia/supermercados-abastecem-prateleiras-com-chocolate)); é um caso, não uma média.
- Temporários: a CNC projetou 103,3 mil para o Natal de 2026, com hiper e supermercados à frente ([VIVA, 03/12/2026](https://viva.com.br/dinheiro/comercio-deve-movimentar-r-1037-bilhoes-neste-natal-estima-cnc.html)). O contrato temporário vai até 180 dias, prorrogáveis por 90 ([Lei 6.019/1974, art. 10](https://www.planalto.gov.br/ccivil_03/leis/l6019.htm)).

**Não encontrei** pesquisa que meça a antecedência real de compra, contratação ou produção em pequenos e médios varejistas, nem prazo específico para Mães, Namorados e Pais. A ferramenta deve perguntar o prazo de cada fornecedor e contar para trás; a tabela é só o valor inicial.

## 5. Bases públicas para teste

| Base | Conteúdo | Licença | Datas brasileiras? | Uso |
|---|---|---|---|---|
| [Supermercados do oeste do Paraná](https://data.mendeley.com/datasets/48xv8626yv/1) | Vendas diárias por produto, 2 supermercados médios, 2019 a 2024 | CC BY 4.0 | **Sim** | **Principal** |
| [IBGE, PMC, tabela 8882](https://servicodados.ibge.gov.br/api/v3/agregados/8882/metadados) | Índice mensal por atividade, desde 2000 | API pública; não conferi o termo de uso | **Sim**, só por mês | Sanidade e tendência |
| [Olist](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce) | Cerca de 100 mil pedidos online, 2016 a 2018 | CC BY-NC-SA 4.0: **proíbe uso comercial** | Sim, comércio eletrônico | Só estudo, fora do produto |
| [FreshRetailNet-50K](https://huggingface.co/datasets/Dingdong-Inc/FreshRetailNet-50K) | Vendas por hora de perecíveis, com ruptura marcada, 898 lojas na China | CC BY 4.0 | Não | Testar correção de ruptura |
| [Online Retail II (UCI)](https://archive.ics.uci.edu/dataset/502/online+retail+ii) | Transações de varejo online | CC BY 4.0 | Não | Reserva |
| M5 (Walmart) | Vendas diárias, 3 estados dos EUA | **Não confirmada.** Uma [cópia no Zenodo](https://zenodo.org/records/12636070) declara CC BY 4.0, mas a página de regras do Kaggle não abriu para mim | Não | Só após ler as regras |
| Favorita (Equador) | Vendas de supermercado | **Não confirmada**, mesma razão | Não | Só após ler as regras |

A base do Paraná é a única que achei com produto, dia, supermercado médio e calendário brasileiro. **Eu não a abri**: o site exige verificação de navegador, então o arquivo (16 MB) precisa ser baixado à mão. Falta conferir se marca ruptura e promoção e se os produtos são identificáveis. O período inclui a pandemia.

## 6. Como medir se a ferramenta acertou

**Três números por data:**

```
WMAPE = soma de |real − previsto| ÷ soma do real           (tamanho do erro)
viés  = soma de (previsto − real) ÷ soma do real           (sobra ou falta)
ganho = 1 − WMAPE da ferramenta ÷ WMAPE da regra ingênua   (vale a pena?)
```

WMAPE em vez de MAPE porque o MAPE explode quando a venda é próxima de zero e pune mais um lado do erro ([Hyndman e Athanasopoulos, seção 5.8](https://otexts.com/fpp3/accuracy.html)).

Exemplo com três itens:

| | Item A | Item B | Item C | WMAPE | Viés |
|---|---|---|---|---|---|
| Real | 340 | 120 | 60 | | |
| Ferramenta | 320 | 135 | 50 | 8,7% | −2,9% |
| Igual ao ano anterior | 290 | 100 | 70 | 15,4% | −11,5% |

Ganho = 1 − 8,7 ÷ 15,4 = **44%**.

**Regras de avaliação [inferência]:**

- Comparar com duas réguas: "igual ao ano anterior" e o pedido que o lojista faria sozinho, registrado **antes** de ver a sugestão. A segunda é a que prova valor.
- Congelar a previsão na data do pedido. Previsão refeita na véspera não conta.
- Excluir ou marcar itens em ruptura: senão, prever pouco e vender tudo parece acerto perfeito.
- Medir também o resultado: itens que acabaram antes da hora, unidades perdidas e espera no caixa.
- Uma data numa loja não prova nada. Somar itens, datas e lojas antes de concluir.

## 7. Recomendação para a primeira versão

1. **Entrada:** vendas diárias por produto (unidades e preço), idealmente de 13 meses ou mais, com marcação de ruptura e promoção.
2. **Base:** média dos mesmos dias da semana nas últimas 4 a 8 semanas normais.
3. **Fator:** por produto se houver volume; senão, por categoria. Média dos anos disponíveis.
4. **Saída:** quantidade sugerida com faixa, data-limite de pedido por fornecedor e a conta visível. O lojista ajusta e o ajuste fica registrado.
5. **Ação:** jornaleiro para perecível, ponto de pedido para o resto, tabela de caixas por hora.
6. **Depois da data:** relatório contra as duas réguas.

O prazo de 4 a 8 semanas e o mínimo de 13 meses são **[inferência]**, a ajustar no teste com a base do Paraná.

**Onde falha:**

| Situação | Por que falha | O que fazer |
|---|---|---|
| Loja sem um ano de dados | Não há fator próprio | Perguntar ao lojista quanto a data rendeu; não prometer precisão |
| Item de baixa venda | Poucas unidades viram fator instável | Prever a categoria e ratear |
| Ano anterior anormal (obra, falta, chuva, promoção forte) | O erro é copiado | Permitir excluir o ano |
| Produto novo ou da moda | Não há histórico | Item parecido, compra em duas etapas |
| Semanas recentes afetadas por outra data | Base inflada, como Black Friday antes do Natal | Tirar da base as janelas de outras datas |
| Mudança de preço ou concorrente novo | O fator supõe condições iguais | Ajuste manual registrado |
| Pedido feito meses antes | A base ainda vai mudar | Pedido inicial menor e reposição, se o fornecedor aceitar |

**Quando trocar de método:** ao reunir dezenas de lojas com histórico, testar LightGBM contra esta versão. Só trocar se ganhar em WMAPE por produto-loja, nas datas de pico.

**Próximo teste, antes de escrever produto:** baixar a base do Paraná e repetir a comparação da seção 1.3 por produto e por dia, para Páscoa, Mães, Namorados e Natal. É o que diz se o método se sustenta no nível em que o lojista decide.

## 8. O que não foi encontrado ou confirmado

- Antecedência medida de compra, contratação e produção em pequeno e médio varejo.
- Estudo que teste "base × fator" em lojas pequenas brasileiras, por produto e data.
- Licenças de M5 e Favorita na fonte original.
- Texto completo de Huber e Stuckenschmidt (padarias e datas especiais).
- Portaria federal de pontos facultativos de 2027.
