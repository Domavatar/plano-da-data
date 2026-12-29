# Plano da Data

Ajuda mercados pequenos a atravessar os dias cheios. Cada setor recebe a lista do dia; quando um produto acaba, encalha ou alguém falta, a ferramenta sugere o que fazer na hora. No fechamento ela estima em reais o que se perdeu e corrige a lista seguinte.

**Abrir:** https://domavatar.github.io/plano-da-data/

É uma demonstração, ainda sem uso em loja real. O botão "Viver um sábado de Páscoa" simula um dia inteiro num mercado inventado.

## O que tem

- **Operação do dia** (`index.html`): decisões do gerente, lista por setor, equipe, fechamento e cadastro da loja.
- **Planejar uma data** (`datas.html`): lê as vendas e diz quanto pedir por setor, até quando e em que dias reforçar a equipe. O plano pode alimentar a operação do dia.

A loja funciona num aparelho só, com os dados no navegador, ou com vários celulares ligados.

## Celulares ligados

O gerente abre a aba Celulares e mostra um QR code para cada setor. O celular do setor abre direto a própria lista, sem senha nem instalação; o que ele toca aparece para o gerente na hora, e a decisão volta para ele. Sem internet, os toques ficam guardados no celular e são enviados quando ela volta.

- O servidor (`servidor/`) é um Cloudflare Worker com um Durable Object por loja. Ele aplica os mesmos comandos da página (`src/comandos.js`) e tem a palavra final.
- Quem tem o QR code entra. O do setor só marca o próprio setor e não recebe preço, custo nem a equipe dos outros. O gerente pode cancelar um código, o que desliga quem o usava.
- Ao ligar os celulares, cadastro, listas e nomes da equipe vão para o servidor. Ficam lá até o gerente apagar ou até 60 dias sem uso (2 dias, se nenhum segundo celular entrar).
- O gerente pode receber uma notificação com a tela bloqueada quando um setor precisa de decisão (aba Celulares, "Receber avisos neste celular"). No iPhone é preciso antes adicionar a página à Tela de Início e colar nela o link do convite.
- A notificação passa pelo serviço do navegador (Google, Apple, Mozilla ou Microsoft) sem produto nem nome de pessoa. O servidor guarda o endereço de entrega do celular até o gerente desligar os avisos ou apagar a loja.

O servidor ainda não está publicado. No endereço acima, a loja funciona num aparelho só.

## Arquivo de vendas

CSV com data, setor e quantidade, uma linha por venda ou já somado por dia. Precisa cobrir a mesma data do ano anterior e as 8 semanas antes dela. O arquivo é lido no navegador e não é enviado a nenhum servidor.

## O que foi medido e o que não foi

As regras da operação do dia (movimento por hora, ritmo de venda, correção da lista) são escolhas nossas e não foram testadas com dados reais. O ganho mostrado na simulação vem de números inventados.

O plano da data foi medido: em 2023 e 2024 com dois supermercados do Paraná, o erro diário por setor ficou 21,8% abaixo do da melhor regra simples em Páscoa, Mães, Namorados e Natal. Por produto o ganho foi de só 1,6%, por isso a página trabalha por setor.

O cálculo fica baixo em setores que disparam na data, e padaria, açougue e hortifrúti ainda não foram testados. Detalhes em [docs/fase-0.md](docs/fase-0.md).

## Rodar

Precisa de Node 22 ou mais novo. A página não tem dependências; o `wrangler` roda o servidor no computador e serve para publicá-lo.

```
npm install
npm start            # http://127.0.0.1:8000
npm run celulares    # o mesmo, aberto para os celulares do Wi-Fi
npm test
```

Com `npm run celulares`, abra no computador o endereço de rede que aparece no terminal, e não `127.0.0.1`, para o QR code servir aos celulares. As notificações não funcionam por esse endereço, porque o navegador só as aceita em HTTPS ou no próprio computador.

## Dados da avaliação

[Perin et al.](https://data.mendeley.com/datasets/48xv8626yv/1), CC BY 4.0. A base não está neste repositório.
