# Minimun — Roadmap de desenvolvimento

**Status:** desenvolvimento local; nenhuma tarefa deve ser considerada concluída sem verificação no repositório.

## 1. Objetivo e escopo
Criar um jogo original inspirado nas mecânicas de Habitarium, para navegador desktop e celular, com mapa em grade isométrica 2D, multiplayer desde a fundação e colônias persistentes. Criaturas fantásticas coletam recursos, constroem, reproduzem-se, evoluem e combatem. A fusão sorteia raridade e espécie, com herança genética e mutações.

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
  - [x] Expandir uma linha e uma coluna para baixo, conservar coordenadas, sortear relevo e garantir ponto de coleta a cada terceira expansão.
- [x] F03.02 Implementar inventário, capacidade, custos e recompensas.
- [x] F03.03 Construir, mover, melhorar e remover edifícios com regras configuráveis.
- [x] F03.04 Implementar produção offline baseada em timestamps do servidor, com limites e capacidade.
- [x] F03.05 Usar transações, restrições e identificadores de comandos contra gasto ou recompensa duplicados.
  - [x] Registrar o débito por expansão e atualizar cristais, selos e mapa na mesma transação.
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
  - [x] Cobrar energia por coleta e entrega, animar o sono no local e permitir descanso acelerado na cabana.
  - [x] Limitar cada cabana a uma criatura por vez e indicar a ocupação no menu.
  - [x] Padronizar energia por raridade e nível com bônus genético individual e exibir saldo e limite.
  - [x] Distribuir os cristais por ordem de entrada e permitir coleta temporária durante a espera.
  - [x] Recuperar energia enquanto se espera a regeneração da mina, material ou espaço para transporte.
  - [x] Evitar que uma carga bloqueada no centro interrompa a retirada de outros materiais quando há espaço para devolução.
  - [x] Reduzir o ciclo de coleta e mineração conforme o nível do trabalhador e mostrar o tempo por nível.
  - [x] Fixar a classe carregador por espécie, ajustar tempos por raridade e cobrir as quatro classes nas cinco raridades com artes provisórias.
  - [ ] Melhoria futura — substituir as 14 variantes provisórias conforme o [plano de arte](docs/artes-classes.md).
  - [x] Documentar configuração, módulos, fluxos e manutenção em [SISTEMA.md](docs/SISTEMA.md).
  - [x] Reunir os dez arquivos de configuração em [server/src/config/](server/src/config/) e atualizar imports, testes e documentação.
  - [x] Mostrar décimos no contador de tarefas apenas abaixo de um segundo.
  - [x] Exibir ícones e quantidades positivas no menu do depósito e no painel de criaturas.
  - [x] Separar estoque local e saldo disponível, transportar ao centro com carregadores e trabalhadores e exibir progresso por nível.
  - [x] Descarregar nos depósitos secundários em dois segundos após a chegada.
  - [x] Mostrar o progresso da coleta e descarregar no centro em um segundo após a chegada.
  - [x] Descartar carga recém-coletada sem espaço, respeitar a nova ordem e trocar de recurso quando o estoque encher.
  - [x] Preservar a carga retirada de depósitos e permitir a devolução quando outro material puder ser transportado.
- [x] F05.05 Implementar limites populacionais, alojamento e comportamento ocioso.
- [x] F05.06 Integrar simulação online/offline sem contabilizar produção duas vezes.

**Aceite (v0.5):** criaturas trabalham autonomamente; obstáculos e limites são respeitados; tarefas e resultados persistem.

### F06 — Reprodução, genética e fusão (P2)
Dependências: F05.
- [x] F06.01 Definir catálogo de espécies, genes, compatibilidades e regras de herança em dados versionados.
  - [x] Sortear afinidades individuais por herança e mutação e aplicar o bônus de material à coleta, mineração e transporte.
- [x] F06.02 Separar criação, armazenamento, incubação manual e eclosão dos ovos.
  - [x] Validar `deleteEgg` por ID, propriedade, confirmação explícita, ausência de incubação e de anúncio. Liberar uma vaga sem reembolso.
  - [x] Usar um ninho por geração, reservar vaga, manter os reprodutores no local e calcular a duração pela raridade dos dois pais e pelo desconto do nível do ninho.
  - [x] Sortear a espécie no servidor e revelar a raridade ao concluir a geração. O ovo guardado mantém a vaga e pode permanecer sem prazo, inclusive offline.
  - [x] Selecionar um ovo guardado ao clicar em uma incubadora livre e aplicar na eclosão a classe fixa da espécie, inclusive em ovos anteriores à v6.
  - [x] Iniciar a contagem da incubação apenas por comando do dono. Após o início, bloquear a negociação e impedir que outro comando reinicie a contagem. Preservar os prazos dos ovos antigos.
  - [x] Aplicar os tempos de `egg.incubationSeconds` em [reproduction.config.ts](server/src/config/reproduction.config.ts). Comum leva 1 minuto, incomum 2, rara 5 e lendária 15. A faixa épica de 10 minutos se aplica ao Ametilo desde a v7.
- [x] F06.03 Implementar fusão aleatória por raridade, com herança genética e mutações.
  - [x] Consumir os dois pais mediante confirmação, liberar uma vaga e configurar separadamente herança e distribuição por raridade.
  - [x] Usar a soma das raridades dos pais na prévia e no sorteio, com espécies equiprováveis dentro de cada faixa. Centralizar pesos, custo, construção exigida e XP em [fusion.config.ts](server/src/config/fusion.config.ts).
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
- [x] F07.02 Implementar pesquisa, evolução de trabalhadores, carregadores, reprodutores e guerreiros e melhorias de edifícios.
- [x] F07.03 Definir fontes, sumidouros e limites dos recursos.
  - [x] Distinguir cristais renováveis da mina e Selos de Expedição sem regeneração. A primeira vitória em cada encontro concede selos uma única vez por colônia, inclusive para vitórias anteriores. Bosque concede 2, Pântano 3, Serra 5 e Defesa 4. Vitórias em treino contam para a Patrulha da semana sem repetir o prêmio direto.
- [x] F07.04 Implementar missões e eventos configuráveis.
  - [x] Exigir dois encontros distintos por dia em três dias, permitir o resgate de 1 selo e 75 XP e renovar a Patrulha toda segunda às 00h de Brasília.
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

### F09 — Social, comércio e estabilização funcional (concluída)
Dependências: F04, F07, F08.
- [x] F09.01 Implementar amigos, convites, visitas e notificações.
  - [x] Persistir convites, amizades, notificações e leitura. Validar destinatário, versão do vínculo e limites de envio no servidor.
  - [x] Exibir amigos online e offline. Permitir visitas offline com autorização persistente por amizade e encerrar o acesso nos dois sentidos ao remover a amizade.
- [x] F09.02 Implementar o mercado de ovos guardados por Selos de Expedição, em substituição à troca direta entre jogadores.
  - [x] Permitir que o vendedor defina o preço inteiro, publique até 10 anúncios e os retire sem custo. Os anúncios continuam ativos com o vendedor offline. Para incubar um ovo anunciado, o dono precisa retirar o anúncio.
  - [x] Restringir a venda a ovos guardados. Todas as classes de criaturas ficam fora do mercado. O comprador precisa de saldo e vaga livre e recebe o ovo guardado, com identidade e genética preservadas.
  - [x] Mostrar ao comprador apenas o preço cheio. Antes de publicar, mostrar ao vendedor a taxa e o valor líquido. Fixar a taxa no anúncio e descontá-la somente na venda. A taxa inicial de 24 horas é 10%, com dedução arredondada para cima e líquido mínimo de 1 selo.
  - [x] Transferir o ovo, debitar o comprador, creditar o líquido ao vendedor, retirar o anúncio e registrar a operação na mesma transação. Exibir 12 anúncios por página e manter as últimas 20 negociações de cada conta.
- [x] F09.03 Implementar ranking, chat, bloqueio, denúncia e controles de abuso.
  - [x] Criar painel administrativo local com permissões, auditoria, concessões, suspensão, banimento e reativação.
  - [x] Consultar as 20 primeiras colônias por nível e XP, incluindo contas offline.
  - [x] Entregar mensagens de chat ao vivo a sessões válidas, com limites por conta e bloqueios persistentes.
  - [x] Registrar denúncias de jogadores e mensagens com validação de autoria e entrega, sem punição automática.
- [x] F09.04 Executar testes ponta a ponta, carga, segurança, recuperação e compatibilidade mobile.
  - [x] Validar 16 convidados simultâneos com isolamento de comandos e atualização de presença na desconexão.
  - [x] Diagnosticar a divergência entre reconexões, comparar a produção offline com uma simulação contínua e validar carga e recuperação com 16 contas persistentes.
  - [x] Antecipar configuração opcional de rede local e verificar HTTP e WebSocket pelo IP da interface no servidor.
  - [x] Medir desempenho e verificar navegação por toque em dispositivo móvel físico.
  - [x] Confirmar acesso a partir de outro dispositivo físico da mesma sub-rede.
- [x] F09.05 Corrigir falhas críticas e balancear economia, genética e combate.
  - [x] Registrar créditos e débitos em histórico separado e conferir o saldo ao confirmar a transação.
  - [x] Medir a dificuldade com os bônus dos fundadores, ajustar Pântano e Defesa e mostrar riscos de perda de profissões antes da fusão.
  - [x] Avaliar a circulação de selos após as quatro primeiras vitórias em [cenários de 26 semanas](tests/market-balance.test.js), incluindo anúncios de baixo valor, Patrulha e expansão.
- [x] F09.06 Consolidar [contratos de assets, dimensões, pontos de ancoragem e estados de animação](docs/recursos-visuais-e-audio.md).
  - [x] Revisar as licenças dos demais assets, medir carregamento, memória e desempenho e avaliar a transição da música por escuta.
- [x] F09.07 Mercado com anúncios temporários a preço fixo.
  - [x] Permitir que o vendedor escolha a duração do anúncio e veja a taxa antes de publicar. Quanto maior o prazo, maior a taxa.
  - [x] Encerrar o anúncio automaticamente no vencimento, inclusive com o vendedor offline. Usar o relógio do servidor e impedir negociações após o prazo.
  - [x] Prazos de 24 a 168 horas, em passos de 12 horas, com taxa de 10% a 22% cobrada apenas na venda.

**Aceite do mercado** — Se duas contas tentarem comprar o mesmo ovo, apenas uma compra pode ser concluída. Uma falha de gravação deve preservar o anúncio, o ovo e os saldos originais. Após reconectar, cada participante deve ver o resultado correto e o comprador deve poder iniciar a incubação manualmente.

**Aceite técnico da v0.8 concluído em 30/12/2026.** Jogo funcional com gráficos provisórios, fluxos centrais cobertos e nenhuma falha crítica conhecida na regressão. A F10 foi antecipada a pedido do usuário. A publicação continua sujeita à F11.

### F10 — Arte final, áudio e polimento (concluída)
Revisão da interface aprovada na F10.05. A F09.06 consolidou as dimensões e âncoras e registrou a revisão de arte e áudio.
- [x] F10.01 Definir direção artística e guia visual original.
  - [x] Estudo anterior Jardim de orvalho com prévia em PNG, paleta, luz, cena isométrica, seis espécies e cinco categorias de ovo.
  - [x] Revisar a direção com as duas referências do usuário e criar seis conceitos de insetos por classe.
  - [x] Adaptar os seis personagens ao estilo cartunesco com silhuetas e equipamentos preservados.
- [x] F10.02 Produzir terrenos, edifícios, criaturas, spritesheets e ícones.
  - [x] Integrar Bjorn, carregador raro, com retrato e três quadros de caminhada da arte fornecida.
  - [x] Fixar uma classe por espécie na criação, eclosão, fusão e restauração de colônias existentes.
  - [x] Preparar sprites individuais e catálogo de aparências exclusivas por classe, com suporte a variantes por raridade.
- [x] F10.03 Substituir placeholders sem alterar regras do jogo.
- [x] F10.04 Implementar animações, efeitos, áudio e música original ou licenciada.
  - [x] Arrastar criaturas no mapa, escolher destino ou fonte e validar as ordens no servidor.
  - [x] Gerar relevo por colônia, desenhar lago e serra contínuos e permitir coleta na grama junto às bordas.
  - [x] Sortear árvore, flor, pedras e mina na criação de cada colônia e conservar as coordenadas.
  - [x] Separar o movimento de um segundo da produção de dez segundos e animar os percursos das 23 espécies.
  - [x] Usar os novos guerreiros bípedes e manter a arte anterior dos trabalhadores e reprodutores nos retratos e nas animações.
  - [x] Mostrar carga transportada, ganhos de estoque e efeitos locais para edifícios, evolução, reprodução e fusão.
  - [x] Sinalizar eventos confirmados com sons de interface e oferecer volumes independentes para efeitos e música.
  - [x] Manter Bosque dos Pequenos como trilha única, com volume, reprodução e pausa.
  - [x] Verificar a entrega do MP3 e a repetição da faixa no navegador.
- [x] F10.05 Refinar interface, acessibilidade, tutorial, câmera e desempenho mobile.
  - [x] Desenhar criaturas na resolução da área visível durante o zoom e sincronizar a camada com a rolagem em mapas expandidos.
  - [x] Aplicar a mesma resolução às construções, aos níveis e às fontes de coleta em mapas expandidos.
  - [x] Mostrar retratos, nome, número, raridade, classe e afinidades nos seletores de pais do ninho e da fusão.
  - [x] Oferecer exclusão individual somente na mochila para ovos guardados, com prévia, caixa de confirmação e cancelamento.
  - [x] Adotar Minimun como nome do jogo na interface, no pacote e na documentação.
  - [x] Refazer a interface para reduzir o excesso de informações na tela.
  - [x] Integrar nível, XP e barra de progresso à borda inferior do mapa.
  - [x] Abrir o Bestiário pelo ícone de fichas de espécies na lateral direita do mapa.
  - [x] Abrir Suas criaturas pelo ícone de besouro no mapa e manter os atalhos de gestão da colônia.
  - [x] Selecionar ovos disponíveis por ícone de raridade e agrupar cada anúncio próprio em um cartão quadrado.
  - [x] Abrir o Mercado de ovos pelo ícone de loja abaixo da mochila, preservando os controles e o histórico.
  - [x] Substituir a lista lateral de ovos por uma mochila com inventário em grade à direita do mapa.
  - [x] Exibir retrato e chance de cada resultado da fusão, estilizar Cancelar e fechar a janela por clique externo.
  - [x] Abrir a fusão pelo ícone colorido Convergência, flutuante no centro da borda direita do mapa.
  - [x] Separar as chances e os tempos de incubação por raridade, com ícones de ovos e retratos das espécies comuns possíveis.
  - [x] Escolher e confirmar o ovo dentro do menu flutuante da incubadora.
  - [x] Exibir os seletores dentro do menu flutuante do ninho ao clicar em **Escolher pais e reproduzir**.
  - [x] Pausar ao ocultar a aba e retomar do mesmo ponto ao voltar se a música estiver ativada.
  - [x] Iniciar a trilha ao abrir a página e lembrar a escolha do jogador ao desativá-la.
  - [x] Abrir os ajustes de som pelo ícone de alto-falante flutuante abaixo da barra de materiais.
  - [x] Integrar os cinco materiais à borda superior do mapa, com quantidade e capacidade.
  - [x] Integrar Exploração e defesa ao mapa e exibir retratos e atributos na seleção da equipe.
  - [x] Exibir atributos com ícones, descrições e bônus de energia por gene no menu da criatura.
  - [x] Integrar Pesquisa e evolução ao mapa com o elixir roxo e colocar pesquisas concluídas no fim.
  - [x] Abrir Progresso da colônia pelo pergaminho no mapa e listar as missões concluídas ao final.
  - [x] Reunir as seis estruturas e seus custos no menu Construir na lateral direita do mapa, mantendo o posicionamento e o tutorial.
  - [x] Mostrar a bússola de Primeiros passos no mapa. Com o tutorial de 01/01/2027 ela permanece disponível após concluir as metas.
  - [x] Guiar construção da casa e do laboratório, resgate de metas e pesquisa de Logística conforme o progresso real.
  - [x] Permitir seleção de célula e construção pelo teclado com foco visível, indicação de terreno e cancelamento.
  - [x] Abrir o menu contextual de construções por clique direito, toque prolongado e Shift + F10.
  - [x] Oferecer menu contextual de criaturas com informações, tarefas, destino, evolução, reprodução e equipe.
  - [x] Revisar foco e navegação nos painéis que se atualizam durante a partida. Preservar a identidade do controle e o retorno do menu da criatura.
  - [x] Medir o custo de atualização da interface em 390 × 844 px com uma colônia simulada.
  - [x] Antecipar zoom com roda e pinça, arraste e seleção direta das criaturas da colônia, inclusive em células compartilhadas.
- [x] F10.06 Registrar a autorização informada para a trilha anterior e transferir as verificações restantes dos assets, incluindo a trilha atual, para a F09.06.

**Aceite (v0.9):** apresentação final integrada sem regressões funcionais.

### F11 — Beta e lançamento (P4)
Dependências: F10.
- [ ] F11.01 Preparar ambiente de homologação, HTTPS, domínio, segredos e monitoramento.
  - [x] Validar PostgreSQL isolado, HTTPS e WSS locais, prontidão e recusa de origem HTTP no WSS.
  - [x] Preparar inicialização e parada pelo Compose, verificar isolamento de portas e credenciais e integrar a checagem à CI.
  - [x] Confirmar build, migrações, prontidão e persistência em contêineres Linux.
  - [x] Documentar a operação do Docker e disponibilizar comandos de administração específicos para o banco de homologação em contêiner.
  - [x] Separar o painel administrativo da homologação Docker na porta local 3003.
  - [x] Habilitar publicação opcional do jogo na rede privada com validação de endereço e origem WebSocket.
  - [x] Configurar gateway de teste por IPv4 público com HTTPS e WSS na porta 3002.
  - [x] Validar em rede externa independente. O usuário confirmou acesso via 5G.
  - [ ] Substituir o certificado de teste por um certificado público e automatizar a renovação antes do beta.
  - [x] Monitorar jogo, servidor, prontidão, painel e WebSocket fora dos contêineres com avisos locais de queda e recuperação.
  - [x] Isolar as credenciais da homologação Docker em arquivos somente leitura por serviço e detectar divergências.
  - [x] Permitir cadastro e confirmação de e-mail e recuperação de senha no Docker com caixa local.
  - [ ] Antes do beta externo, substituir a caixa compartilhada por entrega privada e validar o fluxo com HTTPS e WSS.
  - [ ] Configurar domínio, certificado de implantação, gestão e rotação de segredos de produção e alertas externos antes da publicação.
- [ ] F11.02 Validar backups, restauração, migrações e rollback.
- [ ] F11.03 Preparar privacidade, termos, suporte e moderação.
- [ ] F11.04 Realizar beta fechado, coletar métricas e corrigir problemas.
  - [ ] No beta, confrontar a simulação com o volume de compras, resgates semanais e recusas por saldo insuficiente por preço e prazo.
- [ ] F11.05 Executar regressão final e aprovar publicação explicitamente com o usuário.

**Aceite (v1.0):** lançamento aprovado, operação monitorada e recuperação testada.

### F12 — Venda de selos por Pix (planejada, desativada)

Decisão de 30/12/2026. Manter a F11 como próxima fase. A venda de selos terá autorização própria, independente da publicação do jogo. Começar no Brasil com Pix em BRL, pelo [Checkout Transparente do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/payment-integration/websites/pix). Mostrar QR Code e Pix Copia e Cola no jogo. O jogador autoriza o pagamento no aplicativo bancário. Não usar Checkout Pro, automação de aplicativo bancário ou comprovante enviado pelo jogador para liberar selos. Cartão e saque de selos ficam fora do escopo.

**F12.00 — Preparação técnica**

- [x] Definir o contrato [PixProvider](server/src/payments/pix.ts) para criação, autenticação de notificações e consulta de cobranças. Conferir respostas normalizadas com dois fornecedores simulados nos [testes da camada](tests/payments.test.js). O servidor em execução não importa a camada.
- [ ] Antes de contratar, confirmar por escrito com o provedor a elegibilidade de conta PF, da moeda virtual e do uso dos selos no mercado entre jogadores. Se necessário, avaliar conta empresarial ou outro provedor. Confirmar tarifas, limites, prazos de liberação e transferência para a conta bancária do titular. Os valores e condições comerciais da pesquisa inicial precisam de nova consulta antes da contratação.
- [ ] Validar requisitos fiscais, privacidade, faixa etária, compras por menores, termos, suporte e política de devoluções. Preparar HTTPS, monitoramento, backups e restauração conforme F11.01–03. Exigir ambientes e credenciais separados para testes e produção.

**F12.01 — Carteira e origem dos selos**

- [ ] Preservar o saldo total visível e discriminar no extrato selos comprados, conquistados e recebidos em vendas. Identificar separadamente bônus, créditos administrativos e saldo legado de origem desconhecida. Migrar sem inventar procedência nem duplicar saldos. Conferir cada carteira antes e depois.
- [ ] Definir ordem de consumo, política de transferência e rastreamento do dinheiro convertido em selos. Proposta inicial para homologação: aceitar selos pagos em expansões e bloquear seu uso no mercado até validar o tratamento de fraudes e devoluções. Proibir saque, conversão em dinheiro e transferências diretas. Medir o efeito na economia antes de liberar novas formas de gasto.
- [ ] Separar permissões de migração, aplicação, processamento financeiro e auditoria. Proteger o histórico imutável e manter cópia externa. Preservar a conciliação de `seal_ledger` com `exchange.seals` e a verificação de `seal_discrepancies`. Reservar novos tipos de lançamento para recarga e reversão. Hoje `purchase` e `sale` identificam compras e vendas de ovos.

**F12.02 — Catálogo de pacotes**

- [ ] Criar `server/src/config/payments.config.ts` com versão, código estável, nome, preço inteiro em centavos, BRL, quantidade, bônus, vigência e disponibilidade. Validar limites e duplicidades. O cliente envia apenas o código do pacote e uma chave de repetição da tentativa. O servidor identifica conta e colônia pela sessão autenticada e calcula os valores. Convidados não compram.
- [ ] Aprovar preço e bônus após simular o efeito no mercado e nas expansões. Os exemplos abaixo são hipóteses de teste, sem oferta vigente.

| Pacote | Selos | Bônus | Total | Preço proposto |
| --- | ---: | ---: | ---: | ---: |
| Iniciante | 10 | 0 | 10 | R$ 4,90 |
| Explorador | 20 | 2 | 22 | R$ 9,90 |
| Aventureiro | 40 | 6 | 46 | R$ 19,90 |
| Guardião | 100 | 20 | 120 | R$ 49,90 |
| Lendário | 200 | 50 | 250 | R$ 99,90 |

**F12.03 — Pedidos e persistência**

- [ ] Gravar pedido antes da chamada externa. Fixar ID interno, titular, colônia, versão e cópia do pacote, preço, moeda, conexão, recebedor, ambiente e horários do servidor. Manter tentativas de cobrança e eventos separados do pedido. Uma alteração de catálogo não muda pedidos existentes.
- [ ] Aplicar unicidade por conta e chave da tentativa, por conexão e ID de pagamento e por pedido creditado. Repetição com parâmetros diferentes deve falhar. Tratar dois pagamentos aprovados do mesmo pedido como exceção financeira com revisão e devolução do excedente.
- [ ] Distinguir pedido, estado do pagamento e entrega. Registrar criação, pendência, aprovação, expiração, cancelamento, crédito, devolução parcial ou integral, contestação e revisão. Conservar histórico de transições. Reabrir a consulta de pedidos interrompidos sem gerar nova cobrança automaticamente.

**F12.04 — Primeiro adaptador e troca de fornecedor**

- [ ] Implementar Mercado Pago em sandbox. O adaptador traduz IDs, estados, erros, assinaturas e valores para o contrato interno. Associar a referência externa ao pedido. Criar cobranças com chave de idempotência estável por tentativa e retornar código Pix, vencimento e identificador. Conferir o valor do QR Code contra a cobrança e evitar registrar o código em logs.
- [ ] Uma conexão identifica permanentemente fornecedor, ambiente e recebedor. Escolher a conexão ativa apenas para novos pedidos. Manter as anteriores para consulta, eventos, conciliação e estornos. Rotacionar segredos sem trocar a identidade. Perante indisponibilidade, consultar a tentativa original antes de repetir. Nunca criar automaticamente cobrança em outro fornecedor.
- [ ] Para substituir o fornecedor, aprovar um novo adaptador na mesma suíte de contrato, testar a migração gradual de novos pedidos e ensaiar reversão mantendo os pedidos antigos consultáveis. Credenciais ficam no servidor e os nomes das variáveis serão registrados em `.env.example` sem valores reais.

**F12.05 — Notificações, crédito e conciliação**

- [ ] Receber Webhooks por HTTPS. Limitar tamanho e frequência, validar assinatura e atualidade conforme o provedor, preservar corpo e parâmetros necessários à validação. Persistir eventos autenticados antes de responder, deduplicar e processar em fila durável. Não usar o redirecionamento do navegador como confirmação. Seguir o [guia de integração da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Third_Party_Payment_Gateway_Integration_Cheat_Sheet.html).
- [ ] Consultar a API oficial fora da transação do banco. Conferir conexão, ambiente, recebedor, referência, pagamento, método, BRL, preço integral, situação e devoluções. Divergências vão para revisão. Eventos repetidos, atrasados ou fora de ordem não podem duplicar créditos nem desfazer um estorno.
- [ ] Na mesma transação, bloquear pedido e carteira em ordem consistente, conferir novamente elegibilidade e unicidade, lançar crédito e bônus, atualizar saldo e revisão da colônia, marcar entrega e registrar notificação pós-confirmação. Garantir recuperação após falha, inclusive com várias instâncias. Atualizar sessões por WebSocket e entregar também ao titular offline.
- [ ] Conciliar periodicamente pagamentos pendentes, aprovados sem entrega, devoluções e extratos. Distribuir lotes entre processos com bloqueios de curta duração, retentativas espaçadas, limites e fila de revisão. Indexar conexão, ID externo, situação e próxima consulta. Alertar sobre filas atrasadas, divergências, indisponibilidade e falhas de assinatura.

**F12.06 — Estornos e prevenção de abuso**

- [ ] Definir regras para pagamento tardio, devolução parcial, bônus, arredondamento, contestação, expansão já realizada e selos gastos ou transferidos. Registrar lançamentos compensatórios únicos, vinculados à operação original. Não apagar histórico, produzir saldo negativo silenciosamente ou debitar terceiros automaticamente.
- [ ] Definir limites por conta e período, revisão de transações atípicas e procedimento de suporte para casos sem saldo suficiente. Separar reembolso financeiro de reversão de selos e conciliar ambos. Registrar decisões e responsáveis.

**F12.07 — Loja integrada ao jogo**

- [ ] Exibir pacotes em cards com preço, total e bônus, confirmação dentro do jogo e estado de processamento. Oferecer QR Code e botão Copiar código Pix, contagem baseada no vencimento do provedor, status acessível, histórico e retomada no celular após alternar aplicativos.
- [ ] Diferenciar fechar o painel de cancelar a cobrança. Mostrar pendência, expiração, falha, revisão, devolução e confirmação de crédito. Não exibir sucesso antes da gravação. Impedir cliques duplicados e explicar quando um pagamento continua pendente após fechar a loja.

**F12.08 — Administração financeira**

- [ ] Permissão financeira específica, busca por conta, pedido e ID externo, histórico, pendências, pagamentos, devoluções, alertas, taxas e totais brutos e líquidos por dia, mês e ano. Separar sandbox e produção. Ocultar dados sensíveis e registrar ações administrativas com motivo e identificador de auditoria.
- [ ] Permitir nova consulta ao provedor e revisão controlada. Nenhum botão de aprovação manual deve simular pagamento ou substituir uma consulta válida. Manter presentes administrativos fora do faturamento.

**F12.09 — Critérios de homologação**

- [ ] Testar em sandbox sucesso, expiração, cancelamento, pagamento tardio, assinatura inválida, valor e recebedor divergentes, acesso a pedido alheio, reenvio simultâneo, dois pagamentos, perda de evento, queda antes e depois do crédito, restauração de backup, jogador offline, estornos e troca de fornecedor com pedidos pendentes.
- [ ] Demonstrar um único crédito por pedido e pagamento, nenhuma entrega por dados do navegador, nenhum débito indevido e nenhuma divergência de carteira. Medir latência, fila, recuperação e carga. Verificar fluxo em computador e celular.

**F12.10 — Ativação opcional**

- [ ] Obter aprovação explícita para vender em produção. Iniciar com limites e monitoramento. Testar a suspensão imediata de novas cobranças sem desligar confirmação, suporte, conciliação ou estornos de pedidos anteriores.

**Aceite da F12** — Crédito auditável e único, reconciliação financeira, troca de fornecedor validada e proteção de compras anteriores. A preparação técnica não autoriza receber dinheiro real.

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

**F09 e F10 concluídas.** A próxima etapa é a F11.01, preparação do ambiente de homologação.

| Área | Estado atual |
| --- | --- |
| Colônia | Materiais no topo, XP na base e atalhos no mapa. O ninho e a incubadora concentram os seletores. |
| Automação | A fila da mina permite coleta temporária. Transportadores consideram o espaço reservado por cargas em trânsito. A espera recupera energia. |
| Criaturas | 23 espécies em quatro classes. O menu mostra atributos, bônus por gene e afinidades de material. Folhácero é o segundo guerreiro raro. |
| Reprodução | Seis resultados raros equiprováveis. Com dois pais comuns, cada espécie rara representa aproximadamente 0,8333% de todos os ovos. |
| Mochila | Ovos guardados podem ser excluídos mediante confirmação. Anúncios, incubação e geração bloqueiam a exclusão. |
| Fusão | Consome dois pais e gera um indivíduo N1. A chance de rara ou superior varia de 35% a 92%. Cada afinidade parental tem 75% de chance de transmissão. |
| Economia | Patrulha semanal de 1 selo e 75 XP. Contas persistentes têm extrato e conciliação de selos. A compra com dinheiro real segue desativada. |
| Administração | Painel local com concessões, suspensão, banimento, reativação e histórico de ações. |
| Território | Expansão pelo menu Construir a partir de 14 × 14. Preço inicial de 5 selos e 100 cristais, com aumento de 1 selo e 10 cristais por etapa. |
| Manutenção | Onze arquivos de balanceamento em [server/src/config/](server/src/config/). Dependências e compilados ficam fora do Git. |

O [GDD](GDD.md) reúne as regras de jogo. O [README](README.md) reúne instruções para jogar. A [documentação do sistema](docs/SISTEMA.md) descreve a implementação.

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

- [Atlas da colônia](docs/sprites.html) e prévia. Quatro folhas PNG criadas com base na prancha aprovada, seis PNGs individuais e um SVG de terrenos. São 40 quadros estáticos, incluindo sete edifícios, cinco fontes, cinco raridades de ovos, casca, doze ícones, seis criaturas e quatro terrenos. Um desenho por edifício, com nível indicado separadamente na integração.
- client/src/sprites.ts separa as variantes por espécie, classe e raridade. Musguito lenhador, Lumifox mineiro, Aquafin de seda, Cristalume lunar, Estelisco vespa e Brasecub formiga. As ferramentas ilustram as aparências e não restringem tarefas. A primeira versão tem uma aparência por espécie.
- A leitura direta de pixels de arquivos locais foi bloqueada pelo navegador. Usados PNGs em memória para medir as margens e exportar os quadros. Edge em 390 e 1280 px confirmou carregamento, fundo e escala sem estouro horizontal. Ajustado posicionamento na cena ilustrativa. Após correções no lint, passaram lint, tipos, build e 57/57 testes em PostgreSQL isolado. Próxima tarefa F10.03.

#### 27/12/2026 — F10.03 Integração dos sprites

- Captura do mapa inicial. O cliente desenha terrenos, fontes, edifícios e criaturas com as novas folhas. Contador em células compartilhadas, prioridade para o indivíduo selecionado e número nas melhorias. Painéis de recursos, construção, criaturas, bestiário, ovos e mercado usam os mesmos quadros. Sem mudança de regras ou de dados persistentes.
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

- Busca encerrada por substituição, conforme F10.04. A gravação original da sessão do Sound de 27/12/2026 não foi localizada. Nome, extensão, caminho de origem e identificador do áudio continuam desconhecidos.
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

#### 28/12/2026 — F10.05, materiais no mapa
- A faixa de materiais passou para a parte superior da moldura do mapa, fora da área de rolagem e zoom. Em telas menores, os ícones identificam os materiais e os nomes permanecem disponíveis para leitores de tela. Testes adiados a pedido do usuário.

#### 28/12/2026 — F10.05, som integrado ao mapa
- O alto-falante à direita dos materiais abre as opções sobre o mapa. O painel fecha pelo ícone, por clique externo ou com Esc. Mantidos os controles de efeitos, música e volume. Testes adiados a pedido do usuário.

#### 28/12/2026 — F10.05, posição do alto-falante
- Conforme a referência do usuário, o ícone preto flutua sem fundo no canto superior direito do mapa, abaixo dos materiais. O painel abre abaixo do ícone. Testes adiados a pedido do usuário.

#### 28/12/2026 — F10.05, música automática
- Música ativada por padrão, com preferência persistida por navegador e controle na entrada e no mapa. O jogo deixou de pausar por troca de aba ou desconexão. Se o navegador suspender o áudio, uma interação tenta liberá-lo. Testes adiados a pedido do usuário.

#### 28/12/2026 — F10.05, pausa por troca de aba
- A pausa automática preserva a posição e a preferência do jogador. A música desativada manualmente permanece desligada ao voltar. Testes adiados a pedido do usuário.

#### 28/12/2026 — F10.05, início da música sem abrir o painel
- A trilha usa o reprodutor nativo, independente do contexto dos efeitos. O jogo tenta iniciar a reprodução na abertura da página e, se bloqueada, tenta novamente com cliques, toques ou teclas antes do processamento dos controles do mapa. A preferência manual e a pausa por aba continuam valendo. Testes adiados a pedido do usuário.

#### 28/12/2026 — F10.05, escolha de pais no ninho
- Cada ninho livre apresenta os dois seletores, a prévia de chances e o botão de geração. A lateral mantém o acompanhamento dos ovos e um atalho para a janela de fusão. O menu de criatura permite preparar cada ação separadamente.
- Build, lint, typecheck e três testes de genética passaram. No Edge com colônia simulada, foram verificados o foco pelo menu do ninho, o bloqueio de pais repetidos, as coordenadas do segundo ninho, a ocultação dos campos durante a ocupação e a fusão sem ninho com vaga livre.

#### 28/12/2026 — F10.05, reprodução dentro do menu flutuante
- Corrigida a posição dos seletores conforme as referências do usuário. A escolha dos pais ocupa o próprio menu, com retorno às ações do ninho. O painel abaixo do mapa permanece reservado à incubadora.
- Build, lint, typecheck e dois testes de genética passaram. No Edge com colônia simulada, conferidos o menu aberto sem rolagem da página, o retorno, a geração no ninho selecionado, a ocupação, o atalho de criatura, a incubadora e a fusão.

#### 28/12/2026 — F10.05, chances e incubação no ninho
- Cada raridade tem uma linha com ícone e percentual e outra com o tempo de incubação. Cada espécie possível no caso comum tem retrato, classe e chance condicional. A mutação por gene aparece separadamente. Regras do servidor preservadas.
- Build, lint, typecheck e dois testes de probabilidades passaram. No Edge a 390 × 844 px com colônia simulada, conferidos os cinco ovos, os retratos de Aquafin e Lumifox, os percentuais e a ausência de rolagem horizontal.

#### 28/12/2026 — F10.05, atalho de fusão no mapa
- O ícone de fusão usa o estilo do alto-falante e permanece centralizado na borda direita durante o zoom e a rolagem. A lateral mantém os ovos e o menu de criatura preserva seu atalho.
- Build, lint e typecheck passaram. No Edge com colônia simulada, conferidos posicionamento, fundo transparente e abertura e fechamento da janela com os dois seletores em larguras internas de 492 e 1256 px.

#### 28/12/2026 — F10.05, ícone de fusão
- Aplicada a opção 01, Convergência. Desenho e gradientes conferidos com a prévia de 24 px. Mantidos o botão transparente de 44 px, a posição e a ação de abertura da fusão.

#### 28/12/2026 — F10.05, resultados da fusão
- A janela usa as mesmas linhas de probabilidade do ninho. Cancelar segue o formato de Fundir em verde claro. Clicar fora fecha a janela.
- Build, lint, typecheck e dois testes de fusão passaram. Em colônia simulada no Edge, conferidos os três resultados de Musguito e Aquafin, a troca de par, os botões e os cliques interno e externo em larguras internas de 492 e 1256 px.

#### 28/12/2026 — F10.05, cores de Cancelar
- [x] Aplicar as cores solicitadas ao botão Cancelar da fusão e manter o fundo em tom rosado ao passar o mouse.

#### 28/12/2026 — F10.05, mochila de ovos
- A mochila abaixo do ícone de fusão mostra o total de ovos e abre uma grade por ovo com ícone, raridade, estado e detalhes da seleção. Ninhos em produção aparecem separadamente. A incubação e o mercado mantêm os fluxos existentes.
- Build, lint, typecheck e dois testes de genética passaram. No Edge com colônia simulada, em larguras internas de 492 e 1256 px, conferidos o estado vazio, as cinco raridades, ovos guardados, anunciados e incubando, a seleção após mudanças na lista e o fechamento por botão e clique externo.

#### 28/12/2026 — F10.05, loja no mapa
- O Mercado de ovos saiu da lateral e passou para uma janela aberta pelo ícone de loja. Mantidos saldo, anúncios paginados, compra, venda, prévia da taxa, retirada e histórico. O acesso segue as mesmas condições de conta e disponibilidade.
- Build, lint, typecheck e dois testes de mercado passaram. No Edge em larguras internas de 492 e 1256 px, foram verificados a posição, abertura, fechamento, saldo, histórico, navegação e comandos de compra, anúncio e retirada com dados simulados.

#### 28/12/2026 — F10.05, retirada de anúncio
- [x] Compartilhar largura, espaçamento, tipografia, cores e efeito ao passar o mouse entre **Retirar anúncio** no mercado e **Cancelar** na fusão.

#### 28/12/2026 — F10.05, seleção visual de ovos e cartões de venda
- A grade de venda mantém os números da mochila e exclui ovos em incubação ou anunciados. Cada cartão de anúncio próprio reúne ícone, raridade, preço, taxa, líquido e retirada.
- Build, lint, typecheck e dois testes de mercado passaram. No Edge com mercado simulado, foram conferidos a grade vazia, a filtragem, a seleção persistente, os valores, os cartões quadrados e os IDs enviados ao anunciar e retirar.

#### 28/12/2026 — F10.05, janela de criaturas
- O painel lateral Suas criaturas foi movido para uma janela aberta pelo besouro acima da fusão. Em mapas de até 330 px o ícone fica ao lado do som. A janela mantém ocupação, lista, atividades, tarefas, transporte, depósitos e mina. Os atalhos de construções e do tutorial foram atualizados.
- Build, lint, typecheck e dois testes de criaturas passaram. No Edge com colônia simulada em larguras de 496 e 1256 px, conferidos seleção, atribuição de tarefa, bloqueio para reprodutor, foco pelo teclado, atalhos de casa e depósito, clique externo e retorno ao mapa para movimentação.

#### 28/12/2026 — F05.04, recuperação de energia durante transporte
- [x] Corrigir a espera permanente de criaturas exaustas com carga iniciada fora do segundo inteiro. A energia volta a subir no ciclo geral sem alterar a duração da descarga ou descartar materiais.
- O teste de regressão reproduziu energia zero antes da correção. Após a mudança, cinco testes de transporte e simulação, build, lint e typecheck passaram. Após reiniciar o servidor, a colônia existente registrou a entrega das 12 pedras e a liberação do carregador sem ajuste manual do banco.

#### 28/12/2026 — F10.05, incubação no menu da construção
- A ação Incubar ovo abre a grade dentro do próprio menu. Os ovos disponíveis mostram número da mochila, ícone, raridade e duração. Removido o painel abaixo do mapa.
- Build, lint, typecheck e dois testes de genética passaram. No Edge com duas incubadoras simuladas e larguras internas de 496 e 1256 px, foram conferidos o estado vazio, o retorno ao menu, a filtragem, a remoção do ovo selecionado, o ID e as coordenadas do comando e a ocupação após atualização.

#### 28/12/2026 — F10.05, Bestiário no mapa
- A opção 05, Fichas de espécies, abre o Bestiário acima do besouro ou junto ao som em mapas estreitos. A janela mantém o contador, retratos, classes, raridades, genes e origem das criaturas.
- Build, lint e typecheck passaram. No Edge com colônia simulada, foram conferidos os atalhos sem sobreposição em quatro larguras de mapa, a atualização do contador, a origem e o fechamento por botão e clique externo.

#### 28/12/2026 — F10.05, experiência na moldura do mapa
- O nível, a barra de experiência e a meta de XP ficam na faixa inferior, fora da área de zoom. Até 400 px de largura, a barra ocupa uma linha própria.
- Build, lint e typecheck passaram. Em colônia simulada no Edge, verificados o progresso, a mudança de nível, o zoom e a disposição em quatro larguras de mapa.

#### 28/12/2026 — F10.05, bússola do tutorial
- Primeiros passos abre por uma bússola no canto superior esquerdo do mapa. O contador, as orientações e as ações foram mantidos. A bússola desaparece após os dois resgates e a pesquisa de Logística.
- Build, lint, typecheck e dois testes de progressão passaram. No Edge com colônia simulada foram verificados abertura, fechamento, atalhos, resgate, pesquisa e ocultação após a terceira etapa.

#### 28/12/2026 — F10.05, menu de construção

- O ícone 02 (Casa nova) abre o menu no canto superior esquerdo do mapa. A escolha fecha a janela e mantém a seleção de terreno existente.
- Build, lint, typecheck e dois testes de progressão passaram. No Edge com colônia simulada em 496 e 1256 px, foram verificados os seis ícones e custos, foco, comando de construção pelo teclado, cancelamento, clique externo e tutorial.

#### 28/12/2026 — F10.05, posição do atalho Construir

- Atalho movido para baixo do mercado, ao lado dele em mapas de até 460 px. Verificados limites e ausência de sobreposição em oito larguras com todos os atalhos visíveis no Edge.

#### 28/12/2026 — F10.05, missões no mapa

- O pergaminho 01 sem marca de seleção abre a janela de progresso. As missões concluídas com XP a receber precedem as já resgatadas. O centro e o tutorial apontam para a mesma janela.
- Build, lint, typecheck e dois testes de progressão passaram. No Edge com colônia simulada, foram verificados abertura, ordenação, envio de claim, fechamento externo e posição do ícone em dez larguras de mapa.

#### 28/12/2026 — F10.05, resumo de progresso

- [x] Exibir apenas os desbloqueios acima das missões, sem repetir o XP restante para o próximo nível. A barra do mapa e as recompensas foram preservadas.

#### 28/12/2026 — F10.05, pesquisa e evolução no mapa

- O elixir 01 sem estrela abre a janela com pesquisas, evolução, refino e feira. Os atalhos do laboratório usam a mesma janela. Itens concluídos ficam após os pendentes.
- Build, lint, typecheck e três testes de progressão passaram. No Edge com colônia simulada, conferidos posicionamento do ícone em dez larguras, abertura, cartões, comando de pesquisa, ordenação e clique externo.

#### 28/12/2026 — F10.05, exploração e defesa no mapa

- A opção 02, mapa com X vermelho sem escudo, abre a janela com equipe, achados, encontros e último relatório. Retratos clicáveis acompanham nome, vida, ataque, defesa e habilidade. A torre e o menu de criatura abrem a mesma janela.
- Build, lint, typecheck e cinco testes de combate passaram. No Edge com colônia simulada, verificados posicionamento em doze larguras de mapa, retratos, seleção, envio do comando de batalha e fechamento externo.

#### 28/12/2026 — F05.04, estoque cheio durante transporte

- Retiradas consideram cargas em trânsito por material. Se o centro encher e houver outro material disponível, o transportador ativo pode devolver o excedente ao depósito com espaço antes de buscar o próximo recurso. Sem espaço para a devolução, preserva a carga.
- Dois testes reproduziram o bloqueio e a disputa pela última vaga antes da correção. Após o ajuste, passaram os 34 testes de criaturas, incluindo retomada, entrega parcial e simulação offline, além de build, lint e typecheck.

#### 28/12/2026 — F05.04, recuperação durante a espera

- A espera por cristais, materiais e espaço no centro recupera até 4 pontos por ciclo geral, respeitando a energia máxima e os custos de percurso na mina.
- Os dois cenários relatados falharam antes da correção. Passaram build, lint, typecheck e 37 testes de criaturas, incluindo espera com carga em fases inteiras e fracionárias.

#### 28/12/2026 — F05.04, fila de mineração e coleta temporária

- A mina distribui as unidades disponíveis por ordem de entrada. Quem extrai vai ao fim da fila. Os demais coletam um material acessível com espaço no centro ou recuperam energia quando não há alternativa. A entrega pendente é preservada e uma nova ordem manual para outra tarefa cancela a fila.
- Build, lint, typecheck e 39 testes de criaturas passaram, incluindo disputa, retomada, troca manual e simulação offline. O Edge com colônia simulada confirmou o texto da fila, a tarefa principal no seletor e o envio de uma nova ordem.

#### 28/12/2026 — F05.04, energia por raridade, nível e genes

- A tabela em energy.config.ts vale para todas as classes. Afinidade e forma diferentes do padrão da espécie conferem +1 cada. A restauração preserva saldos válidos. Nascimentos e fusões usam os genes herdados para iniciar com energia completa.
- Build, lint, typecheck e 70 testes de criaturas, genética e progressão passaram. O Edge com colônia simulada confirmou energia atual/máxima e o bônus genético no menu.

#### 28/12/2026 — F10.05, atributos das criaturas

- O menu exibe vida, ataque, defesa, velocidade, energia, redução do tempo por raridade e bônus por gene. Suas criaturas e a equipe de expedição reaproveitam os ícones.
- Build, lint, typecheck e dois testes de energia e combate passaram. No Edge com colônia simulada, verificados os sete ícones, dados com e sem bônus, lista, equipe e larguras de 284 e 360 px.

#### 28/12/2026 — F10.02, Bjorn

- Espécie 22, carregador raro com genes fundadores cristal e besouro. A versão 10 de reprodução inclui Bjorn entre cinco resultados raros, preservando as probabilidades de raridade e os ovos já gerados. Atributos seguem Marol. Retrato e caminhada foram adicionados ao final das folhas existentes.
- Build, lint, typecheck e 72 testes de criaturas, genética, sprites e combate passaram. Conferidos o retrato, os três quadros e o menu e bestiário no Edge com colônia simulada.

#### 28/12/2026 — Limpeza do projeto

- [x] Remover 127 arquivos auxiliares da raiz de `dist/` e a pasta vazia `tools/`. Preservar os módulos compilados e o PDF mestre.
- [x] Retirar do índice do Git os 20 arquivos de dependências instaladas e manter a instalação local. Verificados o inventário, as dependências e a tipagem.
- [x] Retirar seis estudos e capturas antigos da documentação e atualizar os links. Os originais permanecem no histórico do Git.

#### 28/12/2026 — Revisão da documentação

- [x] Sincronizar README.md, docs/SISTEMA.md e o resumo de progresso com o catálogo de 22 espécies, as regras v10, os oito arquivos de configuração, os atalhos do mapa e a limpeza do projeto.
- [x] Validar as referências locais e conferir no servidor a distribuição interna da faixa rara. Cada uma das cinco espécies recebeu 2.000 dos 10.000 resultados possíveis. Verificados os três tempos de carregamento do Bjorn.

#### 28/12/2026 — F05.04 e F10.05, cabana e sono

- A cabana custa 30 de madeira e 10 de pedra. Seguindo a instrução mais específica, a criatura exausta dorme onde está. O jogador pode levá-la à cabana por arraste ou por **Escolher destino**. A recuperação passa de 4 para 8 pontos por ciclo de 10 s. A estrutura ocupada fica protegida contra remoção e mudança.
- Cada coleta, retirada ou entrega concluída custa 1 ponto por lote. Caminhar não consome energia. O sono pausa a atividade até a energia máxima. Respiração e letras flutuantes indicam descanso, com alternativa estática para movimento reduzido.
- Build, tipos, lint e 58 testes de criaturas, progressão, mundo e sprites passaram. No Edge, uma colônia de teste confirmou o ícone, a indicação de sono e a ordem de descanso por arraste.

#### 28/12/2026 — F05.04, ocupação individual da cabana

- A cabana agora tem uma vaga. O cliente mostra a ocupação e o servidor recusa uma segunda entrada. A simulação preserva o primeiro ocupante de colônias antigas e acomoda os demais na grama.
- Passaram os 44 testes de criaturas, incluindo recusa sem alteração de estado, liberação da vaga e compatibilidade com colônias antigas. Build, tipos e lint passaram.

#### 28/12/2026 — F05.04 e F06.01, afinidades de material na v11

- Cada afinidade de cada pai tem uma chance independente de transmissão em ovos e fusões. A raridade do resultado altera as probabilidades de herança e mutação. O elemento e a forma continuam influenciando a energia. Ovos e criaturas anteriores preservam água e cristal quando presentes no primeiro gene.
- O bônus inicial de 50% afeta apenas o material correspondente. A fila da mina leva em conta os lotes maiores. O menu, a lista de criaturas, o Bestiário e o ninho mostram as afinidades ou suas chances. Parâmetros em [affinities.config.ts](server/src/config/affinities.config.ts).
- Build, tipos, lint e 92 testes passaram. Conferidos no Edge o menu com cinco ícones e as chances do ninho. Integração com PostgreSQL pendente por falta de `TEST_DATABASE_URL`.

#### 28/12/2026 — F06.03, fusão com consumo dos pais na v12

- A fusão exige confirmação explícita, consome os pais e gera um indivíduo. Funciona com população cheia. Cargas pendentes e reprodutores ocupados impedem a ação. A origem, as descobertas e os objetivos alcançados sobrevivem à remoção dos pais.
- [fusion.config.ts](server/src/config/fusion.config.ts) define a chance de 75% por afinidade de cada pai e os percentuais de cada resultado. As cinco receitas oferecem de 35% a 55% de chance de rara ou superior. Ovos mantêm as chances anteriores.
- 84 testes passaram, incluindo os 10.000 resultados de cada receita. O Edge confirmou a prévia, o envio da confirmação e sua limpeza após a troca de par. A integração PostgreSQL depende de TEST_DATABASE_URL.

#### 28/12/2026 — Nome do jogo

- O jogo passou a se chamar Minimun. Atualizados a página inicial, o cabeçalho HTTP, os manifestos npm, os guias visuais e os documentos do projeto.
- O cliente preserva as preferências de áudio anteriores. Os identificadores do PostgreSQL, o PDF de referência e o título da faixa foram mantidos.
- Build, tipos, lint e os três testes de game.test.js passaram. O teste HTTP verifica o título, a marca e o cabeçalho X-Minimun-Features.

#### 28/12/2026 — F10.05, retratos na seleção de fusão

- Os dois seletores exibem retratos e preservam número, classe e afinidades. As listas também incluem imagens em navegadores com suporte a seletores personalizáveis.
- Build, tipos e lint passaram. No Edge com dados temporários, conferidos os retratos, a troca de par, a confirmação e o modal com largura de 360 px.

#### 28/12/2026 — F06.03, fusão aleatória na v13

- A pedido do usuário, todas as fusões seguem a mesma distribuição. As receitas da v12 foram removidas. Cada espécie tem a mesma chance dentro de sua raridade. Os percentuais ficam em `rarityPercent` de [fusion.config.ts](server/src/config/fusion.config.ts).
- Build, tipos, lint e 38 testes passaram, incluindo 10.000 bilhetes de raridade, pares da mesma espécie e pares que antes tinham receita. O Edge confirmou a prévia com 22 espécies e a troca de par em uma colônia temporária.

#### 28/12/2026 — F06.03, raridade dos pais na v14

- Nove linhas configuráveis substituem a distribuição única da v13. A chance de rara ou superior sobe de 35% a 92% conforme a raridade dos pais. A espécie permanece aleatória dentro da faixa.
- Build, tipos, lint e 39 testes passaram. Conferidos todos os bilhetes das 25 combinações ordenadas. O Edge confirmou a troca de 35% para 51% ao selecionar um pai raro no lugar de um comum e a limpeza da confirmação.

#### 28/12/2026 — F10.05, raridade nos seletores de fusão

- Incluída a raridade entre o número e a classe na seleção e na lista de opções. Build, tipos e lint passaram. O Edge confirmou os dois seletores e a quebra de linha com cinco afinidades.

#### 29/12/2026 — F07.04, Patrulha da semana

- Vitória em dois encontros diferentes em cada um de três dias, inclusive treinos. Renovação segunda às 00h de Brasília. O cartão em Progresso da colônia mostra os contadores e permite resgatar 1 selo e 75 XP.
- Build, tipos, lint e 13 testes de progressão e combate passaram. Verificados a virada de semana, o resgate único, a restauração via JSON e o cartão no Edge com dados temporários. Sem teste de integração PostgreSQL neste incremento.

#### 29/12/2026 — F09.02, proteção dos selos

- A migração 003 registra o saldo de abertura e cria um histórico separado para as recompensas e o mercado. O PostgreSQL recusa divergências nos dois sentidos e transferências incompletas. Pagamentos reais permanecem desativados.
- Build, tipos, lint, 42 testes de jogo e três testes PostgreSQL em banco temporário passaram. Cobertos alteração direta, duplicação, resgate semanal, concorrência, reversão de venda e migração de dados antigos. Migração local aplicada, saldos preservados e zero divergências. Servidor reiniciado com HTTP 200.

#### 29/12/2026 — F09.03, administração local

- Adicionados /admin, a migração 004 e o comando local para conceder e remover privilégios de várias contas. As sessões de administração duram 30 minutos e são independentes do jogo. O painel permite consultar denúncias e extratos, conceder selos, ovos e criaturas e bloquear ou reativar contas.
- Build, tipos, lint, 32 testes de jogo e genética e quatro testes PostgreSQL passaram. O Edge abriu o painel com dados fictícios e confirmou a revisão de uma concessão. No banco local, aplicada a migração e autorizada a conta indicada pelo usuário. Servidor reiniciado, página HTTP 200 e consulta sem sessão HTTP 401. Nenhuma concessão ou punição foi realizada no jogo local.

#### 29/12/2026 — F09.03, catálogo administrativo

- [x] Ordenar as espécies de ovos e criaturas de comum a lendária, com nomes em ordem alfabética dentro de cada raridade. Build, tipos, lint e teste de integração do painel passaram.

#### 29/12/2026 — F10.05, seletores do ninho

- [x] Usar nos dois campos de progenitores os retratos e rótulos da fusão. Mantidas as regras de reprodução e a disposição vertical. Build, tipos, lint e 29 testes de genética passaram. No Edge, conferidos os retratos, o bloqueio sem reprodutor e o envio do par escolhido em uma colônia temporária.

#### 29/12/2026 — F10.05, exclusão de ovos na mochila

- [x] Permitir exclusão individual apenas de ovos guardados, com confirmação explícita e validação no servidor. Build, tipos, lint e 30 testes de genética passaram. No Edge, verificados o cancelamento, a confirmação e o bloqueio quando o ovo é anunciado durante a confirmação, com dados simulados.

#### 29/12/2026 — Revisão da documentação do protótipo 0.7

- [x] Atualizar [README](README.md), [GDD](GDD.md), [SISTEMA](docs/SISTEMA.md) e os checklists deste roadmap. Conferir as regras de energia, afinidades, reprodução, exclusão de ovos, Patrulha da semana, selos e administração. Verificados os links locais, as tabelas e `git diff --check`. A revisão é documental e mantém a F10.05 aberta.

#### 29/12/2026 — F03.01, F03.05 e F10.05, expansão da colônia

- [x] Atender ao pedido de expansão antes da próxima etapa de estabilização. O servidor conserva a área anterior e gera relevo nas bordas inferiores, com possibilidade de continuidade. A estrutura garantida a cada três compras é um ponto de coleta acessível. Minas compartilham reserva e fila.
- [x] Mostrar preço, dimensão e garantia em Construir. Ajustar câmera, navegação, construção, seleção e visitas ao tamanho de cada colônia. Aplicar a migração 005 com validação e histórico de débitos.
- [x] Build, tipos, lint e 69 testes direcionados passaram, incluindo PostgreSQL em esquemas temporários. No Edge, com dados simulados, verificados cancelamento, confirmação, clique na célula (14, 14) e saldo insuficiente. Banco local sem divergências de selos após a migração. F10.05 permanece aberta.

#### 29/12/2026 — F10.05, custo da expansão

- [x] Exibir selos e cristais na ordem custo/saldo. Conferidos 5/24 e 100/727 com dados simulados no cliente compilado. Build, lint e tipos passaram.

#### 29/12/2026 — Revisão da documentação de expansão

- [x] Registrar no README, GDD e manual técnico a ordem custo/saldo e as chances por material. Com `sourcePercent = 30`, `guaranteeEvery = 3` e uma mina existente, a chance de outra mina é de 6% nas etapas comuns e 20% nas garantidas.
- [x] Registrar a concessão pontual de 10.000 cristais em ambiente local para testes de expansão. O crédito preservou o saldo anterior e a capacidade normal de armazenamento.

#### 29/12/2026 — Planejamento da F09.07

- Registrada a proposta de anúncios temporários com taxa crescente por duração. A implementação ficou para uma etapa futura, a pedido do usuário.

#### 29/12/2026 — F10.02 e F10.03, revisão visual do Bjorn

- [x] Aplicar a arte aprovada ao retrato individual, ao atlas e aos três quadros de caminhada. Conferidos o tamanho de jogo e a preservação dos pixels das outras espécies. Build, tipos, lint e sete testes de sprites e câmera passaram. O servidor local entregou as duas folhas atualizadas.

#### 29/12/2026 — F10.02 e F10.03, mochilas dos carregadores

- [x] Aplicar a arte aprovada sem ferramentas aos retratos e aos 15 quadros de caminhada de Cargol, Trévol, Marol, Nébul e Auréol. Conferidos os sprites em fundos claro e escuro e a integridade dos demais quadros por comparação de pixels. Build, tipos, lint e sete testes de sprites e câmera passaram. As duas folhas servidas localmente correspondem aos arquivos atualizados.

#### 29/12/2026 — F10.04, Bosque dos Pequenos

- [x] Substituir Astounding Habitarium pelo MP3 de 48 s fornecido em `docs`. Arquivo original preservado sem conversão em `client/assets/bosque-dos-pequenos.mp3`. Removidas a faixa anterior e a alternativa OGG.
- [x] Build, tipos, lint e três testes de jogo passaram. Conferidos o título do painel, o conteúdo servido por SHA-256 e a repetição no Edge com reprodução acelerada e silenciada.

#### 29/12/2026 — F10.05, nitidez das criaturas em mapas expandidos

- [x] Separar o desenho das criaturas do terreno para evitar ampliar uma imagem de resolução insuficiente. No Edge, comparar a versão anterior com a atual em mapa simulado de 20 × 20 a 400% e confirmar a seleção após rolagem em densidades 1 e 2. Build, tipos, lint e 12 testes de câmera, efeitos e sprites passaram. A validação em aparelho físico segue pendente.

#### 29/12/2026 — F10.05, nitidez das construções em mapas expandidos

- [x] Separar estruturas e fontes do terreno. Comparar no Edge as versões anterior e atual a 400% em cópia de um mapa de 35 × 35 com 20 construções. Confirmar por clique direito o depósito N3 em (21, 21) após rolagem em densidades 1 e 2. Build, tipos, lint e 12 testes de câmera, efeitos e sprites passaram.

#### 29/12/2026 — F06, bônus individuais herdáveis na v15

- [x] Sortear e persistir vida, ataque, defesa, velocidade e energia adicionais. Cada atributo tem 75% de chance de herança no ovo e na fusão. Manter os valores anteriores em criaturas e ovos antigos e detalhar os bônus no menu. O limite de +1 de energia evita ultrapassar a base da raridade seguinte. A coleta conserva os tempos por nível e raridade.
- [x] Validar combate, caminhada, herança, sigilo do ovo, venda, eclosão, restauração e concessões administrativas. Build, tipos, lint, 104 testes de jogo e um teste de administração com PostgreSQL isolado passaram. Conferência visual no navegador pendente.

#### 29/12/2026 — F10.05, exibição dos bônus

- [x] Separar base e bônus na lista de criaturas, no menu e nos atributos de combate da exploração. Mostrar a energia disponível à parte. Build, tipos, lint e teste de renderização com DOM simulado passaram para bônus individuais, combinados e ausentes. Conferência visual no navegador pendente.

#### 29/12/2026 — F07.02, evolução dos guerreiros

- [x] Incluir guerreiros em `evolutionRoles`, lista compartilhada pelo servidor e pelos menus. Confirmar N2 e N3 nas cinco espécies, atributos, requisitos, limite de nível e bloqueio de coleta. Build, tipos, lint e 14 testes de progressão e combate passaram. Servidor local reiniciado com HTTP 200 e WebSocket em modo de contas.

#### 29/12/2026 — F07.01, nível da colônia no centro

- [x] Exibir o nível da colônia no menu do centro e na seleção da célula. Explicar o avanço automático por XP. Em cópia em memória, confirmar o avanço de N5 com 272/500 XP para N6 com 12 XP. Nenhuma alteração no banco. Build, tipos, lint, 9 testes de progressão e verificação do menu com DOM simulado passaram. Cliente atualizado servido localmente.

#### 29/12/2026 — F07.01, F07.02 e F10.05, evolução manual da colônia

- [x] Substituir o avanço automático por confirmação no centro, com atalho na barra de XP. Consumir por nível atual 100 XP, 10 madeiras, 10 pedras, 5 águas, 5 pólens e 1 cristal. Preservar XP excedente. Exigir o nível da colônia para novas melhorias de estruturas sem rebaixar as existentes.
- [x] Ensinar em Primeiros passos como avançar ao N2 para liberar melhorias e pesquisar Logística. No Edge, confirmar o atalho do guia, os custos, o cancelamento, o envio do nível alvo e o bloqueio por falta de cristal em colônia simulada.
- [x] Build, tipos, lint e 101 testes passaram, incluindo progressão até Engenharia sem injeção de recursos. Teste adicional no PostgreSQL isolado confirmou persistência e concorrência. Servidor local reiniciado e verificado por HTTP e WebSocket.

#### 29/12/2026 — F10.05, evolução no laboratório

- [x] Abrir um painel exclusivo em **Evoluir criatura**, com cards no estilo de Construir. Preservar Pesquisa e evolução e as regras do servidor. Build, tipos e lint passaram. No Edge, em colônia simulada e larguras de 492 e 1256 px, confirmar retratos, seleção individual, atualização da grade, exclusão de criaturas no ninho e N3, saldo insuficiente e acesso separado a Pesquisar.

#### 29/12/2026 — F07.02, pesquisas para melhorar o laboratório

- [x] Exigir Logística para laboratório N2 e Engenharia para N3 nas próximas melhorias. Preservar níveis adquiridos e exibir a pesquisa pendente nos controles de melhoria. Build, tipos, lint e 16 testes passaram. Conferidos os textos do cliente com dados simulados e a recusa sem cobrança. Servidor local reiniciado e verificado por HTTP e WebSocket.

#### 30/12/2026 — F10.05, ranking no mapa

- [x] Mover o ranking do painel social para o troféu à direita do mapa, disponível para contas. Destacar pódio e própria colônia, mantendo a classificação do servidor e a atualização manual. Build, tipos, lint e integração de contas com PostgreSQL isolado passaram. No Edge com dados simulados, confirmar abertura, atualização, modo convidado e ausência de sobreposição do troféu em dez larguras de mapa.

#### 30/12/2026 — F10.05, chat geral integrado ao jogo

- [x] Manter o chat das contas no canto inferior esquerdo do mapa, acima do XP em telas estreitas. Ajustar opacidade do fundo entre 20% e 100%, salvar no navegador e preservar as ações de moderação. Build, tipos, lint e integração de contas em PostgreSQL isolado passaram. No Edge com dados simulados, conferir o envio, limite de 30 mensagens, menu de moderação, opacidade e posicionamento em nove larguras.

#### 30/12/2026 — F10.05, amizades pelo chat geral

- [x] Remover a lista geral de jogadores online. Abrir as ações do autor pelo nome ou pelas opções da mensagem. Reutilizar convites, remoção com confirmação, visitas e moderação. Preservar autorizações visíveis após a mensagem sair do chat. Build, tipos, lint, quatro testes sociais e integração de contas com PostgreSQL isolado passaram. No Edge, validar o fluxo com jogadores simulados em duas larguras de tela.

#### 30/12/2026 — F10.05, opções de amizade

- [x] Abrir o menu do chat apenas pelo botão ••• e reservar Remover amizade ao painel Amigos. Build, tipos e lint passaram. No Edge com contas simuladas, validar nome sem ação, convites, ausência de remoção no chat e confirmação no painel de amigos.

#### 30/12/2026 — F10.05, visitas no painel de amigos

- [x] Manter Visitar visível e informar quando falta permissão ou o amigo está offline. No Edge com dados simulados, verificar os dois sentidos da autorização, a abertura do mapa e o fechamento ao revogar. Build, tipos, lint e integração de contas com PostgreSQL isolado passaram.

#### 30/12/2026 — Visitas offline entre amigos

- [x] Salvar autorizações individuais no vínculo de amizade, preservar visitas temporárias para não amigos e revogar acesso ao bloquear ou remover. Consultar somente o mapa público salvo, sem avançar a produção. Build, tipos, lint e cinco testes sociais passaram. PostgreSQL isolado confirmou acesso após reinício com dono offline, estado inalterado e revogação. No Edge, validar permissões e fechamento da visita com dados simulados. Servidor local reiniciado, HTTP 200 e WebSocket em modo de contas.

#### 30/12/2026 — F10.05, amigos e bloqueados no mapa

- [x] Aplicar o ícone 01 de duas pessoas, com contador de pedidos recebidos. Reunir bloqueados, notificações, pedidos, visitas e amigos no diálogo e remover a coluna lateral. Build, tipos, lint e cinco testes sociais passaram. No Edge com dados simulados, verificar abertura, fechamento, aceite, desbloqueio, visita offline e posicionamento do ícone em 15 larguras de mapa.

#### 30/12/2026 — F06 e F10.02, Folhácero

- [x] Integrar o guerreiro raro com o retrato aprovado e três quadros de caminhada na posição 23. Conferir visualmente as passadas.
- [x] Atualizar a reprodução para v16 com sorteio uniforme entre seis espécies raras. Manter os pesos das raridades e os resultados de ovos existentes. Build, lint, tipos e 52 testes de genética, combate, progressão e sprites passaram.

#### 30/12/2026 — F09.03, cobertura do catálogo administrativo

- [x] Usar os mesmos IDs de `SPECIES` para listar e conceder ovos e criaturas. O teste administrativo em PostgreSQL isolado conferiu IDs, nomes, raridades, classes e a concessão do Folhácero. Build, lint e tipos passaram. Servidor reiniciado com 23 espécies e página administrativa acessível.

#### 30/12/2026 — F10.05, jogo na janela inteira

- [x] Remover a coleta manual, seus créditos e XP do cliente, protocolo e servidor. O servidor local reiniciado rejeitou o comando antigo com `INVALID`. A simulação chegou à Engenharia com entregas das criaturas.
- [x] Ocupar a janela com o jogo, sem rodapé ou ações abaixo do mapa. Integrar zoom, avisos e saída ao jogo e concentrar os comandos das construções em seus menus. Build, tipos, lint e 75 testes passaram com PostgreSQL isolado. No Edge com dados simulados, verificar enquadramento, atalhos, zoom e abertura de construções em 320 × 568, 390 × 844, 844 × 390 e 1280 × 720. Sem teste em celular físico.

#### 30/12/2026 — F09.07, mercado temporário

- [x] Exibir duração, dedução, líquido e vencimento. Validar no servidor os 13 prazos e impedir compras no vencimento. Liberar o ovo sem custo quando o anúncio vence ou é retirado.
- Build, lint, tipos e 35 testes passaram, incluindo expiração offline, saldo, concorrência e reversão de transação em PostgreSQL isolado. Edge com dados simulados confirmou 36 h, taxa de 11 selos e líquido de 89 para preço 100 em quatro tamanhos de janela. Servidor local reiniciado.

#### 30/12/2026 — F10.05, confirmações dentro do jogo

- [x] Substituir as cinco confirmações do navegador por um diálogo do jogo para expansão, evolução da colônia, compra de ovos, remoção de amizade e bloqueio. Integrar também o nome da colônia no modo convidado. Build, lint e tipos passaram. No Edge com dados simulados, verificados compra, expansão, foco inicial em Cancelar e fechamento sem envio em quatro tamanhos de janela.

#### 30/12/2026 — Encerramento da F10.05 e da F09.07

- [x] Registrar a aprovação da interface pelo usuário. O leilão com lances saiu do escopo porque o mercado com vendas por prazo já atende à necessidade.

#### 30/12/2026 — F09.04, carga local com convidados

- [x] Em servidor isolado, 16 convidados enviaram 64 comandos de tarefa. O teste leu 1.038 mensagens de presença antes da correção e 15 depois, uma por cliente restante após a saída. A presença também é atualizada quando há eclosão automática.
- Build, lint, tipos, quatro testes de jogo e carga e o teste administrativo passaram. O teste de contas apresentou duas falhas intermitentes de igualdade de estado e passou nas oito últimas repetições. Causa pendente. Sem validação em celular físico ou segundo aparelho da rede.

#### 30/12/2026 — F09.04, recuperação e carga com PostgreSQL

- [x] Com 1,1 segundo entre reconexões, uma entrega de madeira alterou carga, energia e atividade. A comparação completa passou com o mesmo atraso ao fixar o instante das duas leituras no esquema temporário. O teste também compara 31 segundos offline com uma simulação contínua a partir do estado salvo, pois a quantidade de viagens de água varia.
- [x] Em quatro rodadas simultâneas, 16 contas enviaram 64 comandos com p95 local de 56 ms. Após reiniciar o servidor de teste, todas recuperaram a colônia, a criatura, a tarefa e a sequência de comandos esperadas.
- Build, lint, tipos e três testes direcionados passaram. A validação móvel e o acesso por outro aparelho na rede local continuam pendentes.

#### 30/12/2026 — F09.05, circulação de selos

- [x] A consulta agregada ao histórico local encontrou quatro compras de 2 selos, com 8 selos pagos e 4 recebidos. A amostra de desenvolvimento inclui concessões administrativas e é insuficiente para estimar a demanda do beta.
- [x] Simulados 24 cenários com duas colônias e 14 selos iniciais por conta. Para ovos de 2 selos, cada colônia conseguiu 13 compras sem Patrulha e 26 com resgate semanal. Para 10 selos com Patrulha, o prazo de 168 h reduziu as compras de 26 para 11 em relação a 24 h. Premissas e resultados registrados em [SISTEMA.md](docs/SISTEMA.md). Taxas preservadas.
- Build, lint, tipos e 35 testes direcionados passaram. A F09.04 ainda requer celular físico e segundo aparelho na rede local.

#### 30/12/2026 — F09.04, ativação da rede local

- [x] Configurado `LAN_IP` no ambiente local e reiniciado o servidor. HTTP 200 nos dois endereços e mensagem WebSocket `mode` pelo IP privado no próprio computador. O firewall já permitia TCP para o Node no perfil privado. A validação pelo celular segue pendente.

#### 30/12/2026 — F09.04 concluída e ajuste do chat móvel

- [x] O usuário confirmou a conclusão dos testes em dispositivo físico e rede local e pediu a opção de minimizar o chat.
- [x] Chat móvel inicialmente recolhido, com aviso de mensagens novas e preservação de rascunho e histórico. Desktop permanece aberto. Verificado no Edge com mensagens simuladas em 320 × 844, 390 × 844, 844 × 390 e 1256 × 752. Build, lint, tipos e cinco testes sociais passaram.

#### 30/12/2026 — F09.05, combate e genética

- [x] Ponderadas as 27.000 combinações de vida, ataque e defesa do trio inicial N1. Ajustada a vida do Pântano de 90 para 108 e da Defesa de 107 para 116. Vitória com os dois trabalhadores N2 continua possível sem bônus. A missão semanal segue acessível.
- [x] Confirmadas as chances dos ovos e fusões nas 25 combinações de raridades. A confirmação de fusão alerta sobre a perda de profissões e do último par. Os sorteios permanecem iguais. Build, tipos, lint e 52 testes direcionados passaram.
- O usuário manteve a venda de selos desativada e adiou a integração de pagamentos. Os requisitos ficaram registrados em monetização futura.

#### 30/12/2026 — F09.06 e conclusão da F09

- [x] Consolidados tamanhos, âncoras, sequência de caminhada e nomes de atividades. Os recortes são reutilizados e o carregamento das folhas solicita uma atualização do mapa por lote. Conferidos os 23 retratos, 69 quadros de movimento e o isolamento de falhas.
- [x] O responsável confirmou autorização de uso e distribuição de Bosque dos Pequenos e das artes fornecidas. Registradas as origens e a licença de Nunito. Medidas e escuta da transição constam no [contrato de arte e áudio](docs/recursos-visuais-e-audio.md).
- [x] Lint, tipos, build e 142 testes passaram, sem omissões, com PostgreSQL em esquemas isolados. No Edge, o cliente com dados simulados mostrou os riscos de fusão e desmarcou a confirmação ao trocar os pais. F09.01 a F09.07 concluídas. Nenhuma publicação efetuada.

#### 30/12/2026 — F12.00, preparação para Pix

- [x] A pedido do usuário, detalhada a F12 com Mercado Pago Checkout Transparente como primeiro fornecedor proposto e venda desativada. Implementados o contrato de adaptador e a comparação de consultas com pedidos no servidor, sem conectar o módulo ao jogo.
- [x] Build, lint, tipos e três testes com adaptadores simulados passaram. Sem chamadas financeiras, migração, credenciais, cobrança, integração em sandbox ou alteração de saldo. A próxima fase continua sendo F11.01.

#### 30/12/2026 — Atualização do banco e inicialização local

- [x] Build concluído e migrações 003 a 005 aplicadas no Habitarium. Confirmados os cinco registros de migração e a consulta à tabela de colônias. A rota de prontidão é exclusiva da homologação.
- [x] Servidor iniciado na porta 3000, que estava livre. Página inicial com HTTP 200 via loopback e IP da rede no próprio servidor.

#### 30/12/2026 — F11.01, homologação local e Docker

- [x] Aplicadas cinco migrações no PostgreSQL isolado em 55432. Certificado temporário para localhost, HTTPS, prontidão, rejeição de origem HTTP e conexão WSS com contas verificados na porta 3001. Build com tipos e lint dos arquivos alterados passaram.
- [x] A pedido do usuário, priorizada a subida pelo Docker. Adicionados comandos npm e verificação no fluxo de CI. Compose validado com porta 3002 em loopback, banco sem porta publicada, migração anterior ao jogo e credencial restrita na aplicação.
- A primeira tentativa parou antes do build da imagem. O bloqueio foi resolvido após a habilitação da virtualização. CI remota e publicação não executadas.

#### 30/12/2026 — F11.01, validação do Docker Desktop com WSL 2

- [x] Build Linux e cinco migrações concluídos. HTTP, prontidão do PostgreSQL e WebSocket em modo de contas passaram em 127.0.0.1 na porta 3002 antes e depois da recriação dos contêineres.
- [x] O volume preservou os nomes e horários das cinco migrações. A segunda execução aplicou zero migrações. Homologação mantida ativa com banco separado do desenvolvimento.

#### 30/12/2026 — F11.01, guia de operação do Docker

- [x] Publicado no repositório o [guia Docker](docs/DOCKER.md) com início, atualização, parada, permissões, logs, diagnóstico e exportação. O novo comando `homolog:docker:admin` usa o serviço de manutenção para conceder e revogar permissões. A restrição de loopback do painel foi preservada.
- [x] Build da imagem com TypeScript, lint dos scripts e conferência dos nomes dos comandos passaram. A consulta retornou zero administradores e o utilitário recusou uma operação inválida. Nenhuma conta teve permissões alteradas. Concessão e revogação reais, exportação e restauração não foram testadas neste incremento.

#### 30/12/2026 — F11.01, painel local separado no Docker

- [x] A pedido do usuário, o Compose publica a administração em 127.0.0.1 na porta 3003. O jogo segue na 3002. Cookie próprio, validação de host e origem, retorno ao jogo e guia atualizados.
- [x] Build, tipos e teste administrativo em esquema isolado passaram. Docker atualizado com volume preservado. Verificados página, CSS e JavaScript, recusa de host inválido e de rotas administrativas na 3002 (404), origem do jogo (403), ausência de sessão (401), prontidão e WebSocket. Nenhum privilégio concedido no Docker.

#### 30/12/2026 — F11.01, monitoramento do Docker pelo computador local

- [x] Adicionado `npm run homolog:docker:monitor` com consulta única opcional, resumo periódico, alerta após duas falhas consecutivas por serviço e aviso de recuperação. O monitor funciona enquanto o processo estiver aberto e não envia informações externas.
- [x] Consulta única passou nas cinco verificações da homologação ativa. Dois testes simulados cobriram falha de resposta, indisponibilidade transitória, deduplicação e recuperação independente. Nenhuma interrupção provocada nos contêineres. Domínio, certificado de implantação, gestão de segredos e alertas externos seguem pendentes.

#### 30/12/2026 — F11.01, credenciais por serviço no Docker

- [x] A primeira tentativa com segredos originados em variáveis foi recusada pelo Compose em serviços somente leitura. Mantida essa proteção com arquivos gerados em pasta ignorada pelo Git. O guia documenta os arquivos em texto simples no computador e a recuperação em caso de divergência.
- [x] Build Docker com TypeScript, lint e teste isolado de reaproveitamento e recusa de credenciais divergentes ou ausentes passaram. Contêineres atualizados com o volume e senhas existentes, zero migrações pendentes. Conferidas montagens somente leitura por serviço e ausência das senhas nas variáveis de configuração dos contêineres. Painel, jogo, WebSocket e as cinco verificações do monitor passaram.

#### 30/12/2026 — Recuperação de senha na homologação Docker

- [x] A pedido do usuário, priorizados o cadastro e a confirmação de e-mail, com Mailpit local na porta 8025 e endereços de teste. Aplicada a migração 006 na homologação Docker. Contas anteriores mantêm o acesso e podem confirmar e-mail depois de entrar. Nenhum envio externo.
- [x] Links de uso único por 15 minutos, limite de tentativas e reenvio, resposta genérica ao pedido, troca de senha e revogação de sessões do jogo e do painel. O login confere o hash novamente sob bloqueio para evitar validar uma senha alterada durante a autenticação.
- [x] Build e lint passaram. Em Docker descartável, cadastro, senha incorreta, entrega, confirmação, reutilização, redefinições concorrentes e novo login verificados. Teste PostgreSQL isolado confirmou expiração e revogação das duas sessões. Edge em 390 × 844 verificou o diálogo, a remoção do token da barra de endereço, senhas divergentes e link inválido. Caixa principal retornou HTTP 200. Entrega real e beta externo seguem pendentes.

#### 30/12/2026 — F11.01, acesso ao jogo Docker pela rede privada

- [x] A pedido do usuário, configurado o IP privado adicional na porta 3002 via arquivo complementar do Compose. O jogo continua respondendo em loopback. Painel e Mailpit seguem publicados apenas localmente e o banco sem porta publicada.
- [x] Build Docker e verificações no computador servidor passaram. HTTP e WebSocket disponíveis nos dois endereços, origem divergente recusada, painel indisponível pela porta do jogo e fluxo de e-mail de teste desativado no endereço de rede. Teste em segundo dispositivo pendente.

- [x] Lint passou. Confirmada a regra de entrada ativa Minimun-Homolog-LAN-3002 no Windows, limitada ao processo do Docker, Ethernet privada, TCP 3002, IP local 10.1.1.196 e origens 10.1.1.0/24.

#### 30/12/2026 — Recuperação de senha pela rede local

- [x] Confirmado que os arquivos de login eram idênticos. A opção dependia da permissão local do Mailpit. Separado o pedido de recuperação pela rede do acesso à caixa e da conclusão pelo computador.
- [x] Build Docker, lint e verificações HTTP e WebSocket passaram. Edge com toque em 390 × 844 confirmou o botão nos dois endereços, resposta genérica ao pedido pela rede com endereço fictício e link do Mailpit visível apenas no acesso local. Sem teste em celular físico.

#### 31/12/2026 — Desenvolvimento e homologação em paralelo

- [x] Build concluído e migração 006 aplicada ao Habitarium de desenvolvimento. No próprio servidor, HTTP 200 e WebSocket em modo de contas confirmados na porta 3000 por loopback e IP privado e na porta 3002 por loopback.

#### 31/12/2026 — Clareira na floresta

- [x] Implementada a opção 3 escolhida pelo usuário no mapa e nas visitas. Fundo vertical próprio para telas estreitas. As [prévias das opções 2 e 3](docs/previas-mapa/) foram preservadas fora dos arquivos servidos pelo jogo. A ilha permanece como alternativa visual.
- [x] Build TypeScript e lint dos módulos alterados passaram. Edge em modo convidado confirmou o enquadramento em 1280 × 860 e 390 × 844, zoom de 150% e imagem configurada para visitas. Sem teste em celular físico ou visita entre duas contas.

#### 31/12/2026 — Laterais da clareira

- [x] Removido o preenchimento lateral com desfoque de 10 px identificado na captura do usuário. O cenário panorâmico cobre a área do jogo em uma camada contínua. Mantidos o fundo vertical e o tamanho da grade.
- [x] Build e lint passaram. Capturas no Edge em 1440 × 738, 1280 × 860 e 390 × 844. Na resolução enviada, a mata cobre as duas laterais sem faixas. Zoom de 150% verificado em modo convidado.

#### 31/12/2026 — F11.01, acesso de teste pelo IPv4 público

- [x] A pedido do usuário, habilitado acesso pelo IP público na homologação Docker. HAProxy, certificado autoassinado de teste com validade até 30/01/2027 e validação de origem HTTPS para WSS. Preservados os acessos locais. Porta de desenvolvimento fora do gateway.
- [x] Build, lint e verificação do Compose passaram. Confirmados HTTP 200 por HTTPS e conexão WSS pelo IP público a partir da própria rede. Testes internos confirmaram recusa de origem divergente, bloqueio das rotas administrativas e de saúde no gateway e indisponibilidade do Mailpit na interface pública. Sem validação a partir de outra rede.

- O Windows informou cancelamento da elevação para criar a regra externa TCP 3002. O usuário confirmou em seguida que o jogo funcionou via 5G. Nenhuma regra adicional foi criada nessa verificação.

#### 31/12/2026 — Desenvolvimento em redes diferentes

- [x] A pedido do usuário, as configurações de acesso externo são temporárias. Os comandos padrão de desenvolvimento e Docker usam somente loopback. LAN e IP público exigem comandos explícitos. O modo local ignora endereços e certificados externos. A parada da homologação também encerra o gateway do projeto mesmo fora da rede original.
- [x] Build, lint e dois testes de seleção de rede passaram. Verificadas as portas geradas pelo Compose nos três modos e a escuta do desenvolvimento em loopback com IP salvo. Parada testada em projeto Docker descartável, sem portas publicadas. A homologação ativa foi preservada. Sem deslocamento físico para outra rede, alteração do roteador ou emissão de certificado público.

#### 31/12/2026 — Abertura do painel administrativo em homologação

- [x] O erro PostgreSQL 42501 ao carregar o painel foi causado pela falta de leitura da visão `seal_discrepancies`. Concedido SELECT ao papel da aplicação no Docker. O provisionamento aplica a permissão e a inicialização confere a leitura.
- [x] Consulta de totais executada com sucesso como `homolog_app`. Lint, build e inicialização da imagem em contêiner temporário passaram. Sem acesso à senha do jogador ou teste autenticado na conta pessoal.

### 31/12/2026 — Construção única por seleção

- [x] A pedido do usuário, estendido o retorno automático à seleção do tutorial para toda construção confirmada pelo servidor. Bloqueados envios repetidos durante a espera. Uma recusa permite tentar outro terreno.
- [x] Build TypeScript e lint dos dois arquivos alterados passaram. Em colônia temporária no Edge, Enter duplo enviou um único pedido por tentativa. Terreno ocupado manteve a ferramenta, a casa construída desativou o modo e o Enter seguinte não enviou nova obra.

### 31/12/2026 — Atributos por espécie e especializações

- [x] Centralizados os 23 perfis em `server/src/config/species.config.ts`. Vida obrigatória nas quatro classes. Coleta, mineração, economia de energia, capacidade de transporte, crítico e esquiva aplicados pelo servidor.
- [x] Reprodução v17. Fertilidade reduz pólen e o melhor bônus de cada atributo do par modifica geração, mutação, herança individual e pesos acima de comum. Mantidos os resultados já sorteados e as regras de fusão. Ficha e ninho atualizados.
- [x] 95 testes direcionados passaram, incluindo os novos casos de vida, combate, mineração e reprodução. Lint, typecheck e build passaram. No Edge, Aquafin com parceiro comum em ninho N1 mostrou 10 de água, 9 de pólen e 60 s. Desenvolvimento reiniciado e homologação Docker atualizada com validação interna HTTP, HTTPS e WebSocket.
- [ ] Etapa futura solicitada pelo usuário. Definir longevidade, envelhecimento e morte por velhice ou invasão em todas as classes. Por enquanto os pontos de vida são restaurados a cada expedição e nenhuma criatura morre permanentemente.

### 31/12/2026 — Identificadores das espécies

- [x] As 23 espécies usam o nome do jogo sem acentos e com inicial maiúscula. Validação no catálogo, configuração, interface, administração e testes atualizados. Preservados os arquivos de imagem e o histórico de auditoria.
- [x] Migração 007 aplicada em desenvolvimento e homologação Docker. Conferidas 8 e 99 referências respectivamente, sem IDs inválidos em criaturas, linhagens, ovos, ninhos e descobertas. Duas execuções em tabela temporária mantiveram a mesma revisão após a primeira conversão.
- [x] 102 testes direcionados passaram, incluindo administração e imagens. Lint, typecheck e build passaram. Servidores reiniciados.

### 31/12/2026 — Afinidades no painel de evolução

- [x] Incluídos ícones à esquerda dos retratos, com lista de materiais e explicação do bônus por lote ou da transmissão aos descendentes. O percentual vem do servidor. O botão de consulta é independente da ação de evoluir.
- [x] Build e lint do cliente passaram. No Edge, testados cursor, teclado, Escape e toque emulado a 360 × 740 com zero, uma e cinco afinidades. A dica permaneceu dentro da tela. Sem teste em aparelho físico.

### 31/12/2026 — Independência das melhorias do laboratório

- [x] A pedido do usuário, substituída a regra anterior que exigia Logística para melhorar o laboratório ao N2 e Engenharia ao N3. O servidor verifica nível da colônia, custo e limite da estrutura. As pesquisas mantêm seus pré-requisitos e benefícios. Atualizados os textos de progressão e os controles de melhoria.
- [x] Lint, build TypeScript e 11 testes de progressão passaram. Verificados N2 e N3 sem pesquisas, cobrança exata, recusa sem gasto por nível ou saldo insuficiente, pesquisas posteriores e progressão inicial até Engenharia. Sem alteração de dados salvos.

### 31/12/2026 — Minimizar o chat no desktop

- [x] Habilitado o botão de recolher e reabrir no desktop. O painel inicia aberto e lembra a preferência no navegador, separada da tela móvel. Mantidos o rascunho ao recolher e o indicador de mensagens novas.
- [x] Build e lint do cliente passaram. No Edge com chat exibido em sessão temporária, verificados clique, Enter, rascunho, recarga e início recolhido ao mudar para largura de celular. Sem envio de mensagens.

### 31/12/2026 — Espera excessiva após caminhar até uma fonte

- [x] Removido o acúmulo de ciclos por deslocamento na simulação e no contador. O carregamento de salvamentos descarta o campo antigo `approachTicks`. Mantidos o ciclo por espécie e nível, a fila da mina, os custos de energia e o descanso.
- [x] O trajeto de 26 s do Musguito deixou de gerar 234 s de espera e passou a indicar 4 s até a coleta. Simulado um salvamento com espera de 300 s, corrigida para 10 s. Conferidas extração após trajeto longo, entrega, estoque e equivalência online e offline. Atualizados testes que dependiam da espera extra. Passaram 111 testes direcionados, lint e build TypeScript.

### 31/12/2026 — Refino diário e Patrulha da semana

- [x] Um refino bem-sucedido libera o resgate de 1 selo até a meia-noite de Brasília. Atalho Ver refino no pergaminho. A Patrulha mantém a contagem exclusiva de vitórias e paga 5 selos e 75 XP. Resgates semanais já pagos permanecem encerrados.
- [x] Migração 008 aplicada em desenvolvimento e homologação Docker. Crédito diário único no registro de selos, validado junto ao estado da colônia. Simulação de mercado atualizada com 5 selos semanais, sem incluir as diárias.
- [x] Passaram 13 testes de progressão e economia, 2 de integração PostgreSQL, lint, typecheck e build. Corrigida a expectativa antiga de pólen do Aquafin no teste de contas. No Edge, verificados o atalho, o refino e o resgate sem mudança na Patrulha.

### 31/12/2026 — Meta de 30 cristais no Refino diário

- [x] A meta configurável em `dailyMission.crystals` substitui o refino único. O servidor soma os cristais produzidos, preserva as diárias concluídas pela regra anterior e mantém o resgate único de 1 selo separado da Patrulha.
- [x] Passaram 13 testes de progressão e 2 de integração PostgreSQL, lint, typecheck e build. Verificados o bloqueio com 29 cristais, 15 refinos eficientes, virada do dia, persistência e contador de 0/30 para 1/30 no Edge. Desenvolvimento e homologação Docker atualizados.

### 31/12/2026 — Centro, limites de construção e prazos

- [x] Centro cobra 80% da capacidade por recurso comum e 30% para cristais, sem selos. Mantido o XP. Depósitos e Engenharia afetam a capacidade. Limites por tipo e nível no servidor e no menu, com preservação dos excedentes antigos.
- [x] Valores iniciais em `progression.config.ts`. Incluído o Centro nos prazos. Materiais e XP exigidos são descontados ao iniciar. Nível, benefícios e XP da melhoria entram ao concluir. Prazos persistidos no JSON da colônia e processados na simulação offline. Obras independentes podem ocorrer em paralelo.
- [x] Passaram 113 testes de simulação e 2 de integração PostgreSQL, build, lint e typecheck. Verificados reconexão, concorrência, limites, custo com Engenharia e avanço até Engenharia sem injetar recursos. No Edge, conferidos o custo com capacidade 200 e o bloqueio do segundo depósito no N1.

### 31/12/2026 — Base de custo do Centro pelo limite de depósitos

- [x] O custo considera o Centro e todos os depósitos permitidos pelo nível atual, no maior nível disponível até N3. Inclui Engenharia quando pesquisada. Mantidos 80% dos recursos comuns, 30% dos cristais e nenhum selo. A capacidade real segue os depósitos concluídos. O painel mostra a base e avisa quando o estoque não comporta o custo.
- [x] N1 para N2 usa base 300 e N2 para N3 usa 600. Conferidos os valores antes e após construir depósitos, avanço até Engenharia sem injetar recursos e aviso no Edge. Passaram 15 testes de progressão, 2 de integração PostgreSQL, lint, typecheck e build.

### 31/12/2026 — Afinidade na última extração de cristal

- [x] O servidor calcula a afinidade sobre a carga base disponível. Um cristal restante rende dois com afinidade e espaço no centro. A mina desconta até o saldo disponível, sem ficar negativa.
- [x] Passaram 54 testes de criaturas e espécies, lint e build TypeScript. Cobertos disputa pela última unidade, entrega após retomada, mina vazia, ausência de afinidade e estoque cheio ou com uma vaga.

### 31/12/2026 — Coleção de peixes

- [x] Por prioridade do usuário, adicionados os 16 peixes aprovados. Cada carga de água coletada dá uma tentativa de 1%, inclusive no progresso offline. O servidor distingue a fonte das margens e aplica os pesos de `server/src/config/fishing.config.ts`. Vitória e Luar são exclusivos do lago, Gota e Opala da fonte.
- [x] Quantidade e primeira captura ficam no progresso JSON da colônia, sem migração SQL. O álbum lateral mostra silhuetas, cores, habitat, raridade, repetidos e progresso. Descobertas geram aviso. Os peixes não ocupam depósito nem concedem bônus.
- [x] Passaram 52 testes de pesca e criaturas, lint, build TypeScript, verificação de sintaxe e teste do álbum com DOM simulado. Alinhado o relógio do teste de mineração porque a realocação automática para água pode registrar uma captura.
- [x] Atualizada a homologação Docker após confirmar que o contêiner anterior não entregava o botão e retornava 404 para a imagem. Reconstruída a imagem e recriado apenas o jogo. Serviço saudável, catálogo com 16 espécies e chance de 1%. HTML, JavaScript, CSS e PNG verificados com HTTP 200 na porta 3002 local e pelo gateway da LAN.
- [ ] Conferir visualmente em desktop e celular e validar a persistência em PostgreSQL na homologação.

### 01/01/2027 — Exploração livre

- [x] A pedido do usuário, a exploração livre ganhou prioridade. Os encontros de F08 continuam disponíveis. O Posto de Exploração custa 40 madeiras e 25 pedras, tem limite de um por colônia e melhora até N5. São três saídas diárias por colônia, com virada às 00h de Brasília.
- [x] Mapas isométricos gerados pelo servidor com sete biomas, trilha garantida, rio, atalhos, minimapa, névoa, patrulhas, armadilhas e eventos. Seleção individual ou coletiva de um a três guerreiros, quatro comportamentos, habilidades manuais e recuperação de cinco minutos para caídos. A simulação não acumula horas de combate durante a desconexão.
- [x] O Centro na partida determina tamanho, dificuldade e pesos até N10. Há chance de ovos de todas as raridades e selos desde N1. Mímico só paga após a vitória. Abrir o baú permite continuar. Todos os sobreviventes devem voltar ao acampamento para guardar a mochila. Abandono preserva 50% dos materiais e derrota 25%, sem ovos ou selos. Excedentes podem ser recolhidos depois. Ajustes em `server/src/config/exploration*.ts`.
- [x] Passaram 30 testes de exploração, jogo, progressão e combate, além do teste PostgreSQL isolado de retomada e retorno simultâneo, lint, typecheck e build. Edge com dados fictícios verificou seleção e desenho do mapa em desktop e janela de 390 px. Migração 009 aplicada na homologação Docker, jogo saudável, zero divergências de selos. HTML, CSS e módulos HTTP 200 na porta 3002 local e na LAN.
- [ ] Avaliar duração, dificuldade e frequência de recompensas em partidas completas com jogadores. Validar gestos em aparelho físico. Cenário, ícones e animações de combate ainda são provisórios.

### 01/01/2027 — Movimento e gráficos da exploração livre

- [x] A equipe percorre até duas casas por segundo e uma sob chuva. O servidor verifica cada casa, interrompe o avanço diante de inimigos e processa armadilhas e eventos intermediários. A frequência de combate foi mantida. O cliente anima o trajeto confirmado, inclusive nas curvas, com os quadros de caminhada dos guerreiros.
- [x] Seleção direta no mapa, câmera acompanhando a unidade, arraste, zoom de 65% a 200% por botões, roda e pinça, minimapa navegável com indicação da área visível. Caminho e destino destacados, chuva e opção de movimento reduzido pelo sistema.
- [x] Nova folha provisória `client/assets/field.png` com 16 sprites de inimigos, baú, posto e eventos. Terreno, água, vegetação e obstáculos reaproveitam as artes da colônia com variações por bioma.
- [x] Build TypeScript, lint e 13 testes de exploração e sprites passaram. Verificados no Edge com partida fictícia o desenho e o zoom no desktop e em janela de 390 px. Pinça e desempenho em telefone físico ainda não validados.
- [x] Atualizado somente o jogo em homologação Docker. Contêiner saudável e arquivos de movimento, exploração e sprites conferidos na porta 3002 local e pela LAN. Sem migração nesta atualização.

### 01/01/2027 — Tutorial interativo e guia da colônia

- [x] Por solicitação do usuário, a bússola abre um guia permanente. Novas colônias começam com a apresentação. Contas anteriores acessam o guia quando quiserem. As quatro metas iniciais continuam disponíveis em aba própria.
- [x] Seis capítulos com 34 lições, 33 atalhos e sete perguntas. Os assuntos incluem as nove estruturas, recursos, transporte, profissões, afinidades, evolução, expansão, genética, mercado, missões, peixes, combate, exploração, comunidade, áudio e recuperação de conta. Os atalhos abrem os painéis reais e destacam controles, sem executar compras ou construções.
- [x] Custos e progresso usam os dados da colônia. Quando a estrutura existe, o atalho abre suas informações. A prática acompanha tarefas, construções e objetivos. Pausar ou concluir salva a posição no estado persistente da colônia. A navegação intermediária usa armazenamento local. Nenhuma migração SQL necessária.
- [x] Build TypeScript, lint e três testes do tutorial passaram. PostgreSQL em esquema isolado validou criação, pausa, nova sessão, conclusão e compatibilidade com conta antiga. Edge com dados fictícios percorreu as lições, perguntas e atalhos em desktop e janela de 390 px. Não houve teste em telefone físico.
- [x] Jogo atualizado em homologação Docker. Contêiner saudável e arquivos conferidos na porta 3002 local e pela LAN, considerando o prefixo de homologação no título do HTML.

### 01/01/2027 — Bruce, Guardião Ancestral

- [x] Incluído o bicho-pau da opção 4 como guerreiro raro no catálogo e nos sorteios de espécies. Genes de natureza e bicho-pau. Sem migração ou alteração das criaturas existentes.
- [x] Definido perfil defensivo com Carapaça, 33 de vida, 8 de ataque base, 2 de armadura, 4% de crítico e 12% de esquiva para representar a camuflagem.
- [x] Adicionada folha transparente própria em `client/assets/bruce.png` com repouso e três poses de caminhada para mapa, exploração e painéis.
- [x] Passaram compilação TypeScript, lint e 73 testes de espécies, sprites, genética, progressão, exploração e combate. Após refatorar a seleção da folha, corrigido erro de compilação e repetidos build, lint e os cinco testes de sprites. Homologação saudável com classe e raridade confirmadas no contêiner e PNG servido com HTTP 200. Animação em partida ainda sem validação manual.

### 01/01/2027 — Seleção de progenitores no ninho

- [x] Reproduzido no Edge o fechamento simultâneo da lista e do modal por clique externo. Durante a escolha do casal, o fundo deixa de fechar o menu. Voltar, fechar e Escape continuam disponíveis. A conclusão de uma melhoria no mesmo ninho atualiza a prévia sem descartar o casal.
- [x] Edge em cenário isolado com dados fictícios confirmou a seleção do segundo progenitor além dos limites do modal, a dispensa da lista, a passagem de N1 para N2 e o fechamento externo do menu comum. O clique direto na opção não reproduziu a falha original. Sem teste em telefone físico.
- [x] Compilação, lint e 34 testes de genética passaram. Homologação saudável e correção conferida em /game.js na porta 3002.

### 01/01/2027 — Vínculo de e-mail pelo celular

- [x] Corrigida a restrição que ocultava E-mail fora do computador da homologação. O servidor permite solicitar cadastro e troca pelos endereços configurados da LAN e do gateway público mediante sessão e senha atual. A confirmação continua local pelo Mailpit, com endereço de teste e link válido por 15 minutos. Mantidas as restrições de recuperação de senha.
- [x] Ajustados o rodapé compacto, a orientação no formulário e docs/DOCKER.md. Edge com telas simuladas de 320, 390 e 430 px confirmou os botões na mesma linha. Formulário testado com envio simulado, sem alteração de conta. Sem teste em celular físico ou confirmação de mensagem real nesta rodada.
- [x] Build e lint passaram. Homologação Docker atualizada e saudável. scripts/check-homolog.mjs verificou as permissões anunciadas por WebSocket na LAN e via gateway público testado internamente.

### 01/01/2027 — Limite do Posto de Exploração no workflow checks

- [x] Corrigida em tests/world.test.js a expectativa da execução 53238393176. O teste exige limite de um Posto no N1 e no N2 e verifica que recusar o segundo mantém a colônia intacta. As demais construções mantêm os testes de crescimento e preservação de excedentes. Nenhuma regra do jogo mudou.
- [x] Lint, typecheck, build e npm test passaram localmente. Dois testes de rede bloqueados pelo sandbox com EACCES passaram ao repetir a suíte com acesso local. Resultado de 172 aprovações, seis testes de banco ignorados e nenhuma falha. A execução remota ainda depende do envio da correção ao GitHub.

### 02/01/2027 — Bestiário por espécie

- [x] Bestiário no estilo do álbum de peixes, com uma ficha por espécie e contador de descobertas. Cada ficha exibe apenas retrato, nome e classe. Espécies ainda não obtidas têm silhueta preta e mantêm nome e classe visíveis.
- [x] Reutilizado o histórico de descobertas da colônia, que preserva espécies consumidas em fusões e exclui ovos ainda não chocados. Sem migração. README atualizado.
- [x] Compilação, lint e 39 testes de genética e sprites passaram. Edge com dados simulados mostrou 24 retratos, duas colunas em 390 px e quatro em 1150 px, sem transbordamento horizontal. A quarta descoberta atualizou a cor e o contador. Sem teste em telefone físico. Homologação Docker saudável com HTML, CSS e JavaScript conferidos na porta 3002.

### 02/01/2027 — Ordenação de Suas criaturas

- [x] Seletor por número original, classe em ordem alfabética ou raridade da lendária à comum. Empates preservam a ordem original. A preferência fica no navegador quando o armazenamento local está disponível. A lista mantém os números, os atributos e a seleção por indivíduo.
- [x] Build e lint passaram. Edge com seis criaturas simuladas em 320 e 1100 px confirmou as três ordens, os empates, a seleção após atualizar a lista e a associação dos atributos. Sem teste em telefone físico. Homologação Docker saudável e seletor conferido na porta 3002.

### 02/01/2027 — Raridade no bestiário

- [x] Cada ficha exibe a raridade abaixo da classe, inclusive nas silhuetas. Texto e borda usam as cinco cores do álbum de peixes. A descrição acessível também inclui a raridade.
- [x] Build e lint passaram. Edge em 390 e 1150 px confirmou os valores das 24 fichas, as cinco cores e as silhuetas com descobertas simuladas. Homologação Docker saudável, com JavaScript e CSS conferidos na porta 3002.

### 02/01/2027 — Informações de Suas criaturas

- [x] Removidos do painel os resumos de estoque dos depósitos, transporte e mina. Mantidos o estado individual, a escolha de tarefas e a consulta de estoque na estrutura. Somente o nome da raridade recebe a cor correspondente do bestiário.
- [x] Build e lint passaram. No Edge com dados simulados em 320 e 1100 px, verificadas as cinco cores, a palavra Épica em roxo no Ametilo N3 e as opções de coleta e transporte por classe. Sem teste em telefone físico. Homologação Docker saudável e arquivos conferidos na porta 3002.

## 9. Definição de pronto
Uma tarefa está pronta quando a implementação atende aos critérios, testes aplicáveis passam, documentação está atualizada e não há regressões conhecidas. Se um teste não puder ser executado, registrar motivo e manter a verificação pendente. Versões são marcos, não datas prometidas.
