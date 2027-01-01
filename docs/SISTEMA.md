# Minimun · Documentação do sistema

O mapa usa o [fundo de clareira](recursos-visuais-e-audio.md#clareira-na-floresta) em duas orientações. A vegetação fora da grade é decorativa e não altera os limites de construção ou coleta.

**Revisão de 29/12/2026** · Protótipo 0.7 · Protocolo 1 · Regras de reprodução 15

Esta é a referência para entender o que o jogo executa, localizar uma regra e estimar o impacto de uma mudança. Os valores numéricos retratam os arquivos salvos na data da revisão. Para diagnosticar uma partida, confira também a versão compilada e quando o servidor foi iniciado.

| Preciso de… | Onde começar |
| --- | --- |
| Rodar, configurar ou atualizar uma instalação | [Ambiente](#1-ambiente) e [README](../README.md) |
| Entender o caminho de um clique até o banco | [Arquitetura](#2-arquitetura) e [persistência](#8-persistencia) |
| Alterar valores ou descobrir onde uma regra está definida | [Mapa de configurações](#3-configuracoes) |
| Investigar terreno, capacidade ou entrega | [Colônia](#4-colonia) e [trabalho](#5-trabalho) |
| Entender resultados de ovos e fusões | [Espécies e genética](#6-genetica) |
| Ajustar evolução, recursos e recompensas | [Progressão e combate](#7-progressao) |
| Entender visitas, mercado e interação entre contas | [Multiplayer](#9-multiplayer) |
| Alterar a interface, uma animação ou um ícone | [Cliente](#10-cliente) |
| Implementar, testar e documentar uma funcionalidade | [Manutenção](#11-manutencao) e [diagnóstico](#12-diagnostico) |

O [GDD](../GDD.md) registra o desenho do jogo e decisões de versões anteriores. O [roadmap](../ROADMAP.md) organiza pendências, critérios de aceite e histórico. As [instruções do projeto](../AGENTS.MD) orientam as alterações no repositório. Quando esses textos divergirem, reproduza o comportamento no código e nos testes antes de atualizar a descrição. Mantenha propostas futuras identificadas como propostas.

<a id="1-ambiente"></a>
## 1. Ambiente

Para [trocar de local](DOCKER.md#troca-de-local), os comandos padrão de desenvolvimento e Docker usam loopback. As opções de rede exigem `npm run dev:lan`, `npm run homolog:docker:lan` ou `npm run homolog:docker:public`. Apenas o último modo depende do certificado externo. A seleção ocorre ao iniciar cada serviço.

O [modo de teste externo por IP](DOCKER.md#teste-externo-pelo-ipv4-público) usa HAProxy para terminar TLS em 3002. O servidor valida a origem HTTPS exata do WebSocket. O encaminhamento de rede e o certificado pertencem ao ambiente de implantação.

Na homologação Docker, a opção [HOMOLOG_LAN_IP](DOCKER.md#acesso-pela-rede-local) publica apenas o jogo em um IPv4 privado adicional. O WebSocket pelo IP exige origem HTTP correspondente, com a porta 3002. O acesso à caixa de testes continua local.

A [recuperação por e-mail](DOCKER.md#e-mail-e-recuperação-de-senha) está disponível na homologação Docker. A migração 006 adiciona campos opcionais a `accounts`. O servidor mantém endereços pendentes e confirmados separados e armazena somente os hashes dos tokens. A confirmação e a redefinição exigem ações explícitas. O navegador remove o token do fragmento do endereço e envia a operação por WebSocket. A redefinição troca o hash da senha, invalida os links pendentes e revoga sessões em uma transação. O servidor preserva as restrições de moderação e a colônia. A caixa local compartilhada serve exclusivamente para teste.

Os comandos de inicialização, atualização e gestão de administradores do banco Docker estão no [guia de operação](DOCKER.md). O Compose monta [credenciais por serviço](DOCKER.md#credenciais-da-homologação) em arquivos somente leitura. O inicializador lê os arquivos e monta a conexão para uso interno do processo.

O jogo de desenvolvimento continua em 3000. A homologação local usa `npm run homolog`, porta 3001, PostgreSQL em 127.0.0.1 na porta 55432 e segredos em `.env.homolog`. Encerre o servidor antes de usar `npm run homolog:db:stop`. A [homologação Docker](../README.md#homologação-em-docker) atende por HTTP e WS em 127.0.0.1 na porta 3002. O banco fica em volume próprio, sem porta publicada. Só o provisionamento usa a senha do proprietário para migrar. A aplicação recebe a credencial restrita. O [painel administrativo do Docker](http://127.0.0.1:3003/admin) usa uma porta separada publicada em 127.0.0.1, com cookie próprio e validação de host e origem. A porta 3002 recusa as rotas administrativas.

Para testar HTTPS e WSS fora do Docker, execute `npm run homolog:setup` e forneça certificado e chave PEM exclusivos para teste. Exemplo para a primeira geração com OpenSSL na raiz do projeto, quando os arquivos ainda não existem

```sh
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 30 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" -keyout .homolog/localhost.key -out .homolog/localhost.crt
npm run homolog:https
```

Em outro terminal PowerShell, defina `$env:NODE_EXTRA_CA_CERTS=(Resolve-Path .homolog/localhost.crt).Path` e rode `npm run homolog:check -- https`. O certificado autoassinado serve apenas para testes locais. O navegador pode emitir aviso. O servidor exige origem HTTPS correspondente no WSS e marca o cookie administrativo como Secure em TLS.

Na homologação, `/health/live` indica que o servidor responde e `/health/ready` consulta a tabela de colônias. O servidor registra conexões, memória residente, tempo ativo e fila de consultas a cada minuto. A validação HTTP usa `npm run homolog:check` ou `npm run homolog:check -- docker`. O [monitor local](DOCKER.md#monitoramento-local) verifica as portas 3002 e 3003 pelo computador hospedeiro. Domínio público, certificado de implantação e alertas externos continuam pendentes.

Execute os comandos na raiz, onde fica [package.json](../package.json). O projeto usa Node.js 24 ou superior, TypeScript, um navegador moderno e, opcionalmente, PostgreSQL. A versão do pacote npm, a do protótipo, a do protocolo e a das regras genéticas têm ciclos independentes.

| Objetivo | Procedimento |
| --- | --- |
| Instalar dependências do arquivo de bloqueio | `npm ci` |
| Jogar como convidado | Sem `DATABASE_URL`, execute `npm start` e abra [o jogo local](http://127.0.0.1:3000). O estado fica na memória do processo. |
| Jogar com contas | Configure o banco, aplique `npm run migrate` e execute `npm start`. Para uma instalação nova, uma segunda migração deve aplicar zero arquivos. |
| Compilar sem iniciar | `npm run build` lê [tsconfig.json](../tsconfig.json) e gera `dist/`. `npm start` e `npm run dev` também compilam antes de iniciar. |
| Aplicar uma configuração | Salve o arquivo-fonte, reinicie o processo do jogo e recarregue o navegador. O servidor carrega as regras ao iniciar. Reiniciar encerra as sessões em memória dos convidados. |

### Fontes e arquivos gerados

O [compilador](../tsconfig.json) lê `client/src/`, `server/src/` e `shared/src/`. O [servidor](../server/src/server.ts) serve os módulos compilados do cliente e do protocolo em `dist/`, além do HTML, CSS e recursos de `client/`. Os testes usam os módulos compilados. Após uma limpeza de `dist/`, execute `npm run build` antes de iniciar testes isolados.

O Git ignora dependências instaladas, saídas de compilação, configuração local e dados locais do PostgreSQL. A instalação reproduzível usa `package-lock.json` e `npm ci`. Os scripts temporários de inspeção e as capturas de tela da revisão da interface não fazem parte da suíte em [tests/](../tests/).

### Variáveis e banco local

Use [.env.example](../.env.example) como modelo para o arquivo local `.env`. Mantenha senhas, tokens e endereços com credenciais fora de documentos e do controle de versão.

| Variável | Uso |
| --- | --- |
| `PORT` | Porta HTTP e WebSocket. O padrão é 3000. |
| `LAN_IP` | IPv4 privado usado por `npm run dev:lan`. O comando `npm start` ignora esse valor. |
| `POSTGRES_PASSWORD` | Senha local usada pelo serviço `db` de [compose.yaml](../compose.yaml). |
| `DATABASE_URL` | Conexão com o banco do jogo e das migrações. A presença dessa variável seleciona o modo com contas. |
| `TEST_DATABASE_URL` | Conexão para integração SQL. Defina no ambiente do processo de testes apontando para um banco de testes migrado. |

Para usar o Compose, configure a senha e a URL correspondentes e execute `docker compose up -d --wait db` antes das migrações. `docker compose stop db` para o serviço e conserva o volume. Também é possível usar PostgreSQL 17 instalado localmente. O protótipo usa HTTP e WebSocket sem TLS, com um processo para presença e permissões. Restrinja o uso ao desenvolvimento local ou a uma rede confiável.

<a id="2-arquitetura"></a>
## 2. Arquitetura

O navegador desenha a colônia e envia intenções. O servidor decide se a operação é permitida, calcula o resultado e informa o novo estado. Por exemplo, ao clicar em **Evoluir**, o navegador envia o ID da criatura e o nível pretendido. O servidor verifica classe, nível anterior, pesquisa, laboratório, ocupação e custo antes de alterar saldo e nível.

```text
Interface → network.connect → WebSocket → protocolo Zod
                                         ├─ convidado → sessão em memória
                                         └─ conta → sessão e transação PostgreSQL
                                                    ↓
                          tempo decorrido → validação → alteração do estado
                                                    ↓
                interface ← estado completo ou alterações ← visão do jogador
```

| Camada | Arquivo e responsabilidade |
| --- | --- |
| Entrada | [server.ts](../server/src/server.ts) inicia HTTP e WebSocket, serve uma lista explícita de arquivos, verifica a origem e trata convidados. Se houver banco, delega a `attachAccounts`. |
| Transporte | [transport.ts](../server/src/transport.ts) controla tamanho, frequência e envio. `maxPayload` limita a entrada a 2 KiB e `rateWindow` a 20 mensagens por segundo por conexão. |
| Contrato | [protocol.ts](../shared/src/protocol.ts) define `request`, `accountRequest`, `Action`, `Deal` e `SocialCommand`. Esquemas estritos rejeitam campos extras. [version.ts](../shared/src/version.ts) define a versão `v`. |
| Aplicação | [game.ts](../server/src/game.ts) cria `Player` com `newPlayer`, processa ações em `act` e avança o relógio em `settle`. `produce` delega a simulação de ciclos a `simulate`. |
| Contas | [accountSockets.ts](../server/src/accountSockets.ts) coordena conexões, comandos, presença, visitas e atualizações. [accounts.ts](../server/src/accounts.ts) executa autenticação e transações. |
| Saída | [world.ts](../server/src/world.ts) monta `snapshotPlayer` com terreno, custos, prazos, ocupação, progresso e resultados que o dono pode ver. A visita tem sua própria projeção reduzida. |
| Sincronização | [sync.ts](../shared/src/sync.ts) compara revisões em `difference` e aplica alterações em `merge`. [network.ts](../client/src/network.ts) pede sincronização completa se faltar uma atualização. |

### Ações da colônia

O envelope de uma ação inclui `v`, `type: "action"`, `commandId` e `action`. O ID esperado vem de `player.nextCommand`. Um exemplo para uma colônia que espera o comando 7 é `{"v":1,"type":"action","commandId":7,"action":{"type":"refine"}}`.

| `action.type` | Dados e efeito |
| --- | --- |
| `walk`, `assign` | Identificam a criatura e enviam coordenadas ou a tarefa. `null` pausa. `transporte` habilita as viagens dos depósitos. |
| `build`, `move`, `upgrade`, `remove` | Enviam o tipo para construir, as posições envolvidas ou a posição do prédio existente. O servidor verifica terreno, ocupação, nível e recursos. |
| `expand` | Envia `step` e `confirmed: true`. O servidor confere a etapa, calcula o preço e sorteia a área adicional. |
| `breed`, `incubate`, `fuse` | Enviam IDs dos pais ou do ovo e, quando necessário, a posição do ninho ou incubadora. O servidor escolhe espécie, genes e prazos. A fusão exige `consumeParents: true`. |
| `deleteEgg` | Recebe `egg` (UUID) e `confirmed: true`. Remove um único ovo guardado da própria colônia e libera a vaga. |
| `claim`, `research`, `evolve` | Resgatam uma meta, concluem um projeto ou evoluem uma criatura para o nível seguinte. |
| `trade`, `refine` | Usam a oferta do dia UTC ou convertem recursos em cristais. O mercado de ovos usa `eggTrade`. |
| `battle` | Envia o encontro e a formação. O servidor simula os turnos e concede a primeira recompensa. |

<a id="3-configuracoes"></a>
## 3. Mapa de configurações

Os dez arquivos de balanceamento ficam em [server/src/config/](../server/src/config/). Os links abaixo apontam para o código-fonte. O compilador preserva a estrutura em `dist/server/src/config/`. Em TypeScript, os imports locais terminam em `.js` por causa do carregamento de módulos pelo Node.js.

| Arquivo | Campos principais | Quem usa |
| --- | --- | --- |
| [affinities.config.ts](../server/src/config/affinities.config.ts) | `affinityChances` e `affinityBonusPercent` | Herança por material, mutação e tamanho do lote |
| [combat.config.ts](../server/src/config/combat.config.ts) | `skills`, `encounters`, `maxRounds` | `fighter`, `expedition` e `battle`. Os efeitos numéricos das habilidades estão em `combat.ts`. |
| [egg-probabilities.config.ts](../server/src/config/egg-probabilities.config.ts) | `commonParentsPercent` e `bonusPerTierPercent` | `commonEggWeights` e `eggTable` validam todas as combinações de raridade. |
| [energy.config.ts](../server/src/config/energy.config.ts) | `baseEnergy` e `energyBonus` | `maxEnergy` e `energyByGene` calculam a capacidade individual. A validação exige que o bônus máximo preserve a ordem das raridades por nível. |
| [expansion.config.ts](../server/src/config/expansion.config.ts) | `expansion` e `expansionOffer` | Probabilidades, intervalo de garantia e preço por etapa. O banco também valida o preço em selos. |
| [fusion.config.ts](../server/src/config/fusion.config.ts) | `rarityPercent`, `affinityInheritancePercent`, `cost`, `requiredBuilding` e `xp` | `fusionSpecies` e a prévia de chances. |
| [mining.config.ts](../server/src/config/mining.config.ts) | `capacity`, `extractionCycles`, `load`, `regenerationCycles`, `regenerationAmount` e `position` | Criação e recuperação da mina, extração, reposição e contadores. `position` serve à recuperação de mapas antigos. |
| [progression.config.ts](../server/src/config/progression.config.ts) | `xp`, `colonyCostPercent`, `buildingLimits`, `upgradeSeconds`, `goals`, `missions`, `dailyMission`, `weeklyMission`, `unlocks`, `research`, `evolutionRoles`, `evolution`, `bonuses`, `refining` e `fairs` | Progressão, capacidade, carga, ciclos de coleta, feira e refino. |
| [reproduction.config.ts](../server/src/config/reproduction.config.ts) | `population`, `laboratoryCost`, `fixedRoles`, `founderGenes`, `reproduction` e `eggMarket` | Moradia, criação de indivíduos, genética, ninho, incubação, selos e mercado. Aumente `reproduction.version` ao mudar as regras de linhagem. |
| [task-speed.config.ts](../server/src/config/task-speed.config.ts) | `taskReduction` e `taskSeconds` | Aplica o desconto de raridade à coleta, mineração, carregamento e geração. A redução começa em zero, cresce em múltiplos de 10 e fica abaixo de 100%. |

### Regras que ainda ficam nos módulos

| Quero alterar… | Ponto de edição |
| --- | --- |
| Estoque, construções e criaturas iniciais | `newPlayer` em [game.ts](../server/src/game.ts). Afeta novas colônias. |
| Dimensão inicial do mapa, relógio de movimento ou ordem das raridades | `size`, `motionMs` e `rarities` em [protocol.ts](../shared/src/protocol.ts). Verifique também a câmera, o desenho, as coordenadas reservadas e as fórmulas de tempo. |
| Espécie, nome, cor ou raridade | `SPECIES` em [catalog.ts](../server/src/catalog.ts). IDs aparecem em dados salvos e na arte. |
| Velocidade de caminhada ou carga base por espécie | [species.config.ts](../server/src/config/species.config.ts) define `speciesStats` (também exportado como `traits`), vida, ataque, defesa, habilidades e especializações. |
| Preços de construção, teto de nível e capacidade | `costs`, `maxLevel`, `storageBonus`, `capacity` e `upgradeCost` em [economy.ts](../server/src/economy.ts). Alguns preços vêm da configuração de reprodução. |
| Quantidade e duração de carregamento, tempo de descarga e precisão | `transportRules`, `loadingTime`, `unloadStepsLeft`, `stepsPerCycle` e `precision` em [workTiming.ts](../server/src/workTiming.ts). |
| Limite offline, caminho e energia | `maxOfflineCycles` em `game.ts`, `navigation` em `navigation.ts` e `advance` em `work.ts`. |

<a id="4-colonia"></a>
## 4. Colônia, mapa e economia

`newPlayer` cria uma colônia de nível 1, sem XP, com o centro em (6, 6), Lumifox, Musguito e Aquafin. O estoque disponível inicial é de 120 unidades de madeira, 90 de pedra, 80 de água, 60 de pólen e 8 cristais. A grade inicial tem 14 × 14 células, com coordenadas de 0 a 13. O centro é permanente. O menu e o texto da célula exibem o nível da colônia, separado do nível interno da construção. O avanço depende de confirmação no menu do centro, também acessível pelo botão de nível na barra de XP.

### Mapa procedural e caminhos

1. `generateLandscape` usa o ID da colônia como semente. `terrainFor` reconstrói o terreno e conserva grama sob construções e mina. Alterar o algoritmo pode mudar a paisagem de colônias antigas mesmo com o mesmo ID.
2. `generateSites` sorteia pontos acessíveis e separados para madeira, pedra, pólen e mina. A fonte de água de referência permanece em (5, 9). `sites` e `mine` preservam as posições após a criação. Mapas antigos sem `sites` usam `sources`. `createMine` procura uma posição livre quando a mina está ausente.
3. `sourcesFor` reúne fontes e mina. `banksFor` inclui grama livre à margem da água e junto às rochas. Essas células permitem coleta. Água e rocha bloqueiam a passagem. Construir em uma margem pode retirar aquele ponto de coleta.
4. [navigation.ts](../server/src/navigation.ts) usa `neighbors` para os quatro vizinhos ortogonais. `navigation` fornece `route`, uma busca em largura a partir dos destinos, e `spawn`, que encontra grama livre. Várias criaturas podem ocupar a mesma célula.

### Expansão do mapa

- [expansion.ts](../server/src/expansion.ts) usa o número de expansões já pagas `k`. A etapa seguinte custa `5 + k` selos e `100 + 10 × k` cristais do centro. A oferta do servidor aparece em `snapshotPlayer.expansion`. O cliente confirma a etapa pelo menu Construir.
- Cada compra acrescenta uma entrada a `state.expansions`, inclusive quando o sorteio produz só grama. Contas antigas começam com a lista vazia. Para um lado de tamanho `n`, a nova área ocupa `x = n` ou `y = n`, com o canto contado uma vez. `terrainFor` aplica os trechos salvos em ordem. O Canvas usa o tamanho do terreno para a escala de desenho e a transformação inversa dos cliques. Visitas leem a mesma geometria.
- Cada borda tem 65% de chance de receber de duas a cinco células de relevo. Havendo relevo adjacente, há 75% de chance de continuar um desses trechos. O sorteio de um trecho novo escolhe lago ou montanha com pesos iguais. Se o relevo bloquear todo acesso, o servidor tenta a faixa de grama. Sem acesso mesmo assim, recusa a compra sem cobrar.
- A cada terceira expansão, o servidor cria um ponto de coleta em grama acessível ao centro. Nas outras, a chance é de 30%. A posição e o material ficam em `sites`. Os pontos de cristal usam a reserva e a fila de `mine`. O resultado não é sorteado novamente ao entrar.
- A [migração 005](../server/migrations/005_map_expansion.sql) registra a etapa como referência única do débito `expansion` por colônia. O banco confere preço, sequência, quantidade de expansões e conciliação do saldo. Mapa, inventário e débito são gravados na mesma transação. Para alterar o preço em selos, crie uma nova migração compatível com os lançamentos anteriores.

#### Probabilidades e diagnóstico da expansão

Em [expansion.config.ts](../server/src/config/expansion.config.ts), `sourcePercent` controla a chance de uma fonte e `guaranteeEvery` define o intervalo de garantia. Em [expansion.ts](../server/src/expansion.ts), o servidor escolhe uniformemente um material da lista `types` quando gera a fonte. A lista inclui cristal somente se `p.mine` existir.

| Estado da colônia | Materiais elegíveis | Chance por material em etapa comum | Chance por material em etapa garantida |
| --- | ---: | ---: | ---: |
| Com mina | 5 | 30% ÷ 5 = 6% | 100% ÷ 5 = 20% |
| Sem mina | 4 | 30% ÷ 4 = 7,5% | 100% ÷ 4 = 25% |

Com mina, a probabilidade de obter ao menos uma mina adicional em três etapas consecutivas é `1 − (0,94 × 0,94 × 0,80) = 29,312%`. Sem mina, a expansão nunca sorteia cristal. Para investigar uma colônia antiga nessa condição, consulte `createMine` e a restauração em [accounts.ts](../server/src/accounts.ts).

No cliente, `renderExpansion` exibe `preço/saldo` para selos e cristais. Os cristais vêm de `state.resources.cristal`. Um saldo de testes acima da capacidade pode ser gasto. A função `grant` em [economy.ts](../server/src/economy.ts) preserva o excedente e bloqueia novos créditos desse material até haver espaço.

### Construções

`placement` recusa coordenadas inválidas, terreno impróprio, fontes, criaturas e prédios. `removalReason` informa ao servidor e à interface por que uma construção não pode ser demolida. `occupied` protege instalações em uso. Mover é gratuito e demolir não devolve recursos.

| Estrutura | Custo de construção | Efeito |
| --- | --- | --- |
| Centro | Inicial | Recebe cargas e disponibiliza recursos. |
| Casa | 35 madeira, 10 pedra | Soma duas vagas por nível às quatro iniciais. Não pode ser removida se faltar espaço para indivíduos e ovos reservados. |
| Depósito | 25 madeira, 25 pedra | Guarda lotes locais e amplia a capacidade por recurso. Preserva os lotes ao mover. Para demolir, esvazie-o e respeite a capacidade restante. |
| Laboratório | 50 madeira, 35 pedra, 3 cristais | Habilita fusão, pesquisa e evolução conforme os requisitos. |
| Torre | 30 madeira, 40 pedra | Habilita a defesa da colônia. Vale a torre de maior nível. |
| Ninho | 20 madeira, 10 pedra | Uma geração por vez. O nível reduz o prazo. |
| Cabana | 30 madeira, 10 pedra | Uma criatura por vez, sem melhoria. Enquanto ocupada, bloqueia mudança de posição e demolição. |
| Incubadora | 20 madeira, 15 pedra | Um ovo por vez. Sem melhoria de nível na implementação atual. |

O limite de cada tipo é `initial + perLevel × (nível do Centro − 1)`. No N1 cabem duas casas, duas cabanas, dois ninhos, duas incubadoras, um laboratório, um depósito e uma torre. Cada novo nível libera duas casas, duas cabanas e mais uma unidade de cada outro tipo. Excedentes antigos são preservados.

O servidor cobra a melhoria ao iniciar e grava `upgradeEndsAt` na estrutura. O prazo em segundos é o nível atual multiplicado por 120 no Centro, 30 na casa, 45 no ninho, 60 no depósito ou torre e 90 no laboratório. Até a conclusão a estrutura funciona no nível anterior e fica bloqueada para outra melhoria, remoção ou mudança. Obras distintas podem ocorrer em paralelo. A simulação processa os prazos mesmo offline e concede 5 XP por melhoria concluída fora do Centro. Cabanas e incubadoras continuam sem melhoria.

`upgradeCost` multiplica o custo base pelo nível atual e limita os prédios elegíveis ao nível 3. `housing` soma as vagas. A ocupação considera `creatures.length + eggs.length + nests.length`. A geração reserva a vaga antes da incubação.

### Onde está o material?

| Estado | Campo | Pode gastar? |
| --- | --- | --- |
| Ainda na mina | `mine.stock` | Não |
| Em deslocamento, inclusive durante a descarga | `creature.cargo` | Não |
| Guardado em um depósito | `building.stock` | Não |
| Entregue ao centro ou creditado por outra ação | `player.resources` | Sim |
| Selos de expedição | `exchange.seals` | Mercado de ovos e expansão do mapa |

`capacity` começa em 200 por recurso. Cada nível de depósito soma 100, ou 150 com Engenharia. Esse mesmo bônus multiplicado pelo nível determina o limite local por material daquele depósito. Por exemplo, com um depósito N1 sem Engenharia, o centro comporta 300 madeiras. Se houver 40 no centro e 12 no depósito, só 40 podem ser gastas. Após uma entrega integral de 12 ao centro, passam a ser 52.

`pay` verifica todos os itens antes de descontar. `grant` limita créditos ao espaço livre e devolve quanto entrou. A coleta pelas criaturas segue o fluxo abaixo.

<a id="5-trabalho"></a>
### Perfis de espécie

O identificador segue o nome exibido com a inicial maiúscula e sem acentos. Por exemplo, Folhácero usa `Folhacero`. A migração 007 atualiza as referências salvas. Os arquivos de retratos e os registros de auditoria conservam os nomes históricos, associados ao catálogo por `historicalSpecies`. Os identificadores de skins são independentes.

Todas as classes têm HP. As expedições usam uma cópia da vida máxima e o resultado não causa morte permanente. O crítico dobra o dano depois da defesa. A esquiva anula o golpe recebido pelo guerreiro na frente da equipe.

A especialização de coleta reduz a duração após os descontos de nível e raridade, com precisão de 0,1 s. O contador `energySpent` acompanha a criatura no salvamento e poupa um ponto a cada `saveEvery` gastos. Zero desativa a economia. A carga dos carregadores também vem do perfil.

Na geração de ovos, [pair.ts](../shared/src/pair.ts) usa o maior bônus dos dois reprodutores por atributo. A fertilidade reduz o custo em pólen. O desconto de geração é aplicado após o do ninho. Mutação e herança de atributos individuais recebem pontos percentuais. O bônus de raridade aumenta proporcionalmente os pesos acima de comum, descontando do peso comum. A fusão conserva as regras anteriores. Os ovos e trabalhos de ninho existentes mantêm o resultado e os prazos gravados.

## 5. Trabalho, transporte e relógios

[creatures.ts](../server/src/creatures.ts) contém o tipo `Creature`. `individual` inicializa ID, espécie, genes, classe, nível, posição, tarefa e energia. `restoreCreatures` completa dados antigos e aplica a classe da espécie. Carregadores que vieram da antiga troca de classe passam a Cargol ou Nébul conforme a raridade anterior. Preservam o ID e a carga.

| Classe | Tarefas e restrições |
| --- | --- |
| Trabalhador | Coleta, minera ou transporta lotes dos depósitos. Pode evoluir. |
| Carregador | Começa no transporte automático. Pode descansar, receber destino e evoluir. Não coleta em fontes. |
| Reprodutor | Necessário para gerar ovos. Fica ocupado no ninho e pode evoluir quando livre. |
| Guerreiro | Recebe bônus de ataque e pode evoluir até N3 com os mesmos requisitos das demais classes. Não realiza coleta. |

A classe acompanha a espécie. Atribuir transporte a um trabalhador mantém a classe e os limites do trabalhador. Criaturas livres das quatro classes podem integrar equipes de combate.

### Bônus individuais (v15)

[individual.config.ts](../server/src/config/individual.config.ts) define por atributo a chance de bônus e o máximo inclusivo. Em [individualValues.ts](../server/src/individualValues.ts), `drawIVs` sorteia os cinco valores de fundadores e concessões. Para ovos e fusões, cada atributo tem 75% de chance base de copiar o valor de um pai escolhido com chances iguais. Um zero pode ser herdado. Sem valor no pai escolhido, ou nos 25% restantes, o servidor sorteia de novo, com distribuição uniforme de 1 ao máximo se a chance de bônus passar.

O campo `ivs` acompanha o JSON da criatura ou do ovo. A ausência desse campo preserva criaturas e ovos antigos sem bônus. Os valores ficam privados até a eclosão e permanecem na venda e na evolução. `fighter` soma vida, ataque e defesa. `movementSpeed` soma a velocidade em rotas manuais, de coleta e de transporte. `collectionSteps` permanece independente.

O cliente subtrai os bônus do total recebido para exibir base + bônus. Em energia, soma os bônus de elemento, forma e IV e mostra o saldo disponível separadamente. O painel de exploração usa a mesma apresentação para os atributos de combate.

### Energia individual

Em `creatures.ts`, `maxEnergy` soma a base da raridade e do nível aos valores de `geneticEnergy` e `ivs.energy`. O elemento e a forma são comparados separadamente aos genes fundadores da espécie. Cada diferença concede +1, inclusive por mutação. O servidor valida a progressão por nível e impede que o máximo da raridade anterior ultrapasse a base da seguinte no mesmo nível. Empates são possíveis.

O nascimento e a fusão usam os genes finais antes de calcular o saldo inicial. O servidor persiste apenas o saldo e os atributos da criatura. Ao restaurar, limita o saldo ao máximo e preenche valores ausentes. A evolução mantém o saldo. O snapshot inclui `maxEnergy`, `geneticEnergy`, o detalhamento por elemento e forma em `energyByGene` e a velocidade de movimento `speed`. O menu detalhado e a lista de criaturas combinam esses valores com os atributos de combate de `expedition.roster`. A redução do tempo de tarefas por raridade aparece separada da velocidade de movimento.

### Fluxo de uma viagem

1. `assign` seleciona o recurso ou transporte. `walk` permite mover, fixar uma margem acessível ou atribuir a coleta ao soltar o trabalhador sobre uma fonte. A ordem de pausa é `task: null`.
2. [work.ts](../server/src/work.ts) prepara rotas em `workRoutes`. `advance` resolve deslocamento, descanso, trabalho, carga e entrega. A caminhada não acumula ciclos de trabalho. Na fonte, a coleta comum termina na próxima marca do ciclo individual. Na mina, a extração exige três marcas com reserva disponível. O indicador usa a mesma fase da simulação e desconta os ciclos de mineração concluídos.
3. Para recursos comuns, a carga é `traits[species].load + 2 × (nível − 1)`, com mais uma unidade após Logística. Na mina, `miningTicks` conta três ciclos de extração e `mining.load` define a carga base de um cristal. Some o bônus de mineração da espécie antes da afinidade. A reserva limita a carga base antes da afinidade. O espaço no centro limita a carga final. Trocar a tarefa cancela a extração incompleta.
4. `accepts`, `dropPoint` e `unloadStepsLeft` escolhem e cronometram a entrega. O centro tem prioridade se a célula for vizinha de ambos. A descarga dura 1 s no centro e 2 s no depósito. Um lote que não cabe no depósito procura outro destino.
5. [hauling.ts](../server/src/hauling.ts) fornece `logistics`. `pickup` procura um depósito com rota e material que tenha espaço no centro. O progresso fica em `pickup.elapsed`. O lote sai do estoque local ao terminar o carregamento. `cargo.fromDepot` faz `destination` encaminhá-lo diretamente ao centro.

**Afinidades de material (v11).** [affinities.ts](../server/src/affinities.ts) sorteia `affinities` na criação de cada fundador, ovo ou resultado de fusão. A raridade define a chance de mutação e, nos ovos, a chance de herança por material de cada progenitor. A fusão usa uma taxa própria de herança. Um conjunto elimina duplicatas. A mutação seleciona uniformemente um material ausente nos dois pais, se houver, e fica registrada em `affinityMutation`. Sem pais, apenas a mutação pode gerar uma afinidade.

O ovo guarda o resultado privado até a eclosão, inclusive ao mudar de dono. Criaturas e ovos antigos sem o campo recebem a afinidade correspondente ao primeiro gene se ele representar um material. Uma lista vazia é um resultado válido e nunca dispara outro sorteio. Elemento e forma mantêm os bônus de energia anteriores.

`affinityLoad` soma 50% arredondados para cima ao lote do material correspondente após os bônus de nível e Logística. A fila da mina considera a carga de cada trabalhador e a extração desconta da reserva o menor valor entre o saldo e a carga final. Com 1 cristal disponível e espaço para 2, a afinidade rende 2 e zera a reserva. No depósito, o limite por viagem passa de 6 para 9 ou de 12 para 18, respeitando o estoque local e as reservas em trânsito. Os tempos e o custo de energia permanecem iguais.

**Energia e sono.** Em `work.ts`, `spendEnergy` desconta 1 ponto ao concluir uma coleta, extração ou retirada do depósito e 1 ponto ao concluir uma entrega. Passos, espera e ciclos parciais não consomem energia. Ao zerar, `resting` interrompe o trabalho no local, inclusive quando há carga pendente.

A ação `walk` para uma cabana acessível coloca a criatura imediatamente na estrutura se ela tiver energia abaixo do máximo e estiver fora do ninho. A posição salva identifica a cabana. O servidor recusa novas entradas enquanto houver uma criatura na célula. Em colônias antigas com ocupação múltipla, a primeira criatura em descanso permanece na cabana e as demais continuam dormindo na grama mais próxima. A cada ciclo geral de 10 s, o servidor recupera até 4 pontos no chão ou 8 dentro da cabana, conforme `rest` em [energy.config.ts](../server/src/config/energy.config.ts). Ao completar a energia, a criatura sai para uma célula livre e retoma a entrega ou tarefa. O cliente desenha respiração e letras flutuantes, com indicação estática se o jogador preferir movimento reduzido.

**Fila da mina.** A mina é o único ponto com regeneração. O servidor salva `mineOrder` na criatura e mantém em `task` o material efetivamente coletado. `hasMineTurn` considera a reserva da mina, o limite central e os cristais em trânsito. Cada extração move o trabalhador para o fim da fila. Sem vez, `commonTask` procura um recurso comum acessível com o menor saldo e espaço livre. Sem opção, o trabalhador recupera energia. A troca respeita cargas em trânsito. Ordens manuais de outra tarefa, pausa ou deslocamento cancelam a inscrição. Quando o estoque de cristais enche, aplica-se a regra geral de estoque cheio.

**Estoque cheio.** Para material recém-coletado, `discardFullCargo` descarta uma carga cujo saldo já atingiu o limite. `redirectFullWorkers` procura o recurso comum acessível de menor saldo, depois cristais se houver reserva. Pausas explícitas ficam preservadas. Para retiradas, `transportSpace` desconta do espaço livre as cargas do mesmo recurso já em transporte dos depósitos. Se o centro encher durante a viagem e outro material tiver espaço, `canReturnLoad` permite ao transportador ativo devolver o excedente a um depósito com capacidade para o lote. A devolução segue o trajeto normal e os 2 s de descarga. Sem alternativa ou destino, a criatura conserva a carga.

### Tempos de referência

| Atividade de uma criatura comum | N1 | N2 | N3 |
| --- | ---: | ---: | ---: |
| Ciclo de coleta | 10 s | 8 s | 6 s |
| Extração de um lote de cristais no local | 30 s | 24 s | 18 s |
| Carregar no depósito, trabalhador, 6 ou 9 com afinidade | 10 s | 8 s | 6 s |
| Carregar no depósito, carregador, 12 a 18 antes da afinidade | 3 s | 2 s | 1 s |

A redução por raridade incide sobre a duração base do nível. `taskSeconds` calcula `base × (100 − redução) / 100`. Os descontos de comum a lendária são 0%, 10%, 20%, 30% e 40%. Um trabalhador raro N2 tem ciclo de 6,4 s. Um carregador lendário N3 carrega em 0,6 s. O percurso, a espera e o descanso podem aumentar o tempo total. A descarga tem duração fixa.

- `settle` calcula o intervalo desde a última produção. `workPhase` mantém a fase da simulação. A coleta pode começar no meio de um ciclo. O carregamento conta a partir da chegada ao depósito.
- O movimento usa passos de 1 s. `precision` permite subdivisões de 100 ms quando necessário. A simulação offline limita a produção aos últimos 60 ciclos de 10 s, ou 10 minutos. Ninhos e incubadoras usam prazos absolutos. `settle` separa o avanço nos instantes de eclosão para que o filhote só trabalhe depois de nascer.
- A cada 10 s de simulação, criaturas ociosas ou aguardando material, regeneração da mina ou espaço recuperam até 4 pontos de energia, mesmo com carga fracionária. A mina compartilha 5 cristais e repõe 1 a cada 12 ciclos quando há espaço.
- `workLeftMs` estima a atividade em curso. O cliente mostra segundos inteiros e décimos abaixo de 1 s. O saldo só muda após confirmação do servidor.

| Estado observado | Interpretação |
| --- | --- |
| `idle`, `walking`, `carrying` | Sem tarefa ativa, em deslocamento ou com carga. |
| `gathering`, `mining`, `loading`, `unloading` | Coleta, extração, retirada do depósito ou descarga. |
| `resting`, `depleted` | Recuperação de energia ou mina sem reserva. |
| `waiting`, `full`, `blocked` | Falta lote ou espaço, estoque cheio ou caminho inacessível. |
| `nesting` | Criatura reservada para uma geração em andamento. |

<a id="6-genetica"></a>
## 6. Espécies, ovos e fusões

O catálogo contém 23 espécies. Os IDs abaixo são as chaves usadas pelo estado salvo e pela interface. A [galeria](sprites.html) mostra os nomes e retratos.

| Raridade | Trabalhador | Carregador | Reprodutor | Guerreiro |
| --- | --- | --- | --- | --- |
| Comum | `Lumifox`, `Musguito` | `Cargol` | `Aquafin` | `Bronzim` |
| Incomum | `Brotim` | `Trevol` | `Folina` | `Brasecub` |
| Rara | `Azurim` | `Marol`, `Bjorn` | `Cristalume` | `Zafiro`, `Folhacero` |
| Épica | `Ametilo` | `Nebul` | `Violeta` | `Noctis` |
| Lendária | `Solario` | `Aureol` | `Aurora` | `Estelisco` |

### Geração, armazenamento e incubação

[breeding.ts](../server/src/breeding.ts) separa a escolha do resultado dos prazos de geração e incubação.

1. `breed` exige dois indivíduos distintos da colônia, pelo menos um reprodutor, ninho livre, vaga, 10 unidades de água e 10 de pólen antes do desconto de fertilidade. Os reprodutores envolvidos ficam no ninho.
2. `egg` sorteia o resultado uma vez. `inherit` seleciona o pai para cada gene de elemento e forma, com 50% para o primeiro, e aplica 1% de chance base de mutação por gene mais o bônus do par. `alleles` fornece as alternativas. Espécie, genes, pais, custo, mutações, versão e comando acompanham a origem.
3. `generationMs` usa a média dos tempos dos pais, com a redução de raridade, e desconta 0%, 15% ou 30% pelo nível do ninho. Dois comuns levam 60, 51 ou 42 s. `finishNests` libera os reprodutores e guarda o ovo.
4. Enquanto `readyAt` é nulo, o ovo guardado não começa a eclodir sozinho. Pode ser anunciado. `incubate` exige incubadora livre e ovo fora do mercado. O servidor fixa `readyAt` uma vez. `hatch` substitui o ovo pelo indivíduo preservando o ID.
5. `snapshotPlayer` omite o resultado interno dos ninhos e mantém espécie e genes do ovo privados até o nascimento. `eggRarity` recupera a raridade de registros anteriores quando necessário.

| Raridade | Dois pais comuns | Geração base de cada pai | Incubação do ovo |
| --- | ---: | ---: | ---: |
| Comum | 83,98% | 60 s | 1 min |
| Incomum | 10% | 54 s | 2 min |
| Rara | 5% | 48 s | 5 min |
| Épica | 1% | 42 s | 10 min |
| Lendária | 0,02% | 36 s | 15 min |

**Cálculo das chances.** `eggTable` soma os índices das raridades dos pais, de 0 a 4 por indivíduo. Cada chance acima de comum é multiplicada por `1 + soma × bonusPerTierPercent / 100`. Com o bônus de 10%, um pai raro e um comum elevam a chance rara de 5% para 6%. O restante é comum. A validação inclui o cenário máximo de dois lendários. Um total acima de 100% impede a inicialização.

`eggSpecies` resolve a espécie após a raridade. Para ovo comum, dois pais comuns transmitem a espécie conforme `firstParentSpeciesPercent`. Com um único pai comum, ele determina a espécie. Sem pais comuns, o sorteio abrange todas as espécies comuns. Acima de comum, o sorteio usa as espécies da raridade obtida. A seleção é uniforme por espécie. As faixas incomum, épica e lendária têm quatro espécies cada. A faixa rara tem seis. A inclusão de uma espécie altera a distribuição dentro da faixa sem alterar o peso da raridade.

#### Folhácero, Bjorn e a distribuição rara na v16

- `Folhacero` é um guerreiro raro com genes fundadores `natureza` e `louva-a-deus`. No N1, antes dos bônus, tem 32 de vida, 9 de ataque, 2 de defesa, velocidade 2 e energia 18. Investida adiciona 4 de dano nos turnos pares.

- O ID `Bjorn` identifica um carregador raro. Os genes fundadores são `cristal` e `besouro`. A forma besouro entra nas opções de mutação por meio de `alleles`. O filhote usa os genes herdados no cálculo de energia.
- Com pais comuns, a probabilidade de um raro é 5%. O servidor sorteia diretamente um dos seis índices possíveis. Cada espécie rara representa aproximadamente 0,83% de todos os ovos desse par.
- No N1, antes dos bônus, Bjorn tem 32 de vida, 9 de ataque, 2 de defesa, habilidade Carapaça, velocidade de 2 casas por segundo e energia base 18. A classe permite 12 unidades por lote ou 18 com afinidade. O desconto de 20% reduz o carregamento para 2,4 s, 1,6 s e 0,8 s nos níveis 1, 2 e 3.
- O sorteio de fusão é independente do sorteio de ovos. Dois comuns têm aproximadamente 4,17% de chance de gerar Folhácero por fusão (25% ÷ 6). A versão salva na origem preserva a identificação das regras que geraram o indivíduo.

#### Exclusão de um ovo guardado

1. Em [game.js](../client/src/game.js), `renderEggs` deriva o estado de cada ovo. Um prazo em `readyAt` indica incubação. Sem prazo, um anúncio ativo indica **Anunciado**. Os demais aparecem como **Guardado**. Ninhos em produção ficam fora de `state.eggs`.
2. Com a mochila aberta, `canDeleteEgg` verifica prazo nulo, ausência de incubadora e de anúncio. O diálogo guarda o ID e o índice em `pendingDeletion`. A caixa começa desmarcada e o foco fica em **Cancelar**. Uma atualização que altere a seleção, a posição ou a elegibilidade fecha a confirmação.
3. O cliente confere o ovo novamente antes do envio. O [protocolo](../shared/src/protocol.ts) exige um UUID e a confirmação literal. A numeração exibida na mochila nunca identifica o ovo no servidor.
4. Em [game.ts](../server/src/game.ts), o servidor procura o ID em `p.eggs` e rejeita ausência, falta de confirmação, prazo definido, incubadora associada ou anúncio ativo em `p.exchange.listings`. Se aprovado, remove apenas essa entrada. Não há crédito de recursos ou selos. Os [testes de genética](../tests/genetics.test.js) cobrem a exclusão e as recusas.

### Fusão imediata

Na fusão, `fusionRisk` soma por raridade a chance de sair uma espécie de outra profissão quando o par inclui os últimos trabalhadores ou reprodutores. A confirmação é desmarcada se o par ou o risco mudar. A distribuição de espécies e as regras de consumo permanecem no servidor.

A ação `fuse` exige `consumeParents: true`, laboratório e dois indivíduos distintos, sem carga e fora de um ninho em produção. Trocar o par desmarca a confirmação. O servidor cobra 2 cristais e 15 de pólen, registra descobertas e missões, remove os pais e cria uma criatura N1 com novo ID. A fusão concede 25 XP e libera uma vaga. A origem registra os IDs e espécies dos pais.

Na v16, `fusionSpecies` soma os índices das raridades dos dois pais (0 para comum até 4 para lendária), sorteia a raridade conforme a linha de `fusion.rarityPercent` e depois uma espécie uniforme nessa faixa, sem filtrar por classe nem espécie dos pais. A linha 0 usa 30% comum, 35% incomum, 25% rara, 8% épica e 2% lendária. A interface usa `rules.fusionWeights` para mostrar as chances por raridade e por espécie.

`fusion.affinityInheritancePercent` define 75% por afinidade de cada pai, independentemente da raridade. Duas tentativas para o mesmo material dão 93,75% de chance de herança. O elemento e a forma continuam seguindo `inherit`. A mutação de material segue a raridade do resultado.

Cada uma das nove linhas de `rarityPercent` deve somar 100%. Dois raros e um par de comum com lendária usam a linha 4, com 67% de chance de rara ou superior. Use até duas casas decimais. A classe é a da espécie sorteada.

<a id="7-progressao"></a>
## 7. Progressão, recompensas e combate

[progression.ts](../server/src/progression.ts) organiza as regras da colônia. `initialProgress` inicia pesquisas, resgates e controle da feira. `progressionView` entrega ao cliente custos, disponibilidade, objetivos, próxima faixa de XP e desbloqueios.

| Função | Regra |
| --- | --- |
| `levelUp` | O servidor valida o próximo nível e cobra 100 XP por nível atual, mantendo o excedente. Cobra 80% da capacidade de cada recurso comum e 30% da de cristais, arredondando para cima. A base é o Centro (200) mais o limite de depósitos do nível atual, cada um no maior nível permitido (até N3), incluindo Engenharia se pesquisada. O preço independe dos depósitos construídos. A capacidade real continua limitada pelas estruturas prontas. Selos não entram no custo. |
| `refine`, `dailyView` e `claim` | Cada refino bem-sucedido soma a produção real em `progress.daily.refined` até a meta de 30 cristais. O refino eficiente soma dois. Missões já concluídas pela regra anterior mantêm o direito ao resgate. Resgate manual de 1 selo por colônia até 00h de Brasília. A migração 008 valida o crédito de 1 selo no fechamento da transação. O lançamento `daily` tem referência `refine_<dia>`. Coleta, feira, vitórias e resgate semanal não avançam a diária. |
| `recordVictory`, `patrolView` e `claim` | A Patrulha da semana registra vitórias em dois encontros distintos por dia em três dias, incluindo treinos. O servidor mantém semana, dia, encontros do dia, dias completos e resgate em `progress.patrol`. O ID inclui a semana. A virada de segunda às 00h de Brasília (UTC−3) invalida o progresso e resgates anteriores. A recompensa é 5 selos e 75 XP por colônia e semana. |
| `objectives` e `claim` | Verificam prédios, nascimento, fusão e evolução. Resgatar grava o ID em `progress.claimed` para impedir duplicação. |
| `upgrade` do laboratório | Exige nível da colônia igual ou superior ao nível desejado e materiais disponíveis. Melhorar o laboratório não exige nem concede pesquisas. |
| `study` | Logística exige colônia N2 e laboratório N1. Acrescenta 1 à carga comum de coleta e habilita evolução. Engenharia exige colônia N3 e laboratório N2 e acrescenta 50 de capacidade por nível de depósito. |
| `evolve` | Exige Logística, classe elegível, nível seguinte e criatura fora do ninho. Para N2, exige colônia N2, laboratório N1, 15 unidades de água, 12 de pólen e 1 cristal. Para N3, exige colônia N3, laboratório N2, 30 unidades de água, 24 de pólen e 2 cristais. |
| `refine` | Converte 15 unidades de pedra, 10 de água e 8 de pólen em 1 cristal, ou 2 a partir do nível 3. Exige espaço para a produção completa. |
| `trade` | A feira alterna ofertas por dia UTC. Aceita uma troca por dia por colônia, confere o dia informado e concede 1 cristal e XP. |

### Expedições e defesa

[combat.ts](../server/src/combat.ts) separa a prévia de `expedition` da simulação de `battle`. `initialCombat` guarda os encontros vencidos e o último relatório. `team` aceita de um a três IDs distintos, pertencentes à colônia e fora do ninho. `fighter` parte dos atributos da espécie, acrescenta 6 de vida e 2 de ataque por nível acima do primeiro e concede mais 2 de ataque aos guerreiros.

- `grove` desbloqueia `marsh`, que desbloqueia `ridge`. `siege` exige uma torre e recebe cobertura de duas vezes o maior nível de torre.
- A luta dura até 10 rodadas. Investida causa 4 de dano adicional em turnos pares. Carapaça reduz em 3 o dano recebido. Cura recupera até 4 de vida após atacar. O cálculo de dano mantém o mínimo de 1 por golpe.
- A primeira vitória grava o ID em `combat.cleared` e concede XP e selos. Repetir o encontro atualiza o relatório sem repetir a recompensa. Os achados derivam dos encontros vencidos. A vida é calculada para a batalha, separada da energia de trabalho.

### Avaliação de dificuldade

O [teste de combate](../tests/combat.test.js) pondera as 27.000 combinações de bônus de vida, ataque e defesa dos fundadores. Com equipe completa N1, rotas já liberadas e torre N1, o percentual de equipes vencedoras é de 100% no Bosque, 70,09% no Pântano, 15,46% na Serra e 49,17% na Defesa. Antes do ajuste, o Pântano alcançava 97,77% e a Defesa 77,28%. São proporções de equipes possíveis. Uma mesma equipe sempre obtém o mesmo resultado nas mesmas condições.

<a id="8-persistencia"></a>
## 8. Persistência e sincronização

### Dois modos de execução

**Convidado.** `join` cria ou retoma uma sessão em memória usando o token da aba. Após desconectar, o servidor mantém a sessão por até 30 minutos enquanto o processo estiver ativo. A comunicação usa estados completos. Não existe migração automática de convidado para conta.

**Conta.** `register` e `login` passam por `authenticate`. O nome aceita de 3 a 32 letras ASCII, números e sublinhados, com normalização para minúsculas. A senha aceita de 12 a 128 caracteres. A sessão dura até 12 horas. `resume` tenta retomar o token da aba, `logout` chama `revoke`. Fechar a aba não revoga a sessão no servidor.

### Modelo de dados

| Tabela | Responsabilidade |
| --- | --- |
| `accounts` | Identidade e credenciais derivadas da conta. |
| `sessions` | Identificador derivado do token, conta, expiração e revogação. |
| `colonies` | Uma linha por conta. `state` em JSONB, `revision` para sincronização e `produced_at` como referência da simulação. |
| `inventory` | Uma linha por par colônia/recurso. Apenas o saldo disponível do centro, com quantidades inteiras não negativas. |
| `seal_ledger` | Lançamentos de selos por colônia, tipo, referência, valor com sinal e horário do banco. |
| `player_reports` | Denúncias para revisão manual. |
| `administrators` e `admin_sessions` | Permissões explícitas e sessões locais do painel. |
| `admin_events` e `admin_role_history` | Histórico de concessões e moderação por conta e de alterações de permissão pelo operador do banco. |
| `schema_migrations` | Nomes e verificações de integridade das migrações aplicadas. |

Veja [001_accounts.sql](../server/migrations/001_accounts.sql) e [002_reports.sql](../server/migrations/002_reports.sql). [migrate.ts](../server/src/migrate.ts) lê arquivos no padrão `NNN_nome.sql` em ordem, verifica o histórico e serializa a aplicação em uma transação. Acrescente um arquivo numerado a cada mudança de esquema. Alterar uma migração aplicada invalida a verificação de integridade.

### Administração local

O seletor de ovos e criaturas e a validação das concessões usam os mesmos IDs de `SPECIES`. A lista inclui todas as espécies do jogo, ordenadas por raridade e nome. Ao publicar uma espécie nova, recompile e reinicie o servidor e atualize o painel aberto. Não há cadastro separado no admin.

A [migração 004](../server/migrations/004_administration.sql) inclui suspensões e banimentos, permissões e auditoria. [adminRole.ts](../server/src/adminRole.ts) recebe `grant` ou `revoke` e o nome de uma conta existente pelo terminal. A remoção da permissão invalida as sessões administrativas. Não há concessão automática por nome nem atribuição de permissões pelo navegador.

[admin.ts](../server/src/admin.ts) atende [a página de administração](../client/admin.html) apenas no endereço de loopback. O acesso exige PostgreSQL. A API exige POST com JSON e origem local correspondente. O login usa a senha da conta e emite cookie HttpOnly SameSite Strict de 30 minutos, restrito a /admin. O banco armazena o resumo do token e a API revalida sessão e permissão em cada consulta e operação. O painel é destinado a desenvolvimento local. Não o exponha por proxy ou túnel.

- A pesquisa traz até 20 contas por página. A seleção mostra as últimas 30 ações administrativas, 20 denúncias recebidas e 30 movimentações da carteira.
- O servidor valida o motivo e o identificador único do pedido. Em uma transação, registra a ação e concede de 1 a 10.000 selos ou de 1 a 20 ovos ou criaturas de uma espécie. As vagas incluem criaturas, ovos e ninhos em produção. O seletor de espécies segue a ordem de comum a lendária e ordena os nomes alfabeticamente em cada raridade. Ovos chegam guardados. Criaturas chegam no nível 1. Os presentes usam os genes da espécie e o sorteio de afinidades dos fundadores.
- Um crédito de selos exige um evento administrativo do mesmo valor e da mesma colônia no histórico. O tipo `admin` no extrato identifica uma concessão manual. Compras com dinheiro real seguem desativadas.
- A suspensão aceita de 1 a 8.760 horas. O banimento não expira. As duas operações revogam as sessões de jogo e impedem novos logins enquanto vigentes. Reativar permite novo login, sem restaurar tokens revogados.

### Proteção dos selos

A [migração 003](../server/migrations/003_seal_ledger.sql) registra o saldo existente como abertura, inclusive zero. Só colônias legadas sem carteira nem lista de anúncios recebem a soma das primeiras vitórias anteriores. Esse ponto de partida preserva o saldo encontrado e não comprova a origem dos valores anteriores. Contas novas começam com zero.

Em [accounts.ts](../server/src/accounts.ts), `postSeals` registra as recompensas por encontro ou semana. Compras de ovos geram uma saída pelo preço cheio e uma entrada pelo líquido, vinculadas ao mesmo anúncio. A diferença é a taxa. O banco confere os comprovantes, as referências únicas, o saldo inteiro não negativo e a soma do histórico ao concluir a transação. Uma falha desfaz também a entrega do ovo. A lista de 20 negociações exibida pelo cliente não limita o histórico do banco. Convidados sem PostgreSQL ficam fora desse controle.

Para auditoria, consulte `SELECT * FROM seal_discrepancies;`. Se houver divergência, suspenda operações na conta afetada e investigue o histórico. Evite corrigir o JSON manualmente. Faça backup integral, incluindo esquema e lançamentos, e restaure em banco vazio com os gatilhos instalados após a carga dos dados. Reconciliar após a restauração é essencial, pois uma restauração parcial pode omitir registros. Os gatilhos bloqueiam edição, remoção e truncamento em uso normal. Um administrador com poder para alterar o esquema pode desativá-los.

**Antes de vender selos por dinheiro real**

O [plano da F12](../ROADMAP.md#f12--venda-de-selos-por-pix-planejada-desativada) prevê Pix via Checkout Transparente do Mercado Pago. A integração comercial e a ativação foram adiadas. O módulo [pix.ts](../server/src/payments/pix.ts) define o contrato `PixProvider` e a função `pixConnections`. O jogo não registra fornecedores, expõe rotas de pagamento nem solicita credenciais.

`inspect` compara uma cobrança previamente salva pelo servidor com uma consulta ao adaptador original. Uma resposta válida com estado `paid` descreve o que o provedor informou. O crédito depende das verificações transacionais da F12.05. Respostas incompatíveis resultam em `review` e erros de conexão interrompem a consulta. A criação de cobranças e a verificação de Webhooks existem somente como assinaturas de métodos. Para testar sem rede, compile e execute `node --test tests/payments.test.js`.

- Separar o papel da aplicação do proprietário das tabelas e do papel de migração. Restringir privilégios, proteger credenciais, usar transporte seguro e manter cópias de auditoria fora do banco operacional.
- Definir pacotes, preço em unidades monetárias mínimas, moeda e conta no servidor. Criar uma tabela de pedidos e uma referência única por provedor e pagamento. Não existe comando de compra de selos no protocolo atual.
- Autenticar notificações, confirmar o pagamento com o provedor e conferir pedido, valor, moeda e destinatário. Creditar uma única vez na mesma transação da confirmação, mesmo com notificações repetidas ou fora de ordem. Ver [guia da OWASP para integração de pagamentos](https://cheatsheetseries.owasp.org/cheatsheets/Third_Party_Payment_Gateway_Integration_Cheat_Sheet.html).
- Planejar estornos e contestações com lançamentos compensatórios vinculados ao original, inclusive quando os selos já tiverem sido gastos. Distinguir selos pagos dos ganhos em jogo e definir as regras de transferência pelo mercado antes de liberar a compra.

### Leitura e gravação de uma colônia

1. `colony` valida a sessão e bloqueia a linha necessária na transação. Reconstrói `Player` a partir da identidade, do JSONB e das cinco linhas do inventário. Dados salvos incluem construções e estoques locais, criaturas e cargas, fontes, mina, ovos, ninhos, progresso, combate, mercado, social e relógio.
2. Para registros antigos, aplica valores iniciais e rotinas como `restoreCreatures` e `restoreExchange`. Ao adicionar um campo, defina como carregar uma colônia que ainda não o possui.
3. Um `commandId` fora de ordem resulta em `STALE` e atualização do estado. Para uma ação válida, `settle` usa o relógio do banco antes de `act`. `DENIED` indica uma regra de jogo que impediu a ação.
4. Ao persistir, `colony` separa `resources` do JSONB, incrementa `revision` e mantém `produced_at` monotônico. `saveResources` grava o inventário se houve mudança de saldo. Operações que envolvem duas contas usam `pairedCommand` e bloqueiam as colônias em ordem de ID.
5. A aba recebe `state` completo ou `patch`. O primeiro comando esperado e a revisão do estado têm funções diferentes. Um ciclo autônomo pode mudar a revisão sem consumir um comando do jogador.

`difference` compara campos de primeiro nível. `merge` descarta revisões antigas e rejeita uma base incompatível ou uma colônia diferente. O navegador pede `sync` para recuperar o estado completo. Ao reconectar, não reenvia automaticamente comandos pendentes. Ao remover um campo opcional da visão, verifique como a ausência será comunicada em uma atualização parcial.

<a id="9-multiplayer"></a>
## 9. Multiplayer, mercado e comunidade

No modo convidado, o servidor envia a presença aos demais clientes quando alguém entra ou sai, muda de nível ou altera a população, inclusive por eclosão automática. Atribuir tarefas atualiza apenas a sessão da colônia. Para medir esse fluxo após a compilação, execute `node --test tests/guest-load.test.js`. O teste abre um servidor temporário em loopback, sem banco e sem acesso pela LAN.

Com `TEST_DATABASE_URL` definido e o projeto compilado, `node --test tests/accounts.test.js` compara reconexões no mesmo instante de simulação usando um relógio SQL restrito aos esquemas temporários. O teste de carga cadastra 16 contas em sequência, envia quatro rodadas de comandos simultâneos e mede o percentil 95 do tempo de resposta. Após reiniciar o servidor de teste, reconecta as 16 sessões e confere a colônia, a criatura, a tarefa e o próximo número de comando de cada conta.

Esses fluxos de conta passam por `accountRequest` e `attachAccounts`. A conexão usa mensagens específicas para operações entre jogadores. O servidor associa a identidade à sessão.

| Mensagem | Regra e dados |
| --- | --- |
| `permission`, `social.friendVisit` e `visit` | O anfitrião libera ou revoga a visita. `visitIdentity` e `readMap` consultam o mapa sem avançar a produção. A visita mostra uma visão estática do terreno e dos prédios, sem estoque local, saldo, credenciais ou criaturas privadas. |
| `social` | [social.ts](../server/src/social.ts) usa `emptySocial`, `changeSocial` e `notify`. Trata convite, aceite, recusa, cancelamento, remoção, bloqueio, desbloqueio e leitura de avisos. Conserva as últimas 30 notificações. |
| `ranking` | O troféu `#open-ranking` abre o diálogo `#ranking` para contas conectadas. A abertura e o botão de atualização consultam o servidor. `renderRanking` preserva a ordem e destaca o pódio e a própria colônia. `rankings` lista até 20 colônias, inclusive offline, por nível e XP atual. Data de criação e ID desempatam resultados iguais. |
| `chat` | Mensagens de até 200 caracteres, com limite de 10 envios por minuto por conta. O histórico exibido é temporário. `setupChatPanel` abre o chat por padrão no desktop, salva a opção de minimizar em `minimun.chat.desktopMinimized` e inicia recolhido em telas de até 590 px de largura, dispositivos com ponteiro principal de baixa precisão ou janelas de até 960 × 540 px. O botão `#chat-toggle` abre e minimiza o painel sem limpar o rascunho. Mensagens de terceiros marcam o botão até a reabertura. A lista mantém as últimas 30 mensagens e acompanha as novas quando o jogador está no fim. Apenas o botão de opções abre `#chat-menu`. `refreshChatMenu` consulta presença e vínculo para exibir pedidos, visitas, bloqueio e denúncia. A opção de remover amizade com confirmação aparece somente em **Amigos**. Permissões de visita ativas continuam acessíveis mesmo quando a mensagem sai do histórico. `setupChatOpacity` salva a opacidade do fundo (20% a 100%, padrão 75%) na chave local `minimun.chat.opacity`. |
| `report` | `reportPlayer` registra alvo e motivo, com mensagem original quando aplicável. Até cinco denúncias por hora por conta. A revisão é manual. |
| `market` e `eggTrade` | `marketPage` consulta ofertas. `tradeEggs` coordena a transação e `exchangeEggs` valida anúncio, retirada ou compra. |

**Permissões.** Amizade não libera visitas automaticamente. Em Amigos, `visitControls` mantém Visitar visível e habilita o botão apenas quando `canVisit` é verdadeiro. `allowed` controla a permissão no sentido inverso. O comando social `friendVisit` valida o ID do vínculo e atualiza `allowed` do dono e `canVisit` do visitante na mesma transação. As flags ficam em `state.social.links` no PostgreSQL e sua ausência significa acesso negado. A consulta `readMap` verifica sessão do visitante, bloqueios e os dois lados da amizade junto com a leitura do último mapa salvo, sem exigir sessão do dono. O comando `permission` continua temporário para não amigos e exige a conexão do anfitrião. Aceitar uma amizade descarta permissões temporárias anteriores. Remover amizade ou bloquear também encerra permissões entre as contas. O bloqueio afeta convites, amizade, presença e chat. Ranking e mercado continuam públicos.

**Mercado.** [eggExchange.ts](../server/src/eggExchange.ts) inicializa `emptyExchange` e recupera versões anteriores em `restoreExchange`. A moeda é o selo de expedição. As primeiras vitórias em `grove`, `marsh`, `ridge` e `siege` concedem 2, 3, 5 e 4 selos respectivamente. A Patrulha da semana concede 5 selos e o Refino diário concede 1 selo.

- `list` exige ovo guardado, preço inteiro até 1.000.000 e no máximo 10 anúncios ativos. O campo de duração em horas deve corresponder a uma opção de `eggMarket.terms`. O servidor gera os prazos de 24 a 168 horas em passos de 12 horas. O percentual começa em 10% e aumenta um ponto por passo. A taxa é arredondada para cima e deve deixar valor líquido positivo. O servidor confere a taxa e a registra com a oferta.
- O servidor fixa o vencimento em milissegundos no campo expiresAt. A consulta pública filtra anúncios vencidos antes da paginação. A compra verifica o prazo após bloquear as colônias. O próximo acesso à colônia remove os vencidos do estado salvo sem debitar selos. Anúncios sem prazo usam 24 horas a partir da publicação.
- `cancel` retira a oferta sem cobrar taxa. O ovo volta a poder ser incubado.
- `buy` confere vendedor, anúncio, preço, raridade, saldo e vaga do comprador. Transfere o ovo, debita o preço, credita o líquido ao vendedor e registra os recibos. O histórico conserva as últimas 20 operações por lado. O anúncio termina na mesma transação.

**Circulação de selos após as quatro primeiras vitórias (F09.05)**

Após compilar, execute `node --test tests/market-balance.test.js`. A simulação usa as operações de anúncio e compra do servidor. Duas colônias começam com 14 selos cada e tentam comprar e vender pelo mesmo preço durante 26 semanas. Ambas precisam ter saldo antes da rodada. Há sempre ovos e vagas disponíveis. Os anúncios vendem imediatamente quando há saldo. O prazo afeta apenas a taxa neste modelo.

Cada célula das quatro últimas colunas indica compras concluídas por colônia. A primeira simula uma tentativa semanal sem resgates. As demais incluem 5 selos da Patrulha antes das compras de cada semana. A simulação exclui o Refino diário. A expansão custa 5 selos uma única vez no início. A última coluna considera duas tentativas semanais sem expansão.

| Preço | Prazo | Taxa em selos | Sem Patrulha / 26 | Com Patrulha / 26 | Com Patrulha e expansão / 26 | Demanda dupla com Patrulha / 52 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 24 ou 168 h | 1 | 13 | 26 | 26 | 52 |
| 5 | 24 h | 1 | 10 | 26 | 26 | 52 |
| 5 | 168 h | 2 | 5 | 26 | 26 | 52 |
| 10 | 24 h | 1 | 5 | 26 | 26 | 52 |
| 10 | 168 h | 3 | 2 | 26 | 26 | 45 |

O arredondamento retira 50% de uma venda de 2 selos em todos os prazos atuais. Para preços entre 2 e 10 selos, o prazo de 24 h permite uma negociação semanal por colônia com resgate regular e oferta equilibrada. Para 10 selos em 168 h, os 5 selos da Patrulha cobrem uma taxa semanal de 3 selos. Com demanda dupla, ocorrem 45 das 52 compras simuladas.

Recomenda-se manter as taxas até medir no beta a frequência de resgate, o preço, o prazo e as tentativas recusadas por saldo insuficiente. A simulação isola o efeito das taxas. A distribuição desigual dos saldos, a oferta real e as expansões sucessivas podem alterar o volume de compras.

<a id="10-cliente"></a>
## 10. Cliente, controles e arte

No painel de evolução, cada retrato tem um botão de afinidades à esquerda. Passe o cursor, use Tab ou toque para consultar os materiais. O sinal de menos indica ausência de afinidades. A contagem adicional abre a mesma lista completa. Escape fecha a dica antes de fechar o painel.

Cada escolha de estrutura permite uma construção. Clique, toque e Enter usam o mesmo controle de envio. Enquanto aguarda a resposta, o cliente ignora novas tentativas. Quando o servidor confirma a estrutura na posição solicitada, o mapa volta ao modo de seleção. Se o terreno estiver ocupado, a ferramenta continua ativa para escolher outro local.

O cliente atual utiliza Canvas 2D, JavaScript, TypeScript, HTML e CSS. A infraestrutura de interface está em [index.html](../client/index.html) e [style.css](../client/style.css). O servidor publica apenas os caminhos cadastrados em `files` de `server.ts`. Ao criar um novo módulo importado pelo navegador, confira também a rota do JavaScript compilado.

| Arquivo | Pontos de entrada e uso |
| --- | --- |
| [game.js](../client/src/game.js) | `renderUI` coordena painéis. `renderSelection` atualiza a seleção. `drawMap` e `drawCreatures` desenham o mundo. `trackMovement` e `trackWork` acompanham as confirmações recebidas. |
| [camera.ts](../client/src/camera.ts) | `setupCamera` trata gestos, arraste e zoom. `spriteView` calcula a resolução e o deslocamento das camadas de construções e criaturas. `mapPoint` traduz coordenadas, `pickCreature` resolve grupos e `sampleTrail` interpola o trajeto. |
| [landscape.ts](../client/src/landscape.ts) | `drawLandscape` desenha os terrenos vizinhos como lagos e montanhas. A colisão é calculada pelo servidor. |
| [sprites.ts](../client/src/sprites.ts) | `sheets` define a grade de cada imagem. `appearances` relaciona espécie, classe, raridade e aparência. `creatureSkin` e `spriteFrame` selecionam os quadros. |
| [art.ts](../client/src/art.ts) | `loadArt` verifica as folhas. `paint` desenha no mapa e `badge` produz ícones para os painéis. `colonyCues` e `mapEffects` exibem mudanças confirmadas. `workCountdown` formata o tempo restante. |
| [network.ts](../client/src/network.ts) | `connect` cuida da conexão, sessão por aba, reconexão, comandos e sincronização. |

### Nitidez das construções e criaturas no zoom

A área de jogo ocupa a janela com altura dinâmica (100dvh). A câmera centraliza o terreno mantendo a proporção 960 × 650. Os controles das estruturas ficam no menu da própria construção e os avisos somem após 4,5 segundos.

O Canvas `world` desenha o terreno e recebe os gestos. Sobre ele, `drawViewport` sincroniza duas camadas transparentes com a área visível. A primeira mostra fontes, construções, níveis e seleção. A segunda mostra criaturas, indicadores e efeitos. A animação das criaturas pode atualizar a segunda camada sem redesenhar a primeira. Em visitas, `drawMap` desenha o terreno e as estruturas no mesmo Canvas.

`spriteView` acompanha o tamanho exibido do mapa, a rolagem e a densidade física da tela, com limite aproximado de 8 milhões de pixels por camada. `fitMap` aplica a mesma escala de expansão ao terreno e às duas camadas. Mesmo a 400%, os sprites são desenhados diretamente das folhas originais na resolução da área visível.

### Onde localizar uma tela

- **Mapa e menus.** `openMapMenu` direciona o clique direito ou toque prolongado para `openBuildingMenu` ou `openCreatureMenu`. `refreshBuildingMenu` e `refreshCreatureMenu` atualizam os controles enquanto estão abertos. O depósito mostra ícone e quantidade apenas para itens com pelo menos uma unidade. `depotStock` também alimenta o painel lateral.
- **Mercado de ovos.** O botão `open-market` abaixo da mochila abre o diálogo `egg-trades` quando o mercado está disponível. `renderTrades` solicita a primeira página ao abrir, acompanha os anúncios recebidos e mostra saldo, compra, venda, taxas, retirada e histórico. A grade de venda reutiliza `eggSlot` da mochila e conserva a seleção por ID entre atualizações. Só exibe ovos guardados sem anúncio. `offerCard` agrupa o ícone da raridade, o vencimento, os valores e a retirada de cada anúncio próprio. Avisos de negociação aparecem na janela.
- **Inventário de ovos.** A mochila abre `egg-inventory`. `renderEggs` monta a grade e mantém a seleção por ID. A geração aparece à parte. O diálogo `delete-egg-dialog` só é acessível para um ovo guardado. Consulte a seção 6 para as validações. A incubação e a venda permanecem nos painéis próprios.
- **Criaturas e genética.** O ícone de besouro e os atalhos da casa, depósito e tutorial chamam `openCreatures` para abrir o diálogo `worker-panel` no indivíduo selecionado. `renderCreatures` lista classe, raridade, nível, energia e atividade. `drawWork` mostra o contador no mapa. `showChances` valida o par na interface. `renderEggOdds` usa os pesos do servidor para mostrar cada raridade com ícone, chance e tempo de incubação. Os retratos de espécies comuns mostram probabilidades condicionadas ao resultado comum. `openIncubation` e `renderIncubation` exibem no menu da incubadora uma grade de ovos guardados sem anúncio. A seleção usa o ID do ovo e o comando usa as coordenadas da construção aberta. Se o ovo sair da grade, a confirmação fica desabilitada até uma nova escolha. `openParents` mostra os dois seletores dentro do menu flutuante do ninho livre. `refreshBuildingMenu` restaura as ações da construção quando o ninho fica ocupado. `selectedNest` determina as coordenadas enviadas ao servidor. O ícone de fusão fica centralizado na borda direita do mapa, fora da área de rolagem. `openFusion` abre a janela de seleção das criaturas e `showFusion` atualiza as chances e os requisitos sem exigir ninho. No ninho e na fusão, `choosePair` inclui a raridade do catálogo entre o número e a classe, seguida das afinidades presentes. Em cada seletor, `creatureSelection` exibe o retrato ao lado do nome e adiciona imagens às opções em navegadores com suporte a `base-select`. A prévia agrupa as espécies por raridade e usa `chanceRow` para exibir retratos e chances individuais. Clicar fora do diálogo ou cancelar fecha a janela sem enviar a ação. O ícone de fichas abre `bestiary-dialog`. Enquanto a janela está aberta, `renderBestiary` atualiza a contagem de espécies, os retratos, a classe, a raridade, os genes e a origem de cada criatura.
- **Construção.** O botão `#open-build` abre `#build-dialog` com as seis estruturas. `renderSelection` atualiza os custos com `state.costs` e destaca o atalho durante a construção. Escolher uma estrutura fecha a janela e devolve o foco ao mapa. A escolha do terreno continua enviando a ação `build` ao servidor. O tutorial usa os mesmos botões `data-tool` diretamente. Esc no mapa ou **Selecionar** no menu cancela o modo.
- **Progresso da colônia.** O pergaminho, o menu do centro e o atalho **Ver metas** do tutorial abrem `#missions-dialog`. A janela exibe desbloqueios e uma lista ordenada de `progression.daily`, `progression.weekly` e `progression.objectives` com missões em andamento, concluídas com XP disponível e resgatadas, nessa ordem. O resgate envia `claim` ao servidor.
- **Exploração e defesa.** O mapa com X vermelho, a torre e a ação de equipe no menu da criatura abrem `#expedition`. A função `renderExpedition` combina os retratos das espécies com os atributos de `expedition.roster` na ordem da colônia. A equipe de até três criaturas, os achados, os encontros e o último relatório ficam na mesma janela. O servidor valida a ação `battle`.
- **Pesquisa e evolução.** O elixir roxo e **Pesquisar** no laboratório abrem `#research-dialog`. **Evoluir criatura** no laboratório abre `#evolution-dialog` sem exigir seleção prévia. `renderEvolution` filtra por classe, próximo estágio disponível, atividade fora do ninho e saldo. Cada card envia `evolve` com ID e nível alvo. A grade acompanha o estado confirmado e explica os bloqueios quando vazia. A lista `#projects` reúne pesquisas, evolução da criatura selecionada quando elegível, refino e feira. `renderProgression` coloca pesquisas concluídas, evolução no nível máximo e troca diária realizada depois das opções pendentes. O servidor continua validando as ações.
- **Experiência da colônia.** `renderProgression` atualiza a faixa inferior da moldura do mapa com `state.level`, `state.xp` e `state.progression.requiredXp`. A faixa fica fora da área de rolagem da câmera.
- **Amigos.** O botão `#open-friends` fica à direita do mapa para contas conectadas e abre `#social-panel`. `renderSocial` atualiza o contador de pedidos recebidos, os convites, os amigos, as visitas, os bloqueados e as notificações. O painel fecha ao desconectar.
- **Outros painéis.** `renderProgression`, `renderExpedition`, `renderTrades`, `renderPlayers` e `renderSocial` cobrem progressão, combate, comércio, presença e comunidade. `renderGuide` controla a bússola e a janela Primeiros passos. O ícone desaparece quando o servidor confirma o resgate das metas `shelter` e `lab`, a evolução da colônia para N2 e a pesquisa `logistics`. A etapa de evolução abre o menu do centro e explica os requisitos de estruturas e criaturas. A janela fecha ao direcionar o jogador para o mapa, as criaturas ou as metas. `setupSound` controla os efeitos e a música pelo ícone de alto-falante flutuante abaixo da barra de materiais. O painel fecha ao clicar fora ou pressionar Esc. Ao abrir a página, a música vem ativada por padrão. A opção `musicEnabled` em `minimun.sound.v1` é compartilhada entre a entrada e o mapa. Na ausência dessa chave, o cliente lê `habitarium.sound.v1` para preservar as preferências anteriores. Quando ativa, o cliente busca `/assets/bosque-dos-pequenos.mp3` (audio/mpeg), reproduz a faixa em repetição com o player nativo e reserva Web Audio para os efeitos. Se o navegador bloquear a reprodução automática, o cliente tenta novamente na primeira interação com a página, inclusive no mapa. O evento `visibilitychange` pausa a música ao ocultar a aba e retoma do mesmo ponto ao voltar, apenas se `musicEnabled` estiver ativo. A pausa automática preserva a preferência salva. O servidor fornece a faixa principal de `client/assets/bosque-dos-pequenos.mp3`. Bosque dos Pequenos é a única música do jogo. O MP3 fornecido pelo usuário tem 48 s, áudio estéreo a 44,1 kHz e 192 kbps.
- **Foco dos painéis.** Em [game.js](../client/src/game.js), `updateRows` identifica cada linha por `data-row`. Use uma chave única e estável dentro do painel, como o ID da criatura ou do anúncio. A função mantém linhas equivalentes, atualiza ações e recupera o controle correspondente quando a linha precisa mudar. Se o controle sumir ou ficar desabilitado, o painel recebe foco sem deslocar a página. `tradeChoices` conserva as opções inalteradas e a seleção ainda válida. Ao criar um painel, confira o foco após uma atualização, uma reordenação e a remoção do item selecionado.
- **Acessibilidade.** Verifique seleção e menus com teclado, clique, toque e arraste. A opção de movimento reduzido deve conservar as posições e o andamento confirmados.

O [plano de arte](artes-classes.md) identifica as variantes provisórias e as substituições previstas. O [atlas](sprites.html) permite revisar escala, contraste e retratos. O [contrato de arte e áudio](recursos-visuais-e-audio.md) reúne a geometria das seis folhas, os estados, a revisão de origem e as medições. O catálogo contém 23 retratos de 192 × 192 px e 69 quadros de caminhada de 160 × 160 px, três por espécie.

<a id="11-manutencao"></a>
## 11. Como evoluir o sistema

### Adicionar uma espécie

1. Escolha um ID estável e verifique colisões em `SPECIES`. Registre nome, cor, raridade, `founderGenes` e `fixedRoles`.
2. Defina o perfil em `speciesStats`. Confira capacidade, energia, habilidade e função. Se criar uma classe, revise também `Role`, `validateCatalog`, permissões de tarefa, evolução e controles do cliente.
3. Revise as chances da faixa em `eggSpecies`. A nova espécie participa automaticamente das fusões e divide a chance com as outras da mesma raridade. Verifique as prévias e a versão registrada na origem.
4. Acrescente a nova skin ao final de `skinIds` em [sprites.ts](../client/src/sprites.ts) e registre `appearances`. Preserve os índices existentes. Atualize o PNG individual, o retrato coletivo e os três quadros de caminhada. Verifique a galeria e o bestiário.
5. Teste criação, nascimento, restauração, combate, arte e uma colônia anterior à mudança. Atualize a tabela de espécies deste guia.

### Adicionar uma ação, recurso ou construção

- **Ação.** Defina o contrato em `protocol.ts`. Decida se é uma ação da colônia, uma ação entre contas ou apenas uma consulta. Valide autoria, dependências, custos e estado no servidor. Teste repetição de comando, recusa sem cobrança e retomada após desconexão.
- **Recurso.** Confira a união `Resource`, o tipo `Cost`, o inventário inicial, `catalog.ts`, o protocolo, `inventory` no SQL e as verificações de quantidade de linhas em `accounts.ts`. Estenda as colônias existentes e teste capacidade, transporte, ícone e saldo.
- **Construção.** Atualize custos, tipos permitidos, posicionamento, melhoria, ocupação, remoção, navegação, menu e arte. Defina o destino do conteúdo e de atividades em andamento se a estrutura mudar de lugar.
- **Estado novo.** Defina valor inicial, recuperação de saves antigos, gravação, projeção do dono, visita e sincronização. Para mudanças no SQL, adicione uma migração e teste a reaplicação. Para mudanças incompatíveis nas mensagens, avalie a versão do protocolo.
- **Balanceamento.** Identifique as unidades e se a regra incide ao iniciar ou concluir uma ação. Proteja prazos e resultados já sorteados. Preserve IDs usados em conquistas e históricos.

### Atualizar esta documentação

Ao implementar uma funcionalidade, edite a seção responsável e as tabelas afetadas. Atualize a data de revisão no topo. Mantenha aqui o estado atual e registre a cronologia no [roadmap](../ROADMAP.md). Se o uso pelo jogador mudar, atualize também o [README](../README.md). Para uma nova seção, use o modelo abaixo e inclua um link no índice.

```markdown
### Nome da funcionalidade
- Objetivo e acesso na interface
- Pré-requisitos, comandos aceitos e regras de recusa
- Módulos, funções e arquivos de configuração
- Valores de referência, unidades e exemplo calculado
- Estado persistido, efeitos offline e compatibilidade
- Informações visíveis ao dono, a visitantes e a outras contas
- Testes, limitações e data da última verificação
```

<a id="12-diagnostico"></a>
## 12. Verificação e diagnóstico

Na raiz, execute `npm run lint`, `npm run typecheck` e `npm test`. O último compila e executa os arquivos `tests/*.test.js`. Para executar um arquivo isolado após compilar, use, por exemplo, `node --test tests/creatures.test.js`. A [automação de verificação](../.github/workflows/check.yml) usa Node 24. Confira os testes pulados quando `TEST_DATABASE_URL` estiver ausente.

| Alteração | Testes em [tests/](../tests/) |
| --- | --- |
| Servidor, comandos, WebSocket e sincronização | `game.test.js` e `sync.test.js` |
| Contas, banco, migrações e comunidade | `accounts.test.js`, `database.test.js` e `social.test.js` |
| Terreno, fontes, construção, rotas, relógios e transporte | `world.test.js`, `landscape.test.js` e `creatures.test.js`. `legacy.js` prepara cenários de mapas antigos. |
| Ovos, classes, herança, fusões e mercado | `genetics.test.js` e `accounts.test.js` |
| Pesquisa, evolução, economia e combate | `progression.test.js` e `combat.test.js` |
| Câmera, seleção, sprites e efeitos | `camera.test.js`, `sprites.test.js` e `effects.test.js` |

| Sintoma | Primeira verificação |
| --- | --- |
| Uma mudança de configuração não aparece | Confira o arquivo em `server/src/config/`, a compilação e o processo que escuta a porta. Recarregue o navegador. Um ovo já gerado conserva o resultado. |
| O servidor recusa as chances dos ovos | Some as quatro chances não comuns e aplique o bônus máximo de oito níveis. Confira as casas decimais. Testes de distribuição usam os valores de referência. |
| O trabalhador coleta outro material mesmo com Cristais selecionado | Confira `mineOrder`, a reserva da mina, os cristais em trânsito e a indicação **Na fila da mina**. Uma ordem manual diferente cancela a fila. |
| A energia diverge entre dois indivíduos | Compare raridade, nível e genes com os fundadores da espécie. O menu separa saldo, máximo e contribuição de cada gene. |
| O depósito tem itens e a construção continua bloqueada | Confira o saldo do centro. Verifique transporte, energia, caminho e espaço no destino. |
| Uma criatura está parada | Consulte a atividade, o contador, o estoque da mina, a rota e a possibilidade de descanso. Um bloqueio físico e uma espera por material têm causas diferentes. |
| Uma ordem ficou desatualizada | Compare `nextCommand` e `revision`, confira outras abas e aguarde o estado atualizado antes de repetir a intenção. |
| O progresso desapareceu ao reiniciar | Confirme o modo de conexão, o banco selecionado e as migrações. Convidados existem apenas na memória do processo. |
| Um novo ícone ou módulo não carrega | Confira a rota em `server.ts`, a compilação em `dist/`, o ID, as dimensões da folha e a ordem em `sprites.ts`. |

**Limites da versão.** Multiplayer coordenado em um processo, visitas de leitura, combate contra o ambiente, moderação manual e arte provisória. A inclusão de PvP, publicação na internet ou serviços distribuídos exige revisão das premissas registradas aqui.
