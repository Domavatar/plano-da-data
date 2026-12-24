# Frente 2: soluções existentes

Páginas consultadas em 24/12/2026. Resultados divulgados por fornecedor estão marcados como tal.

## Conclusões

1. **Não há espaço para mais um ERP, PDV ou "previsão com IA" genérica.** Sugestão de compra já vem em sistemas de R$ 379/mês. O produto deve conviver com o sistema da loja, não substituí-lo.
2. **Sazonalidade não é novidade.** A linha Consinco, da TOTVS, já a usa na compra e no abastecimento. O argumento de venda não pode ser "ninguém trata datas".
3. **Encomenda de padaria e confeitaria já tem dono.** epadoca e Food Sistemas cobrem pedido, pagamento e data de entrega. Não começar por aí.
4. **O recorte menos atendido que encontrei é o plano da data:** juntar, em uma lista por dia, o que comprar, o que produzir e quantas pessoas escalar, para mercado com padaria ou rotisseria e sem equipe de planejamento. É inferência minha, não demanda comprovada.
5. **Entrar por planilha, sem integração obrigatória.** Web Jasper e Produz Certo já fazem isso. É requisito, não diferencial.
6. **Validar a disposição a pagar antes de programar.** O Produz Certo faz de graça boa parte da ideia e tem zero estrelas no GitHub. Isso não prova falta de demanda, mas também não mostra tração.

## Tabela comparativa

"Não informa" significa que não encontrei a informação na página aberta.

| Produto | O que faz | Porte atendido | Preço público | Datas sazonais? | Exige integração? |
|---|---|---|---|---|---|
| [TOTVS Consinco](https://tdn.totvs.com/display/public/TVSLC/Compras) | ERP de supermercado, compra e abastecimento | Não informa | Não encontrei | Sim | É o próprio ERP |
| [VR Software](https://docs.vrsoft.com.br/vrmaster/manual-do-sistema/manual-do-sistema-vr-master/manual-do-sistema-vr-master-versoes/manual-do-sistema-vr-master-ferramentas-v4-6/manual-do-sistema-vr-master-ferramentas-v4-6-configuracao-reposicao-no-pedido-de-compras) | ERP; reposição por mínimo, máximo e dias de venda | Supermercados | Não encontrei | Não informa | É o próprio ERP |
| [Linear](https://www.linearsistemas.com.br/) | ERP, PDV, produção de padaria | Do pequeno a dezenas de lojas | Não encontrei | Não informa | É o próprio ERP |
| [RP Info](https://www.rpinfo.com.br/) | ERP | Mais de 3.000 supermercados (fornecedor) | Não encontrei | Não informa | É o próprio ERP |
| [Sigeflex](https://sigeflex.com/segmentos/supermercado) | PDV, validade por lote, sugestão de compra pelo giro | Por CNPJ | R$ 149 a R$ 699/mês; compras a partir de R$ 379 | Não informa | É o próprio ERP |
| [Omie](https://ajuda.omie.com.br/pt-BR/articles/5386253-sugestao-de-compra) | ERP geral; sugere comprar ou produzir | Por faturamento | [A partir de R$ 339/mês; com PDV, R$ 468](https://www.omie.com.br/precos/) | Só escolhendo o período de análise | É o próprio ERP |
| [Nexello](https://nexello.com.br/) | Compra e distribuição com previsão | Casos de 36 e 43 lojas | Não encontrei | Promoções, sim; datas, não informa | [Sim, ERP](https://apps.apple.com/py/app/nexello-supre/id6498938797) |
| [Aravita](https://www.aravita.com/) | Pedido de hortifrúti com IA | Supermercados e distribuidores | Não publica; pede demonstração | Sim, eventos e sazonalidade | Não informa |
| [Bakeware](https://www.bakeware.com.br/) | Previsão e produção de padaria e rotisseria | Supermercados "de todos os portes" (fornecedor) | Não encontrei | Não informa | Sim, ERP e caixa |
| [epadoca](https://sejaparceiro.epadoca.com/) | Encomendas pagas, produção, WhatsApp | Mais de 900 empresas, de bairro a rede (fornecedor) | Não encontrei | Sim, na encomenda | Integra ao caixa |
| [Food Sistemas](https://foodsistemas.com.br/segmentos/sistema-para-padaria/) | PDV, encomenda com sinal, produção | Padarias, inclusive redes | [R$ 390 a R$ 890/mês](https://foodsistemas.com.br/precos/), por faturamento | Compara com o ano anterior | É o próprio sistema |
| [Web Jasper](https://webjasper.com.br/sistema-de-validade/) | Alerta de validade | Por número de lojas | Calculadora; não consegui ler o valor | Não informa | Não, aceita planilha |
| [Pontotel](https://www.pontotel.com.br/planos.md) | Ponto e escala | Preço por faixa de funcionários | Até R$ 153 (10 pessoas) e R$ 486,54 (50) | Feriados por região | Não informa |
| [Sisqual](https://brazileconomy.com.br/tecnologia/2025/12/sisqual-organiza-forca-de-trabalho-e-preve-futuro-de-empresas-do-varejo-e-da-saude-no-pais/) | Prevê fluxo e dimensiona caixas | Clientes citados são grandes | Não encontrei | Não informa | Não informa |
| [Produz Certo](https://github.com/myttrindade/previsao-demanda) | Plano de produção de 7 dias | Padaria e varejo | Grátis, código público | Feriados, vésperas e fim de ano | Não, Excel ou CSV |

## Achados no Brasil

**Compra e previsão.** A Consinco documenta [sazonalidade no gerenciador de compras e no abastecimento automático](https://tdn.totvs.com/display/public/TVSLC/Compras). Também permite [escolher o período da média e somar um percentual](https://tdn.totvs.com/pages/releaseview.action?pageId=559293550) e, desde a versão 25.07, [excluir períodos sazonais da média](https://produtos.totvs.com/totvs-varejo-supermercados/totvs-varejo-supermercados-linha-consinco-25-07/). Já a Omie parte do [consumo médio de um período passado](https://ajuda.omie.com.br/pt-BR/articles/5386253-sugestao-de-compra); no assistente de IA, o padrão é [o mês anterior](https://ajuda.omie.com.br/pt-BR/articles/19117339-sugestao-de-compras-pelos-agentes-de-ia-da-omie). Inferência: sem ajuste manual, novembro comum subestima dezembro.

**Encomendas.** No site da epadoca, um cliente relata [200 a 300 pedidos de fim de ano sobrecarregando o atendimento](https://sejaparceiro.epadoca.com/). A dor existe, mas o depoimento foi escolhido pelo fornecedor que já a resolve.

**Escala.** A VR publicou em 23/12/2026 um [passo a passo para calcular caixas por faixa horária](https://vrsoft.com.br/blog/filas-no-supermercado-como-dimensionar-os-caixas-no-pico/) usando cupons emitidos. A conta é simples e cabe em uma primeira versão.

**Perdas.** A Aravita informa [20% menos quebra de hortifrúti em 29 lojas do St Marche](https://www.noticiasagricolas.com.br/noticia/390951), de agosto a outubro de 2024 contra 2023. É dado do fornecedor, em rede de 33 lojas; não vale para loja única.

**Concorrente mais próximo.** O Produz Certo já combina planilha, calendário brasileiro e cálculo de sobra contra falta. Seus ganhos foram medidos com [dados fictícios](https://github.com/myttrindade/previsao-demanda). Ele não cobre clima, eventos locais nem promoções futuras, e não menciona encomendas ou escala.

## Achados no exterior

| Referência | O que aproveitar |
|---|---|
| [RELEX](https://www.relexsolutions.com/solutions/in-store-production-planning/) | Tratar feriado, evento, clima e hora do dia como causas da demanda de produção |
| [Afresh](https://www.afresh.com/departments/bakery) | Plano por etapa (descongelar, fermentar, assar) e ingredientes somados entre receitas |
| [Freshflow](https://freshflow.ai/) | Camada sobre o sistema existente; reconstrói a demanda dos dias de gôndola vazia. Atende lojas EDEKA e Carrefour de operação independente |
| [Inpulse](https://www.inpulse.ai/) | Previsão, pedido e produção juntos, para grupos com várias unidades |

Não encontrei valores públicos; a [página de planos da Inpulse](https://www.inpulse.ai/tarifs) lista recursos, sem preço. Aproveitável é o desenho do plano, não o modelo de IA.

## O que lojistas reclamam

A amostra é pequena e trata de aplicativos de gestão geral, não de previsão:

- **Bling**, nota 2,5 com 969 avaliações: [o app perde o login e o trabalho ao trocar de rede](https://play.google.com/store/apps/details?id=com.organisyssoftware.bling&hl=pt_BR) (set/2026); outro usuário diz que a tela não é adaptada ao celular (jul/2026).
- **MarketUP PDV**, nota 2,9 com 553 avaliações: [atualização removeu funções](https://play.google.com/store/apps/details?id=com.marketup.venda_balcao&hl=pt_BR) (set/2026); venda por peso não aceitava fração (2019).
- **MarketUP ERP**, nota 2,3 com 1,38 mil avaliações: [não deixava informar o valor do produto](https://play.google.com/store/apps/details?id=com.marketup.mobile&hl=pt_BR) (dez/2026).

Inferência: a ferramenta precisa funcionar no celular, com internet ruim, e aceitar quilo.

## Onde há espaço

**Hipótese a testar:** mercado de uma a poucas lojas, com padaria ou rotisseria própria, que já tem ERP. Entram a planilha de vendas e as encomendas; sai o plano de compra, produção e equipe para uma data. Nenhum produto da tabela declara entregar os três juntos para esse porte. Ausência na página não prova ausência no produto.

**Evitar, por já ter dono:** ERP e PDV; encomenda de padaria; alerta de validade; ponto e escala; hortifrúti com IA; reposição para redes.

**Risco principal:** o uso se concentra em poucas datas, o que enfraquece uma mensalidade. Um ERP também pode acrescentar essa tela. Se lojistas não aceitarem pagar por data ou usar o plano nos fins de semana comuns, a resposta honesta é que não há negócio, só uma ferramenta gratuita útil.

## Lacunas

- Reclame Aqui e Capterra bloquearam a leitura. Há queixas a ler manualmente sobre [VR](https://www.reclameaqui.com.br/empresa/vr-software/) e [Linear](https://www.reclameaqui.com.br/linear-sistemas/suporte-o-tempo-todo_SXsxXOYraZ77FANc/); não usei o conteúdo.
- A ajuda do Bling também bloqueou; não confirmei como funciona sua sugestão de compra.
- Não encontrei reclamações de lojistas sobre previsão em datas de pico.
- Não encontrei o preço dos ERPs de supermercado nem quantos pequenos usam a sugestão de compra que já pagam. É a pergunta mais importante para entrevistas.
- Não testei nenhum produto; a análise usa o que os fornecedores publicam.
