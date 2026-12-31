# Minimun — Game Design Document (GDD)
**Revisão de 30/12/2026** · Protótipo 0.7 · Regras de reprodução v16

O [README](README.md) explica como jogar, o [manual técnico](docs/SISTEMA.md) localiza as configurações e o [roadmap](ROADMAP.md) registra entregas e pendências.

## 1. Visão do produto
Minimun é um jogo de gerenciamento de colônia fantástica, jogado no navegador em PC e dispositivos móveis. O jogador desenvolve uma comunidade de criaturas, administra recursos, constrói estruturas, reproduz e combina espécies, evolui sua colônia e interage com outros jogadores.

A inspiração vem do gênero de simulação de colônia e de jogos de gerenciamento de criaturas. O universo, personagens, nomes, arte e implementação serão originais.

## 2. Pilares
1. **Colônia viva:** criaturas executam tarefas automaticamente.
2. **Descoberta:** cruzamentos, linhagens e espécies secretas.
3. **Construção:** expansão do território em grade isométrica.
4. **Progressão:** níveis, atributos, tecnologias e edifícios.
5. **Social:** presença online, visitas, comércio e competição.
6. **Estratégia:** alocação de funções, defesa e gestão de recursos.

## 3. Plataforma e apresentação
- Plataforma: navegador, responsivo para desktop e celular.
- Câmera: isométrica 2D.
- Mundo: grade de células; edifícios ocupam uma ou mais células.
- Controles: mouse, toque e interface adaptável.
- Direção de arte: fantasia colorida, criaturas variadas, leitura visual clara, animações expressivas.

## 4. Loop principal
1. Criaturas coletam recursos.
2. Jogador usa recursos para construir e melhorar edifícios.
3. Colônia ganha população e experiência.
4. Jogador reproduz ou funde criaturas.
5. Novas espécies e habilidades ampliam a eficiência.
6. Jogador explora, visita outras colônias e participa de atividades sociais.

## 5. Criaturas
### Classes e atributos

A colônia ocupa a janela do navegador, com os materiais no topo, os atalhos sobre o mapa e o XP na base. As criaturas coletam e entregam os materiais. O jogador orienta o trabalho e escolhe as fontes.

As 23 espécies têm classe fixa. A colônia começa com Lumifox e Musguito na coleta e Aquafin na reprodução.

| Classe | Função |
| --- | --- |
| Trabalhador | Coleta nas fontes ou transporta materiais quando designado. |
| Carregador | Leva materiais dos depósitos ao centro automaticamente. |
| Reprodutor | Permite iniciar a geração de ovos no ninho. |
| Guerreiro | Recebe +2 de ataque em combate. Todas as classes podem lutar. |

A interface mostra vida, ataque, defesa, velocidade, energia, afinidades e bônus por gene. A vida vale para o encontro em curso. A energia regula o trabalho.

## 6. Recursos
A colônia administra cinco materiais.
- Madeira
- Pedra
- Água
- Pólen
- Cristal

Recursos adicionais poderão ser introduzidos por bioma, estação, evento e nível de tecnologia.

## 7. Construções
| Estrutura | Função |
| --- | --- |
| Centro da colônia | Recebe entregas e credita o saldo disponível. |
| Casa | Acrescenta duas vagas por nível às quatro iniciais. |
| Cabana | Acelera o descanso de uma criatura por vez. |
| Depósito | Amplia a capacidade central e guarda material local até o transporte. |
| Laboratório | Permite pesquisar tecnologias e fundir criaturas. |
| Ninho | Gera um ovo por vez e reserva uma vaga na colônia. |
| Incubadora | Inicia a contagem para a eclosão de um ovo guardado. |
| Torre | Libera a defesa contra o enxame e aumenta a proteção. |

## 8. Reprodução e fusão genética
O ninho e a fusão mostram retrato, nome, número, raridade, classe e afinidades de cada candidato. O jogador consulta as chances antes de confirmar. O servidor sorteia os resultados.

| Decisão | Ninho | Fusão |
| --- | --- | --- |
| Par | Dois indivíduos distintos, pelo menos um reprodutor | Dois indivíduos distintos de qualquer classe, livres do ninho e sem carga |
| Custo | 10 de água, 10 de pólen e uma vaga | 2 cristais e 15 de pólen, com laboratório |
| Pais | Permanecem na colônia | São consumidos após confirmação explícita |
| Resultado | Ovo guardado após a geração | Uma criatura N1 imediata, 25 XP e uma vaga liberada |
| Chance de rara ou superior com dois comuns | 6,02% | 35% |

As cinco raridades são comum, incomum, rara, épica e lendária. A seção 19 detalha os sorteios, a herança e as mutações.

## 9. Multiplayer
Obrigatório desde a arquitetura inicial:
- Identidade de jogador e sessão.
- Colônia individual persistida no servidor.
- Presença dos amigos e contato pelo chat geral.
- Sincronização de ações e estado.
- Amizades persistentes, convites e notificações entre contas. Visitas em modo de leitura exigem autorização individual. Ranking e chat geral disponíveis para contas. Duelos dependem de aprovação.

O servidor é autoritativo para recursos, inventário, construção, reprodução, fusão e combate. Isso reduz trapaças e inconsistências.

## 10. Progressão e economia
- XP por atividades e descobertas.
- Nível de jogador e nível de edifícios.
- Desbloqueios por nível e pesquisa.
- Limites de população e armazenamento.
- Custos e tempos ajustáveis por configuração.

## 11. Escopo do MVP
Incluído:
- Mapa isométrico em grade.
- Construção básica.
- Recursos e coleta automática.
- Criaturas e funções iniciais.
- Laboratório, fusão aleatória, ninho, mochila, incubação e bestiário.
- Servidor multiplayer com presença e estado compartilhado.
- Salvamento transacional com PostgreSQL em modo de contas.
- Na homologação Docker, contas novas e existentes podem confirmar um endereço de teste depois de entrar e usá-lo para redefinir a senha. A troca mantém a colônia e exige novo login.

Fora do primeiro MVP:
- Combate completo.
- Comércio de outros itens além de ovos.
- Chat privado e grupos de amigos.
- Visita interativa a colônias.
- Sistema completo de missões, biomas e eventos.

## 12. Arquitetura técnica

O cliente usa Canvas 2D, HTML e CSS com módulos JavaScript e TypeScript. O servidor Node.js recebe comandos por WebSocket e valida as ações. Contas usam PostgreSQL e convidados jogam em memória. HTTPS/WSS, backups e monitoramento fazem parte da preparação para publicação.

## 13. Critérios de aceite do MVP
- Dois navegadores conseguem conectar ao mesmo servidor.
- O ícone de duas pessoas à direita do mapa abre Amigos e indica quantos pedidos foram recebidos. O painel reúne amizades, pedidos, permissões de visita, bloqueados e notificações. Amigos conectados aparecem com seu nível.
- Cada jogador possui estado de colônia separado.
- Entregas no centro aumentam o saldo disponível. Depósitos mantêm estoque separado.
- Construções são validadas pelo servidor.
- Fusão confirmada consome os dois pais e os materiais e gera uma criatura no servidor.
- Interface funciona em desktop e celular.

## 14. Riscos e decisões pendentes
- Persistência disponível com DATABASE_URL configurada e migrações aplicadas.
- O modo convidado usa dados em memória; reiniciar o servidor reinicia as colônias.
- As probabilidades atuais são demonstrativas, não balanceamento final.
- Antes de abrir ao público, revisar proteção contra abuso, transporte seguro e gestão de sessões.
- A caminhada, o voo e os efeitos do mapa estão integrados. A validação de desempenho em aparelhos físicos segue pendente.

## 15. Apresentação da partida

A barra de materiais ocupa o topo do mapa e o XP da colônia fica na base. Os atalhos reúnem construção, criaturas, fusão, mochila, mercado, bestiário, missões, pesquisa e exploração. A bússola de Primeiros passos desaparece ao concluir o tutorial. As escolhas de pais e de ovos ficam nos menus do ninho e da incubadora.

## 16. Mundo e economia do protótipo 0.3
A grade começa com 14 × 14 células. Coordenadas inteiras começam em zero. A água e as rochas impedem a construção. Cada edifício ocupa uma célula. A colônia inicial mantém o centro em (6, 6).

Na criação da colônia, o servidor usa o identificador aleatório do mapa para sortear a árvore, a flor, o ponto de pedra e a mina de cristais. Cada fonte ocupa uma célula de grama acessível, fora da área inicial e das margens de coleta. A nascente permanece em (5, 9). As posições ficam salvas na colônia e também aparecem nas visitas. A regeneração da mina altera apenas a reserva. Colônias antigas preservam a distribuição anterior.

O custo de melhoria é o custo de construção multiplicado pelo nível atual, até o nível 3. O depósito acrescenta 100 unidades por recurso e nível à base de 200, ou 150 após Engenharia. Mover é gratuito e remover não reembolsa materiais. A produção offline usa o tempo do servidor, até 10 minutos por ausência. Esses parâmetros são provisórios para testes.

### Expansão da colônia

No menu Construir, o jogador confirma a compra de uma linha e uma coluna nas duas bordas inferiores. A primeira expansão libera 29 células por 5 selos e 100 cristais. A cada nova compra, o custo aumenta em 1 selo e 10 cristais. O mapa anterior mantém todas as coordenadas.

O painel apresenta o custo antes do saldo disponível e sinaliza quando a próxima expansão garante uma fonte. Cada borda tem 65% de chance de receber um trecho de lago ou montanha. Se houver relevo adjacente, o trecho sorteado tem 75% de chance de continuar uma formação existente.

O sorteio de fontes é separado do relevo. Há 30% de chance de surgir uma fonte acessível, com garantia na 3ª, 6ª, 9ª expansão e assim por diante. A garantia segue o número da compra, mesmo quando a expansão anterior já gerou uma fonte.

Com a mina inicial, os cinco materiais têm pesos iguais. A chance de uma mina adicional é de 6% nas etapas comuns e 20% nas garantidas. Nas três primeiras expansões, a chance de obter pelo menos uma nova mina é de **29,31%**. As minas compartilham reserva, regeneração e fila de trabalho. Uma nova mina oferece outra rota de coleta sem aumentar a produção de cristais da reserva.

## 17. Sincronização e visitas do protótipo 0.4
Cada conta possui uma colônia e pode abrir várias sessões. Se duas sessões usarem o mesmo número de comando, somente uma ação será aplicada. A outra recebe o estado atual. As revisões da colônia são independentes do número de comando porque a produção também altera o estado.

O dono pode autorizar amigos a consultar o último mapa salvo, inclusive offline. A visita abre uma cópia estática sem controles de edição. A permissão é individual, não recíproca e revogável pelo dono. Para não amigos, permanece temporária. Visitas interativas permanecem fora desta fase.

## 18. Criaturas e automação do protótipo 0.5

Cada indivíduo conserva ID, espécie, classe, nível, energia, posição, tarefa, estado e carga. A velocidade e a carga base por espécie ficam em [creatures.ts](server/src/creatures.ts).

Os trabalhadores percorrem a grade em quatro direções. A busca em largura calcula distâncias até fontes e células de entrega, evitando água, rochas e construções. A escolha de destino considera a menor rota disponível. Não há colisão entre indivíduos. As fontes são renováveis para permitir testar logística antes do balanceamento econômico.

O servidor recebe apenas a identidade e a célula pretendida no comando `walk`. A fonte determina a tarefa de um trabalhador. Um destino em grama interrompe a tarefa após a entrega de eventual carga. O movimento manual não consome energia de trabalho. A simulação recalcula rotas a cada segundo e salva a posição, o destino e o progresso econômico no estado da colônia. Um obstáculo que interrompe o único caminho cancela o destino manual.

Os passos automáticos são percorridos em um segundo por grupo de células, conforme a velocidade da espécie. Para criaturas comuns, o ciclo de coleta dura 10 s no nível 1, 8 s no nível 2 e 6 s no nível 3. A colônia sincroniza os ciclos por nível, então uma tarefa pode começar com o ciclo já em andamento. A descarga em um depósito secundário leva dois segundos após a chegada. Se a célula também for vizinha ao centro, prevalece o prazo do centro. Ao chegar à grama vizinha ao centro, a criatura descarrega no passo seguinte, um segundo depois, sem esperar o próximo ciclo. A criatura pode aguardar na fonte ou no depósito até concluir o trabalho. A animação usa o trajeto confirmado e a [folha de 63 quadros](client/assets/walking.png). As visitas continuam sem exibir criaturas privadas.

Na própria colônia, a carga acompanha o trabalhador. O servidor informa o tempo restante da coleta, mineração ou descarga. A interface atualiza a estimativa entre mensagens e só altera o saldo quando o servidor confirma a entrega. Os ganhos líquidos de estoque aparecem no centro da colônia por 1,35 s. Construções, melhorias, evolução, conclusão do ninho, início de incubação, nascimento e fusão exibem avisos nas células correspondentes. O cliente compara estados confirmados e limita os avisos a 12 por vez. A primeira sincronização, as abas ocultas e o modo de movimento reduzido não geram esses efeitos.

Uma coleta, extração ou retirada concluída custa 1 de energia por lote. A entrega custa mais 1. Caminhar e realizar ciclos parciais não gastam energia. Ao chegar a zero, a criatura dorme onde estiver, com a carga preservada. O jogador pode levá-la a uma cabana livre. A cada 10 s, a recuperação é de 4 pontos no chão ou 8 na cabana. Ao atingir o máximo, ela retoma a tarefa. A espera por material ou espaço também recupera energia.

Se o estoque central encher, o trabalhador descarta o excedente recém-coletado e procura o recurso comum acessível de menor saldo com espaço. Cristais são a última alternativa. A pausa manual é respeitada. Cargas retiradas dos depósitos seguem a regra de devolução da seção 20.

Criaturas, ovos e gerações em andamento ocupam vagas. Remover uma casa exige capacidade para todos. A fusão troca dois indivíduos por um e funciona mesmo com a colônia lotada.

### Transporte e raridade

Os depósitos guardam materiais até a retirada. O carregador nasce com a tarefa de transporte e leva até 12 unidades sem afinidade em 3, 2 ou 1 s de carregamento por nível. Um trabalhador designado leva até 6 sem afinidade em 10, 8 ou 6 s. Só o centro credita o saldo. Nenhuma das duas classes pode assumir a outra.

Sobre os tempos de coleta, mineração, carregamento e geração de ovos aplicam-se reduções de 0%, 10%, 20%, 30% e 40% conforme a raridade. A simulação admite décimos de segundo. Descarga, regeneração, incubação e combate permanecem independentes.

## 19. Reprodução e genética do protótipo 0.6

As [regras de reprodução](server/src/config/reproduction.config.ts) estão na v16. O servidor valida o catálogo e registra a versão na linhagem. A eclosão e a fusão geram indivíduos de nível 1.

### Reprodução

Ao menos um dos pais precisa ser reprodutor. A criação do ovo custa 10 de água e 10 de pólen. O ovo ocupa uma vaga enquanto pertencer à colônia. A incubação exige um comando explícito do dono. A remoção de casas respeita essa reserva. Dois progenitores comuns geram 83,98% de ovos comuns, 10% de incomuns, 5% de raros, 1% de épicos e 0,02% de lendários. Acima de comum, o sorteio é uniforme por espécie. Incomum, épica e lendária têm quatro espécies cada. Rara tem seis, incluindo os guerreiros Zafiro e Folhácero. O arquivo server/src/config/egg-probabilities.config.ts define as chances e o bônus relativo de 10% por nível acima de comum, somado para os dois pais. A parcela comum é o restante. Um ovo comum herda a espécie de um dos pais comuns. Se nenhum pai for comum, cada espécie comum é igualmente provável. O servidor sorteia a espécie uma única vez ao iniciar a geração e divulga a raridade quando o ovo fica pronto. A espécie e os genes não são enviados diretamente antes da eclosão. A simulação offline processa os ciclos anteriores ao nascimento antes de incluir o filhote.

### Geração no ninho e profissão

O custo e a vaga são reservados ao iniciar a geração. Cada ninho mantém um processo independente. Os tempos base são 60, 54, 48, 42 e 36 segundos de comum a lendária. Usa-se a média dos tempos dos dois pais, com redução de 0%, 15% ou 30% conforme o nível do ninho. Esse cálculo considera ambos os pais sem revelar a espécie do ovo antes da conclusão.

Todos os reprodutores envolvidos permanecem no ninho, indisponíveis para outra geração, fusão, evolução e combate. Ao terminar, recuperam a liberdade de uso e o ovo vai para o estoque. A incubação requer uma incubadora livre selecionada pelo dono, com uma vaga por unidade. Estruturas ocupadas não podem ser movidas, melhoradas ou removidas.

Cada espécie tem uma classe permanente em `fixedRoles`. Consulte o [plano das 20 combinações](docs/artes-classes.md). O servidor sorteia a espécie conforme a herança ou o sorteio de fusão. A classe decorre desse resultado. A colônia inicial continua com dois trabalhadores e um reprodutor.

O carregamento corrige as classes antigas e encerra tarefas incompatíveis. A carga já coletada pode ser entregue. Reservas de ninhos seguem até o prazo original. Ovos existentes, inclusive em anúncios e incubadoras, conservam espécie, genes, raridade e prazos e seguem a classe atual da espécie ao eclodir.

### Incubação manual e mercado de ovos

| Estado | Ações disponíveis |
| --- | --- |
| Em geração | Acompanhar no ninho. A vaga já está reservada. |
| Guardado | Manter na mochila sem prazo, anunciar, incubar ou excluir. |
| Anunciado | Retirar o anúncio para voltar a Guardado. A venda transfere o ovo ao comprador. |
| Incubando | Aguardar a eclosão. O prazo não pode ser reiniciado. |

Somente a mochila permite excluir um ovo **Guardado**. O jogador confere o retrato, o número e a raridade, marca a caixa de confirmação e confirma a exclusão definitiva. A ação libera uma vaga sem devolver materiais ou selos. Cancelar preserva o ovo.

A incubação leva 60, 120, 300, 600 ou 900 segundos de comum a lendária. A eclosão substitui o ovo pela criatura na mesma vaga.

As primeiras vitórias no Bosque, Pântano, Serra e Defesa concedem respectivamente 2, 3, 5 e 4 Selos de Expedição. A Patrulha da semana permite ganhar mais 1 selo por semana. As vendas transferem selos entre contas e a taxa retira parte da moeda de circulação. A compra com dinheiro real permanece desativada.

O vendedor define o preço em selos inteiros e vê taxa e líquido antes da publicação. O vendedor escolhe de 24 a 168 horas em intervalos de 12 horas. A taxa começa em 10% e aumenta um ponto percentual por intervalo, até 22%. O custo é arredondado para cima, com líquido mínimo de 1 selo. O servidor confere a prévia e preserva a taxa acordada. O anúncio termina na venda, na retirada ou no vencimento, mesmo com o vendedor offline. Apenas a venda cobra a taxa. Nos outros casos o ovo fica livre para incubação ou novo anúncio. A listagem pública mostra raridade, vendedor, prazo e preço cheio. O comprador confirma a operação sem entregar outro ovo. Apenas o vendedor vê a dedução no histórico.

O servidor bloqueia as colônias em ordem de ID e valida sessão, comando, propriedade, preço, saldo e vaga. O comprador recebe o ovo guardado com identidade e genes preservados. O vendedor recebe o valor líquido na mesma transação. Os limites iniciais são 10 anúncios por conta, 12 por página e 20 registros de histórico por participante.

### Fusão

O arquivo [fusion.config.ts](server/src/config/fusion.config.ts) define as chances por raridade, o custo, a construção necessária e o XP. A configuração atual exige laboratório, 2 cristais e 15 de pólen. A ordem dos pais não altera as chances. A fusão é imediata e concede 25 XP. A fusão consome os dois indivíduos. Para qualquer par, inclusive da mesma espécie, o servidor sorteia uma raridade e escolhe uma espécie dessa faixa com chances iguais. A soma das raridades dos pais define as chances. A probabilidade de rara ou superior aumenta de 35% para dois comuns até 92% para dois lendários.

### Herança e histórico

O elemento e a forma são sorteadas separadamente. Cada gene tem 50% de chance de vir de cada pai. Em seguida, cada gene tem 1% de chance de mudar para outro valor possível daquele gene, com distribuição uniforme entre as alternativas. Isso dá 1,99% de chance de pelo menos uma mutação por descendente. A mutação não troca a espécie ou a raridade. A energia máxima depende da raridade e do nível. Cada gene diferente do padrão da espécie acrescenta 1 ponto. O bônus individual de energia pode acrescentar mais 1.

**Bônus individuais (IVs).** Cada atributo é sorteado separadamente na criação. Em reprodução e fusão, 37,5% correspondem a cada pai e 25% a um novo sorteio. O sorteio novo concede de 1 a 4 de vida (70%), de 1 a 2 de ataque (45%), 1 de defesa (25%), 1 casa por segundo (10%) ou 1 de energia máxima (50%), de forma independente. Os demais resultados valem zero. A velocidade tem chance menor porque uma casa adicional pode dobrar o deslocamento de um Musguito. O tempo de coleta segue o nível e a raridade. A evolução preserva os bônus.

Afinidades de material são individuais. É possível nascer sem nenhuma ou com várias. Cada afinidade de cada pai tem uma tentativa independente de herança. Nos ovos, as chances são 20%, 35%, 50%, 65% e 80% de comum a lendária. Na fusão, cada tentativa tem 75% de chance. Uma mutação pode adicionar um material ausente dos dois pais com chance de 5%, 12%, 25%, 40% ou 60% conforme a raridade do resultado. A afinidade aumenta em 50% a carga daquele material, com arredondamento para cima e sem acumular duplicatas.

O servidor usa randomInt de node:crypto e persiste o resultado junto com o custo e o próximo comando na mesma transação da colônia. O indivíduo guarda os IDs dos pais, método, horários, versão, comando, custo e genes mutados. O bestiário conserva as descobertas mesmo quando os pais são consumidos em uma fusão. Criaturas antigas recebem os genes básicos da espécie e mantêm a linhagem desconhecida.

## 20. Progressão da colônia no protótipo 0.7

O jogador confirma o avanço no menu do centro, também acessível pelo nível na barra de XP. Cada avanço custa 100 XP, 10 madeiras, 10 pedras, 5 águas, 5 pólens e 1 cristal multiplicados pelo nível atual. A colônia avança um nível por vez e preserva o XP excedente. O tutorial ensina a chegar ao N2 entre o resgate da meta do laboratório e a pesquisa de Logística. A colônia precisa alcançar o nível pretendido antes de melhorar uma estrutura ou uma criatura. Melhorias já adquiridas são preservadas. Casa e laboratório concedem juntos 20 XP de construção e 80 XP pelo resgate das metas. Metas permanentes podem ser resgatadas uma vez por colônia. O ovo conta apenas após a eclosão.

| Recurso | Entrada | Principais usos |
| --- | --- | --- |
| Madeira | Coleta por trabalhadores | Construções, melhorias, pesquisas e feira |
| Pedra | Coleta por trabalhadores | Construções, melhorias, Engenharia, refino e feira |
| Água | Trabalho | Ovos, pesquisas, evolução e refino |
| Pólen | Coleta por trabalhadores | Ovos, fusão, Logística, evolução e refino |
| Cristal | Estoque inicial, mineração, feira e refino | Laboratório, fusão e evolução |

O limite por recurso começa em 200. Cada nível de depósito acrescenta 100, ou 150 com Engenharia. O laboratório N1 dá acesso à Logística no nível 2 da colônia. O bônus de uma unidade por viagem se soma a duas por nível adicional do trabalhador. A carga em trânsito permanece igual. Logística também libera a melhoria do laboratório para N2. Laboratório N2 e colônia N3 liberam Engenharia e a segunda evolução de criaturas após Logística. Engenharia é obrigatória para melhorar o laboratório para N3. Laboratórios existentes mantêm o nível adquirido.

Trabalhadores, carregadores, reprodutores e guerreiros evoluem até N3 com os mesmos custos e pré-requisitos. A evolução preserva a profissão. No laboratório, **Evoluir criatura** abre uma grade de cards com as criaturas livres que atendem aos requisitos de evolução e para as quais há materiais suficientes. O jogador vê o retrato, o nome, a classe, a raridade, os níveis e o custo antes de evoluir. O reprodutor ganha os atributos de combate do novo nível e mantém as regras de reprodução. A coleta e a missão de evoluir um trabalhador continuam exclusivas dos trabalhadores.

O refino consome 15 pedras, 10 águas e 8 pólens por lote. Produz um cristal, ou dois a partir do nível 3. A feira alterna madeira e pedra por dia UTC e paga um cristal e 10 XP. O servidor recusa a operação inteira se faltar espaço. O último dia resgatado, as pesquisas e as metas ficam no estado persistente da colônia.

Os valores são provisórios. A simulação em tests/progression.test.js cobre uma rota até Engenharia com coleta automática, um nascimento, uma fusão e uma evolução, sem depender da feira.

### Transporte de materiais

Cada depósito mantém estoque local por recurso, com limite igual ao bônus de capacidade que fornece ao centro. A descarga local leva 2 s. O estoque acompanha a construção e impede sua remoção até ser esvaziado.

O carregador tem classe própria e inicia o transporte automaticamente. Na raridade comum, um carregador retira até 12 unidades de um material em 3, 2 ou 1 s nos níveis 1, 2 e 3. Um trabalhador comum designado para transporte retira até 6 unidades em 10, 8 ou 6 s. A retirada ocorre no fim do carregamento. A criatura segue diretamente ao centro, descarrega em 1 s e reserva espaço no centro para a carga em trânsito. Com afinidade, os limites sobem para 18 e 9 unidades, respectivamente. Um material cheio não bloqueia os demais. Se o centro encher no caminho, a criatura pode devolver o excedente a um depósito com espaço para buscar outro material. Sem alternativa, conserva a carga.

### Mineração de cristais

Cada colônia possui uma reserva de até cinco cristais compartilhada entre seus trabalhadores. A regeneração começa quando há espaço e repõe uma unidade a cada 12 ciclos, com o mesmo teto de 60 ciclos offline da produção. A extração exige três ciclos de coleta no local (30, 24 ou 18 segundos para trabalhadores comuns nos níveis 1, 2 e 3). Trocar de tarefa cancela a extração incompleta. Cristais já retirados seguem a regra de entrega e descarte das demais cargas. A espera pela regeneração não consome energia.

A carga base é de um cristal, ou até dois com afinidade por cristal, respeitando reserva e espaço disponível. Cada extração envia o trabalhador ao final da fila. Enquanto aguarda a vez, ele busca outro material acessível com espaço. Sem alternativa, recupera energia. A mina perde os cristais ao criar a carga e o saldo disponível só aumenta na entrega ao centro.

## 21. Regras de combate contra o ambiente

A equipe usa de um a três indivíduos distintos da colônia. Todas as profissões podem participar para que uma conta inicial consiga jogar. Guerreiros têm mais dois pontos de ataque. Cada nível adicional dá seis de vida e dois de ataque. A ordem da lista da colônia define a linha de frente. Cada sobrevivente ataca uma vez por rodada, depois o inimigo ataca o primeiro sobrevivente. Dano mínimo de um após armadura. Investida aumenta o dano em rodadas pares, Carapaça reduz o dano recebido e Cura restaura vida até o máximo.

O limite de dez rodadas conta como derrota se o inimigo ainda estiver vivo. A vida vale apenas para aquele encontro, sem afetar o trabalho, o transporte ou a reprodução. A resolução determinística permite testar diferentes equipes sem sorteios. Batalhas por turnos com comandos manuais ficam para avaliação futura.

### Expedições e defesa

O primeiro combate ensina a formar uma equipe. O Pântano tem 108 de vida e a Defesa tem 116, para que a evolução faça diferença mesmo com bônus individuais. O trio inicial com ambos os trabalhadores N2 pode vencer todos os encontros sem bônus individuais ou espécies raras, com a torre N2 na Defesa.

A primeira vitória em cada encontro concede XP e um achado permanente. O Bosque de névoa concede Resina lunar para acessar o Pântano azul. O Sal azul do pântano abre a Serra de vidro, onde se obtém o Prisma solar. A defesa voluntária contra o enxame concede Âmbar real e exige uma torre. A melhor torre dá dois pontos de proteção por nível apenas nessa defesa. Treinos contam para a missão semanal sem repetir a recompensa do encontro.

**Patrulha da semana.** Vença dois encontros distintos no mesmo dia em três dias da semana, consecutivos ou alternados. Resgate 1 selo e 75 XP em Progresso da colônia. Toda segunda-feira à meia-noite de Brasília, o progresso e a recompensa não resgatada expiram.

Os IDs dos encontros vencidos determinam os achados da colônia. Essa escolha mantém o progresso independente do limite do depósito e dispensa itens consumíveis. O estado contém o último relatório, a equipe usada, o comando e os danos por rodada. Não há histórico ilimitado de batalhas.

### Proposta de conflitos entre jogadores, pendente de aprovação

PvP desativado. Visitar uma colônia não dá permissão para combater. A única defesa disponível é contra o ambiente. Antes de habilitar duelos, exigir aprovação expressa destas regras e testes de isolamento.

- Apenas contas autenticadas e online com participação opcional. Convite individual válido por 60 segundos e confirmação de ambos para cada duelo. Recusa, bloqueio, cancelamento ou desconexão antes do início encerram o convite sem penalidade.
- Um convite pendente por conta, até três por hora e um duelo por par por dia UTC. Bloqueio e denúncia devem estar disponíveis antes da abertura.
- O servidor valida as equipes de até três criaturas, congela a composição no início e registra o resultado uma única vez. Depois do início, desconectar não anula o duelo.
- Apenas histórico privado dos participantes. Sem saque, alteração de estoque, XP, ranking, morte ou dano permanente. Isso limita incentivos à criação de contas para transferir vantagens. Conflitos com perdas exigiriam outra avaliação e autorização.

## 22. Amizades e notificações

- O jogador usa o botão **•••** de uma mensagem no chat geral para convidar o autor enquanto estiver online. A remoção de amizade exige confirmação e fica disponível apenas no painel de amigos, inclusive offline. O convite persiste após desconexão e só o destinatário pode aceitá-lo ou recusá-lo. O remetente pode cancelar. Há apenas um convite por dupla para evitar pedidos cruzados.
- Cada conta comporta 100 amigos, 20 convites recebidos e 20 enviados pendentes. Para limitar insistência, o servidor aceita até 10 envios por 10 minutos e exige intervalo de um minuto para o mesmo destinatário.
- Amizade e visita são independentes para preservar a privacidade. A remoção encerra as visitas nos dois sentidos. Novas visitas exigem nova autorização.
- A conta conserva as 30 notificações mais recentes, incluindo vendas de ovos. A leitura alcança apenas a notificação indicada e as anteriores, preservando avisos recebidos durante a ação. O limite do histórico não cancela convites pendentes.

## 23. Ranking, chat geral e moderação

- O troféu dourado à direita do mapa abre o ranking. O painel destaca os três primeiros lugares e a própria colônia quando classificada. O ranking considera as 20 colônias com maior nível e, dentro do nível, maior XP. Empates seguem a ordem de criação e o identificador. A consulta inclui contas offline para que a posição não dependa de manter uma aba aberta. Não há prêmios.
- Para reduzir a retenção de conversas, cada conexão mantém em memória até 30 mensagens ao vivo. A única cópia persistente de texto é a evidência de uma denúncia de mensagem. O servidor verifica autoria e entrega. A lista de motivos é fechada e o limite de cinco denúncias por hora é compartilhado entre sessões.
- Para contas conectadas, o chat geral fica aberto no computador e começa minimizado no celular. O botão Chat no canto inferior esquerdo sinaliza novas mensagens. A seta para baixo recolhe o painel sem descartar o rascunho ou o histórico. Em mapas de até 590 px de largura, aparece entre o terreno e a barra de XP. O fundo tem opacidade ajustável de 20% a 100%, inicialmente 75%. O chat admite 200 caracteres e 10 envios por minuto por conta. A lista privada de bloqueados comporta até 200 jogadores. Bloquear interrompe contato nos dois sentidos e remove o vínculo. Desbloquear não restaura convites, amizades ou visitas.
- Ranking e mercado permanecem públicos para evitar distorções de posição e de preços. A equipe precisa definir retenção de denúncias e procedimentos de análise antes do beta. Uma denúncia isolada não gera sanção automática.

### Administração e auditoria

No computador do servidor, administradores autorizados podem consultar denúncias e movimentações, conceder selos, ovos ou criaturas e suspender, banir ou reativar contas. As ações exigem motivo e confirmação. Suspensão e banimento encerram as sessões de jogo e preservam a colônia. O banco confere os créditos e débitos de selos com o histórico da conta antes de concluir cada transação.

## 24. Direção de arte da F10

[Insetos da colônia](docs/guia-visual.html) é a direção atual. A prancha cartunesca usa contornos marcados, olhos expressivos e volumes arredondados. As sombras em poucos tons substituem as texturas finas do estudo realista. A carga identifica trabalhadores, o ovo identifica reprodutores e o escudo ou as garras identificam guerreiros. Folhácero usa garras serrilhadas e asas verde-escuras em forma de folha. A proposta é oferecer várias aparências por classe e raridade, sem alterar atributos por variação cosmética. Cada aparência será exclusiva de uma classe. Bjorn, carregador raro, usa chifre de cristal, carapaça azul-gelo, detalhes dourados e uma bolsa de carga com dois cristais. O [plano de arte](docs/artes-classes.md) identifica as variantes provisórias.

O estudo anterior Jardim de orvalho apresenta a colônia como um jardim em miniatura. Os estudos vetoriais usam massas de cor e poucos detalhes para preservar a leitura no mapa. A silhueta distingue a espécie, um ícone separado identifica a profissão e uma marca na casca indica a raridade junto do rótulo. O histórico do Git preserva a prancha estática.

O [atlas da colônia](docs/sprites.html) reúne as folhas em client/assets. Quadros PNG de 192 × 192 têm margem transparente. O SVG de terreno usa quadros de 256 × 128. O catálogo client/src/sprites.ts define a ordem, a aparência padrão e as variantes permitidas. Há uma aparência por espécie nesta entrega. A prévia usa um mapa ilustrativo de 10 × 10.

A grade começa em 14 × 14. Os losangos de 64 × 32 têm centro em (0, 16) a partir do vértice superior. A pose parada ocupa 32 × 32 e mantém o mesmo centro da caminhada em (0, 7). Células compartilhadas exibem a quantidade de indivíduos com preferência visual para o selecionado. As visitas mantêm apenas os dados públicos do mapa. O [contrato de arte e áudio](docs/recursos-visuais-e-audio.md) detalha as dimensões, âncoras e animações.
