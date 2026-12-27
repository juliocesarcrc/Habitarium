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
- Visitas autorizadas em modo de leitura entre contas online. Amizades, comércio, ranking e duelos entre jogadores ficam para fases futuras.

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
- Mercado e trocas.
- Chat e amizades.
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
- A arte atual é provisória; será substituída por assets originais.

## 15. Sequência técnica verificada em 26/12/2026
A base 0.1 usa Canvas e ws com colônias em memória. Reproduza com Node 26.15.1, npm install e npm start (instruções no README). Preservar os gráficos provisórios durante a migração para TypeScript. Primeiro validar conexões independentes, depois introduzir contas e PostgreSQL antes de expandir a economia.

## 16. Mundo e economia do protótipo 0.3
A grade fixa tem 14 × 14 células. Coordenadas inteiras começam em zero. A água e as rochas impedem a construção. Cada edifício ocupa uma célula. A colônia inicial mantém o centro em (6, 6).

O custo de melhoria é o custo de construção multiplicado pelo nível atual, até o nível 3. O depósito amplia cada recurso em 100 unidades por nível acima da base de 200. Os demais efeitos de nível ficam para a progressão. Mover é gratuito e remover não reembolsa materiais. A produção offline usa o tempo do servidor, até 10 minutos por ausência. Esses parâmetros são provisórios para testes.

## 17. Sincronização e visitas do protótipo 0.4
Cada conta possui uma colônia e pode abrir várias sessões. Se duas sessões usarem o mesmo número de comando, somente uma ação será aplicada. A outra recebe o estado atual. As revisões da colônia são independentes do número de comando porque a produção também altera o estado.

O dono concede permissão individual para consultar o mapa enquanto estiver conectado. A visita abre uma cópia estática sem controles de edição. A permissão é temporária, não recíproca e revogável por qualquer sessão do dono. Visitas interativas permanecem fora desta fase.

## 18. Criaturas e automação do protótipo 0.5

Cada indivíduo conserva ID, espécie, profissão, nível, energia, posição, tarefa, estado e carga. Os valores de velocidade, capacidade de transporte e energia por espécie estão em server/src/creatures.ts. Ainda não há simulação de combate ou reprodução autônoma.

Os trabalhadores percorrem a grade em quatro direções. A busca em largura calcula distâncias até fontes e células de entrega, evitando água, rochas e construções. A escolha de destino considera a menor rota disponível. Não há colisão entre indivíduos. As fontes são renováveis para permitir testar logística antes do balanceamento econômico.

Cada ciclo de trabalho consome uma unidade de energia. O descanso recupera quatro por ciclo até a capacidade da espécie. A carga só vira saldo ao chegar ao centro ou a um depósito, respeitando o espaço disponível. O excedente permanece com o indivíduo. A coleta manual permanece como bônus separado. A simulação usa o mesmo código online e offline, sem aplicar a antiga renda passiva por número de trabalhadores.

Lotação provisória de quatro indivíduos mais dois por nível de casa. A fusão verifica as vagas antes do pagamento. Remover uma casa exige que todas as criaturas continuem alojadas.

## 19. Reprodução e genética do protótipo 0.6

As predefinições v1 estão em server/src/reproduction.config.ts. O catálogo em server/src/catalog.ts valida as regras. Os valores abaixo descrevem a configuração padrão provisória. Cada ação exige dois indivíduos distintos da mesma colônia e uma vaga. O servidor preserva os pais. Os novos indivíduos começam como trabalhadores de nível 1.

### Reprodução

Ao menos um dos pais precisa ser reprodutor. A incubação custa 10 de água e 10 de pólen e reserva uma vaga por 60 segundos. A remoção de casas respeita essa reserva. A espécie vem de um dos dois pais com chances iguais. Pais da mesma espécie sempre geram essa espécie. O servidor sorteia uma única vez na criação do ovo e mantém o resultado privado até o nascimento. A simulação offline processa os ciclos anteriores ao nascimento antes de incluir o novo trabalhador.

### Fusão

Exige laboratório, 2 cristais e 15 de pólen. A ordem dos pais não altera as chances. A fusão é imediata e concede 25 XP. Apenas os pares abaixo são compatíveis.

| Par | Comum | Incomum | Rara | Lendária |
| --- | --- | --- | --- | --- |
| Lumifox + Musguito | Musguito 64,8% | Brasecub 35% | — | Estelisco 0,2% |
| Aquafin + Musguito | Musguito 91,8% | — | Cristalume 8% | Estelisco 0,2% |
| Aquafin + Brasecub | Aquafin 91% | — | Cristalume 8% | Estelisco 1% |

Cada linha soma 10.000 unidades de probabilidade. A raridade decorre da espécie sorteada. O catálogo v1 ainda não inclui espécie épica.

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
| Cristal | Estoque inicial, feira e refino | Laboratório, fusão e evolução |

O limite por recurso começa em 200. Cada nível de depósito acrescenta 100, ou 150 com Engenharia. O laboratório N1 dá acesso à Logística no nível 2 da colônia. O bônus de uma unidade por viagem se soma a duas por nível adicional do trabalhador. A carga em trânsito permanece igual. Laboratório N2 e colônia N3 liberam Engenharia e a segunda evolução após Logística.

O refino consome 15 pedras, 10 águas e 8 pólens por lote. Produz um cristal, ou dois a partir do nível 3. A feira alterna madeira e pedra por dia UTC e paga um cristal e 10 XP. O servidor recusa a operação inteira se faltar espaço. O último dia resgatado, as pesquisas e as metas ficam no estado persistente da colônia.

Os valores são provisórios. A simulação em tests/progression.test.js cobre uma rota até Engenharia com sete coletas manuais, um nascimento, uma fusão e uma evolução, sem depender da feira.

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
