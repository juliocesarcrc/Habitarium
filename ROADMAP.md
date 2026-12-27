# Habitarium Evolution — Roadmap de desenvolvimento

**Status:** desenvolvimento local; nenhuma tarefa deve ser considerada concluída sem verificação no repositório.

## 1. Objetivo e escopo
Criar um jogo original inspirado nas mecânicas de Habitarium, para navegador desktop e celular, com mapa em grade isométrica 2D, multiplayer desde a fundação e colônias persistentes. Criaturas fantásticas coletam recursos, constroem, reproduzem-se, evoluem e combatem. A fusão combina receitas predefinidas e herança genética, com baixa probabilidade de espécies raras.

## 2. Instruções permanentes para o Codex
- Leia este arquivo, README, AGENTS.md (se existir), GDD e código antes de editar.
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
- [x] F05.05 Implementar limites populacionais, alojamento e comportamento ocioso.
- [x] F05.06 Integrar simulação online/offline sem contabilizar produção duas vezes.

**Aceite (v0.5):** criaturas trabalham autonomamente; obstáculos e limites são respeitados; tarefas e resultados persistem.

### F06 — Reprodução, genética e fusão (P2)
Dependências: F05.
- [x] F06.01 Definir catálogo de espécies, genes, compatibilidades e regras de herança em dados versionados.
- [x] F06.02 Implementar reprodução, ovos, incubação e nascimento.
- [x] F06.03 Implementar fusão híbrida: receitas predefinidas mais herança genética e mutações.
- [x] F06.04 Definir probabilidades configuráveis de raridade; validar normalização e combinações impossíveis.
- [x] F06.05 Executar sorteios exclusivamente no servidor; usar RNG injetável em testes e fonte segura em produção.
- [x] F06.06 Registrar linhagem, custos, resultados e descobertas no bestiário.
- [x] F06.07 Testar atomicidade, repetição de comandos e distribuição estatística com amostra suficiente.

**Aceite (v0.6):** reprodução e fusão persistem, não duplicam criaturas nem permitem escolher resultados pelo cliente. Probabilidades e regras são documentadas. Percentuais finais ficam para balanceamento.

### F07 — Progressão e economia avançada (P2)
Dependências: F06.
- [x] F07.01 Implementar XP, níveis, objetivos e desbloqueios.
- [x] F07.02 Implementar pesquisa, evolução e melhorias de edifícios.
- [x] F07.03 Definir fontes, sumidouros e limites dos recursos.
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
- [ ] F09.01 Implementar amigos, convites, visitas e notificações.
- [ ] F09.02 Implementar trocas e mercado com transações atômicas, histórico e limites.
- [ ] F09.03 Implementar ranking, chat, bloqueio, denúncia e controles de abuso.
- [ ] F09.04 Executar testes ponta a ponta, carga, segurança, recuperação e compatibilidade mobile.
- [ ] F09.05 Corrigir falhas críticas e balancear economia, genética e combate.
- [ ] F09.06 Consolidar contratos de assets, dimensões, pontos de ancoragem e estados de animação.

**Aceite (v0.8):** jogo funcional completo com gráficos temporários; nenhuma falha crítica conhecida; fluxos centrais cobertos por testes. Este é o portão obrigatório antes da arte final.

### F10 — Arte final, áudio e polimento (P4 — adiado deliberadamente)
Dependências: F09 concluída.
- [ ] F10.01 Definir direção artística e guia visual original.
- [ ] F10.02 Produzir terrenos, edifícios, criaturas, spritesheets e ícones.
- [ ] F10.03 Substituir placeholders sem alterar regras do jogo.
- [ ] F10.04 Implementar animações, efeitos, áudio e música original ou licenciada.
- [ ] F10.05 Refinar interface, acessibilidade, tutorial, câmera e desempenho mobile.
- [ ] F10.06 Validar licenças, carregamento, memória e desempenho dos assets.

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

- Fase atual: F09
- Última tarefa concluída: F08.05
- Próxima tarefa: F09.01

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
- server/src/reproduction.config.ts centraliza porcentagens, tempo em segundos, custos, requisitos, XP, profissão, posição, vagas, genes e receitas. O servidor transforma percentuais em pesos inteiros e envia as mesmas regras ao painel. Preservados os valores padrão. README e GDD atualizados.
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

## 9. Definição de pronto
Uma tarefa está pronta quando a implementação atende aos critérios, testes aplicáveis passam, documentação está atualizada e não há regressões conhecidas. Se um teste não puder ser executado, registrar motivo e manter a verificação pendente. Versões são marcos, não datas prometidas.
