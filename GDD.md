# HABITARIUM EVOLUTION — Game Design Document (GDD)
**Versão:** 1.0  
**Status:** Planejamento aprovado / protótipo técnico 0.7

## 1. Visão do produto
Habitarium Evolution é um jogo de gerenciamento de colônia fantástica, jogado no navegador em PC e dispositivos móveis. O jogador desenvolve uma comunidade de criaturas, administra recursos, constrói estruturas, reproduz e combina espécies, evolui sua colônia e interage com outros jogadores.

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
### Classes iniciais
- **Trabalhador:** coleta, transporte e apoio à construção.
- **Guerreiro:** defesa, patrulha e combate.
- **Reprodutor:** produção de ovos e reprodução.

### Atributos planejados
- Vida, ataque, defesa, velocidade, eficiência de coleta, capacidade de carga, fertilidade e afinidades genéticas.

Cada criatura possui ID único, espécie, função, nível, experiência e genes herdáveis.

## 6. Recursos
Recursos iniciais planejados:
- Madeira
- Pedra
- Água
- Pólen
- Cristal

Recursos adicionais poderão ser introduzidos por bioma, estação, evento e nível de tecnologia.

## 7. Construções
- Centro da colônia: núcleo e progressão.
- Casa/ninho: capacidade populacional.
- Depósito: capacidade de armazenamento.
- Oficina: produção e melhorias.
- Laboratório: fusão genética.
- Quartel: treinamento e organização de guerreiros.
- Hospital: recuperação.
- Torre: defesa.

Cada edifício terá custo, tempo de construção, nível, capacidade e requisitos.

## 8. Reprodução e fusão genética
O sistema será híbrido:
- **Receitas descobríveis:** pares específicos podem desbloquear espécies conhecidas.
- **Herança genética:** atributos e traços visuais podem vir dos pais.
- **Mutação rara:** pequena probabilidade de variações e espécies raras.
- **Descoberta:** combinações ainda não catalogadas podem ser registradas no bestiário.

As probabilidades definitivas serão balanceadas com testes. O servidor calcula todos os resultados; o cliente nunca decide raridade.

### Raridades propostas para balanceamento
Comum, incomum, rara, épica e lendária. As chances são configuráveis e devem ser exibidas com transparência quando a fusão for iniciada.

## 9. Multiplayer
Obrigatório desde a arquitetura inicial:
- Identidade de jogador e sessão.
- Colônia individual persistida no servidor.
- Presença online e lista de jogadores.
- Sincronização de ações e estado.
- Amizades persistentes, convites e notificações entre contas. Visitas em modo de leitura exigem permissão temporária. Ranking e chat geral disponíveis para contas. Duelos dependem de aprovação.

O servidor será autoritativo para recursos, inventário, construção, reprodução, fusão e combate. Isso reduz trapaças e inconsistências.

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
- Laboratório, fusão híbrida, incubação e bestiário.
- Servidor multiplayer com presença e estado compartilhado.
- Salvamento transacional com PostgreSQL em modo de contas.

Fora do primeiro MVP:
- Combate completo.
- Comércio de outros itens além de ovos.
- Chat privado e grupos de amigos.
- Visita interativa a colônias.
- Sistema completo de missões, biomas e eventos.

## 12. Arquitetura técnica proposta
Protótipo 0.1: Node.js + WebSocket nativo (`ws`) + Canvas 2D para validar o loop e a sincronização.

Arquitetura de produção planejada:
- Cliente: Phaser 3 + TypeScript.
- Servidor: Node.js, salas/mensagens em tempo real (Colyseus ou WebSocket gerenciado).
- Banco: PostgreSQL.
- Cache/coordenação: Redis, se a escala exigir.
- Deploy: servidor HTTPS/WSS com backups e monitoramento.

A escolha Canvas no primeiro protótipo é intencional para entregar rapidamente um ciclo jogável sem bloquear a evolução para Phaser.

## 13. Critérios de aceite do MVP
- Dois navegadores conseguem conectar ao mesmo servidor.
- Jogadores aparecem na lista online.
- Cada jogador possui estado de colônia separado.
- Recursos aumentam com o tempo quando há trabalhadores.
- Construções são validadas pelo servidor.
- Fusão consome recursos e gera criatura no servidor.
- Interface funciona em desktop e celular.

## 14. Riscos e decisões pendentes
- Persistência disponível com DATABASE_URL configurada e migrações aplicadas.
- O modo convidado usa dados em memória; reiniciar o servidor reinicia as colônias.
- As probabilidades atuais são demonstrativas, não balanceamento final.
- Antes de abrir ao público, revisar proteção contra abuso, transporte seguro e gestão de sessões.
- A caminhada, o voo e os efeitos do mapa estão integrados. A validação de desempenho em aparelhos físicos segue pendente.

## 15. Sequência técnica verificada em 26/12/2026
A base 0.1 usa Canvas e ws com colônias em memória. Reproduza com Node 26.15.1, npm install e npm start (instruções no README). Preservar os gráficos provisórios durante a migração para TypeScript. Primeiro validar conexões independentes, depois introduzir contas e PostgreSQL antes de expandir a economia.

## 16. Mundo e economia do protótipo 0.3
A grade fixa tem 14 × 14 células. Coordenadas inteiras começam em zero. A água e as rochas impedem a construção. Cada edifício ocupa uma célula. A colônia inicial mantém o centro em (6, 6).

Na criação da colônia, o servidor usa o identificador aleatório do mapa para sortear a árvore, a flor, o ponto de pedra e a mina de cristais. Cada fonte ocupa uma célula de grama acessível, fora da área inicial e das margens de coleta. A nascente permanece em (5, 9). As posições ficam salvas na colônia e também aparecem nas visitas. A regeneração da mina altera apenas a reserva. Colônias antigas preservam a distribuição anterior.

O custo de melhoria é o custo de construção multiplicado pelo nível atual, até o nível 3. O depósito amplia cada recurso em 100 unidades por nível acima da base de 200. Os demais efeitos de nível ficam para a progressão. Mover é gratuito e remover não reembolsa materiais. A produção offline usa o tempo do servidor, até 10 minutos por ausência. Esses parâmetros são provisórios para testes.

## 17. Sincronização e visitas do protótipo 0.4
Cada conta possui uma colônia e pode abrir várias sessões. Se duas sessões usarem o mesmo número de comando, somente uma ação será aplicada. A outra recebe o estado atual. As revisões da colônia são independentes do número de comando porque a produção também altera o estado.

O dono concede permissão individual para consultar o mapa enquanto estiver conectado. A visita abre uma cópia estática sem controles de edição. A permissão é temporária, não recíproca e revogável por qualquer sessão do dono. Visitas interativas permanecem fora desta fase.

## 18. Criaturas e automação do protótipo 0.5

Cada indivíduo conserva ID, espécie, profissão, nível, energia, posição, tarefa, estado e carga. Os valores de velocidade, capacidade de transporte e energia por espécie estão em server/src/creatures.ts. Ainda não há simulação de combate ou reprodução autônoma.

Os trabalhadores percorrem a grade em quatro direções. A busca em largura calcula distâncias até fontes e células de entrega, evitando água, rochas e construções. A escolha de destino considera a menor rota disponível. Não há colisão entre indivíduos. As fontes são renováveis para permitir testar logística antes do balanceamento econômico.

O servidor recebe apenas a identidade e a célula pretendida no comando `walk`. A fonte determina a tarefa de um trabalhador. Um destino em grama interrompe a tarefa após a entrega de eventual carga. O movimento manual não consome energia de trabalho. A simulação recalcula rotas a cada segundo e salva a posição, o destino e o progresso econômico no estado da colônia. Um obstáculo que interrompe o único caminho cancela o destino manual.

Os passos automáticos são percorridos em um segundo por grupo de células, conforme a velocidade da espécie. Para criaturas comuns, o ciclo de coleta dura 10 s no nível 1, 8 s no nível 2 e 6 s no nível 3. A colônia sincroniza os ciclos por nível, então uma tarefa pode começar com o ciclo já em andamento. A descarga em um depósito secundário leva dois segundos após a chegada. Se a célula também for vizinha ao centro, prevalece o prazo do centro. Ao chegar à grama vizinha ao centro, a criatura descarrega no passo seguinte, um segundo depois, sem esperar o próximo ciclo. O servidor desconta a energia pendente do retorno e preserva eventual custo restante. A criatura pode aguardar na fonte ou no depósito até concluir o trabalho. A animação usa o trajeto confirmado e a [folha de 63 quadros](client/assets/walking.png). As visitas continuam sem exibir criaturas privadas.

Na própria colônia, a carga acompanha o trabalhador. O servidor informa o tempo restante da coleta, mineração ou descarga. A interface atualiza a estimativa entre mensagens e só altera o saldo quando o servidor confirma a entrega. Os ganhos líquidos de estoque aparecem no centro da colônia por 1,35 s. Construções, melhorias, evolução, conclusão do ninho, início de incubação, nascimento e fusão exibem avisos nas células correspondentes. O cliente compara estados confirmados e limita os avisos a 12 por vez. A primeira sincronização, as abas ocultas e o modo de movimento reduzido não geram esses efeitos.

Cada ciclo de trabalho consome uma unidade de energia. O descanso recupera quatro por ciclo até a capacidade da espécie. Só a descarga no centro gera saldo disponível. Para cargas recém-coletadas, o servidor descarta o excedente da entrega e também a carga em trânsito cujo estoque já encheu. Uma nova ordem válida tem prioridade. Ao atingir o limite, o trabalhador ativo passa a buscar o recurso comum acessível de menor saldo. Cristais são a última opção e exigem reserva na mina. Sem alternativa, aguarda espaço e reavalia a coleta. A troca mantém o custo do deslocamento e respeita a pausa manual. A coleta manual permanece como bônus separado. A simulação usa o mesmo código online e offline, sem aplicar a antiga renda passiva por número de trabalhadores.

Lotação provisória de quatro indivíduos mais dois por nível de casa. A fusão verifica as vagas antes do pagamento. Remover uma casa exige que todas as criaturas continuem alojadas.

### Transporte e raridade

Os depósitos guardam materiais até a retirada. O carregador nasce com a tarefa de transporte e leva até 12 unidades em 3, 2 ou 1 s de carregamento por nível. Um trabalhador designado leva até 6 em 10, 8 ou 6 s. Só o centro credita o saldo. Nenhuma das duas classes pode assumir a outra.

Sobre os tempos de coleta, mineração, carregamento e geração de ovos aplicam-se reduções de 0%, 10%, 20%, 30% e 40% conforme a raridade. A simulação admite décimos de segundo. Descarga, regeneração, incubação e combate permanecem independentes.

## 19. Reprodução e genética do protótipo 0.6

As predefinições v1 estão em server/src/config/reproduction.config.ts. O catálogo em server/src/catalog.ts valida as regras. Os valores abaixo descrevem a configuração padrão provisória. Cada ação exige dois indivíduos distintos da mesma colônia e uma vaga. O servidor preserva os pais. Os novos indivíduos começam no nível 1.

### Reprodução

Ao menos um dos pais precisa ser reprodutor. A criação do ovo custa 10 de água e 10 de pólen. O ovo ocupa uma vaga enquanto pertencer à colônia. A incubação exige um comando explícito do dono. A remoção de casas respeita essa reserva. Na v9, dois progenitores comuns geram 83,98% de ovos comuns, 10% de incomuns, 5% de raros, 1% de épicos e 0,02% de lendários. Em cada raridade acima de comum, há uma espécie de cada classe e as quatro têm chances iguais. O arquivo server/src/config/egg-probabilities.config.ts define as chances e o bônus relativo de 10% por nível acima de comum, somado para os dois pais. A parcela comum é o restante. Um ovo comum herda a espécie de um dos pais comuns. Se nenhum pai for comum, cada espécie comum é igualmente provável. O servidor sorteia a espécie uma única vez ao iniciar a geração e divulga a raridade quando o ovo fica pronto. A espécie e os genes não são enviados diretamente antes da eclosão. A simulação offline processa os ciclos anteriores ao nascimento antes de incluir o filhote.

### Geração no ninho e profissão

Na versão 9, o custo e a vaga são reservados ao iniciar a geração. Cada ninho mantém um processo independente. Os tempos base são 60, 54, 48, 42 e 36 segundos de comum a lendária. Usa-se a média dos tempos dos dois pais, com redução de 0%, 15% ou 30% conforme o nível do ninho. Esse cálculo considera ambos os pais sem revelar a espécie do ovo antes da conclusão.

Todos os reprodutores envolvidos permanecem no ninho, indisponíveis para outra geração, fusão, evolução e combate. Ao terminar, recuperam a liberdade de uso e o ovo vai para o estoque. A incubação requer uma incubadora livre selecionada pelo dono, com uma vaga por unidade. Estruturas ocupadas não podem ser movidas, melhoradas ou removidas.

Na v9, cada espécie tem uma classe permanente em `fixedRoles`. Consulte o [plano das 20 combinações](docs/artes-classes.md). O servidor sorteia a espécie conforme a herança ou a receita de fusão. A classe decorre desse resultado. A colônia inicial continua com dois trabalhadores e um reprodutor.

O carregamento corrige as classes antigas e encerra tarefas incompatíveis. A carga já coletada pode ser entregue. Reservas de ninhos seguem até o prazo original. Ovos existentes, inclusive em anúncios e incubadoras, conservam espécie, genes, raridade e prazos e seguem a classe atual da espécie ao eclodir.

### Incubação manual e mercado de ovos

A versão 3 separa criação e incubação. O ovo guardado mantém a raridade sem iniciar o relógio. Ao iniciar a incubação, o servidor fixa o prazo e bloqueia o comércio permanentemente. Comum, incomum, rara, épica e lendária levam 60, 120, 300, 600 e 900 segundos. O Ametilo é um trabalhador épico. Ovos que já tinham prazo continuam incubando. Propostas antigas deixam de valer sem criar anúncios.

Cada primeira vitória concede Selos de Expedição uma vez, inclusive para colônias com vitórias anteriores. Não há geração periódica. A oferta de moeda por colônia é limitada a 14 selos nas quatro primeiras vitórias atuais. As taxas retiram moeda de circulação. O efeito dessa redução sobre o volume de vendas deve ser acompanhado no balanceamento.

O vendedor define o preço em selos inteiros e vê taxa e líquido antes da publicação. A taxa de 10% é arredondada para cima, com líquido mínimo de 1. O servidor confere a prévia e preserva a taxa acordada. O anúncio permanece até venda ou retirada, inclusive offline. A listagem pública mostra raridade, vendedor e preço cheio. O comprador confirma a operação sem entregar outro ovo. Apenas o vendedor vê a dedução no histórico.

O servidor bloqueia as colônias em ordem de ID e valida sessão, comando, propriedade, preço, saldo e vaga. O comprador recebe o ovo guardado com identidade e genes preservados. O vendedor recebe o valor líquido na mesma transação. Os limites iniciais são 10 anúncios por conta, 12 por página e 20 registros de histórico por participante.

### Fusão

O arquivo [fusion.config.ts](server/src/config/fusion.config.ts) define as receitas, o custo, a construção necessária e o XP. A configuração atual exige laboratório, 2 cristais e 15 de pólen. A ordem dos pais não altera as chances. A fusão é imediata e concede 25 XP. Apenas os pares abaixo são compatíveis.

| Par | Comum | Incomum | Rara | Lendária |
| --- | --- | --- | --- | --- |
| Lumifox + Aquafin | Cargol 100% | — | — | — |
| Cargol + Lumifox | Bronzim 100% | — | — | — |
| Lumifox + Musguito | Musguito 64,8% | Brasecub 35% | — | Estelisco 0,2% |
| Aquafin + Musguito | Musguito 91,8% | — | Cristalume 8% | Estelisco 0,2% |
| Aquafin + Brasecub | Aquafin 91% | — | Cristalume 8% | Estelisco 1% |

Cada linha soma 10.000 unidades de probabilidade. A raridade decorre da espécie sorteada. Ametilo não participa das receitas de fusão atuais.

### Herança e histórico

A afinidade e a forma são sorteadas separadamente. Cada gene tem 50% de chance de vir de cada pai. Em seguida, cada gene tem 1% de chance de mudar para outro valor possível daquele gene, com distribuição uniforme entre as alternativas. Isso dá 1,99% de chance de pelo menos uma mutação por descendente. A mutação não troca a espécie ou a raridade. Esses genes ainda não alteram os atributos de trabalho.

O servidor usa randomInt de node:crypto e persiste o resultado junto com o custo e o próximo comando na mesma transação da colônia. O indivíduo guarda os IDs dos pais, método, horários, versão, comando, custo e genes mutados. O bestiário reúne as espécies dos indivíduos nascidos. Não há remoção de indivíduos nesta versão. Criaturas antigas recebem os genes básicos da espécie e mantêm a linhagem desconhecida.

## 20. Progressão da colônia no protótipo 0.7

Cada nível exige 100 XP vezes o nível atual e preserva o excedente. Casa e laboratório concedem juntos 20 XP de construção e 80 XP pelo resgate das metas. Cada meta ou missão pode ser resgatada uma vez por colônia. O ovo conta apenas após a eclosão.

| Recurso | Entrada | Principais usos |
| --- | --- | --- |
| Madeira | Trabalho e coleta manual | Construções, melhorias, pesquisas e feira |
| Pedra | Trabalho e coleta manual | Construções, melhorias, Engenharia, refino e feira |
| Água | Trabalho | Ovos, pesquisas, evolução e refino |
| Pólen | Trabalho e coleta manual | Ovos, fusão, Logística, evolução e refino |
| Cristal | Estoque inicial, mineração, feira e refino | Laboratório, fusão e evolução |

O limite por recurso começa em 200. Cada nível de depósito acrescenta 100, ou 150 com Engenharia. O laboratório N1 dá acesso à Logística no nível 2 da colônia. O bônus de uma unidade por viagem se soma a duas por nível adicional do trabalhador. A carga em trânsito permanece igual. Laboratório N2 e colônia N3 liberam Engenharia e a segunda evolução após Logística.

Trabalhadores, carregadores e reprodutores evoluem até N3 com os mesmos custos e pré-requisitos. A evolução preserva a profissão. O reprodutor ganha os atributos de combate do novo nível e mantém as regras de reprodução. A coleta e a missão de evoluir um trabalhador continuam exclusivas dos trabalhadores.

O refino consome 15 pedras, 10 águas e 8 pólens por lote. Produz um cristal, ou dois a partir do nível 3. A feira alterna madeira e pedra por dia UTC e paga um cristal e 10 XP. O servidor recusa a operação inteira se faltar espaço. O último dia resgatado, as pesquisas e as metas ficam no estado persistente da colônia.

Os valores são provisórios. A simulação em tests/progression.test.js cobre uma rota até Engenharia com dez coletas manuais, um nascimento, uma fusão e uma evolução, sem depender da feira.

### Transporte de materiais

Cada depósito mantém estoque local por recurso, com limite igual ao bônus de capacidade que fornece ao centro. A descarga local leva 2 s. O estoque acompanha a construção e impede sua remoção até ser esvaziado.

O carregador tem classe própria e inicia o transporte automaticamente. Na raridade comum, um carregador retira até 12 unidades de um material em 3, 2 ou 1 s nos níveis 1, 2 e 3. Um trabalhador comum designado para transporte retira até 6 unidades em 10, 8 ou 6 s. A retirada ocorre no fim do carregamento. A criatura segue diretamente ao centro, descarrega em 1 s e conserva o excedente caso falte espaço.

### Mineração de cristais

Cada colônia possui uma reserva de até cinco cristais compartilhada entre seus trabalhadores. A regeneração começa quando há espaço e repõe uma unidade a cada 12 ciclos, com o mesmo teto de 60 ciclos offline da produção. A extração exige três ciclos de coleta no local (30, 24 ou 18 segundos nos níveis 1, 2 e 3). Trocar de tarefa cancela a extração incompleta. Cristais já retirados seguem a regra de entrega e descarte das demais cargas. A espera pela regeneração não consome energia.

O servidor desconta a unidade da mina ao criar a carga e credita o inventário na entrega. O limite de uma unidade por viagem independe de Logística e evolução para manter o cristal escasso. Posição, reserva, regeneração e trabalho parcial persistem junto da colônia.

## 21. Regras de combate contra o ambiente

A equipe usa de um a três indivíduos distintos da colônia. Todas as profissões podem participar para que uma conta inicial consiga jogar. Guerreiros têm mais dois pontos de ataque. Cada nível adicional dá seis de vida e dois de ataque. A ordem da lista da colônia define a linha de frente. Cada sobrevivente ataca uma vez por rodada, depois o inimigo ataca o primeiro sobrevivente. Dano mínimo de um após armadura. Investida aumenta o dano em rodadas pares, Carapaça reduz o dano recebido e Cura restaura vida até o máximo.

O limite de dez rodadas conta como derrota se o inimigo ainda estiver vivo. A vida vale apenas para aquele encontro, sem afetar o trabalho, o transporte ou a reprodução. A resolução determinística permite testar diferentes equipes sem sorteios. Batalhas por turnos com comandos manuais ficam para avaliação futura.

### Expedições e defesa

A primeira vitória em cada encontro concede XP e um achado permanente. O Bosque de névoa concede Resina lunar para acessar o Pântano azul. O Sal azul do pântano abre a Serra de vidro, onde se obtém o Prisma solar. A defesa voluntária contra o enxame concede Âmbar real e exige uma torre. A melhor torre dá dois pontos de proteção por nível apenas nessa defesa. Repetições servem como treino sem recompensas.

Os IDs dos encontros vencidos determinam os achados da colônia. Essa escolha mantém o progresso independente do limite do depósito e dispensa itens consumíveis. O estado contém o último relatório, a equipe usada, o comando e os danos por rodada. Não há histórico ilimitado de batalhas.

### Proposta de conflitos entre jogadores, pendente de aprovação

PvP desativado. Visitar uma colônia não dá permissão para combater. A única defesa disponível é contra o ambiente. Antes de habilitar duelos, exigir aprovação expressa destas regras e testes de isolamento.

- Apenas contas autenticadas e online com participação opcional. Convite individual válido por 60 segundos e confirmação de ambos para cada duelo. Recusa, bloqueio, cancelamento ou desconexão antes do início encerram o convite sem penalidade.
- Um convite pendente por conta, até três por hora e um duelo por par por dia UTC. Bloqueio e denúncia devem estar disponíveis antes da abertura.
- O servidor valida as equipes de até três criaturas, congela a composição no início e registra o resultado uma única vez. Depois do início, desconectar não anula o duelo.
- Apenas histórico privado dos participantes. Sem saque, alteração de estoque, XP, ranking, morte ou dano permanente. Isso limita incentivos à criação de contas para transferir vantagens. Conflitos com perdas exigiriam outra avaliação e autorização.

## 22. Amizades e notificações

- O jogador convida uma conta pela lista online. O convite persiste após desconexão e só o destinatário pode aceitá-lo ou recusá-lo. O remetente pode cancelar. Há apenas um convite por dupla para evitar pedidos cruzados.
- Cada conta comporta 100 amigos, 20 convites recebidos e 20 enviados pendentes. Para limitar insistência, o servidor aceita até 10 envios por 10 minutos e exige intervalo de um minuto para o mesmo destinatário.
- Amizade e visita são independentes para preservar a privacidade. A remoção encerra as visitas nos dois sentidos. Novas visitas exigem nova autorização.
- A conta conserva as 30 notificações mais recentes, incluindo vendas de ovos. A leitura alcança apenas a notificação indicada e as anteriores, preservando avisos recebidos durante a ação. O limite do histórico não cancela convites pendentes.

## 23. Ranking, chat geral e moderação

- O ranking considera as 20 colônias com maior nível e, dentro do nível, maior XP. Empates seguem a ordem de criação e o identificador. A consulta inclui contas offline para que a posição não dependa de manter uma aba aberta. Não há prêmios.
- Para reduzir a retenção de conversas, cada conexão mantém em memória até 30 mensagens ao vivo. A única cópia persistente de texto é a evidência de uma denúncia de mensagem. O servidor verifica autoria e entrega. A lista de motivos é fechada e o limite de cinco denúncias por hora é compartilhado entre sessões.
- O chat admite 200 caracteres e 10 envios por minuto por conta. A lista privada de bloqueados comporta até 200 jogadores. Bloquear interrompe contato nos dois sentidos e remove o vínculo. Desbloquear não restaura convites, amizades ou visitas.
- Ranking e mercado permanecem públicos para evitar distorções de posição e de preços. A equipe precisa definir retenção de denúncias e procedimentos de análise antes do beta. Uma denúncia isolada não gera sanção automática.

## 24. Direção de arte da F10

[Insetos da colônia](docs/guia-visual.html) é a direção atual. A [prancha cartunesca](docs/classes-cartoon.png) usa contornos marcados, olhos expressivos e volumes arredondados. As sombras em poucos tons substituem as texturas finas do [estudo realista](docs/classes.png). A carga identifica trabalhadores, o ovo identifica reprodutores e o escudo identifica guerreiros. A proposta é oferecer várias aparências por classe e raridade, sem criar receitas ou alterar atributos por variação cosmética. Cada aparência será exclusiva de uma classe. A escolha de variantes ainda está pendente.

O estudo anterior [Jardim de orvalho](docs/jardim-de-orvalho.html) apresenta a colônia como um jardim em miniatura. Os estudos vetoriais usam massas de cor e poucos detalhes para preservar a leitura no mapa. A silhueta distingue a espécie, um ícone separado identifica a profissão e uma marca na casca indica a raridade junto do rótulo. Consulte também a [prancha estática](docs/prancha.png).

O [atlas da colônia](docs/sprites.html) reúne as folhas em client/assets. Quadros PNG de 192 × 192 têm margem transparente. O SVG de terreno usa quadros de 256 × 128. O catálogo client/src/sprites.ts define a ordem, a aparência padrão e as variantes permitidas. Há uma aparência por espécie nesta entrega. A prévia usa um mapa ilustrativo de 10 × 10.

O recorte vetorial anterior usa losangos de 64 × 32 e centros de célula em (0, 16) a partir do vértice superior. A grade real permanece em 14 × 14. Os estudos de criatura ocupam uma caixa de 32 × 32, com os pés perto da base. Ancoragem definitiva, limites e estados de animação continuam sujeitos à F09.06. O guia usa SVG para permitir ajustes de escala. A F10.02 poderá exportar imagens rasterizadas conforme a necessidade do Canvas. A F10.03 integrou as folhas ao Canvas e aos painéis. Os terrenos ocupam losangos lógicos de 64 × 32 e os indivíduos usam 32 × 32. Células compartilhadas exibem a quantidade de indivíduos com preferência visual para o selecionado. As visitas mantêm apenas os dados públicos do mapa.
