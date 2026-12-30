# Plano de arte das criaturas

O [atlas](sprites.html) permite comparar os retratos em tamanho de jogo e alternar o fundo. Cargol, Trévol, Marol, Nébul e Auréol compartilham o modelo de besouro com mandíbulas serrilhadas e mochila de couro. Bjorn usa arte própria.

| Classe | Comum | Incomum | Rara | Épica | Lendária |
| --- | --- | --- | --- | --- | --- |
| Carregador | Cargol | Trévol | Marol e Bjorn | Nébul | Auréol |
| Trabalhador | Lumifox e Musguito | Brotim | Azurim | Ametilo | Solário |
| Reprodutor | Aquafin | Folina | Cristalume | Violeta | Aurora |
| Guerreiro | Bronzim | Brasecub | Zafiro e Folhácero | Noctis | Estelisco |

## Folhácero

![Folhácero, guerreiro raro](../client/assets/creatures/folhacero.png)

Louva-a-deus verde-claro com garras serrilhadas, detalhes dourados e asas verde-escuras. Ocupa a posição 23 nas duas folhas. A caminhada alterna duas passadas com a pose aprovada no quadro central.

## Bjorn

![Bjorn, carregador raro](../client/assets/creatures/bjorn.png)

Besouro-rinoceronte azul-gelo com chifre de cristal, detalhes dourados e uma bolsa de carga com dois cristais. A versão aprovada simplifica a arte original baseada em `Besouro_Azul_Aventureiro_com_Cristais.png` e segue os contornos e as sombras de Marol e Cargol. O identificador `bjorn` ocupa a posição 22 nas duas folhas. Os genes fundadores são cristal e besouro.

A caminhada usa dois passos alternados e o retrato aprovado como pose intermediária. A sequência 0 → 1 → 2 → 1 mantém o chifre e a bolsa alinhados.

## Direção para F10

- **Carregadores** — manter as patas livres de ferramentas e a mochila de couro com fivela dourada nos retratos e nos três quadros de caminhada. A mochila fechada distingue os cinco besouros da versão com cristais do Bjorn.
- **Trabalhadores** — conservar Lumifox, Musguito e Ametilo. Dar a Brotim uma pá com cabo de broto, a Azurim uma picareta de quartzo e a Solário uma ferramenta com lâmina radial.
- **Reprodutores** — preservar Aquafin e Cristalume. Diferenciar Folina com asas de folha, Violeta com asas de pétala e Aurora com cauda longa e translúcida.
- **Guerreiros** — preservar Brasecub e Estelisco. Bronzim usará um escudo redondo de bronze, Zafiro um escudo de cristal triangular e Noctis um escudo crescente.

## Substituição e aceite

1. Manter os IDs de espécie, os genes, as classes e as raridades. Trocar o PNG individual de 192 × 192 px em `client/assets/creatures/` e o quadro correspondente em `creatures.png` conforme a ordem de `skinIds` em [sprites.ts](../client/src/sprites.ts).
2. Substituir os três quadros de 160 × 160 px da mesma linha de `walking.png`. Manter os pés alinhados no repouso e nos dois passos, inclusive ao espelhar.
3. Conferir no atlas em 32 px com fundos claro e escuro. Validar a classe pela silhueta e a raridade pelos detalhes, inclusive em escala de cinza. Testar ícones, barra de tarefa e contador de criaturas agrupadas no mapa.
