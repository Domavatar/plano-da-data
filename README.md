# Plano da Data

Página para mercados se prepararem para Páscoa, Dia das Mães, Namorados, Pais, Crianças, Black Friday e Natal. Lê as vendas da loja e devolve uma lista de tarefas: quanto pedir em cada setor, até quando pedir e em que dias reforçar a equipe.

**Abrir:** https://domavatar.github.io/plano-da-data/

É uma demonstração. Há uma loja inventada para ver o resultado sem planilha.

## Arquivo de vendas

CSV com data, setor e quantidade, uma linha por venda ou já somado por dia. Precisa cobrir a mesma data do ano anterior e as 8 semanas antes dela. O arquivo é lido no navegador e não é enviado a nenhum servidor.

## O que o cálculo acerta e o que não acerta

Medido em 2023 e 2024 com dois supermercados do Paraná, o erro diário por setor ficou 21,8% abaixo do da melhor regra simples em Páscoa, Mães, Namorados e Natal. Por produto o ganho foi de só 1,6%, por isso a página trabalha por setor.

O cálculo fica baixo em setores que disparam na data, e padaria, açougue e hortifrúti ainda não foram testados. Detalhes em [docs/fase-0.md](docs/fase-0.md).

## Rodar

Não há dependências para instalar. Precisa de Python para servir a página e de Node para os testes.

```
npm start    # http://127.0.0.1:8000
npm test
```

## Dados da avaliação

[Perin et al.](https://data.mendeley.com/datasets/48xv8626yv/1), CC BY 4.0. A base não está neste repositório.
