# Plano da v1: Plano da Data

Nome provisório. Base: `docs/pesquisa/`. Em 24/12/2026 o usuário aprovou planejar por setor, porque a Fase 0 (`docs/fase-0.md`) reprovou o cálculo por produto.

## O que é

O lojista envia a planilha de vendas, escolhe a data (Páscoa, Mães, Natal) e recebe uma lista de tarefas: quanto pedir por setor em relação a uma semana comum, até quando pedir e em que dias reforçar a equipe. A divisão entre os itens é dele. Ele manda a lista pelo WhatsApp, põe os prazos na agenda e pode abrir a conta.

Público: mercado de uma a poucas lojas, com padaria, açougue ou rotisseria, que consegue exportar vendas do caixa.

## Decisões

| Tema | Escolha | Motivo |
|---|---|---|
| Foco | Venda por setor e dia nas datas | Nível em que o cálculo passou. Padaria, açougue e hortifrúti são o alvo, pela perda de 3,27% do faturamento em lojas de vizinhança (ABRAS), mas ainda sem teste |
| Cálculo | Venda recente x forma da semana da data x fator amortecido do setor | Erro 21,8% menor que o da melhor régua na Fase 0 |
| Entrada | CSV com data, setor e quantidade; Excel depois da demonstração | Não depende de cada ERP |
| Arquitetura | Página web estática, cálculo no navegador | Sem servidor nem custo; a planilha não sai do computador da loja, o que reduz a exposição à LGPD |
| Avisos | Arquivo .ics para a agenda do celular e botão de compartilhar | Lembra dos prazos sem API paga nem servidor |
| Código | JavaScript puro com módulos, testes com `node --test` | Sem etapa de build; o mesmo cálculo roda no teste e na página |
| Publicação | GitHub `Domavatar`, GitHub Pages | Projeto pessoal |

Limite da arquitetura: os dados ficam em um navegador só, com cópia de segurança em arquivo. Envio automático de WhatsApp ou e-mail e uso por várias pessoas pedem servidor, em outra versão.

## Fora da v1

ERP ou PDV, API de fornecedor, n8n, WhatsApp automático, login, cobrança, machine learning, quantidade por produto, módulo de encomendas e escala nominal de funcionários (só quantidade de caixas).

## Fases

### Fase 0: provar o cálculo (concluída)
- Escrever `src/calculo.js` e medir, na base pública do Paraná (2 supermercados, 2019 a 2024), Páscoa, Mães, Namorados e Natal, por produto e dia.
- Comparar com duas réguas: igual ao ano anterior e média das últimas semanas.
- Segue se o erro (WMAPE) for pelo menos 10% menor que o da melhor régua no conjunto das datas. O corte de 10% é escolha nossa, fixada antes do teste. Relatar também cada data e o efeito da pandemia.
- Se falhar por produto, testar por categoria. Se falhar também, parar e rever a ideia.
- Depende de: download manual da base.

### Demonstração (concluída)
Página que lê o CSV e gera a lista de tarefas, com avisos onde o cálculo é fraco. A primeira versão mostrava só a tabela de quantidades; o usuário apontou que números sozinhos não melhoram a operação. Serve às conversas de janeiro. As fases seguintes só começam depois delas.

### Operação do dia (concluída num aparelho só)
Aprovada em 24/12/2026, depois que o usuário apontou que a lista de tarefas ainda cabia numa planilha. Lista por setor, avisos de acabou, acabando e parado, sugestão imediata, cobertura de falta, fechamento em reais e correção da lista seguinte. A simulação de um sábado de Páscoa serve às conversas com lojistas.

### Celulares ligados (construída, sem publicar)
Aprovada em 29/12/2026. Um QR code por setor, sem login; o que o setor toca chega ao gerente na hora. Cabe no plano gratuito da Cloudflare (100 mil acessos por dia), e por isso não esperou as conversas com lojistas. Quando ligada, a loja passa a guardar cadastro e nomes da equipe no servidor, o que muda a decisão de arquitetura acima.

Falta para publicar: conta na Cloudflare, no nome do usuário, e teste com celulares de verdade. WhatsApp automático e lançamento por foto ou áudio continuam fora: podem ter custo por uso.

### Aviso com a tela bloqueada (construído, sem publicar)
Aprovado em 29/12/2026. Quando um setor precisa de decisão, o celular do gerente recebe uma notificação sem conteúdo. Com decisão pendente, o mesmo produto só chama de novo depois de 15 minutos. Falta testar em iPhone e Android, o que exige o servidor publicado.

### Fase 1: cálculo completo
Correção do pico forte com dados novos, teste em padaria, açougue e hortifrúti, faixa de incerteza por setor, e caixas por hora.

### Fase 2: importação (em paralelo com a 1)
A leitura de CSV já veio na demonstração. Falta ler Excel direto e separar quilo de unidade no mesmo setor.

### Fase 3: telas (depende da 1 e da 2)
Ajuste do lojista por setor, marcar tarefa feita, mostrar a faixa e guardar a cópia de segurança. Guarda a sugestão e o ajuste do lojista em separado.

### Fase 4: depois da data
Compara previsto, ajustado e vendido; pergunta o que faltou; atualiza o fator para o ano seguinte.

### Fase 5: lançamento
Revisão de segurança, README com dados de exemplo fictícios, publicação em `Domavatar` e GitHub Pages.

## Validação com lojistas, em paralelo desde janeiro

Conversar com 5 donos ou gerentes na primeira quinzena, com o Natal fresco:
1. O que sobrou e o que faltou? Quanto custou?
2. Como decidiu a quantidade? Pode mostrar?
3. Consegue exportar as vendas de dezembro de 2025 por setor? Pode ceder as de padaria e açougue para teste?
4. Quantas encomendas recusou, atrasou ou errou?
5. Já pagou por algo para resolver isso?
6. Depois da simulação: a equipe tocaria em "acabou" num sábado cheio? Quem faria isso?

Sinal de parada: menos de 3 em 5 conseguem exportar, ou a maioria só aponta falta de gente.

## Calendário

- Páscoa, 28/03/2027: piloto de produção e reposição. O pedido grande vence por volta de 27/01.
- Mães, 09/05/2027: primeira data com o ciclo completo. O pedido grande vence por volta de 08/02.

## Agentes

Fase 0: uma sessão. Fases 1 e 2: duas sessões simultâneas em worktrees. Fase 3: uma sessão, após as duas. Antes de publicar: painel de revisão (correção, segurança, testes).

## Riscos

1. Uso concentrado em poucas datas. O mesmo cálculo serve para fins de semana comuns; decidir após o piloto.
2. Produz Certo já faz de graça plano de produção de 7 dias por planilha. Diferença nossa: a data com antecedência, compra e caixas. O repositório não tem licença, então não reaproveitar código.
3. Ruptura no ano anterior esconde demanda. A tela pergunta o que faltou.
4. Nenhum lojista entrevistado nas matérias pediu esse tipo de software.
