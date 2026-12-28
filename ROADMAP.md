# Habitarium Evolution — Roadmap de desenvolvimento

**Status:** desenvolvimento local; nenhuma tarefa deve ser considerada concluída sem verificação no repositório.

## 1. Objetivo e escopo
Criar um jogo original inspirado nas mecânicas de Habitarium, para navegador desktop e celular, com mapa em grade isométrica 2D, multiplayer desde a fundação e colônias persistentes. Criaturas fantásticas coletam recursos, constroem, reproduzem-se, evoluem e combatem. A fusão combina receitas predefinidas e herança genética, com baixa probabilidade de espécies raras.

## 2. Instruções permanentes para o Codex
- Leia este arquivo, README, AGENTS.md (se existir), GDD e código antes de editar. Consulte a [documentação do sistema](docs/SISTEMA.md) e atualize as seções afetadas por mudanças de funcionalidade ou configuração.
- Audite o estado real do projeto; o MVP anterior é apenas uma referência, não uma implementação verificada.
- Execute a primeira tarefa pendente cujas dependências estejam satisfeitas. Trabalhe em incrementos pequenos.
- Priorize lógica, persistência, segurança, multiplayer e testes. Não produza nem baixe arte final antes da fase 10.
- Use formas geométricas, cores, textos e sprites temporários. Separe renderização de regras e mantenha identificadores estáveis para substituir assets posteriormente.
- Preserve alterações existentes do usuário. Não apague dados, redefina Git, publique serviços ou execute migrações destrutivas sem autorização.
- Não inclua credenciais no código. Documente variáveis em `.env.example`.
- Após cada tarefa, execute os testes, lint, checagem de tipos e build aplicáveis. Não declare sucesso sem evidência; registre bloqueios e testes não executados.
- Marque `[x]` somente após cumprir os critérios de aceite. Atualize o registro de progresso e README quando necessário. Não avance de fase com falhas críticas abertas.
- Decisões não especificadas são propostas reversíveis: documente justificativa e alternativas. Solicite aprovação para mudanças de escopo ou arquitetura de alto impacto.

## 3. Arquitetura proposta
- Cliente: TypeScript, Phaser 3, HTML/CSS para menus; interface responsiva funcional desde cedo.
- Servidor: Node.js + TypeScript, HTTP e WebSocket autenticado. Avaliar Colyseus somente se trouxer benefício demonstrável.
- Banco: PostgreSQL, migrações versionadas e transações. Redis opcional posteriormente.
- Contratos compartilhados: tipos e esquemas de validação de mensagens.
- Ambiente inicial: Windows, VS Code, Git e versão LTS compatível do Node.js. Escolher versões após auditoria e registrar lockfile. Evitar dependências desnecessárias.

Estrutura sugerida (adaptar ao repositório existente):

```text
client/src/{scenes,entities,systems,ui,network,assets}
server/src/{auth,world,creatures,breeding,economy,multiplayer,database}
server/migrations/
shared/src/{types,schemas,constants,protocol}
docs/{GDD,DATABASE,GENETICS,DECISIONS}.md
tests/
ROADMAP.md
README.md
```

## 4. Fases de execução

### F00 — Auditoria do MVP (P0)
Dependências: nenhuma.
- [x] F00.01 Localizar projeto e inspecionar arquivos, dependências e scripts.
- [x] F00.02 Verificar Git, preservar alterações locais e criar backup seguro antes de mudanças relevantes.
- [x] F00.03 Executar instalação e inicialização documentadas; registrar erros e funcionalidades reais.
- [x] F00.04 Inventariar dívida técnica, riscos e lacunas; decidir o que reaproveitar.
- [x] F00.05 Criar ou atualizar GDD e README com comandos reproduzíveis.

**Aceite:** estado inicial documentado, execução local verificada ou bloqueios registrados. O MVP histórico usava Canvas, Node.js e WebSocket, com estado em memória; confirmar no código.

### F01 — Fundação técnica (P0)
Dependências: F00.
- [x] F01.01 Organizar cliente, servidor e código compartilhado; migrar incrementalmente para TypeScript.
- [x] F01.02 Configurar scripts de desenvolvimento, build, lint, typecheck e testes.
- [x] F01.03 Definir protocolo versionado, esquemas de mensagens, erros e validação de entrada.
- [x] F01.04 Criar conexão cliente-servidor e infraestrutura de sessões multiplayer desde o início.
- [x] F01.05 Configurar ambientes, logs, tratamento de erros e integração contínua básica.

**Aceite:** cliente e servidor iniciam localmente; build e testes básicos passam; dois clientes conseguem estabelecer conexões independentes.

### F02 — Banco, autenticação e persistência (P0)
Dependências: F01.
- [x] F02.01 Configurar PostgreSQL local e migrações reproduzíveis.
- [x] F02.02 Modelar contas, sessões, colônias, inventário e timestamps.
- [x] F02.03 Implementar cadastro, login, logout, expiração e revogação de sessão; hash seguro de senhas e limites de tentativas.
- [x] F02.04 Criar colônia inicial e persistir/carregar estado.
- [x] F02.05 Autorizar ações por usuário e colônia, inclusive no WebSocket.
- [x] F02.06 Testar isolamento, reinício do servidor, transações e recuperação de backup.

**Aceite (v0.2):** dois usuários independentes conseguem entrar; alterações persistem após fechar o navegador e reiniciar o servidor; acesso cruzado indevido é rejeitado.

### F03 — Mundo lógico, construções e economia básica (P1)
Dependências: F02.
- [x] F03.01 Implementar grade, coordenadas, limites, terrenos, ocupação e colisões no servidor.
- [x] F03.02 Implementar inventário, capacidade, custos e recompensas.
- [x] F03.03 Construir, mover, melhorar e remover edifícios com regras configuráveis.
- [x] F03.04 Implementar produção offline baseada em timestamps do servidor, com limites e capacidade.
- [x] F03.05 Usar transações, restrições e identificadores de comandos contra gasto ou recompensa duplicados.
- [x] F03.06 Criar interface funcional com placeholders: grade isométrica, seleção, menus, câmera, zoom e toque básico.

**Aceite (v0.3):** posicionamento inválido e saldo negativo são rejeitados; produção offline respeita limites; comandos repetidos não duplicam efeitos; interface utilizável sem arte final.

### F04 — Sincronização multiplayer robusta (P1)
Dependências: F03; conexão básica já existe desde F01.
- [x] F04.01 Implementar snapshots, atualizações incrementais e revisão do estado.
- [x] F04.02 Tratar reconexão, perda de conexão, mensagens atrasadas e repetidas.
- [x] F04.03 Limitar frequência e tamanho de mensagens; rejeitar comandos inválidos.
- [x] F04.04 Testar ações concorrentes de múltiplas sessões e jogadores.
- [x] F04.05 Implementar visitas somente leitura com permissões explícitas.

**Aceite (v0.4):** clientes convergem ao estado do servidor após reconexão; não há duplicação nem acesso indevido em testes concorrentes.

### F05 — Criaturas e automação (P1)
Dependências: F03–F04.
- [x] F05.01 Definir espécies, indivíduos, atributos, profissões, necessidades e estados.
- [x] F05.02 Implementar seleção e atribuição de tarefas.
- [x] F05.03 Implementar movimentação lógica e busca de caminhos em grade.
- [x] F05.04 Implementar coleta, transporte, depósito e produtividade.
  - [x] Reduzir o ciclo de coleta e mineração conforme o nível do trabalhador e mostrar o tempo por nível.
  - [x] Fixar a classe carregador por espécie, ajustar tempos por raridade e cobrir as quatro classes nas cinco raridades com artes provisórias.
  - [ ] Melhoria futura — substituir as 14 variantes provisórias conforme o [plano de arte](docs/artes-classes.md).
  - [x] Documentar configuração, módulos, fluxos e manutenção em [SISTEMA.md](docs/SISTEMA.md).
  - [x] Reunir os sete arquivos de configuração em [server/src/config/](server/src/config/) e atualizar imports, testes e documentação.
  - [x] Centralizar receitas, custo, construção e XP em [fusion.config.ts](server/src/config/fusion.config.ts), aceitando os pais em qualquer ordem.
  - [x] Mostrar décimos no contador de tarefas apenas abaixo de um segundo.
  - [x] Exibir ícones e quantidades positivas no menu do depósito e no painel de criaturas.
  - [x] Separar estoque local e saldo disponível, transportar ao centro com carregadores e trabalhadores e exibir progresso por nível.
  - [x] Descarregar nos depósitos secundários em dois segundos após a chegada.
  - [x] Mostrar o progresso da coleta e descarregar no centro em um segundo após a chegada.
  - [x] Descartar carga sem espaço, respeitar a nova ordem e trocar de recurso quando o estoque encher.
- [x] F05.05 Implementar limites populacionais, alojamento e comportamento ocioso.
- [x] F05.06 Integrar simulação online/offline sem contabilizar produção duas vezes.

**Aceite (v0.5):** criaturas trabalham autonomamente; obstáculos e limites são respeitados; tarefas e resultados persistem.

### F06 — Reprodução, genética e fusão (P2)
Dependências: F05.
- [x] F06.01 Definir catálogo de espécies, genes, compatibilidades e regras de herança em dados versionados.
- [x] F06.02 Separar criação, armazenamento, incubação manual e eclosão dos ovos.
  - [x] Usar um ninho por geração, reservar vaga, manter os reprodutores no local e calcular a duração pela raridade dos dois pais e pelo desconto do nível do ninho.
  - [x] Sortear a espécie no servidor e revelar a raridade ao concluir a geração. O ovo guardado mantém a vaga e pode permanecer sem prazo, inclusive offline.
  - [x] Selecionar um ovo guardado ao clicar em uma incubadora livre e aplicar na eclosão a classe fixa da espécie, inclusive em ovos anteriores à v6.
  - [x] Iniciar a contagem da incubação apenas por comando do dono. Após o início, bloquear a negociação e impedir que outro comando reinicie a contagem. Preservar os prazos dos ovos antigos.
  - [x] Aplicar os tempos de `egg.incubationSeconds` em [reproduction.config.ts](server/src/config/reproduction.config.ts). Comum leva 1 minuto, incomum 2, rara 5 e lendária 15. A faixa épica de 10 minutos se aplica ao Ametilo desde a v7.
- [x] F06.03 Implementar fusão híbrida: receitas predefinidas mais herança genética e mutações.
- [x] F06.04 Definir probabilidades configuráveis de raridade; validar normalização e combinações impossíveis.
  - [x] Aumentar proporcionalmente as chances superiores pela raridade de ambos os pais e exibir a prévia.
  - [x] Configurar em arquivo próprio as chances de ovos de dois progenitores comuns e integrar a espécie épica.
- [x] F06.05 Executar sorteios exclusivamente no servidor; usar RNG injetável em testes e fonte segura em produção.
- [x] F06.06 Registrar linhagem, custos, resultados e descobertas no bestiário.
- [x] F06.07 Testar atomicidade, repetição de comandos e distribuição estatística com amostra suficiente.

**Aceite (v0.6):** reprodução e fusão persistem, não duplicam criaturas nem permitem escolher resultados pelo cliente. Probabilidades e regras são documentadas. Percentuais finais ficam para balanceamento.

### F07 — Progressão e economia avançada (P2)
Dependências: F06.
- [x] F07.01 Implementar XP, níveis, objetivos e desbloqueios.
- [x] F07.02 Implementar pesquisa, evolução de trabalhadores e reprodutores e melhorias de edifícios.
- [x] F07.03 Definir fontes, sumidouros e limites dos recursos.
  - [x] Distinguir cristais renováveis da mina e Selos de Expedição sem regeneração. A primeira vitória em cada encontro concede selos uma única vez por colônia, inclusive para vitórias anteriores. Bosque concede 2, Pântano 3, Serra 5 e Defesa 4. Treinos não rendem selos.
- [x] F07.04 Implementar missões e eventos configuráveis.
- [x] F07.05 Simular progressão e ajustar custos, taxas e gargalos.

**Aceite (v0.7):** ciclo jogável de coleta, construção, reprodução e evolução; progressão mensurável e sem exploits econômicos conhecidos.

### F08 — Combate e exploração (P3)
Dependências: F07.
- [x] F08.01 Definir atributos, equipes, habilidades e regras de combate.
- [x] F08.02 Resolver batalhas e recompensas no servidor.
- [x] F08.03 Implementar defesa, exploração, biomas, encontros e recursos exclusivos.
- [x] F08.04 Definir limites, permissões e consequências de conflitos entre jogadores antes de habilitar PvP.
- [x] F08.05 Testar repetição de recompensas, balanceamento e integridade do estado.

**Aceite:** batalhas e exploração funcionam com placeholders e resultados persistentes; regras de PvP documentadas e aprovadas antes de ativação.

### F09 — Social, comércio e estabilização funcional (P3)
Dependências: F04, F07, F08.
- [x] F09.01 Implementar amigos, convites, visitas e notificações.
  - [x] Persistir convites, amizades, notificações e leitura. Validar destinatário, versão do vínculo e limites de envio no servidor.
  - [x] Exibir amigos online e offline. Manter visitas temporárias com autorização explícita e encerrar o acesso nos dois sentidos ao remover a amizade.
- [x] F09.02 Implementar o mercado de ovos guardados por Selos de Expedição, em substituição à troca direta entre jogadores.
  - [x] Permitir que o vendedor defina o preço inteiro, publique até 10 anúncios e os retire sem custo. Os anúncios continuam ativos com o vendedor offline. Para incubar um ovo anunciado, o dono precisa retirar o anúncio.
  - [x] Excluir ovos em incubação, trabalhadores, reprodutores e guerreiros. O comprador precisa de saldo e vaga livre e recebe o ovo guardado, com identidade e genética preservadas.
  - [x] Mostrar ao comprador apenas o preço cheio. Antes de publicar, mostrar ao vendedor a taxa e o valor líquido. Fixar a taxa no anúncio e descontá-la somente na venda. O padrão de `eggMarket.feePercent` é 10%, com dedução arredondada para cima e líquido mínimo de 1 selo.
  - [x] Transferir o ovo, debitar o comprador, creditar o líquido ao vendedor, retirar o anúncio e registrar a operação na mesma transação. Exibir 12 anúncios por página e manter as últimas 20 negociações de cada conta.
- [x] F09.03 Implementar ranking, chat, bloqueio, denúncia e controles de abuso.
  - [x] Consultar as 20 primeiras colônias por nível e XP, incluindo contas offline.
  - [x] Entregar mensagens de chat ao vivo a sessões válidas, com limites por conta e bloqueios persistentes.
  - [x] Registrar denúncias de jogadores e mensagens com validação de autoria e entrega, sem punição automática.
- [ ] F09.04 Executar testes ponta a ponta, carga, segurança, recuperação e compatibilidade mobile.
  - [x] Antecipar configuração opcional de rede local e verificar HTTP e WebSocket pelo IP da interface no servidor.
  - [ ] Medir desempenho e verificar navegação por toque em dispositivo móvel físico.
  - [ ] Confirmar acesso a partir de outro dispositivo físico da mesma sub-rede.
- [ ] F09.05 Corrigir falhas críticas e balancear economia, genética e combate.
  - [ ] Avaliar se a retirada de selos pelas taxas reduz demais o volume de compras, especialmente nos anúncios de baixo valor e após as quatro primeiras vitórias.
- [ ] F09.06 Consolidar contratos de assets, dimensões, pontos de ancoragem e estados de animação.
  - [ ] Revisar as licenças dos demais assets, medir carregamento, memória e desempenho e avaliar a transição da música por escuta.

**Aceite do mercado** — Se duas contas tentarem comprar o mesmo ovo, apenas uma compra pode ser concluída. Uma falha de gravação deve preservar o anúncio, o ovo e os saldos originais. Após reconectar, cada participante deve ver o resultado correto e o comprador deve poder iniciar a incubação manualmente.

**Aceite (v0.8):** jogo funcional completo com gráficos temporários; nenhuma falha crítica conhecida; fluxos centrais cobertos por testes. A pedido do usuário, a F10 foi antecipada. O aceite da v0.8 continua pendente e será retomado pela F09.04.

### F10 — Arte final, áudio e polimento (reaberta)
Fase reaberta a pedido do usuário para revisar a interface na F10.05. As verificações restantes seguem na F09.04 e na F09.06. As dimensões e âncoras usadas nos estudos são referências provisórias até a consolidação na F09.06.
- [x] F10.01 Definir direção artística e guia visual original.
  - [x] Estudo anterior [Jardim de orvalho](docs/jardim-de-orvalho.html) com [prévia em PNG](docs/prancha.png), paleta, luz, cena isométrica, seis espécies e cinco categorias de ovo.
  - [x] Revisar a direção com as duas referências do usuário e criar [seis conceitos de insetos por classe](docs/classes.png).
  - [x] Adaptar os seis personagens ao [estilo cartunesco](docs/classes-cartoon.png) com silhuetas e equipamentos preservados.
- [x] F10.02 Produzir terrenos, edifícios, criaturas, spritesheets e ícones.
  - [x] Fixar uma classe por espécie na criação, eclosão, fusão e restauração de colônias existentes.
  - [x] Preparar sprites individuais e catálogo de aparências exclusivas por classe, com suporte a variantes por raridade.
- [x] F10.03 Substituir placeholders sem alterar regras do jogo.
- [x] F10.04 Implementar animações, efeitos, áudio e música original ou licenciada.
  - [x] Arrastar criaturas no mapa, escolher destino ou fonte e validar as ordens no servidor.
  - [x] Gerar relevo por colônia, desenhar lago e serra contínuos e permitir coleta na grama junto às bordas.
  - [x] Sortear árvore, flor, pedras e mina na criação de cada colônia e conservar as coordenadas.
  - [x] Separar o movimento de um segundo da produção de dez segundos e animar os percursos das seis espécies.
  - [x] Usar os novos guerreiros bípedes e manter a arte anterior dos trabalhadores e reprodutores nos retratos e nas animações.
  - [x] Mostrar carga transportada, ganhos de estoque e efeitos locais para edifícios, evolução, reprodução e fusão.
  - [x] Sinalizar eventos confirmados com sons de interface e oferecer volumes independentes para efeitos e música.
  - [x] Manter apenas Astounding Habitarium no painel de som, com volume, reprodução e pausa.
  - [x] Integrar Astounding Habitarium, fornecida pelo usuário, e verificar a reprodução e a repetição.
  - [x] Registrar a distribuição livre de Astounding Habitarium conforme informação do usuário.
  - [x] Substituir definitivamente a gravação de 48 s do Sound por Astounding Habitarium.
- [ ] F10.05 Refinar interface, acessibilidade, tutorial, câmera e desempenho mobile.
  - [ ] Refazer a interface para reduzir o excesso de informações na tela. Aguardar as orientações do usuário.
  - [x] Guiar construção da casa e do laboratório, resgate de metas e pesquisa de Logística conforme o progresso real.
  - [x] Permitir seleção de célula e construção pelo teclado com foco visível, indicação de terreno e cancelamento.
  - [x] Abrir o menu contextual de construções por clique direito, toque prolongado e Shift + F10.
  - [x] Oferecer menu contextual de criaturas com informações, tarefas, destino, evolução, reprodução e equipe.
  - [x] Revisar foco e navegação nos painéis que se atualizam durante a partida. Preservar a identidade do controle e o retorno do menu da criatura.
  - [x] Medir o custo de atualização da interface em 390 × 844 px com uma colônia simulada.
  - [x] Antecipar zoom com roda e pinça, arraste e seleção direta das criaturas da colônia, inclusive em células compartilhadas.
- [x] F10.06 Registrar a autorização informada para a trilha e transferir as verificações restantes dos assets para a F09.06.

**Aceite (v0.9):** apresentação final integrada sem regressões funcionais.

### F11 — Beta e lançamento (P4)
Dependências: F10.
- [ ] F11.01 Preparar ambiente de homologação, HTTPS, domínio, segredos e monitoramento.
- [ ] F11.02 Validar backups, restauração, migrações e rollback.
- [ ] F11.03 Preparar privacidade, termos, suporte e moderação.
- [ ] F11.04 Realizar beta fechado, coletar métricas e corrigir problemas.
- [ ] F11.05 Executar regressão final e aprovar publicação explicitamente com o usuário.

**Aceite (v1.0):** lançamento aprovado, operação monitorada e recuperação testada.

## 5. Invariantes técnicas
- Servidor é a fonte de verdade; cliente envia intenções, não resultados.
- Toda ação valida identidade, propriedade, pré-requisitos, saldo, limites e permissões.
- Operações econômicas, reprodução, fusão e comércio devem ser atômicas e resistentes a replay.
- Não confiar no relógio do cliente; produção offline usa tempo do servidor e processamento idempotente.
- Não misturar regras de simulação com Phaser ou sprites; lógica deve ser testável sem renderização.
- Dados de balanceamento separados do código sempre que viável.
- Testar casos positivos, negativos, concorrência, reconexão e persistência.
- Evitar uso de propriedade intelectual ou assets copiados do jogo original.

## 6. Entidades previstas
User, Session, Colony, Tile, Building, Inventory, ResourceLedger, ProductionState, Species, Creature, GeneDefinition, Task, BreedingRecord, FusionRecord, Discovery, Research, Battle, Friendship, Trade, Notification. Definir esquema concreto conforme cada fase; não criar todas as tabelas antecipadamente sem necessidade.

## 7. Primeira sprint
Executar F00 e F01; iniciar F02 apenas quando a base estiver verificada. O primeiro marco funcional é v0.2: conta, login, colônia salva e isolamento entre jogadores. Não iniciar arte, combate ou mercado nesta sprint.

## 8. Registro de progresso (manter atualizado)

- Fase atual: F10 — revisão da interface
- Próxima tarefa: F10.05
- Ordem de execução: F09.04, F09.05 e F09.06 antes da F11.

### Histórico de execução

#### 26/12/2026 — F00.01–05
- F00.01 Inspeção de todos os fontes e manifestos. Node 26.15.1, npm 11.21.3, ws 8.23.4, scripts start/dev. Sem lint, testes, tipos ou build na origem.
- F00.02 Git 9387d07, apenas AGENTS.MD e ROADMAP.md sem rastreamento. Backup dos fontes, documentos e manifestos em %TEMP%/habitarium-43814d40-9e8b-40e5-b953-d28e70fa2005.zip. Adicionado .gitignore sem remover dependências rastreadas.
- F00.03 npm install --ignore-scripts --no-audit OK. npm start falhou com EADDRINUSE em 3000. Em 31981, HTTP 200 e join com 120 de madeira confirmados fora da restrição de loopback.
- F00.04 Manter Canvas e ws para evitar reescrita. Corrigir identidade escolhida pelo cliente, nomes em HTML e entradas sem esquema. Persistência ausente, coleta ilimitada e fusão experimental.
- F00.05 README e GDD atualizados com execução e limites. Próximo passo F01.
#### 26/12/2026 — F01.01–05
- F01.01 Regras e servidor em server/src, rede em client/src e contratos em shared/src. TypeScript estrito nos módulos novos. Renderização Canvas em JS mantida para migração gradual.
- F01.02 package.json, lockfile, tsconfig e tests. Node 24 na CI, 26.15.1 local. Biome e node:test. Corrigidos quatro erros de lint e uma anotação ausente após a primeira execução.
- F01.03 Zod valida comandos v1 estritos. Erros com código, limite de 2 KiB e 20 mensagens/s. Testes rejeitam campos extras, construções inválidas e coordenadas fora da grade.
- F01.04 ID e token separados gerados no servidor. Retomada por aba por 30 min após desconexão. Presença via textContent. Testes com duas conexões de mesmo nome, isolamento e retomada, além de regras de produção, construção e fusão.
- F01.05 .env.example, logs de inicialização e erros, arquivos públicos explícitos, loopback e CI em .github/workflows/check.yml. npm run lint, npm run typecheck, npm test (build e 3/3) passaram. Loopback exigiu execução fora da sandbox (EACCES). CI remota e navegador real não executados. Sem contas ainda. Próxima tarefa F02.01.

#### 26/12/2026 — F02.01–02
- F02.01 compose.yaml, .env.example, README, pg, script migrate e server/src/migrate.ts. PostgreSQL 17.12 portátil em loopback no Windows porque Docker e PostgreSQL não estavam disponíveis no PATH. Migração transacional aplicada duas vezes com resultados 1 e 0. Instância temporária encerrada. Compose não executado.
- F02.02 server/migrations/001_accounts.sql e tests/database.test.js. Uma colônia por conta inicialmente, estado extensível em JSONB e saldos separados para restringir quantidades, sessões com digest e expiração. npm run lint e npm run typecheck passaram. npm test com TEST_DATABASE_URL passou 4/4 incluindo build, saldo negativo, chaves estrangeiras, unicidade e validade da sessão.
- F02.03 é a próxima tarefa. O servidor do jogo ainda usa sessões anônimas em memória. A migração não habilita login nem salvamento. Recuperação de backup e reinício com dados de jogador aguardam F02.06.

#### 26/12/2026 — F02.03–05
- F02.03 accounts.ts, accountSockets.ts, protocolo, formulário e rede. Senhas de 12–128 caracteres com scrypt v1 (N=131072, r=8, p=1), sal aleatório e limite de dois cálculos simultâneos. Janela local de 60 s com 6 tentativas por nome e 30 por IP. Token de 32 bytes em sessionStorage por aba, apenas SHA-256 no banco, expiração em 12 h e revogação por logout. Modo local sem DATABASE_URL mantém convidados isolados.
- F02.04 Cadastro cria colônia e saldos atomicamente. Ações carregam e bloqueiam linhas de sessão e colônia antes de salvar estado, inventário e revisão na transação. Produção limitada provisoriamente a um ciclo por consulta após 10 s. Acúmulo offline fica em F03.
- F02.05 WebSocket em modo persistente só resolve a colônia pela sessão válida. tests/accounts.test.js verifica duas contas, ID extra rejeitado, senha incorreta, limitação, retomada após reinício, logout e expiração. PostgreSQL 17 portátil, build e npm test 5/5, lint e typecheck passaram. Próximo passo F02.06. Interface em navegador ainda não verificada.

#### 26/12/2026 — F02.06 • marco local v0.2
- tests/accounts.test.js reinicia o servidor, confere saldo e construções e injeta falha no inventário após a gravação da colônia. O erro account_operation_error é esperado nessa simulação. Confirmado rollback sem gasto nem edifício parcial.
- Backup lógico de contas, colônias e inventário em JSON na memória, sob leitura consistente. Restauração em esquema novo migrado, login, estado recuperado e token anterior rejeitado. Sessões deliberadamente excluídas. Ainda não há rotina operacional de backup em disco ou recuperação física.
- PostgreSQL 17 portátil e npm test com TEST_DATABASE_URL passaram 5/5 com build. Edge headless verificou cadastro, coleta, recarga com XP salvo e logout. A verificação de visibilidade do Playwright falhou por incompatibilidade com o Edge instalado. Repetido com eventos DOM e dimensões reais dos elementos. Sem teste manual de toque, Compose ou CI remota.
- README e GDD atualizados. F03.01 é a próxima tarefa. Não houve mudança de arte.

#### 27/12/2026 — Configuração local solicitada antes de F03.01
- Configurado DATABASE_URL no .env ignorado pelo Git. Conexão confirmada no PostgreSQL 19 local, banco Habitarium, esquema public inicialmente vazio. Aplicada 001_accounts.sql sem alterar o modelo. Confirmadas accounts, sessions, colonies, inventory e schema_migrations. Segunda execução aplicou zero migrações.
- Build, lint e typecheck passaram. Suíte 5/5 no PostgreSQL 17 temporário, sem dados de teste no banco do jogo. A conta administrativa local deve ser substituída por um papel de aplicação com permissões restritas antes de publicar. Próxima tarefa mantida em F03.01.

#### 27/12/2026 — F03.01
- server/src/world.ts, protocolo, snapshots e Canvas. Grade fixa 14×14 com grama, lago e rochas. Edificações antigas mantêm o terreno utilizável enquanto ocupam a célula. Sem alteração de banco. tests/world.test.js cobre as 196 células e isolamento. Lint, tipos, build e 7/7 testes passaram em PostgreSQL temporário.

#### 27/12/2026 — F03.02
- economy.ts centraliza custos, débito integral e crédito parcial até 200 unidades por recurso mais 100 por nível de depósito. Estoque legado excedente é preservado. Canvas exibe uso e capacidade. Lint, tipos, build e 8/8 testes passaram, incluindo falta de saldo e inventário cheio.

#### 27/12/2026 — F03.03
- game.ts, economy.ts e protocolo aceitam mover, melhorar e remover por coordenada. Centro protegido. Valores provisórios de melhoria iguais ao custo base vezes nível atual até nível 3. Mover é gratuito, remoção sem reembolso e bloqueada quando perde estoque. Lint, tipos, build e 9/9 testes passaram. Controles previstos para F03.06.

#### 27/12/2026 — F03.04
- game.ts, accounts.ts e server.ts calculam ciclos completos de 10 s pelo relógio do servidor com teto provisório de 60 ciclos. O cursor avança inclusive quando o inventário enche, preservando só a fração pendente. Testes de relógio regressivo, capacidade e repetição. Lint, tipos, build e 10/10 testes passaram.

#### 27/12/2026 — F03.05
- Protocolo, rede, game.ts e accounts.ts usam commandId sequencial por colônia. O servidor valida sob bloqueio e persiste o próximo número junto aos gastos e recompensas. Colônias antigas iniciam em 1. Comando repetido ou adiantado recebe STALE e estado atual. Lint, tipos, build e 10/10 testes passaram, incluindo replay por outro socket e após reinício.

#### 27/12/2026 — F03.06
- client/index.html, style.css e game.js mostram terrenos, seleção, custos e controles de edifício. Câmera com rolagem e zoom de 100 a 400%. README e GDD atualizados. Edge headless com toque simulado em 390×844 confirmou cadastro, coleta, recarga, zoom 200%, construção, melhoria, movimento até (7,8), remoção e logout. Sem teste em aparelho físico.
- Lint, tipos, build, git diff --check e 10/10 testes passaram. Duas conexões enviaram simultaneamente a mesma coleta, gerando somente um crédito. Teste SQL simulou 31 segundos offline e confirmou três ciclos sem crédito duplicado na retomada. Erro account_operation_error esperado na simulação de rollback. PostgreSQL temporário isolado. Sem migração adicional. Próximo passo F04.01.

#### 27/12/2026 — F04.01
- accounts.ts expõe a revisão bigint do PostgreSQL como texto. accountSockets.ts envia um estado completo ao entrar e diferenças por campo às contas que negociam incremental. Cada conexão revalida sua própria sessão antes de receber mudanças. shared/src/sync.ts e rede do navegador recompõem o estado. Convidados e clientes antigos mantêm estados completos. Lint, tipos, build e 11/11 testes passaram, incluindo segundo socket e revisão acima do limite de precisão de Number.

#### 27/12/2026 — F04.02
- network.ts solicita estado completo em lacunas, descarta versões antigas e repete conexões com atraso crescente. server.ts testa conexões inativas por ping/pong a cada 15 s. Teste de reinício em modo incremental, lint, tipos, build e 11/11 testes passaram. Edge headless 390×844 retomou a sessão após fechamento forçado do WebSocket com XP preservado e edição de construção funcional.

#### 27/12/2026 — F04.03
- transport.ts compartilha teto de 2 KiB, janela deslizante de 20 mensagens por segundo e limite de fila de saída de 512 KiB. Testes de binário, excesso de tamanho (1009), frequência (1008) e janelas independentes. Lint, tipos, build e 12/12 testes passaram. socket_error esperado ao exceder o tamanho.

#### 27/12/2026 — F04.04
- tests/accounts.test.js faz compras simultâneas no mesmo terreno por dois logins independentes da mesma conta e uma segunda conta. Apenas um débito por colônia, segunda tentativa STALE, saldos, edifícios, XP e número do próximo comando conferidos após sincronização. Lint, tipos, build e 12/12 testes passaram em PostgreSQL temporário.

#### 27/12/2026 — F04.05
- Marco local v0.4. accountSockets.ts, accounts.ts, protocolo e navegador implementam visitas estáticas por autorização individual enquanto ambos estão online. Permissão em memória vinculada à conexão concedente, removida na saída ou revogação. Consulta SQL somente leitura com sessões válidas, sem saldo ou criaturas. Sem migração. README e GDD atualizados.
- Lint, tipos, build, git diff --check e 12/12 testes passaram. Testados acesso negado, permissão, campos públicos, tentativa de ação cruzada, revogação por outra sessão e logout. Edge headless com duas contas e tela móvel simulada confirmou recuperação de atualização incompatível, reconexão, edição de edifício, visita e fechamento após revogar. Banco temporário isolado. Sem dispositivo físico, CI remota ou teste de carga. Próxima tarefa F05.01.

#### 27/12/2026 — F05.01
- creatures.ts define velocidade, carga, energia, profissão, tarefa e estado. game.ts cria indivíduos e accounts.ts completa registros antigos na transação da colônia, preservando IDs e níveis. Lint, tipos, build e 13/13 testes passaram no banco temporário. Sem alteração de esquema.

#### 27/12/2026 — F05.02
- Protocolo assign, validação de profissão e posse em game.ts e seleção no painel. Trabalhadores recebem um recurso ou pausa. Tipos, build e 7/7 testes de criaturas e mundo passaram. Lint apontou simplificação de acesso opcional a aplicar no próximo incremento.

#### 27/12/2026 — F05.03
- navigation.ts calcula rotas mínimas por busca em largura reversa, com quatro vizinhos, velocidade individual, destinos múltiplos e bloqueio por terreno e edifícios. Canvas passa a usar posições do servidor. Corrigido aviso do lint de F05.02. Lint, tipos, build e 8/8 testes de mundo e criaturas passaram. A aplicação das rotas ao ciclo econômico segue em F05.04.

#### 27/12/2026 — F05.04
- work.ts substitui a renda automática por rotas até fontes renováveis e entrega em célula adjacente ao centro ou depósito. Fonte ocupada em colônia antiga fica bloqueada até mover a construção. Carga parcial permanece no indivíduo. Canvas marca as fontes. Ajustadas expectativas de produção por viagem, com teste de obstrução e retomada. Lint, tipos, build e 17/17 testes passaram com PostgreSQL isolado.

#### 27/12/2026 — F05.05
- Centro com quatro vagas, casas com duas por nível. Fusão e remoção de moradia validam lotação antes do débito. Trabalho gasta energia e o descanso recupera quatro por ciclo. Pausas preservam a carga. Primeiro teste offline esperava 200 pedras sem descanso. Com 12 viagens completas em 62 ciclos o saldo correto é 186. Ajustada a expectativa e verificados 12/12 testes de mundo e criaturas, lint, tipos e build.

#### 27/12/2026 — F05.06
- Marco local v0.5. O mesmo settle processa trabalho online e offline por até 60 ciclos. Contas atualizam indivíduos, saldos e cursor na mesma transação. Convidados retomam pelo relógio do servidor. Mantidos IDs antigos e corrigido posicionamento inicial sobre construções. README e GDD atualizados. Não foi necessária migração SQL.
- tests/accounts.test.js confirma tarefa, carga em trânsito, reinício e duas retomadas simultâneas com uma única entrega. Ajustado o teste para distinguir aviso de tarefa da resposta de estado. tests/creatures.test.js confirmou equivalência de 60 ciclos em lote e separados e benefício de depósito próximo. Build, lint, tipos, git diff --check e 21/21 testes passaram no PostgreSQL temporário. Edge headless 390×844 confirmou seleção, água entregue após 41 s simulados, recarga, reconexão, construção e visitas. Sem dispositivo físico, carga ou CI remota. Próxima tarefa F06.01.

#### 27/12/2026 — F06.01
- catalog.ts v1 concentra espécies, dois genes, compatibilidade por par ordenado e pesos inteiros. creatures.ts preenche genes de indivíduos antigos sem apagar tarefas ou cargas. Dados de fusão ainda aguardam integração em F06.03. Lint, tipos, build e 10/10 testes de criaturas e genética passaram.

#### 27/12/2026 — F06.02
- breeding.ts, protocolo breed e game.ts criam um ovo por comando com dois indivíduos distintos, ao menos um reprodutor e vaga reservada. Custo provisório 10 água e 10 pólen. Incubação de 60 s pelo relógio do servidor. Simulação separada por nascimento, resultado oculto no snapshot. Lint, tipos, build e 11/11 testes de genética e criaturas passaram.

#### 27/12/2026 — F06.03
- game.ts e breeding.ts substituem a fusão experimental por três receitas simétricas. Afinidade e forma são herdadas separadamente com mutação para outro alelo. Pares sem receita são rejeitados sem débito. Lint, tipos, build e 12/12 testes de criaturas e genética passaram.

#### 27/12/2026 — F06.04
- Validação de receitas e pesos inteiros em catalog.ts no início do servidor. Interface exibe custos, duração, probabilidades por espécie e mutação por gene antes de confirmar. Pesos provisórios em 10.000. Lint sem erros, tipos, build e 13/13 testes focados passaram. Sugestão de formatação do lint a aplicar.

#### 27/12/2026 — F06.05
- Sorteio de espécie, progenitor e mutação usa node:crypto.randomInt por padrão, com função injetável em act para testes. Comandos estritos recusam valores de sorteio, espécie, genes, raridade e horário. Lint, tipos, build e 14/14 testes focados passaram.

#### 27/12/2026 — F06.06
- Ovos guardam versão, custo, ID do comando e pais. No nascimento e na fusão, origem, resultado, genes e mutações ficam no indivíduo persistido. O bestiário deriva descobertas únicas dos indivíduos nascidos. Não foram inventados pais para criaturas antigas. Lint, tipos, build e 15/15 testes focados passaram.

#### 27/12/2026 — F06.07
- Marco local v0.6. tests/accounts.test.js força rollback em reprodução e fusão, concorrência entre logins, rejeição de pais alheios e replay após reinício. Duas retomadas simultâneas geraram apenas um nascimento. tests/genetics.test.js cobre os 10.000 bilhetes por receita e mais 100.000 sorteios por par, com tolerância de sete desvios padrão. Corrigida a divisão de ciclos quando a eclosão ocorre entre duas atualizações. Lote e retomada parcial deram o mesmo estado.
- Build, lint, tipos, git diff --check e 29/29 testes passaram. Os erros de operação e socket foram provocados pelos testes de rollback e limite de mensagem. Edge headless em 390×844 confirmou chances, fusão, persistência do ovo após recarregar, eclosão acelerada apenas no esquema temporário, bestiário e visitas. Sem aparelho físico, CI remota ou teste de carga. GDD §19 e README atualizados. Nenhuma migração SQL necessária. Próxima tarefa F07.01.

#### 27/12/2026 — Correção do mapa solicitada antes da F07
- Reprodução no Edge com snapshot antigo sem ovos, genes e posições. O acesso à lista de ovos interrompia o painel antes do desenho. Convertido o fluxo em client/src/game.js e client/index.html para desenhar o mapa primeiro e ocultar apenas painéis incompatíveis. Build passou. No mesmo cenário de 1440×900, canvas de 954×646, a opacidade na célula inicial mudou de 0 para 255 e o aviso de versão apareceu. A leitura de contagens do banco local indicou formato legado, sem alterar dados. Não foi possível confirmar qual processo atendia a aba do usuário.

#### 27/12/2026 — Configuração de reprodução solicitada antes da F07
- server/src/config/reproduction.config.ts centraliza porcentagens, tempo em segundos, custos, requisitos, XP, profissão, posição, vagas, genes e receitas. O servidor transforma percentuais em pesos inteiros e envia as mesmas regras ao painel. Preservados os valores padrão. README e GDD atualizados.
- Lint, tipos, build e 30/30 testes passaram com PostgreSQL temporário. Cobertura de conversão, parâmetros inválidos e atualização de uma colônia no formato 0.4. Edge headless exibiu o mapa com pixels opacos em 390×844 e 1440×900 após carregar dados antigos. Também passaram tarefa, reconexão, zoom, construção, probabilidades, fusão, ovo e bestiário. Sem alteração manual no banco do jogador. Próxima tarefa mantida em F07.01.

#### 27/12/2026 — F07.01
- progression.config.ts e progression.ts centralizam XP, níveis, metas e desbloqueios. Protocolos e estado persistente registram resgates únicos. O painel mostra progresso e recompensas. Build, lint, tipos e 6/6 testes de mundo e progressão passaram na lógica. Interface será validada no teste integrado.

#### 27/12/2026 — F07.02
- Logística aumenta a carga nas próximas coletas e libera evolução individual até N3. Engenharia exige laboratório N2 e amplia o depósito, inclusive na validação da remoção. Custos e requisitos ficam em progression.config.ts. Build, tipos e 7/7 testes focados passaram. Lint apontou quatro sugestões de interpolação no painel.

#### 27/12/2026 — F07.03
- Madeira, pedra e pólen vêm da coleta e do trabalho. Água depende de trabalhadores. Refino transforma 15 pedras, 10 águas e 8 pólens em 1 cristal (2 no N3), mesmo sem laboratório para permitir reconstrução. Sem XP, débito parcial ou perda por estoque cheio. Capacidade inicial de 200 por recurso. Lint limpo após ajustes de interpolação, tipos, build e 8/8 testes focados passaram.

#### 27/12/2026 — F07.04
- Missões por eclosão, fusão e evolução usam a linhagem ou o nível registrado. A feira alterna ofertas por dia UTC. Dia expirado, repetição e recuo do relógio não geram nova recompensa. Lint, tipos, build e 9/9 testes focados passaram. Validação do ciclo de missões prevista na F07.05.

#### 27/12/2026 — F07.05
- Marco local v0.7. Simulação sem saldo artificial alcança Engenharia com sete coletas manuais, um ovo eclodido, uma fusão e uma evolução. A rota alternativa com casa N2 deixava apenas 12 madeiras após a coleta inicial. Logística passou de 20 para 10 madeiras e restam 2. README e GDD §20 atualizados. Estado em JSONB, sem migração SQL.
- Lint, tipos, build, git diff --check e 36/36 testes passaram com PostgreSQL isolado. Duas sessões disputaram os mesmos comandos de resgate, pesquisa e evolução. Uma venceu por comando e a reconexão confirmou saldos e progresso. Erros de socket e operação esperados nos testes de limites e rollback.
- Edge headless em 390×844 confirmou mapa, tarefa, reconexão, construção, melhoria, metas, pesquisa, evolução, fusão, eclosão acelerada em esquema temporário, refino e visitas. Sem teste de carga, aparelho físico ou CI remota. Servidor anterior em 3000 preservado por haver conexão ativa. O cliente avisa quando a versão antiga não envia progressão. Próxima tarefa F08.01.

#### 27/12/2026 — F08.01
- GDD §21, combat.config.ts e combat.ts definem atributos, três habilidades e equipes de até três indivíduos próprios. Ordem estável pela lista da colônia. Lint, tipos, build e teste de composição passaram.

#### 27/12/2026 — F08.02
- A ação battle recebe apenas encontro e IDs da equipe. O servidor calcula rodadas e grava o último relatório e vitórias em JSONB. Treino após vitória não repete XP. Lint, tipos, build e 2/2 testes focados passaram.

#### 27/12/2026 — F08.03
- Três biomas e defesa voluntária contra enxame. A melhor torre dá 2 de proteção por nível. Achados exclusivos permanentes são derivados das vitórias e liberam caminhos sem ampliar o inventário de consumíveis. Interface provisória com equipe e relatório por rodada. Lint, tipos, build e 3/3 testes focados passaram.

#### 27/12/2026 — F08.04
- GDD §21 documenta proposta de consentimento, limites e consequências. PvP permanece desativado e sem aprovação. Contrato recusa alvos de jogador e resultados enviados pelo cliente. Lint, tipos, build e 4/4 testes focados passaram.

#### 27/12/2026 — F08.05
- tests/combat.test.js simulou os níveis 1–3. A equipe inicial venceu o bosque em quatro rodadas. Com os dois trabalhadores e a torre no nível 2, venceu os quatro encontros sem espécies raras. tests/accounts.test.js confirmou que duas sessões disputando uma vitória geram um único prêmio. Nova sessão recuperou o relatório e o achado. Replay antigo recusado e novo treino sem XP.
- Lint, tipos, build, git diff --check e 41/41 testes passaram em PostgreSQL temporário. Erros simulados de operação e socket esperados. Edge headless em 390×844 confirmou mapa, evolução, reprodução, refino, vitória, recarga, treino, derrota e visitas sem estouro horizontal. Sem aparelho físico, carga ou CI remota. README e GDD §21 atualizados. Sem migração SQL ou arte final. PvP bloqueado até aprovação. Próxima tarefa F09.01.

#### 27/12/2026 — Correção de inicialização antes da F09
- A instância antiga ocupava 127.0.0.1:3000 e entregava o cliente recompilado com regras antigas em memória. Confirmados processo, porta e modo de contas antes de substituir apenas essa instância. HTTP 200, cabeçalho de funcionalidades, WebSocket em modo de contas e reconexão local confirmados.
- Mensagem de porta ocupada e aviso de compatibilidade explicam como encerrar a versão antiga. Lint, tipos, build, reprodução do conflito e git diff --check passaram. Edge com banco isolado confirmou o aviso oculto e painéis de progressão e exploração ativos. Sem acesso à conta pessoal ou nova execução da suíte completa nesta correção. F09.01 continua pendente.

#### 27/12/2026 — Mina de cristais solicitada antes da F09
- [x] Fonte C, tarefa Cristais e reserva por colônia com parâmetros em server/src/config/mining.config.ts. Capacidade de cinco, extração de uma unidade em três ciclos e reposição de uma em doze ciclos. Servidor controla carga, espera e entrega. Mapas anteriores recebem uma posição livre sem mover edifícios. README e GDD §20 atualizados.
- [x] Mina gravada na colônia de Newalle em (9, 9) com 5/5. Transação preservou os outros campos de jogo. Confirmados acesso dos seis trabalhadores e caminho de entrega. Servidor local atualizado, HTTP 200 e modo de contas ativo.
- Lint, tipos, build e 43/43 testes passaram com PostgreSQL temporário, incluindo concorrência pela última unidade, entrega após troca de tarefa, retomada e limite offline. No Edge em 390×844 com conta isolada, a reserva caiu para 4 e o inventário passou de 8 para 9 após avançar apenas o relógio de produção do teste e recarregar. Sem alterar as tarefas da conta real. F09.01 continua pendente.

#### 27/12/2026 — Raridade dos ovos solicitada antes da F09.01
- [x] A regra v2 usa a espécie sorteada na criação. O painel mostra raridade e previsão de eclosão. Ovos anteriores mantêm o prazo. Tempos crescentes em reproduction.config.ts, com faixa épica reservada. Lint, tipos, build e 10/10 testes de genética passaram.

#### 27/12/2026 — Troca direta de ovos (versão anterior, substituída pelo mercado)
- [x] Antecipada parte da F09.02. Proposta a outra conta online, escolha de raridade desejada, aceite, recusa e cancelamento. Somente ovos antes da eclosão. Prazos, identidade e linhagem são preservados. Limites de uma oferta enviada, cinco recebidas e histórico das últimas vinte trocas. A transação bloqueia as duas colônias em ordem e registra a troca em JSONB. Sem migração SQL.
- Lint, tipos, build, git diff --check e 45/45 testes passaram após substituir a expectativa de um tempo único pela tabela de tempos no teste de contas. Cobertura de recusa de indivíduos de todas as profissões, expiração, raridade incorreta, repetição, reconexão, rollback forçado na segunda gravação e nascimento na colônia de destino. Os erros de operação e socket nos testes são intencionais.
- Edge em 390×844 e 1280×844 confirmou proposta persistente, aceite, histórico e eclosão acelerada em banco temporário. Servidor local reiniciado, HTTP 200 e WebSocket em modo de contas. README e GDD §19 atualizados. Mercado geral continua pendente e a próxima tarefa segue F09.01.

#### 27/12/2026 — Incubação manual e mercado de ovos por solicitação do usuário
- [x] Ovos novos ficam guardados até o dono iniciar a incubação. Ovos antigos preservam a data de nascimento. Propostas da versão anterior são desativadas sem converter consentimento em anúncio. O histórico anterior permanece. Ovos anunciados exigem retirada antes de incubar. Ovos em incubação e criaturas não entram no mercado.
- [x] F09.02 antecipada para o escopo autorizado de ovos. O mercado substitui a troca direta. O vendedor escolhe o preço, vê a dedução e o líquido antes de publicar. A taxa de 10% configurável em eggMarket é arredondada para cima, fixada no anúncio e cobrada na venda. Apenas o preço total aparece ao comprador. Saldo, anúncio, ovo e histórico são atualizados atomicamente em JSONB. Há paginação, limite de anúncios e histórico das últimas 20 operações. Selos vêm de primeiras vitórias, inclusive antigas, e de vendas. Sem regeneração. Avaliar a redução da circulação pelas taxas na F09.05.
- Lint, tipos, build, git diff --check e 46/46 testes passaram. Cobertura de ovo guardado por um dia, recusa de incubação duplicada, anúncio durante incubação, saldo, vagas, taxa adulterada, reversão forçada, duas compras simultâneas, repetição, sessão restaurada e nascimento após compra. Edge com contas separadas em 390×844 e 1280×844 confirmou prévia, compra, histórico, incubação manual e eclosão acelerada no esquema temporário. Servidor local reiniciado, HTTP 200 e WebSocket em modo de contas. README e GDD §19 atualizados. Próxima tarefa mantida em F09.01.

#### 27/12/2026 — Consolidação do roadmap
- Regras atuais registradas em F06.02, F07.03 e F09.02. A avaliação da circulação dos selos permanece em F09.05. Revisão documental baseada nas configurações e nos testes registrados acima. A próxima tarefa continua sendo F09.01.

#### 27/12/2026 — Seleção e evolução de reprodutores
- [x] A seleção da criatura foi separada da atribuição de tarefas. O reprodutor pode evoluir até N3 com os requisitos e custos existentes. A interface desabilita a tarefa e o servidor continua rejeitando atribuições de coleta para reprodutores. Mantidas profissão, reprodução e missão específica dos trabalhadores.
- Lint, tipos, build e 47/47 testes passaram. Edge em 390×844 com PostgreSQL temporário confirmou seleção do Aquafin, evolução até N2, retorno à tarefa de madeira do trabalhador e persistência após recarregar. README e GDD atualizados. Servidor local reiniciado e verificado em 127.0.0.1:3000. Próxima tarefa mantida em F09.01.

#### 27/12/2026 — Ninhos, incubadoras e profissão ao nascer
- [x] Ajuste solicitado na F06.02 antes da F09.01. A versão 4 de reproduction.config.ts define custos, tempos de geração por raridade, descontos de 0%, 15% e 30% e sorteio de profissão na eclosão (70% trabalhador, 20% reprodutor, 10% guerreiro). Ovos anteriores preservam profissão e prazos já definidos.
- [x] Cada ninho reserva uma vaga e mantém os reprodutores envolvidos no local até concluir. A incubadora oferece seleção de um ovo guardado por vez. Servidor bloqueia uso duplicado de reprodutores, alterações de edifícios ocupados e negociação durante incubação. Geração e incubação persistem em JSONB, sem migração SQL.
- Lint, tipos, build, git diff --check e 49/49 testes passaram com PostgreSQL temporário. Foram verificados dois ninhos simultâneos, tempo de geração, exclusividade das estruturas, reserva de vagas, retomada, compra e incubação de ovo, além de 10.000 bilhetes do sorteio de profissão. Edge em 390×844 confirmou construção, melhoria para N2, prazo de 51 s, reconexão, seleção da incubadora e nascimento de um reprodutor com prazos acelerados apenas na conta de teste. README e GDD atualizados. Servidor local reiniciado com HTTP 200 e modo de contas ativo. F09.01 continua pendente.

#### 27/12/2026 — F09.01 Amizades, convites, visitas e notificações

- O servidor grava as mudanças nas duas contas na mesma transação, com bloqueio por ordem de identificador. O campo social usa o JSONB existente e inicia vazio nas contas antigas, sem migração de tabelas. O histórico privado de envios fica fora das respostas.
- O painel permite convidar jogadores online, aceitar, recusar, cancelar e remover amigos. Os limites são 100 amigos, 20 pendências por direção, 10 envios por 10 minutos e um minuto entre convites ao mesmo jogador. A conta guarda os 30 avisos mais recentes, incluindo vendas de ovos. README e GDD atualizados.
- Lint, tipos, build e 51/51 testes passaram com PostgreSQL isolado. Corrigidas duas atribuições em expressões apontadas pelo lint. Os testes de contas e de regras sociais cobrem reversão da transação, comandos adulterados, convites cruzados, leitura concorrente e revogação de visitas em várias sessões.
- Edge em 390×844 e 1280×844 com duas contas temporárias confirmou convite após recarga, aceite, visita autorizada, leitura persistente e encerramento da visita ao remover a amizade. Servidor local reiniciado com HTTP 200, painel disponível e WebSocket em modo de contas. Testes de carga e em dispositivo físico ficam para F09.04. Próxima tarefa F09.03.

#### 27/12/2026 — F09.03 Ranking, chat, bloqueios e denúncias

- O ranking usa nível e XP atual, com desempate por criação e identificador. O chat geral mantém 30 mensagens por conexão e limita cada conta a 10 envios por minuto. As mensagens usam texto simples e têm até 200 caracteres. Contratos e validações atualizados em shared, servidor e cliente.
- Bloquear encerra visitas e vínculos nos dois sentidos e impede novos convites e mensagens entre as contas. A lista privada fica no JSONB da colônia. O ranking e o mercado permanecem públicos. Desbloquear não restaura permissões.
- A migração 002 adiciona player_reports. O servidor confirma a autoria e a entrega da mensagem antes de persistir a evidência. Aceita até cinco denúncias por conta por hora entre todas as abas. Revisão manual, sem punição automática. Política de retenção e operação de moderação pendentes para F11.03. README e GDD §23 atualizados.
- A primeira checagem de tipos apontou acesso ao campo de vínculo em comandos de bloqueio. Corrigido com verificação explícita. Lint, tipos, build e 53/53 testes passaram em PostgreSQL isolado, incluindo limites entre sessões, recusa de evidência inventada, persistência de bloqueios e isolamento de visitas e chat.
- Edge em 390×844 e 1280×844 confirmou ranking, texto literal, denúncia, bloqueio, recarga e desbloqueio sem rolagem horizontal da página. Migração local aplicada uma vez e repetida sem alterações. Servidor local reiniciado, HTTP 200 e WebSocket em modo de contas. F09.04 é a próxima tarefa, incluindo carga, recuperação, segurança e compatibilidade em dispositivos físicos.

#### 27/12/2026 — F10.01 Direção de arte antecipada

- O usuário solicitou avançar para F10 e voltar à F09.04 depois. A exceção altera a sequência de execução. F09.04, F09.05, F09.06 e aceite da v0.8 seguem pendentes.
- Criados docs/guia-visual.html e docs/prancha.png. O estudo original usa SVG local, sem dependências externas, e explora escala, silhuetas, materiais e raridade com símbolos distintos. README e GDD §24 atualizados. A versão jogável continua com gráficos provisórios.
- Edge em 390 e 1280 px verificou 25 células, seis espécies, cinco ovos, referências SVG, controles de escala e tons de cinza e ausência de rolagem horizontal. Inspeção da prancha levou ao reposicionamento das flores e à variação da grama. Verificações repetidas com sucesso. Lint, tipos, build e 53/53 testes passaram com PostgreSQL isolado. Sem teste em aparelho físico. Próxima tarefa F10.02.

#### 27/12/2026 — Revisão da F10.01 e início da F10.02

- A pedido do usuário, o [guia](docs/guia-visual.html) passou a explorar insetos de fantasia com materiais realistas. Duas propostas por classe em docs/classes.png, geradas a partir das referências fornecidas. Estudo vetorial anterior arquivado. As variantes serão cosméticas para preservar a genética. Faltam os sprites e a integração ao mapa.
- Regra v5 em reproduction.config.ts, catálogo, eclosão, fusão e aviso na incubadora. Novos Musguitos são trabalhadores. Preservados indivíduos e ovos de versões anteriores, inclusive anúncios. Sem migração. A frequência global de guerreiros e reprodutores diminui quando há Musguitos entre os descendentes.
- Lint, tipos, build e 54/54 testes passaram em PostgreSQL temporário. Edge em 390 e 1280 px confirmou a prancha, três classes, link do arquivo e largura da página. Servidor local antigo preservado por conexão ativa. Reiniciar para aplicar a v5. F10.02 continua em andamento.

#### 27/12/2026 — Classe única por espécie na F10.02

- Por solicitação do usuário, a v6 substitui o sorteio de profissão e a exceção da v5. Em fixedRoles, Lumifox e Musguito trabalham, Aquafin e Cristalume reproduzem, Brasecub e Estelisco são guerreiros. A escolha mantém a equipe inicial e permite obter guerreiros pela fusão de Lumifox com Musguito. Mantidas as probabilidades das espécies.
- A restauração transacional corrige indivíduos e remove profissões antigas dos ovos, inclusive no ninho. Preserva identidade, nível, genes, carga e prazos. Tarefas incompatíveis terminam e o ninho ocupado permanece reservado. O cliente mostra as classes nas probabilidades e no bestiário. README e GDD atualizados.
- PostgreSQL isolado com 55/55 testes, incluindo classes das seis espécies, eclosão legada, persistência, entrega e bloqueio no ninho. Após ajuste de estilo, lint, tipos, build e 16/16 testes de genética passaram. Servidor local reiniciado e verificado por HTTP e WebSocket. Banco Habitarium confirmado com cinco trabalhadores e dois reprodutores após corrigir um Aquafin. Sem teste visual do painel neste incremento. A F10.02 continua com sprites e variantes pendentes.

#### 27/12/2026 — Estudo cartunesco da F10.01

- A pedido do usuário, o guia adota docs/classes-cartoon.png. As seis figuras mantêm as ferramentas, os ovos e os escudos. Contornos mais fortes e cores vivas simplificam a leitura. A versão anterior continua disponível para comparação.
- Edge em 390 e 1280 px confirmou o carregamento das duas imagens de 1536 × 1024, o link de comparação e a largura da página. Apenas arte e documentação mudaram. Sem nova execução da suíte, lint, tipos ou build. Sprites individuais e integração ao mapa seguem pendentes.

#### 27/12/2026 — Referência de arte da F10.01 em PDF

- [Prompt mestre](docs/Habitarium-Evolution-Prompt-Mestre.pdf) com a prancha cartunesca aprovada, instruções por classe, raridades e exemplo Ferrumbrasa. O modelo cartunesco foi escolhido pelo usuário.
- Edge confirmou a imagem com 1536 px de largura e espaço livre antes dos rodapés após ajuste da diagramação. Verificadas quatro páginas A4, imagem incorporada e mapeamento Unicode no PDF. Sem mudanças no jogo ou execução da suíte. F10.02 segue em andamento.

#### 27/12/2026 — F10.02 Sprites e catálogo

- [Atlas da colônia](docs/sprites.html) e [prévia](docs/previa-colonia.png). Quatro folhas PNG criadas com base na prancha aprovada, seis PNGs individuais e um SVG de terrenos. São 40 quadros estáticos, incluindo sete edifícios, cinco fontes, cinco raridades de ovos, casca, doze ícones, seis criaturas e quatro terrenos. Um desenho por edifício, com nível indicado separadamente na integração.
- client/src/sprites.ts separa as variantes por espécie, classe e raridade. Musguito lenhador, Lumifox mineiro, Aquafin de seda, Cristalume lunar, Estelisco vespa e Brasecub formiga. As ferramentas ilustram as aparências e não restringem tarefas. A primeira versão tem uma aparência por espécie.
- A leitura direta de pixels de arquivos locais foi bloqueada pelo navegador. Usados PNGs em memória para medir as margens e exportar os quadros. Edge em 390 e 1280 px confirmou carregamento, fundo e escala sem estouro horizontal. Ajustado posicionamento na cena ilustrativa. Após correções no lint, passaram lint, tipos, build e 57/57 testes em PostgreSQL isolado. Próxima tarefa F10.03.

#### 27/12/2026 — F10.03 Integração dos sprites

- [Captura do mapa inicial](docs/mapa-inicial.png). O cliente desenha terrenos, fontes, edifícios e criaturas com as novas folhas. Contador em células compartilhadas, prioridade para o indivíduo selecionado e número nas melhorias. Painéis de recursos, construção, criaturas, bestiário, ovos e mercado usam os mesmos quadros. Sem mudança de regras ou de dados persistentes.
- O servidor libera apenas as rotas explícitas dos módulos e das cinco folhas, com tipos MIME verificados. As imagens carregam independentemente. Na falha de uma folha, o mapa conserva o desenho de reserva daquela categoria.
- Lint, tipos, build, git diff --check e 57/57 testes passaram em PostgreSQL temporário. Edge em 390 e 1280 px confirmou 196 terrenos, seis objetos da colônia inicial, três criaturas, ícones, seleção e zoom. Teste com duas contas confirmou visita sem criaturas privadas, revogação e reconexão. Com todas as imagens bloqueadas, a lista e o mapa permaneceram visíveis. Sem teste físico nem validação visual de todas as raridades no mercado.
- Servidor local reiniciado. HTTP 200 nos módulos e folhas, WebSocket em modo de contas. A próxima tarefa é F10.04. Animações, efeitos e áudio seguem pendentes.

#### 27/12/2026 — Câmera e seleção direta solicitadas antes da F10.04

- Parte da F10.05 antecipada. client/src/camera.ts mantém a escala de 100% a 400% dos botões e acrescenta roda do mouse, pinça e arraste. A câmera usa coordenadas lógicas e amplia a resolução de desenho até 3×. A rota pública do módulo foi incluída na lista explícita.
- O modo Selecionar sincroniza o mapa com a lista, tarefas e evolução. Cliques repetidos alternam os indivíduos da célula. Guerreiros podem ser selecionados sem ganhar tarefas ou evolução. Construção e movimento continuam separados. README atualizado.
- Após corrigir avisos de nulidade, lint, tipos, build, git diff --check e 59/59 testes passaram com PostgreSQL isolado. Edge em 390 e 1280 px confirmou pinça simulada a 200%, roda ancorada no cursor, seleção de Aquafin e Musguito, bloqueio de tarefas, arraste sem gasto, construção e ajuste a 100%. Alternância em pilha coberta por teste unitário. Sem teste em aparelho físico.
- Servidor local atualizado com HTTP 200 em camera.js e WebSocket em modo de contas. F10.04 continua como próxima tarefa.

#### 27/12/2026 — F10.04 em andamento, arraste e animação das criaturas

- O arraste no modo Selecionar envia a intenção walk. O servidor valida posse, profissão, ocupação do ninho e caminho por grama. Destino manual pausa coleta, fonte atribui tarefa e carga pendente tem prioridade. Arraste do fundo, pinça e cliques em pilhas continuam disponíveis. README e GDD atualizados.
- O movimento agora avança a cada segundo. A primeira simulação encurtou o custo de transporte. Corrigido com contabilização separada das etapas de trabalho em ciclos de dez segundos. Mantidos teto offline, recuperação da mina e benefício do depósito próximo. Posição, destino e progresso são persistidos no JSONB. Atualizações incrementais a cada segundo para o cliente atual. Clientes antigos sem sincronização incremental mantêm a frequência anterior de snapshots completos após um teste detectar mensagens fora da sequência esperada.
- [18 quadros de movimento](client/assets/walking.png) em seis linhas. O Canvas reaproveita uma camada do terreno e interpola cada segmento confirmado, com orientação, caminhada ou voo. Sem interpolação em movimento reduzido. Faltam efeitos e áudio.
- Lint, tipos, build e 63/63 testes passaram com PostgreSQL temporário. Edge em 390 e 1280 px com toque simulado e mouse confirmou arraste com zoom, animação, destino após recarga, coleta atribuída na mina e recusa de edifício. Servidor local reiniciado. HTTP 200 para os módulos e imagens, WebSocket em modo de contas. Sem teste em dispositivo físico ou de carga das consultas mais frequentes.

#### 27/12/2026 — F10.04, revisão das artes por classe

- Por solicitação do usuário, somente Estelisco e Brasecub mantêm os novos retratos e passos bípedes. Musguito, Lumifox, Aquafin e Cristalume recuperaram os retratos e os 12 quadros de movimento anteriores.
- A caminhada usa 32 px nos guerreiros e 40 px nas folhas originais para compensar as margens. Guia, galeria e prévia atualizados. Sem alteração da simulação ou dos dados.
- Inspeção visual dos 18 quadros e teste de correspondência entre skins e fases. Lint, typecheck, build e 63 testes passaram. Galeria em 390 e 1280 px e arraste com animação das espécies iniciais validados no Edge. Demais efeitos e áudio continuam pendentes.

#### 27/12/2026 — F10.04, efeitos da colônia

- O Canvas reutiliza os ícones e o ciclo de animação da caminhada. Os ganhos refletem o saldo líquido confirmado, inclusive quando o estoque só aceita parte da coleta. Carga visível durante o transporte. Avisos locais para construções, níveis, ovos, nascimentos e fusões. Sem alteração de regras, protocolo ou banco.
- Lint, tipos, build e 66 testes passaram com PostgreSQL isolado. Edge em 390 e 1280 px confirmou ganhos de 12 madeiras, 6 pedras e 3 pólens, expiração, movimento reduzido e recarga sem repetição. Módulos atualizados confirmados na porta 3000. Sem teste em aparelho físico.
- A trilha instrumental de 48 s foi gerada pelo Sound, mas a sessão não ofereceu transferência segura do arquivo para o projeto mesmo após recuperação. A trilha não foi ouvida nem integrada. Retomar a partir da gravação existente. Efeitos sonoros e controles também seguem pendentes na F10.04.

#### 27/12/2026 — F10.04, controles de som

- O painel Som da colônia permite ativar efeitos e ajustar dois volumes, salvos no navegador. Por padrão, o som fica desligado. Sinais curtos de interface via Web Audio diferenciam recursos, edifícios, criaturas, ovos e nível da colônia. Cada atualização confirmada dispara no máximo um aviso, inclusive com movimento reduzido.
- Reprodução opcional em loop de arquivo escolhido no dispositivo, sem upload. Pausa ao ocultar a aba ou desconectar. A transferência segura da gravação anterior continua indisponível nesta sessão. A integração da trilha original segue aberta.
- A pedido do usuário, validação limitada ao incremento. Lint dos dois módulos alterados, build TypeScript e três testes de efeitos passaram. Edge a 390 px em modo convidado confirmou ativação, sinal de coleta, volumes, reprodução de WAV silencioso com repetição habilitada, pausa e preferências após recarga. Sem avaliação auditiva ou suíte completa.

#### 27/12/2026 — Acesso pela rede local solicitado durante a F10.04

- O servidor escutava apenas em loopback e a validação do WebSocket rejeitava o IPv4 da rede. LAN_IP opcional ativa o filtro de interface e sub-rede para HTTP e WebSocket. Mantida a validação de origem e porta. Configuração local aplicada e servidor reiniciado com autorização. Sem mudança nas regras de firewall ou no PostgreSQL.
- Lint do servidor e build passaram. Na máquina do servidor, HTTP 200 e WebSocket em modo de contas pelo loopback e pelo IPv4 da rede. Origem externa recusada com 401. Firewall do perfil ativo já possui permissão TCP para a porta 3000. Teste em segundo aparelho pendente. A F10.04 continua em andamento.

#### 27/12/2026 — F10.05, tutorial e construção por teclado

- A transferência segura da trilha da F10.04 continua indisponível. Avanço independente na F10.05, sem encerrar a F10.04.
- O guia recolhível usa as metas, os custos e o estado da pesquisa recebidos do servidor. Mostra materiais em falta e permite resgatar XP e estudar Logística pelos comandos existentes. Colônias com as três etapas concluídas abrem o guia recolhido. Sem progresso paralelo ou bônus adicional.
- Setas movem a seleção da grade. Enter envia a construção e Esc cancela a ferramenta. O modo guiado retorna à seleção após a confirmação do edifício. Foco visível e indicação da célula para leitores de tela.
- Verificação restrita ao incremento, conforme solicitado. Lint de game.js e build passaram. Edge em 390 px, com convidado temporário, confirmou cancelamento, construção da casa e do laboratório por teclado, resgates, pesquisa e recarga com 3 de 3 e guia recolhido. Sem suíte completa ou teste físico.

#### 28/12/2026 — F10.04, relevo procedural e coleta nas bordas

- A pedido do usuário, o novo relevo vale também para colônias de desenvolvimento existentes. O servidor usa o ID da colônia para variar forma e tamanho em setores opostos, mantendo livres o centro, as fontes e os caminhos iniciais. Contas e progresso foram preservados. A visita usa o mesmo terreno.
- O Canvas reúne as células vizinhas em um lago e uma serra. Ao arrastar um trabalhador, os ícones indicam a grama disponível nas quatro direções junto ao recurso. A ordem manual fixa o ponto e a atribuição automática busca o local acessível mais próximo, incluindo as fontes originais. Construções podem ocupar a margem. Água e pedra continuam bloqueadas.
- Build, lint, typecheck e 69/69 testes passaram com PostgreSQL em esquema isolado, incluindo reinício, visitas e entregas. Verificação adicional em 1.000 mapas sem bordas inacessíveis na geração. Prévia do relevo conferida no Edge e HTTP 200 após reinício local. Arraste no navegador e toque em aparelho físico não foram verificados neste incremento. A trilha da F10.04 continua pendente.

#### 28/12/2026 — F10.05, menu das construções

- O menu apresenta nível, informações, atalhos específicos, custo e materiais em falta. Inclui movimento e confirmação de demolição sem reembolso. O servidor informa impedimentos de remoção por vagas ou estoque e revalida os comandos. Mudanças de nível, remoção ou desconexão fecham o menu.
- Build, lint, typecheck e 69/69 testes passaram com PostgreSQL isolado. No Edge com estado de teste e eventos simulados, larguras úteis de 492 e 1.256 px, foram verificados menu dos sete tipos, zoom, teclado, gesto longo, cancelamento por arraste, escolha do ninho, comandos de melhoria, movimento e demolição e fechamento após remoção no estado recebido. Sem teste em aparelho físico.

#### 28/12/2026 — F10.05, menu das criaturas

- O toque prolongado preserva a identidade do indivíduo em movimento. O menu permite alternar criaturas na mesma célula, abrir o ninho e consultar atividade, energia, carga, atributos e requisitos. As ações reutilizam os comandos validados pelo servidor. A escolha do par e da equipe não inicia reprodução nem combate.
- Build, lint, typecheck e 70/70 testes passaram com PostgreSQL isolado. O teste de câmera cobre movimento durante o toque longo e cancelamento por arraste. Edge com estado e eventos simulados em 492 e 1.256 px confirmou controles de trabalhador e reprodutor, tarefa, caminhada, pareamento, equipe, teclado, alternância, ninho, fechamento após remoção e regressão do menu de construções. Sem teste em celular físico.

#### 28/12/2026 — Fontes fixas após o sorteio inicial

- O servidor sorteia os quatro pontos em grama acessível e salva as coordenadas no estado da colônia. A nascente e as fontes de colônias anteriores permanecem nos locais originais. Rotas, reservas de construção e visitas usam os pontos salvos. Visitantes recebem as coordenadas sem a reserva da mina.
- Build, lint, typecheck e 72/72 testes passaram com PostgreSQL isolado. A suíte cobre variação e estabilidade em 100 colônias, entrega dos quatro recursos, mapas antigos, reinício, reconexão e visitas. Sem verificação visual neste incremento.

#### 28/12/2026 — F05.04, troca de coleta com estoque cheio

- A pedido do usuário, o servidor descarta a carga que não cabe. Entregas parciais creditam somente o espaço disponível. Ordens válidas têm prioridade sobre a seleção automática. A escolha considera caminho de ida e entrega, prioriza o menor saldo comum e usa a mina com reserva como última opção. Sem alternativa, o trabalhador aguarda. A pausa manual permanece válida.
- Build, lint, typecheck e 76/76 testes passaram com PostgreSQL isolado. Cobertura de ordem manual, arraste, entrega parcial, dois trabalhadores, bônus, pausa, fonte bloqueada, mina esgotada, retomada e equivalência online e offline. Sem teste visual neste incremento.

#### 28/12/2026 — F06.04, ovos de dois progenitores comuns

- A regra v7 usa [egg-probabilities.config.ts](server/src/config/egg-probabilities.config.ts) e reserva o saldo de 83,98% para a herança comum. Brasecub recebe 10%, Cristalume 5%, Ametilo 1% e Estelisco 0,02%. A espécie continua determinando a raridade. Ametilo é um trabalhador épico com aparência provisória derivada do Lumifox. As receitas de fusão e os ovos em andamento permanecem inalterados.
- Build, lint, typecheck e 79/79 testes passaram com PostgreSQL isolado. Verificadas as 10.000 posições para três pares, validação de percentuais e eclosão épica em 600 s. Edge com colônia simulada em 492 e 1.256 px confirmou a prévia dos percentuais, o tempo épico, o Ametilo na lista e a regra de pares mistos. Sem teste em aparelho físico.

#### 28/12/2026 — F06.04, bônus proporcional dos progenitores

- A v8 estende a tabela a todos os pares. O bônus padrão soma 10% relativos por nível de cada pai acima de comum. A distribuição usa um milhão de posições e conserva 0,022% para lendário no primeiro nível. Um resultado comum prioriza os pais comuns ou sorteia uniformemente entre as espécies comuns se ambos forem de raridade superior. A exigência de um reprodutor continua válida.
- Build, lint, typecheck e 80/80 testes passaram com PostgreSQL isolado. Conferidos os limites de cada faixa nas 25 combinações de raridades, a simetria e a validação de configurações. Edge em 492 e 1.256 px confirmou a prévia simulada para pais comuns e para Aquafin com Ametilo. Sem teste em dispositivo físico.

#### 28/12/2026 — F05.04, progresso da coleta e entrega no centro

- A pedido do usuário, o centro recebe a carga um segundo após a chegada, inclusive na virada de ciclo e na simulação offline. O custo de energia do retorno continua devido. A coleta, a mineração e os depósitos secundários mantêm seus ciclos. O mapa mostra ícone, barra e contagem estimada. A lista identifica o tempo de cada criatura separadamente.
- Build, lint, typecheck e 83/83 testes passaram com PostgreSQL isolado. Verificados 999 e 1.000 ms após chegada, virada de ciclo, retomada, mineração e depósitos secundários. Edge com colônia simulada confirmou a barra e a contagem de dois trabalhadores. Sem teste em aparelho físico.

#### 28/12/2026 — F05.04, descarga nos depósitos secundários

- A pedido do usuário, o servidor conta dois segundos junto ao depósito e mantém um segundo no centro. O progresso acompanha a carga e o indicador recebe os segundos restantes. Na vizinhança de ambos, o centro tem prioridade.
- Build, lint, typecheck e 84/84 testes passaram com PostgreSQL isolado. Verificados 1.999 e 2.000 ms, depósito junto à fonte, chegada na virada do ciclo, troca de tarefa e retomada sem duplicação. Sem teste visual neste incremento.

#### 28/12/2026 — F05.04, coleta por nível

- A pedido do usuário, o ciclo de coleta passa a durar 10, 8 ou 6 segundos nos níveis 1, 2 e 3. A mineração usa três desses ciclos. O relógio da colônia mantém a cadência entre sessões. Descanso, regeneração e descarga preservam os prazos anteriores.
- Lint, typecheck, build e 85/85 testes passaram com PostgreSQL isolado. Validados ciclos consecutivos, retomada e cristal no nível 3. No Edge com colônia simulada, o contador do nível 3 passou de 4 para 3 segundos.

#### 28/12/2026 — F05.04, carregadores e estoques locais

- A pedido do usuário, só a entrega no centro credita saldo. A descarga continua em 2 s no depósito e 1 s no centro. Cada depósito preserva seu estoque ao mover e exige esvaziamento para remoção.
- Carregador é uma especialização reversível do trabalhador. Carrega até 12 unidades em 3/2/1 s. Trabalhadores em transporte carregam até 6 em 10/8/6 s. Quantidades provisórias. A interface mostra material pendente, função, capacidade e progresso.
- Lint, typecheck, build e 90/90 testes passaram com PostgreSQL isolado. Cobertos os seis tempos, disputa, cancelamento, retomada, saldo, centro e depósito cheios. Edge com colônia simulada confirmou painel e comando de retorno à função de trabalhador.

#### 28/12/2026 — F05.04, visualização dos depósitos

- O menu de contexto mostra ícones e quantidades abaixo do nome do depósito. O painel lateral usa a mesma lista. Itens zerados ou ausentes ficam ocultos.
- Build, lint, typecheck e 90/90 testes passaram com PostgreSQL isolado. Edge com colônia simulada confirmou clique direito, quatro saldos positivos, omissão do pólen zerado e atualização para depósito vazio com o menu aberto.

#### 28/12/2026 — Classes fixas, tempos por raridade e atlas

- A pedido do usuário, a v9 encerra a especialização reversível. Carregadores salvos mantêm identidade, genes, nível e carga como Cargol ou Nébul. A fusão de Lumifox e Aquafin cria Cargol. Cargol e Lumifox geram Bronzim. Os pais permanecem na colônia.
- As chances de cada raridade foram preservadas. Acima de comum, o sorteio divide a faixa igualmente entre quatro espécies. A configuração inicial reduz a duração das tarefas em 0%, 10%, 20%, 30% ou 40%. O ninho usa a média dos pais. Incubação e descargas mantêm os tempos.
- O [atlas](docs/sprites.html) reúne 21 indivíduos de referência, com 14 variantes provisórias, cinco mochilas e 63 quadros de caminhada. A arte definitiva fica em F10.
- Lint, typecheck, build e 96/96 testes passaram com PostgreSQL isolado. Validada equivalência entre 10 minutos offline e atualizações fracionadas. No Edge, a colônia simulada mostrou o carregamento épico de 2,1 s e o atlas carregou os 21 retratos. Sem teste em aparelho físico.

#### 28/12/2026 — Contagem regressiva das tarefas

- Mapa e lista mostram segundos inteiros arredondados para cima até 1 s e décimos abaixo desse limite. Os prazos do servidor permanecem iguais.
- Lint, typecheck, build e 97/97 testes passaram com PostgreSQL isolado. Testados os limites de 1.001, 1.000, 999, 1 e 0 ms.

#### 28/12/2026 — Configuração de fusões

- As cinco combinações e seus percentuais foram transferidos para fusion.config.ts. O catálogo normaliza a ordem dos pais e identifica pares repetidos, espécies inexistentes e somas inválidas. O README traz exemplos de receitas.
- Build, lint e typecheck passaram. Com PostgreSQL isolado, 95/98 testes passaram com a configuração local de ovos (90% lendários e bônus zero). As três falhas de probabilidades de ovos já ocorriam antes desta mudança. Com os percentuais padrão apenas no processo de testes, 98/98 passaram. O arquivo local de ovos foi preservado.

#### 28/12/2026 — Organização das configurações do jogo

- Os sete arquivos de balanceamento foram movidos para [server/src/config/](server/src/config/). Imports do servidor, testes e links foram atualizados. O README inclui um índice por assunto. As configurações de ambiente e ferramentas continuam na raiz.
- Build, typecheck e lint passaram. A busca por referências antigas não encontrou ocorrências. Com PostgreSQL isolado, passaram 95/98 testes com os valores locais de ovos e 98/98 com os valores padrão injetados apenas nos testes. As três falhas de balanceamento já existiam.

#### 28/12/2026 — Documentação do sistema

- Criado [docs/SISTEMA.md](docs/SISTEMA.md) com índice de configurações, funções, regras, fluxos de dados, persistência, diagnóstico e roteiro de manutenção. README e instruções do roadmap apontam para o guia.
- Verificados 71 links locais e referências aos arquivos de código, testes e migrações. Lint, typecheck e build passaram. Os 98 testes passaram com PostgreSQL isolado e as probabilidades salvas na revisão, sem substituição de valores.

#### 28/12/2026 — F10.05, foco nos painéis dinâmicos

- A gravação original de 48 s da F10.04 segue indisponível no projeto e nesta sessão. A F10.05 avançou de forma independente. A trilha permanece pendente.
- O cliente mantém o foco por identidade nas listas de criaturas, equipe, metas, pesquisa, expedições, jogadores, contatos e anúncios. Seletores preservam opções estáveis. Se uma ação desaparece, o foco retorna ao painel sem acionar o próximo item.
- A pedido do usuário, validação focada neste incremento. Lint, typecheck e build passaram. No Edge local com colônia simulada, foram conferidos seleção de criatura, Shift + F10, fechamento do menu, equipe, pais, projetos, expedição, reordenação e saída de jogadores, remoção de anúncio e estabilidade de rolagem.
- Em área de 390 × 844 px no Edge de desktop, 24 atualizações de uma colônia de três criaturas tiveram mediana de 7,1 ms e percentil 95 de 9,7 ms. A medição inclui aplicação do estado e cálculo do layout, sem rede nem medição da apresentação dos quadros. Sem aparelho físico e sem suíte completa.

#### 28/12/2026 — F10.04, investigação da origem da trilha de 48 s

- [ ] Localizar a gravação original ou o anexo da sessão do Sound de 27/12/2026. Nome, extensão, caminho de origem e identificador do áudio continuam desconhecidos.
- O commit `ed13cee` previa música genericamente. A primeira referência à gravação aparece em `c705f75` (WIP 3, 27/12/2026 às 21h08, UTC−3), no ROADMAP.md daquela revisão, linhas 184 e 489. O registro atribui a geração ao Sound e informa que a sessão não permitiu transferir o arquivo. O WAV silencioso da linha 495 serviu apenas ao teste de repetição. Em `2c52b7a` a transferência continuava pendente.
- A pesquisa por nomes, referências e assinaturas de áudio não localizou a faixa nos arquivos atuais nem nos 223 objetos de conteúdo do Git. Os seis commits e as duas branches locais foram conferidos. As pontas de main e update-0.1.0 coincidem com as do remoto. Os registros locais de sessões deste projeto começam após o commit e não identificam o áudio. Nenhuma faixa foi criada, reproduzida ou integrada nesta investigação.

#### 28/12/2026 — F10.04, música principal fornecida pelo usuário
- [x] A pedido do usuário, usar o arquivo `Astounding Habitarium.mp3` da raiz como música principal. Movido sem alteração para `client/assets/astounding-habitarium.mp3` (3.048.237 bytes, SHA-256 `15c44c9cee81a1a97a78423990014fa4ed74b51b54c2c5169d95c3489448feb4`). A composição provisória ficou fora do jogo.
- O [catálogo do KHInsider](https://downloads.khinsider.com/game-soundtracks/album/neopets-ost-1999) lista Astounding Habitarium com 2min07s. O usuário também indicou o [vídeo no YouTube](https://www.youtube.com/watch?v=H4tGG42d9aQ). A origem exata do download e a licença de distribuição seguem sem confirmação. A gravação de 48 s do Sound continua desaparecida.
- Build, lint, typecheck e teste HTTP direcionado passaram. No Edge em modo silencioso, o MP3 decodificou em 126,94 s. Verificadas pausa, retomada, troca de arquivo e restauração. A renderização offline da passagem pelo fim mediu diferença zero entre as amostras na emenda do primeiro canal. Mantido o trecho de baixo volume nas extremidades. Avaliação auditiva pendente.

#### 28/12/2026 — F10.04, trilha única
- Removidos a seleção de arquivos locais e o botão de restauração da trilha a pedido do usuário. Mantidos o volume independente, a pausa, a retomada e a repetição de Astounding Habitarium.

#### 28/12/2026 — Encerramento da F10
- O usuário aprovou o encerramento da fase e informou que a distribuição de Astounding Habitarium é livre. A faixa substitui definitivamente a gravação de 48 s do Sound. A busca pela gravação anterior foi encerrada sem recuperação.
- A validação em celular físico passou para a F09.04. As verificações restantes dos assets e a escuta da transição passaram para a F09.06. As 14 variantes de arte permanecem como melhoria futura.

#### 28/12/2026 — Reabertura da F10.05
- O usuário solicitou a revisão da interface devido ao excesso de informações na tela. As subtarefas já concluídas foram preservadas. Apenas o roadmap foi alterado, sem execução de testes a pedido do usuário.

## 9. Definição de pronto
Uma tarefa está pronta quando a implementação atende aos critérios, testes aplicáveis passam, documentação está atualizada e não há regressões conhecidas. Se um teste não puder ser executado, registrar motivo e manter a verificação pendente. Versões são marcos, não datas prometidas.
