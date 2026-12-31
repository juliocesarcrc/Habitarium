# Minimun · Recursos visuais e áudio

## Clareira na floresta

A [opção 3](previas-mapa/03-clareira.png) foi escolhida para a colônia. Os fundos foram gerados com ImageGen a partir da prévia aprovada, baseada em uma captura do jogo. A área do mapa exibe uma única imagem contínua, `clareira-panoramica.png` em telas largas ou `clareira-vertical.png` em telas estreitas. O fundo acompanha a escala da câmera. A grade e os objetos continuam dinâmicos. As visitas usam `clareira.png`.

A [opção 2, ilha sobre o lago](previas-mapa/02-ilha-sobre-lago.png), permanece arquivada como referência. As prévias desta pasta não são distribuídas pelo servidor do jogo.

## Contrato de desenho da v0.8

[sprites.ts](../client/src/sprites.ts) define a ordem dos quadros em `sheets`, as variantes permitidas em `appearances` e as medidas de desenho em `mapArt`. A leitura segue da esquerda para a direita, de cima para baixo. A margem transparente faz parte do quadro. Preserve os IDs do catálogo ao substituir a arte.

| Arquivo em client/assets | Folha em px | Quadro em px | Colunas | Quadros usados |
| --- | ---: | ---: | ---: | ---: |
| creatures.png | 576 × 1536 | 192 × 192 | 3 | 23 |
| walking.png | 480 × 3680 | 160 × 160 | 3 | 69 |
| colony.png | 768 × 768 | 192 × 192 | 4 | 13 |
| icons.png | 768 × 576 | 192 × 192 | 4 | 12 |
| eggs.png | 576 × 384 | 192 × 192 | 3 | 6 |
| terrain.svg | 1024 × 128 | 256 × 128 | 4 | 4 |

Os PNGs usam RGBA. Os 23 arquivos de 192 × 192 em `creatures/` servem à [galeria](sprites.html). O jogo usa as folhas compartilhadas. [art.ts](../client/src/art.ts) decodifica as folhas em paralelo, confere as dimensões e solicita uma atualização do mapa ao terminar o lote. A falha de uma folha mantém as demais disponíveis. Os recortes são calculados uma vez por módulo e reutilizados pelo Canvas e pelos painéis.

### Posições e animação

A origem é o vértice superior da célula. Todas as posições abaixo usam pixels lógicos antes da transformação da câmera. O eixo Y cresce para baixo.

| Elemento | Dimensões no mapa | Ponto de ancoragem |
| --- | --- | --- |
| Terreno | 65 × 33 sobre losango 64 × 32 | Centro em (0, 16), com meio pixel de sobreposição nas bordas |
| Centro da colônia e demais estruturas | 66 × 66 e 54 × 54 | Meio da base em (0, 27) |
| Fonte de coleta | 42 × 42 | Meio da base em (0, 25) |
| Criatura parada | 32 × 32 | Centro em (0, 7), raio de seleção 17 |
| Caminhada e voo | 32 × 32 para guerreiros e 40 × 40 para as outras classes | Mesmo centro da pose parada |
| Sono | Retrato inclinado e comprimido | Pivô em (0, 22) |

O servidor fornece a atividade e o caminho. [camera.ts](../client/src/camera.ts) interpola cada trajeto confirmado em 960 ms e repete os quadros 0, 1, 2, 1 por trecho. A direção projetada determina o espelhamento horizontal. Só há animação de deslocamento quando o caminho liga a posição anterior à atual.

- `idle`, `nesting`, `blocked`, `waiting`, `depleted` e `full` usam o retrato e o estado correspondente no menu.
- `walking` e `carrying` usam o trajeto quando disponível. Sem trajeto, a criatura aparece na última posição confirmada. A carga tem ícone próprio.
- `gathering`, `mining`, `loading` e `unloading` exibem o relógio quando o servidor informa tempo restante.
- `resting` usa respiração e símbolos de sono depois do deslocamento. Movimento reduzido mantém a pose estática e dispensa a interpolação.

Ao adicionar uma espécie, atualize as duas folhas, o retrato individual e o catálogo. Uma nova atividade exige descrição em `activities`, conferida pelo TypeScript. Após compilar, execute `node --test tests/sprites.test.js tests/camera.test.js tests/effects.test.js`.

## Origem e permissões verificadas em 30/12/2026

| Material | Origem e registro |
| --- | --- |
| Folhas, retratos e terreno | A primeira versão das seis folhas consta no commit `c705f75`. O histórico da F10.02 registra a criação a partir da prancha aprovada e o [plano de arte](artes-classes.md) identifica variantes provisórias. O responsável pelo projeto confirmou autorização de uso e distribuição das artes fornecidas, incluindo Bjorn e Folhácero. |
| Interface, efeitos gráficos e sonoros | Desenhos SVG da interface e rotinas Canvas e Web Audio mantidos no código do projeto. Os sons de eventos são sintetizados pelo cliente. |
| Bosque dos Pequenos | MP3 fornecido pelo responsável, incorporado no commit `60acd71`. A autorização de uso e distribuição foi confirmada para esta gravação. É a única faixa servida pelo jogo. |
| Nunito | Carregada pelo CSS via Google Fonts, com fonte do sistema como alternativa. The Nunito Project Authors, [SIL Open Font License 1.1](https://raw.githubusercontent.com/google/fonts/main/ofl/nunito/OFL.txt). Nenhum arquivo de fonte é distribuído no repositório. |

A confirmação do responsável refere-se ao uso no projeto. Não se atribui licença aberta aos arquivos. O histórico do Git inclui material antigo fora da distribuição atual. Para empacotar o jogo, use as rotas de arquivos de [server.ts](../server/src/server.ts).

## Medições locais de 30/12/2026

O teste isolou o carregamento e o desenho no Edge sem janela, por HTTP em loopback, com GPU desativada. A medição representa uma execução local. Ela não estima o tempo total da página, o uso total de memória do processo ou a taxa de quadros de um celular.

| Medida | Resultado |
| --- | ---: |
| Carregamento e decodificação das seis folhas via `loadArt` | 32,4 ms |
| Memória teórica de uma cópia RGBA das folhas nas dimensões naturais, incluindo SVG rasterizado | 16.142.336 bytes |
| Heap JS usado na página de medição após o desenho | 1.057.343 bytes |
| Tempo por lote de desenho, mediana e percentil 95 | 1,0 ms e 1,1 ms |
| Leitura e decodificação do MP3 em contexto offline de 24 kHz | 78,8 ms |

Para repetir o cenário de desenho, use um Canvas 2D de 960 × 640 com `willReadFrequently`. Limpe a tela, desenhe 100 estruturas e fontes de 54 px e 100 quadros de caminhada de 40 px, alternando espécies e fases. Leia um pixel para concluir o lote. Descarte os dez primeiros lotes e cronometre os 120 seguintes com `performance.now()`. A estimativa RGBA soma largura × altura × 4 por folha. O heap JS é uma medida separada.

**Transição da música.** O arquivo decodificado dura 48 segundos. A escuta de dois segundos finais seguidos dos dois iniciais, em reprodução cíclica no Web Audio, preservou a pulsação sem pausa ou estalo perceptível. A medição não incluiu a saída de áudio de cada dispositivo. O arquivo foi mantido intacto.
