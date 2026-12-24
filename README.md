# Plano da Data

Ajuda mercados pequenos a atravessar os dias cheios. Cada setor recebe a lista do dia; quando um produto acaba, encalha ou alguém falta, a ferramenta sugere o que fazer na hora. No fechamento ela estima em reais o que se perdeu e corrige a lista seguinte.

**Abrir:** https://domavatar.github.io/plano-da-data/

É uma demonstração, ainda sem uso em loja real. O botão "Viver um sábado de Páscoa" simula um dia inteiro num mercado inventado.

## O que tem

- **Operação do dia** (`index.html`): decisões do gerente, lista por setor, equipe, fechamento e cadastro da loja.
- **Planejar uma data** (`datas.html`): lê as vendas e diz quanto pedir por setor, até quando e em que dias reforçar a equipe. O plano pode alimentar a operação do dia.

Funciona num aparelho só: os dados ficam no navegador, e ainda não há sincronização entre celulares.

## Arquivo de vendas

CSV com data, setor e quantidade, uma linha por venda ou já somado por dia. Precisa cobrir a mesma data do ano anterior e as 8 semanas antes dela. O arquivo é lido no navegador e não é enviado a nenhum servidor.

## O que foi medido e o que não foi

As regras da operação do dia (movimento por hora, ritmo de venda, correção da lista) são escolhas nossas e não foram testadas com dados reais. O ganho mostrado na simulação vem de números inventados.

O plano da data foi medido: em 2023 e 2024 com dois supermercados do Paraná, o erro diário por setor ficou 21,8% abaixo do da melhor regra simples em Páscoa, Mães, Namorados e Natal. Por produto o ganho foi de só 1,6%, por isso a página trabalha por setor.

O cálculo fica baixo em setores que disparam na data, e padaria, açougue e hortifrúti ainda não foram testados. Detalhes em [docs/fase-0.md](docs/fase-0.md).

## Rodar

Não há dependências para instalar. Precisa de Python para servir a página e de Node para os testes.

```
npm start    # http://127.0.0.1:8000
npm test
```

## Dados da avaliação

[Perin et al.](https://data.mendeley.com/datasets/48xv8626yv/1), CC BY 4.0. A base não está neste repositório.
