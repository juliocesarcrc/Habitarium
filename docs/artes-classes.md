# Plano de arte das criaturas

O [atlas](sprites.html) permite comparar os retratos em tamanho de jogo e alternar o fundo. As sete artes existentes são as bases. As 14 novas variantes usam cores provisórias e os cinco carregadores dessas variantes recebem uma mochila. Bjorn usa arte própria.

| Classe | Comum | Incomum | Rara | Épica | Lendária |
| --- | --- | --- | --- | --- | --- |
| Carregador | Cargol | Trévol | Marol e Bjorn | Nébul | Auréol |
| Trabalhador | Lumifox e Musguito | Brotim | Azurim | Ametilo | Solário |
| Reprodutor | Aquafin | Folina | Cristalume | Violeta | Aurora |
| Guerreiro | Bronzim | Brasecub | Zafiro | Noctis | Estelisco |

## Bjorn

![Bjorn, carregador raro](../client/assets/creatures/bjorn.png)

Besouro-rinoceronte azul-gelo com chifre de cristal, detalhes dourados e bolsas de carga. O retrato e os três quadros de caminhada foram adaptados da imagem fornecida `Besouro_Azul_Aventureiro_com_Cristais.png`. O identificador `bjorn` ocupa a posição 22 nas duas folhas. Os genes fundadores são cristal e besouro.

## Direção para F10

- **Carregadores** — criar primeiro o besouro Cargol com pernas curtas, corpo baixo e dois alforjes, sem machado. Trévol terá cesto de folhas, Marol terá conchas laterais, Nébul terá baú de geodo e Auréol terá arca com fecho de sol. Na caminhada, a carga acompanha o passo com leve atraso. Reservar espaço acima da cabeça para o ícone do material.
- **Trabalhadores** — conservar Lumifox, Musguito e Ametilo. Dar a Brotim uma pá com cabo de broto, a Azurim uma picareta de quartzo e a Solário uma ferramenta com lâmina radial.
- **Reprodutores** — preservar Aquafin e Cristalume. Diferenciar Folina com asas de folha, Violeta com asas de pétala e Aurora com cauda longa e translúcida.
- **Guerreiros** — preservar Brasecub e Estelisco. Bronzim usará um escudo redondo de bronze, Zafiro um escudo de cristal triangular e Noctis um escudo crescente.

## Substituição e aceite

1. Manter os IDs de espécie, os genes, as classes e as raridades. Trocar o PNG individual de 192 × 192 px em `client/assets/creatures/` e o quadro correspondente em `creatures.png` conforme a ordem de `skinIds` em [sprites.ts](../client/src/sprites.ts).
2. Substituir os três quadros de 160 × 160 px da mesma linha de `walking.png`. Manter os pés alinhados no repouso e nos dois passos, inclusive ao espelhar.
3. Conferir no atlas em 32 px com fundos claro e escuro. Validar a classe pela silhueta e a raridade pelos detalhes, inclusive em escala de cinza. Testar ícones, barra de tarefa e contador de criaturas agrupadas no mapa.
