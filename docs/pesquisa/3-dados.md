# Frente 3: dados e integrações

Pesquisa feita em 24/12/2026. Preços e limites foram lidos nessa data, na página do próprio fornecedor. "Inferência" marca o que é conclusão minha, sem fonte direta. "Não encontrado" marca o que procurei e não achei, ou não consegui abrir.

## Resumo

1. **Entrada de dados:** começar com uma planilha exportada do sistema da loja, enviada por uma página web, em que o usuário indica qual coluna é qual. O XML da NFC-e vem depois, como segunda entrada. Nenhuma API de ERP na primeira versão.
2. **Mínimo de colunas:** `data`, `produto`, `quantidade`. Se o sistema não separa por dia, bastam dois relatórios de `produto` e `quantidade`: um da semana do evento passado e outro de uma semana normal.
3. **SPED não serve como fonte única:** a NFC-e entra nele sem os itens vendidos, e ME/EPP do Simples é, em regra, dispensada.
4. **Avisos:** página web como lugar principal e e-mail como aviso inicial. WhatsApp oficial é barato (R$ 0,035 por mensagem de utilidade), mas exige cadastro, modelo aprovado e autorização de quem recebe. Não usar biblioteca não oficial.
5. **n8n:** a licença gratuita permite atender clientes, desde que eles não criem nem editem fluxos. Mesmo assim, recomendo aplicação própria pequena, porque o envio do arquivo, a conferência e a página de resultado teriam de ser feitos de qualquer jeito.
6. **LGPD:** dá para prever demanda por produto sem nenhum dado pessoal. O CPF do XML deve ser descartado na leitura.

## 1. Histórico de vendas

### Comparação

| Caminho | Acesso | Campos úteis | Custo | Esforço (inferência) | Principal restrição |
|---|---|---|---|---|---|
| Planilha exportada do ERP/PDV | O lojista gera e envia | Variam; em geral produto, quantidade, valor e período | Sem custo extra identificado | Baixo | Cada sistema tem seu formato |
| XML de NFC-e guardado pela loja ou pelo contador | Pasta ou ZIP | Data e hora, código, GTIN, descrição, unidade, quantidade, valor | Sem custo extra identificado | Médio | Volume de arquivos; pode conter CPF |
| XML pela SEFAZ | Certificado digital; regra muda por estado | Os mesmos do XML | Não encontrado | Alto | Em SP, só os últimos 100 dias |
| SPED Fiscal (EFD ICMS/IPI) | Arquivo do contador | Totais da NFC-e, sem itens | Sem custo extra identificado | Médio | Não mostra o que foi vendido |
| API do Bling | OAuth 2.0 | Data, itens, quantidade, valor | Planos de R$ 60 a R$ 1.250/mês | Médio, só para esse fornecedor | 3 requisições/s por conta |
| API do Olist/Tiny | OAuth 2.0 na v3 | Data, itens, quantidade, valor | API a partir do plano Construa, R$ 177/mês | Médio, só para esse fornecedor | Limite por minuto, conforme o plano |
| API da Omie | Chave do aplicativo | Cupons, itens e XML | ERP a partir de R$ 339/mês | Médio, só para esse fornecedor | 240 requisições/min por chave e método |
| Linx Microvix | Chave liberada para a loja | Item, quantidade, valor, hora | Não encontrado | Médio, só para esse fornecedor | Linx pede para não extrair retroativo |

Os custos de plano são pagos pelo lojista ao ERP, não a nós.

### Exportação dos sistemas

- **Omie:** o relatório de faturamento do PDV pode ser tirado por produto ou por período e [exportado em formatos diferentes](https://ajuda.omie.com.br/pt-BR/articles/6860484-gerando-um-relatorio-de-vendas-pelo-pdv). Cuidado: em venda parcelada, a listagem repete o produto em uma linha por parcela, com a quantidade dividida. É preciso somar as linhas.
- **Alterdata erp4me Shop:** tem relatórios de itens e extrato de produtos com [exportação para Excel](https://ajuda.alterdata.com.br/erp4me-shop/relatorios-de-vendas).
- **VR Software (supermercados):** o [Extrato de Venda](https://docs.vrsoft.com.br/vrsuper/venda/relatorio/relatorio-extrato-de-venda) filtra por loja, período, hora e produto. A visão analítica traz código de barras, descrição, preço e valor. A página não menciona exportação.
- **Bling e Olist/Tiny:** não encontrei página oficial que descreva a exportação de vendas por produto. A central de ajuda do Bling recusou o acesso automático.
- **RP Info, Hipcom, Arius, MarketUP, GestãoClick:** não encontrado. Para Consinco (TOTVS), a busca só mostrou documentos de integração de PDV, que não abri.

### APIs

- **Bling:** a [especificação da API](https://developer.bling.com.br/referencia) tem listagem de NFC-e e de pedidos de venda por período. Os itens (código, descrição, unidade, quantidade, valor) vêm no detalhe de cada documento, junto com nome, documento, telefone e endereço do contato. [Limites](https://developer.bling.com.br/limites): 3 requisições por segundo e 120.000 por dia por conta, com filtro de até um ano. Inferência: como o detalhe é nota a nota, 10.000 NFC-e levam cerca de 1 hora. [Planos](https://www.bling.com.br/planos-e-precos): R$ 60, R$ 120, R$ 650 e R$ 1.250 por mês.
- **Olist/Tiny:** a [API v2 não recebe mais novidades](https://api-docs.erp.olist.com/api-v2/introducao); a Olist recomenda a v3. O [detalhe do pedido](https://api-docs.erp.olist.com/api-reference/pedidos/obter-pedido) traz itens, quantidade e valor unitário, além de CPF/CNPJ. O [limite da v3](https://api-docs.erp.olist.com/documentacao/comecando/limites-de-consulta) é por conta e por minuto. A API só está disponível [a partir do plano Construa](https://olist.com/planos/), R$ 177/mês no pagamento mensal ou R$ 143/mês no anual.
- **Omie:** há consulta de [cupons e itens de cupom](https://app.omie.com.br/api/v1/produtos/cupomfiscalconsultar/) e [listagem de XML por período](https://app.omie.com.br/api/v1/contador/xml/), inclusive NFC-e. [Limites](https://ajuda.omie.com.br/pt-BR/articles/8112984-limites-de-consumo-da-api-do-omie): 960 requisições/min por IP e 240/min por IP, chave e método. A mesma página cita um "addon de API" que precisa estar contratado; o preço dele não foi encontrado. [ERP](https://www.omie.com.br/precos/) a partir de R$ 339/mês e versão com frente de caixa a partir de R$ 468/mês; o valor muda com o faturamento.
- **Linx Microvix (varejo):** o [web service de saída](https://share.linx.com.br/download/attachments/168641333/Especifica%C3%A7%C3%A3o%20Web%20Service%20de%20Sa%C3%ADda%20Padr%C3%A3o%20-%20v169.pdf?api=v2) devolve produto, código de barras, quantidade, valor e hora. O documento pede que o cliente guarde os dados e use o serviço só para informação nova. Isso atrapalha justamente a carga do ano anterior.

### XML de NF-e e NFC-e

A NFC-e é a fonte mais padronizada: o leiaute é nacional. O [Manual de Orientação do Contribuinte 7.0](https://suporte.senior.com.br/hc/pt-br/article_attachments/33953973136788) (2020, cópia hospedada pela Senior) cita os campos que interessam: `dhEmi`, `cProd`, `cEAN`, `xProd`, `uCom`, `qCom`, `vUnCom` e `vProd`. Não consegui abrir o original no portal nacional, e notas técnicas posteriores podem ter mudado detalhes.

O emitente [deve manter a NFC-e em arquivo digital](https://www.confaz.fazenda.gov.br/legislacao/ajustes/2016/AJ_019_16) pelo prazo da legislação tributária (Ajuste SINIEF 19/16, cláusula nona; vale para todo emitente). Portanto, a loja ou o contador deveria ter os arquivos do ano passado. Na prática, isso precisa ser testado com lojas reais.

Buscar direto na SEFAZ não resolve para todos:

| Estado | O que existe |
|---|---|
| SP | [Dois serviços oficiais](https://portal.fazenda.sp.gov.br/servicos/nfce/Paginas/saenfce.aspx): um lista as chaves, outro baixa o XML. Exigem o e-CNPJ da própria empresa. A [nota técnica de 2026](https://portal.fazenda.sp.gov.br/servicos/nfce/Documents/SAE-NFC-e%20v1.0.0.pdf) limita a 2.000 chaves por consulta e, inicialmente, a 100 dias para trás. |
| SC | [Web service para contabilistas](https://www.sef.sc.gov.br/saiba-mais/web-service-para-download-de-nfce) vinculados à empresa. Desde 18/12/2026 bloqueia IP de fora do Brasil. |
| PE | [Opção "Download de NFC-e" no e-Fisco](https://www.sefaz.pe.gov.br/Servicos/ICMS/Paginas/Documentos_Fiscais.aspx). |
| Demais | Não encontrado em fonte oficial. |

Consequência para SP: em 24/12/2026, a janela de 100 dias começa em meados de setembro de 2026. Ela não alcança o Natal de 2025 nem o Dia das Mães de 2026.

Dois cuidados de leitura (inferência): notas canceladas precisam ser descontadas, e o histórico pode ter outros modelos de cupom. A Omie, por exemplo, distingue ECF, CF-e SAT (modelo 59) e NFC-e (65).

### SPED

- O [Guia Prático da EFD ICMS/IPI 3.1.8](https://goias.gov.br/economia/wp-content/uploads/sites/45/2025/06/Guia-Pratico-EFD-Versao-3.1.8.pdf) diz, na exceção 9 do registro C100, que a NFC-e é informada, via de regra, só com C100 e C190, ou seja, totais. O registro de itens (C170) vale para os modelos 01, 1B, 04 e 55.
- ME e EPP do Simples Nacional são dispensadas, conforme a [Resposta à Consulta 29546/2024 da SEFAZ-SP](https://legislacao.fazenda.sp.gov.br/Paginas/RC29546_2024.aspx), que cita o Protocolo ICMS 03/2011. A resposta trata de empresas paulistas; outros estados podem ter regra diferente.
- Há leiaute novo a partir de janeiro de 2027. Não revisei se ele muda esse ponto.

O SPED serviria no máximo para ver a curva de faturamento por dia, não para decidir compra ou produção.

### Existe um caminho que sirva para quase todos?

Sim, com a ressalva de que isso é inferência: não encontrei número de quantos sistemas exportam planilha.

1. **Planilha com indicação de colunas.** O usuário envia CSV ou Excel, aponta as três colunas e o sistema lembra a escolha para aquela loja. Não depende de parceria, chave nem certificado.
2. **ZIP de XML de NFC-e.** Um único leitor atende qualquer fornecedor. Serve para quem não consegue exportar, ou quando se quer venda por hora.
3. **API de ERP.** Só quando houver vários clientes no mesmo sistema. Bling e Olist parecem mais voltados a lojas e comércio eletrônico do que a supermercados (inferência).

## 2. Avisos

### WhatsApp oficial (Cloud API)

**Regras**

- Fora da janela de 24 horas aberta por uma mensagem do usuário, [só se envia modelo aprovado](https://whatsappbusiness.com/policy/). Um aviso automático da ferramenta quase sempre cai nesse caso.
- A mesma política exige que a pessoa tenha fornecido o número e autorizado o recebimento. Isso inclui funcionários.
- Para ser "utilidade", o modelo [não pode ser promocional](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization) e precisa ser específico, solicitado ou essencial para o usuário. Inferência: "sua lista de compras do Natal está pronta" deve se encaixar. Quem decide a categoria é a Meta.
- Contas novas podem alcançar [250 números únicos em 24 horas](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits), fora da janela de atendimento. Sobra para avisar equipes, não para campanha.

**Preço para destinatários no Brasil**, na tabela oficial em reais vigente desde 01/10/2026 ([página de preços da Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), atualizada em 15/12/2026):

| Categoria | Por mensagem entregue |
|---|---|
| Marketing | R$ 0,3217 |
| Utilidade | R$ 0,035 |
| Autenticação | R$ 0,035 |
| Serviço (resposta na janela) | R$ 0,035, após 1.000 grátis por mês por número |

Os valores para o Brasil são os mesmos na tabela que passa a valer em 01/01/2027.

Exemplo (conta minha): 5 pessoas recebendo 30 avisos por mês são 150 mensagens. Dá R$ 5,25 como utilidade ou R$ 48,26 se a Meta classificar como marketing. Um intermediário (BSP) cobraria à parte; não pesquisei esses preços.

Divergência entre páginas da Meta: a [página comercial](https://whatsappbusiness.com/products/platform-pricing/) ainda diz que respostas de serviço e utilidade não são cobradas. A documentação técnica, mais detalhada e recente, lista só duas gratuidades: as 1.000 mensagens de serviço e a janela aberta por anúncio. Usei a técnica.

### Bibliotecas não oficiais

- As [diretrizes do WhatsApp](https://www.whatsapp.com/legal/messaging-guidelines?lang=en) listam clientes não oficiais, envio em massa e automação entre as condutas proibidas quando prejudicam o WhatsApp ou usuários, e preveem punição.
- O próprio [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js) avisa que não garante que a conta não será bloqueada e que o WhatsApp não permite bots nem clientes não oficiais.

Risco concreto (inferência): o número bloqueado pode ser o mesmo que a loja usa para vender, em plena semana de pico. A economia, de poucos reais por mês, não compensa.

### Alternativas

| Canal | Custo | A favor | Contra |
|---|---|---|---|
| Página web | Só a hospedagem | Mostra lista completa, permite imprimir e marcar como feito | A pessoa precisa abrir |
| E-mail | Amazon SES: [US$ 0,16 por 1.000](https://aws.amazon.com/ses/pricing/) no plano Essentials | Simples, sem aprovação de modelo | Pode não ser lido na operação (inferência) |
| Telegram | [Grátis para o bot](https://core.telegram.org/bots/faq), até cerca de 30 mensagens/s | Integração fácil | Exige que a equipe use Telegram; adesão nesse público não pesquisada |
| WhatsApp oficial | R$ 0,035 por aviso de utilidade | Provável canal habitual da equipe (inferência) | Cadastro, modelo e autorização |

Atalho sem custo: um botão "compartilhar" na página, para o gerente mandar o resumo no grupo que a loja já usa. É envio manual, então não precisa da API.

## 3. n8n ou aplicação própria

### Licença

Segundo a [FAQ da licença](https://docs.n8n.io/n8n-community-license/community-license/license-faq.md) e o [texto da licença](https://github.com/n8n-io/n8n/blob/master/LICENSE.md), a edição Community, hospedada por nós:

| Permitido | Não permitido sem contrato |
|---|---|
| Criar automações para clientes na nossa instância e cobrar pelo serviço | Cliente criar ou editar fluxos, mesmo por tela nossa, API ou agente de IA |
| Usar o n8n nos bastidores de um produto próprio | Oferecer o n8n hospedado como serviço |
| Atender vários clientes em uma instância | Remover a marca e revender |
| Cliente conectar a própria conta a um fluxo pronto | Usar recursos Enterprise sem licença |

Pontos de atenção: o valor do produto não pode vir "inteira ou substancialmente" do n8n. Entregar o n8n instalado no cliente dentro de um produto pago é tratado como zona cinzenta, e a FAQ recomenda confirmar antes. O n8n Cloud tem termos próprios, que não li.

### Custo e limites

| Opção | Preço | Limite |
|---|---|---|
| [n8n Cloud Starter](https://n8n.io/pricing/) | € 20/mês, cobrança anual | 2.500 execuções/mês, 5 simultâneas, 5 min cada |
| n8n Cloud Pro | € 50/mês, cobrança anual | 10.000 execuções/mês |
| n8n Business (hospedagem própria) | € 667/mês, cobrança anual | 40.000 execuções/mês |
| n8n Community | Licença grátis; pagamos o servidor | Sem suporte dedicado |

O n8n indica [320 MB a 2 GB de memória](https://docs.n8n.io/deploy/host-n8n/deploy-as-an-oem-integration/prerequisites.md) como exemplo. Um servidor de 2 GB custa [US$ 12/mês na DigitalOcean](https://www.digitalocean.com/pricing/droplets), cerca de R$ 68 pela [PTAX de 23/12/2026](<https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@i,dataFinalCotacao=@f)?@i='12-18-2026'&@f='12-24-2026'&$format=json>) (R$ 5,6568), sem impostos. Uma aplicação própria pequena caberia em servidor semelhante (inferência).

### Recomendação

Aplicação própria pequena. O centro da ferramenta é receber arquivo, conferir dados, calcular e mostrar uma lista por loja. O n8n não elimina nenhuma dessas partes e acrescenta um sistema para manter. Ele ajuda mais em ligar serviços e agendar envios, o que aqui é a parte menor.

O n8n faz sentido em dois casos: um piloto operado por nós, com poucas lojas e sem tela para o cliente, ou mais tarde, se aparecerem muitas integrações diferentes.

## 4. LGPD

Base: [Lei 13.709/2018](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm). A classificação abaixo é leitura minha e deve ser revista por advogado antes de operar com clientes.

| Dado | Onde aparece | Como reduzir |
|---|---|---|
| CPF do consumidor | XML da NFC-e. É obrigatório em vendas a partir de R$ 10.000 e, abaixo disso, [quando o cliente pede](https://www.confaz.fazenda.gov.br/legislacao/ajustes/2016/AJ_019_16) | Ler só data e itens; descartar o destinatário antes de gravar; não guardar o XML original |
| Nome, telefone, endereço | APIs de ERP e planilhas com coluna de cliente | Não importar; avisar no envio se houver coluna com cara de CPF ou telefone |
| Cliente de encomenda | Módulo de encomendas, se existir | Primeiro nome e telefone ou número do pedido; apagar pouco depois da retirada |
| Funcionário em escala | Escala e avisos | Na primeira versão, só quantidade de pessoas por turno e função. Nunca registrar motivo de ausência: dado de saúde é sensível |
| Contato de quem recebe aviso | Cadastro | Só nome e um contato, com autorização registrada e opção de sair |

- **Papéis:** a loja tende a ser controladora e nós, operadores (art. 5º, VI e VII). O operador segue as instruções do controlador (art. 39), o que pede contrato.
- **Bases legais prováveis:** execução de contrato para encomendas (art. 7º, V). Para escala, contrato ou obrigação legal (art. 7º, V e II).
- **Necessidade:** o art. 6º, III limita o tratamento ao mínimo necessário. É o argumento para não importar CPF.
- **Pequeno porte:** a [Resolução CD/ANPD nº 2/2022](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022) dispensa ME, EPP e startups de indicar encarregado, mas exige um canal de contato. Ficam de fora, entre outros, quem faz tratamento de alto risco ou passa do limite de receita da Lei Complementar 123/2006, e o restante da lei continua valendo.
- **Servidor fora do Brasil:** com dado pessoal, entram as regras de transferência internacional (art. 33). Sem dado pessoal, o problema quase desaparece.

## 5. Menor entrada que já entrega valor

### Conjunto mínimo

| Coluna | Obrigatória | Para quê |
|---|---|---|
| `data` | Sim | Comparar o evento com semanas normais |
| `produto` (nome ou código) | Sim | Dizer o que comprar ou produzir |
| `quantidade` | Sim | Medir o pico |
| `unidade` | Não | Separar quilo de unidade; importante em açougue, padaria e hortifrúti |
| `categoria` | Não | Agrupar por setor e cobrir produto novo |
| `valor_total` | Não | Priorizar o que pesa no faturamento |
| `estoque_atual` | Não | Passar de "vai vender X" para "compre Y" |
| `hora` | Não | Sugerir reforço de equipe por turno |

**Período:** as quatro semanas antes e a semana depois do mesmo evento no ano anterior, mais as últimas oito semanas. São números meus, para testar no piloto. O ideal são 13 meses ou mais, que cobrem todas as datas.

**Versão ainda menor:** se o relatório não separa por dia, o lojista gera dois arquivos com `produto` e `quantidade`, um da semana do evento e outro de uma semana comum, e informa o período de cada um na tela.

### O que já dá para entregar

Uma lista por produto com: venda em semana normal, venda na semana do evento passado, quantas vezes cresceu e quantidade sugerida para este ano, ajustada pelo ritmo recente. O gerente revisa, altera e imprime ou compartilha.

### Limites que a tela precisa mostrar

- Um único ano é pouco para previsão; é uma referência, não uma certeza.
- Se o produto acabou no ano passado, a venda registrada é menor que a procura. Vale perguntar: "o que faltou?".
- Dia das Mães e Black Friday mudam de data. A comparação deve ser por dias até o evento, não por dia do mês.
- Promoção ou preço diferente distorce a comparação.
- Loja sem histórico só consegue usar estimativa do próprio gerente.

### O que validar com lojas antes de programar

1. Pedir a 5 a 10 lojas o relatório de vendas por produto de dezembro de 2025 e ver quantas conseguem gerar, em que formato e em quanto tempo.
2. Perguntar se a loja ou o contador ainda tem os XML daquele mês.
3. Perguntar por onde a equipe recebe instruções hoje.

A primeira pergunta é a mais importante: toda a recomendação depende de a exportação ser viável para o lojista.

## Lacunas

- Exportação de vendas por produto no Bling, Olist/Tiny, RP Info, Hipcom, Arius, MarketUP e GestãoClick: não encontrado.
- Participação de cada ERP/PDV entre mercados pequenos e médios: não encontrado.
- Download de NFC-e pelo emitente fora de SP, SC e PE: não encontrado em fonte oficial.
- Preço do addon de API da Omie e do web service da Linx: não encontrado.
- Uso de Telegram e e-mail por equipes de loja: não pesquisado.
