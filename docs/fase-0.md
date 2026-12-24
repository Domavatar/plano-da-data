# Fase 0: o cálculo funciona?

24/12/2026. Resultado: **por produto, não. Por categoria, sim.**

## Dados

Vendas diárias de 2 supermercados médios do oeste do Paraná, 2019 a 2024, 1.000 produtos mais vendidos de cada um ([Perin et al.](https://data.mendeley.com/datasets/48xv8626yv/1), CC BY 4.0). Doze registros de 2020 tinham o código de barras no campo de quantidade; foram tratados como inválidos.

## Regras

- Previsão da semana que termina na data (no Natal, na véspera), feita 7 dias antes do início dela.
- Réguas: a mesma semana do ano anterior e a média das últimas 8 semanas por dia da semana.
- Medida: WMAPE diário. Corte, fixado antes do teste: erro 10% menor que o da melhor régua, no conjunto de Páscoa, Mães, Namorados e Natal.
- Configuração escolhida em 2020-2022. Prova em 2023-2024, sem reajuste depois.

O cálculo original do plano (base x fator do produto) perdeu para a média recente nas 20 configurações testadas. A versão final distribui a semana por dia conforme os anos anteriores e amortece os fatores.

## Prova em 2023-2024

| Nível | Melhor régua | Ferramenta | Ganho | Ganho com régua justa |
|---|---|---|---|---|
| Produto | 70,5% | 64,4% | 8,7% | **1,6%** |
| Categoria | 39,3% | 26,8% | 31,9% | **21,8%** |

A régua justa foi acrescentada depois de ver o resultado: zera Sexta-feira Santa e domingo de Páscoa, em que as lojas não venderam nada, porque o gerente já sabe que fecha. Ela só torna o teste mais difícil.

Por categoria, régua justa:

| Data | Ganho no erro diário | Ganho no total da semana |
|---|---|---|
| Páscoa | 25,0% | 46,7% |
| Mães | 5,1% | 11,7% |
| Namorados | 16,9% | 44,0% |
| Natal | 16,7% | -18,1% |

## Verificação do código da página

`avaliacao/demonstracao.js` passa as vendas somadas por categoria pelo mesmo `montarPlano` da página. Ganho com régua justa, 2023-2024:

| Datas | 7 dias antes: diário / semana | 28 dias | 85 dias |
|---|---|---|---|
| Páscoa, Mães, Namorados e Natal | 21,8% / 32,4% | 19,4% / 28,9% | 13,7% / 33,8% |
| Black Friday | 18,7% / 29,1% | 16,1% / 16,8% | 17,0% / 5,3% |
| Crianças | 42,7% / 37,6% | 34,9% / 31,5% | 32,5% / 17,3% |
| Pais | -3,7% / 23,9% | -6,1% / 9,6% | -6,4% / 3,8% |

Black Friday, Crianças e Pais foram medidas depois, sem ajuste do cálculo. Mães, 85 dias antes, perde por 26,0% no erro diário.

**Pico forte sai baixo.** Nas categorias que venderam de 1,5 a 2 vezes a semana comum no ano anterior (19 casos), a previsão somou 84% da venda real; acima de 2 vezes (7 casos), 73%. É efeito do amortecimento. Corrigir exige dados novos, porque 2023 e 2024 já serviram de prova. Por enquanto a página avisa quais são esses setores.

## Limites

- Só 2 lojas e 2 anos de prova. No Dia das Mães de 2023 a ferramenta perdeu nas duas lojas (17% e 41% pior).
- No total da semana do Natal, repetir o ano anterior foi melhor. A ferramenta previu 19% a menos do que vendeu.
- Por produto, o erro de 64% impede prometer quantidade por item.
- A base não identifica padaria, açougue nem hortifrúti. O foco em perecíveis continua sem teste.
- Os produtos foram escolhidos pela venda do período inteiro, então item de giro baixo ficou de fora.
- Venda não é demanda: a base não marca falta de produto.

## Repetir

```
python avaliacao/preparar.py          # exige dados/parana.zip
node avaliacao/backtest.js prova 7
node avaliacao/backtest.js prova 7 fechado
node avaliacao/demonstracao.js 7
```
