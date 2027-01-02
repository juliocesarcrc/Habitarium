# Minimun — Protótipo 0.7

**Regras de reprodução v16 · 23 espécies · 4 classes**

Consulte o [roadmap](ROADMAP.md) para acompanhar as entregas e a [documentação do sistema](docs/SISTEMA.md) para localizar configurações, entender as regras e planejar alterações no servidor, no cliente ou no banco de dados.

## Requisitos
- Node.js 24 ou superior
- Navegador moderno

## Executar
1. Use um checkout local.
2. Abra um terminal na raiz do projeto, onde fica `package.json`.
3. Execute `npm ci`. Para salvar o progresso, configure e migre o PostgreSQL conforme a seção abaixo antes de iniciar.
4. Execute `npm start`.
5. Abra `http://127.0.0.1:3000`.

Para testar o multiplayer local, abra o endereço em duas abas ou em dois navegadores. Abra abas independentes sem duplicar a sessão. Com PostgreSQL, crie duas contas diferentes. O servidor mantém as colônias separadas e mostra a presença online.

## Acesso pela rede local

`npm start` e `npm run dev` aceitam conexões apenas neste computador, mesmo com um IP antigo no `.env`. Para testar em uma rede confiável, defina `LAN_IP` com o IPv4 privado da interface ativa (consulte `ipconfig`) e execute `npm run dev:lan`. Abra o endereço exibido em **Rede local** no outro dispositivo. A porta padrão é 3000.

O processo aceita a interface configurada e clientes da mesma sub-rede IPv4, além do acesso pelo próprio computador. Se o IP mudar, atualize o arquivo e reinicie. Com `LAN_IP` vazio ou indisponível, o jogo volta ao acesso exclusivo pelo próprio computador. HTTP e WebSocket estão sem TLS. Use apenas em rede confiável, sem encaminhar a porta para a internet.

## O que já funciona

Após a entrada, o jogo ocupa a janela do navegador. Os controles de zoom ficam no canto superior esquerdo e **Sair** fica junto à barra de XP. Clique ou toque em uma construção para abrir seu menu. Os avisos aparecem temporariamente sobre o mapa.

A colônia tem mapa isométrico procedural, sete construções disponíveis e cinco materiais. A barra superior mostra o saldo do centro e sua capacidade. A barra inferior mostra o nível e o XP. O material nos depósitos fica disponível para gastar após a entrega no centro.

### Atalhos do mapa

| Ícone | Onde usar |
| --- | --- |
| Bússola | Acompanhe **Primeiros passos**. A bússola desaparece ao concluir o tutorial. |
| Alto-falante | Ajuste o volume da música e dos efeitos. |
| Casa com sinal de mais | Abra **Construir**, consulte os custos e escolha uma estrutura. |
| Besouro | Abra **Suas criaturas** para ordenar por número, classe ou raridade, consultar atributos, definir tarefas. |
| Fichas de espécies | Consulte as espécies e suas classes no **Bestiário**. |
| Convergência | Compare resultados e chances antes de confirmar uma **Fusão**. |
| Mochila | Confira os ovos e seus estados. Só é possível excluir ovos **Guardados**. |
| Loja | Anuncie e compre ovos com selos no **Mercado de ovos**. |
| Pergaminho | Resgate missões em **Progresso da colônia**, incluindo 1 selo do Refino diário e 5 selos mais 75 XP da Patrulha da semana. |
| Duas pessoas, turquesa e dourada | Abra **Amigos** para gerenciar pedidos, amizades, visitas, bloqueados e notificações. O contador indica os pedidos recebidos. |
| Troféu dourado | Consulte o **Ranking de colônias** ao entrar com uma conta. |
| Elixir roxo | Abra **Pesquisa e evolução** para pesquisar, evoluir, refinar e trocar materiais na feira. |
| Mapa com X vermelho | Monte uma equipe para **Exploração e defesa** e consulte o último combate. |

Os atalhos se reorganizam em telas estreitas. Para escolher os pais, abra o menu do ninho. Para chocar um ovo, abra o menu da incubadora. A reprodução, o comércio e as ações da colônia são validados pelo servidor.

## Navegação durante a partida

Use **Tab** e **Shift + Tab** para percorrer os controles. Durante uma atualização, o foco acompanha a criatura, o jogador ou o anúncio selecionado, mesmo que a posição na lista mude. Quando a ação deixa de existir, o painel recebe o foco para que você possa continuar com **Tab**. Na lista de criaturas, **Shift + F10** abre o menu e **Esc** retorna à criatura.

## Menu das criaturas
Clique com o botão direito ou mantenha o toque sobre uma criatura no mapa. Também é possível usar Shift + F10 com a criatura selecionada no mapa ou em foco na lista. Se houver várias na mesma célula, use **Alternar criatura**.

Os ícones mostram vida, ataque, defesa, velocidade em casas por segundo, energia e redução do tempo das tarefas por raridade. A faixa de genética mostra o bônus de energia máxima e quanto veio do elemento e da forma. Para trabalhadores, escolha uma tarefa ou **Descansar** e clique em **Aplicar**. Use **Escolher destino** e clique na grama ou use as setas e Enter. Esc cancela. O menu também permite evoluir criaturas elegíveis, preparar um par para reprodução ou fusão e ajustar a equipe. Criaturas ocupadas no ninho podem abrir o menu do próprio ninho.

## Menu das construções
Clique com o botão direito sobre uma construção ou mantenha o dedo parado por pouco mais de meio segundo. Pelo teclado, selecione a célula com as setas e pressione Shift + F10. Use Esc ou clique fora para fechar.

O menu mostra nível, informações, custos de melhoria e ações disponíveis. A lista de construção indica a quantidade usada e o limite de cada tipo. A melhoria é paga ao iniciar e continua offline. Uma ampulheta identifica a obra e o menu informa o horário de conclusão. Para mover, escolha o destino na grama. A demolição exige confirmação e não devolve recursos. O centro é permanente. Os atalhos abrem os painéis de criaturas, estoque, pesquisa, evolução, reprodução, incubação ou defesa conforme a construção.

## Expandir o mapa

Abra **Construir → Expandir mapa**. Confira o tamanho, o saldo e o custo antes de confirmar. Cada expansão adiciona uma linha e uma coluna nas bordas inferiores. O centro, as construções e as fontes existentes conservam suas coordenadas. Uma nova fonte precisa ter caminho até o centro. Se a borda estiver completamente isolada, abra uma passagem e tente novamente. A tentativa recusada não gera cobrança.

O painel mostra **custo/saldo disponível**. Por exemplo, **Selos · 5/24** e **Cristais · 100/727** indicam que a compra custa 5 selos e 100 cristais. Após confirmar, sobram 19 selos e 627 cristais.

| Expansão | Tamanho | Selos | Cristais | Novo ponto de coleta | Nova mina de cristal |
| --- | --- | ---: | ---: | ---: | ---: |
| 1ª | 15 × 15 | 5 | 100 | 30% | 6% |
| 2ª | 16 × 16 | 6 | 110 | 30% | 6% |
| 3ª | 17 × 17 | 7 | 120 | 100% | 20% |
| 4ª | 18 × 18 | 8 | 130 | 30% | 6% |

Cada compra seguinte custa mais 1 selo e 10 cristais. A cada terceira expansão surge um ponto de coleta, mesmo se a anterior já tiver gerado um. Em colônias com a mina inicial, cada um dos cinco materiais tem 20% de chance quando surge um ponto. Uma mina adicional dá acesso à mesma reserva da colônia. Arraste um trabalhador para fixar a fonte desejada.

## Lago e montanhas
Cada colônia tem um relevo gerado a partir do seu identificador. A forma e o tamanho do lago e da serra variam dentro de setores opostos do mapa. Recarregar a página ou visitar a colônia mantém o mesmo desenho.

Arraste um trabalhador para ver os ícones de água e pedra na grama junto às bordas. Solte sobre um ícone para fixar o ponto de coleta. Para voltar à escolha automática do ponto mais próximo, atribua a tarefa no painel de criaturas. As fontes originais continuam disponíveis. As criaturas contornam a água e as montanhas.

## Som da colônia
Clique no ícone de alto-falante no canto superior direito do mapa, abaixo dos materiais, para abrir **Som da colônia** e ative **Efeitos sonoros**. Aguarde uma entrega no centro para ouvir o aviso de ganho. O navegador guarda a opção e os dois volumes. Após recarregar, clique na página para liberar os sons.

**Bosque dos Pequenos** (48 s) começa ao abrir a página e toca em repetição. Ao trocar de aba, a música pausa. Ao voltar, ela continua do mesmo ponto se estiver ativada. Se o navegador bloquear a reprodução automática, clique, toque ou pressione uma tecla em qualquer parte da página. Não é preciso abrir o alto-falante. Use **Desativar música** na tela de entrada ou no alto-falante do mapa. A opção fica salva neste navegador até você escolher **Ativar música**.

## Primeiros passos
A faixa inferior do mapa mostra o nível da colônia e o XP atual em relação à meta para o próximo nível. Clique no nível da barra de XP ou abra o menu do centro. Confira o custo e o saldo de cada material e confirme **Evoluir colônia**. O XP excedente fica para o próximo nível.

A evolução do Centro custa 100 XP por nível atual e 80% da capacidade total de madeira, pedra, água e pólen, mais 30% da capacidade de cristais. Não consome selos. O preço considera todos os depósitos permitidos pelo nível atual do Centro, no maior nível disponível (até N3), com o bônus de Engenharia quando pesquisado. Para N2, a base é 300 (Centro + 1 depósito N1), exigindo 240 de cada recurso comum e 90 cristais. Para N3, a base é 600 (Centro + 2 depósitos N2), exigindo 480 de cada recurso comum e 180 cristais. Construa e melhore depósitos até ter espaço para pagar. A configuração fica em [progression.config.ts](server/src/config/progression.config.ts). Estruturas e criaturas podem ser melhoradas até o nível da colônia, respeitando os limites próprios e os requisitos de pesquisa.

Abra o pergaminho na lateral direita do mapa para consultar **Progresso da colônia**. Depois das missões em andamento, use **Receber** para resgatar XP nas concluídas. As já resgatadas ficam no fim da lista.

Clique na bússola no canto superior esquerdo do mapa para abrir **Primeiros passos**. Use **Escolher terreno** e toque em uma célula livre de grama. Pelo teclado, use as setas com o mapa em foco e pressione **Enter** para construir ou **Esc** para cancelar. Resgate o XP da casa e do laboratório no guia, evolua a colônia para N2 e pesquise Logística. A janela pode ser fechada a qualquer momento. A bússola desaparece quando as quatro etapas estão concluídas.

## Como testar a progressão
Construa uma casa e um laboratório e resgate as duas metas pelo pergaminho. Confirme a evolução no centro e aguarde a conclusão. Abra **Pesquisa e evolução** pelo elixir roxo na lateral direita do mapa ou pelo laboratório. No nível 2, pesquise Logística. No menu do laboratório, clique em **Evoluir criatura**. A grade mostra as criaturas disponíveis para evoluir agora, com retrato, nível atual, próximo nível e custos. Use **Evoluir** no card desejado. A evolução individual também continua disponível em **Pesquisa e evolução**. As pesquisas concluídas ficam no fim da lista. Ao selecionar um reprodutor ou guerreiro, o seletor de tarefas fica desabilitado. Selecione um trabalhador para voltar a atribuir tarefas.

Para renovar cristais, atribua a coleta de água e use **Refinar**. A feira oferece uma troca por dia, renovada à meia-noite UTC. Melhorar o laboratório requer nível de colônia e recursos suficientes.

Edite `server/src/config/progression.config.ts` para ajustar custos, bônus, missões e XP. Preserve os IDs já usados em contas. Reinicie com `npm start` após editar. As regras de reprodução continuam separadas em `server/src/config/reproduction.config.ts`.

## Exploração e defesa
Abra **Exploração e defesa** pelo mapa com X vermelho na lateral direita do jogo. Toque nos retratos para selecionar até três criaturas e clique em **Explorar** no Bosque de névoa. A primeira criatura selecionada na ordem da lista recebe os ataques. A primeira vitória de cada encontro concede XP e um achado exclusivo. A Resina lunar abre o Pântano azul e o Sal azul abre a Serra de vidro. Evolua os dois trabalhadores para enfrentar o guardião. Vitórias em **Treinar** contam para a Patrulha da semana, sem repetir o prêmio do encontro.

Construa uma torre para **Defender** a colônia contra o enxame. Cada nível da melhor torre absorve dois pontos por golpe na defesa. Expanda o último resultado para ver o dano por rodada. Contas salvam as vitórias, os achados e o último relatório. Ajuste atributos e encontros em `server/src/config/combat.config.ts`. Mantenha os IDs dos encontros para preservar o progresso.

## Limitações importantes
- Este é um protótipo técnico, não o jogo final.
- Sem DATABASE_URL, a partida é de convidado e fica somente na memória. Não há transferência de convidados para contas.
- A conexão multiplayer funciona entre clientes que acessam o mesmo servidor.
- Uso restrito ao desenvolvimento local. Não há TLS, PvP ou visitas interativas.
- O sistema de fusão e as chances são experimentais.
- O mapa jogável usa animações de caminhada e voo. Durante o carregamento ou se uma imagem falhar, o mapa mantém formas e símbolos de reserva.

## Estado do desenvolvimento

As fases F09 e F10 estão concluídas. A F11 está em homologação local. A venda de selos por dinheiro real permanece desativada. Consulte o [roadmap](ROADMAP.md), o [documento de design](GDD.md) e o [contrato de arte e áudio](docs/recursos-visuais-e-audio.md).

### Homologação em Docker

Para trabalhar em outro local, use `npm run homolog:docker`. Os IPs salvos e o certificado externo ficam reservados aos [modos de rede explícitos](docs/DOCKER.md#troca-de-local). O serviço em execução mantém o modo anterior até você pará-lo ou iniciá-lo em outro modo.

Para testar a recuperação de senha, entre no jogo, clique em **E-mail** e confirme um endereço terminado em `.test` na [caixa local](http://127.0.0.1:8025/). Consulte o [passo a passo e os limites da caixa compartilhada](docs/DOCKER.md#e-mail-e-recuperação-de-senha).

Abra o [painel administrativo do Docker](http://127.0.0.1:3003/admin) com uma conta autorizada. Consulte o [guia de operação do Docker](docs/DOCKER.md) para atualizar o jogo, gerenciar administradores, verificar logs e exportar o banco.

Com Node.js 24 ou superior, dependências instaladas por `npm ci` e Docker Compose com contêineres Linux, execute `npm run homolog:docker`. O comando prepara credenciais, valida o Compose, compila a imagem, inicia PostgreSQL, aplica as migrações e verifica o jogo em [127.0.0.1:3002](http://127.0.0.1:3002). A primeira execução precisa baixar as imagens e dependências.

Use `npm run homolog:docker:validate` para conferir a configuração sem iniciar os serviços. Para parar preservando o volume, execute `npm run homolog:docker:stop`. Guarde o arquivo gerado `.env.homolog.docker` junto aos segredos do ambiente. A perda das credenciais exige recuperação antes de reutilizar o banco.

O arquivo `compose.homolog.yaml` é independente do `compose.yaml` de desenvolvimento. Consulte [Ambiente](docs/SISTEMA.md#1-ambiente) para as portas e o teste de HTTPS local.

## Verificação local
Execute npm run lint, npm run typecheck e npm test (inclui npm run build). npm start recompila e lê PORT do arquivo .env opcional. No PowerShell use npm.cmd. Se 3000 estiver ocupada, configure PORT=31981 no .env e abra http://127.0.0.1:31981.

Por padrão, o servidor aceita conexões apenas deste computador. Consulte [Acesso pela rede local](#acesso-pela-rede-local) para habilitar a LAN. A sessão anônima em sessionStorage permite retomar a partida na mesma aba por até 30 minutos após desconexão, enquanto o processo estiver vivo. Limite provisório de 256 sessões em memória. O renderizador JS continua fora da verificação estática de tipos.

### Arquivos locais

- Edite os fontes em `client/`, `server/` e `shared/`. O servidor usa os módulos compilados de `dist/` e lê as artes e a música de `client/assets/`.
- O Git ignora `node_modules/`, `dist/`, `.env` e `.pgdata/`. Mantenha `package-lock.json` para que `npm ci` instale as versões registradas.
- Os testes automatizados ficam em [tests/](tests/). Consulte o [atlas](docs/sprites.html) para revisar as aparências.

### Histórico da auditoria inicial

Em 26/12/2026, a revisão `9387d07` foi executada com Node 26.15.1 e npm 11.21.3 na porta 31981. A auditoria identificou limitações na identidade dos jogadores, no tratamento de nomes, na persistência e na validação de ações. Naquela revisão, o Git ainda rastreava dependências instaladas. O histórico de correções está no ROADMAP.md.

## PostgreSQL local para desenvolvimento

Para ativar o modo persistente, configure DATABASE_URL e reinicie o servidor após migrar. Em uma cópia de .env.example chamada .env, preencha POSTGRES_PASSWORD e DATABASE_URL usando a mesma senha local. Com Docker Compose, execute `docker compose up -d --wait db`. Também é possível usar um banco vazio dedicado no PostgreSQL 17 instalado localmente e configurar apenas DATABASE_URL.

Execute `npm run migrate` duas vezes. A segunda execução deve aplicar zero migrações. O script verifica a ordem e o checksum dos arquivos em server/migrations e usa uma transação com bloqueio para serializar execuções. Crie um novo arquivo numerado para cada alteração.

Para incluir o teste SQL, defina TEST_DATABASE_URL no ambiente do processo apontando para um banco de testes já migrado. Em PowerShell, se DATABASE_URL estiver exportada e apontar para esse banco, execute `$env:TEST_DATABASE_URL=$env:DATABASE_URL` e `npm.cmd test`. Use um banco dedicado com permissão para criar esquemas. A suíte usa rollback e esquemas temporários exclusivos, removidos ao final. Sem a variável, quatro testes de integração são pulados. Para parar o serviço Compose preservando o volume, use `docker compose stop db`.

## Contas locais

Com DATABASE_URL configurada, escolha um nome de 3 a 32 letras ASCII, dígitos ou sublinhados e uma senha de 12 a 128 caracteres. Clique em **Criar conta**. O nome é normalizado para minúsculas. Ao retornar, use **Entrar**. **Sair** revoga a sessão atual. Cada aba guarda o token em sessionStorage por até 12 horas. Fechar a aba não revoga o token no servidor.

O servidor limita cadastro e login a 6 tentativas por nome e 30 por IP a cada minuto no processo atual. O cliente envia intenções pelo WebSocket local. Custos, propriedade e saldo são validados no servidor. O salvamento ocorre a cada ação aceita e ciclo de produção. Cada ação usa o próximo commandId da colônia. Um número fora de ordem recebe STALE e o estado atualizado.

## Administração local

Com o PostgreSQL migrado, abra [Administração](http://127.0.0.1:3000/admin) no computador do servidor. Entre com as credenciais de uma conta autorizada. A sessão administrativa dura 30 minutos e é separada da partida.

Para autorizar ou remover um administrador, use o terminal na raiz do projeto. Substitua `usuario` pelo nome de uma conta existente. A remoção invalida as sessões do painel dessa conta.

```powershell
npm.cmd run admin -- grant usuario
npm.cmd run admin -- revoke usuario
```

Busque por usuário, colônia ou ID. É possível conceder de 1 a 10.000 selos ou de 1 a 20 ovos ou criaturas por ação. Para ovos e criaturas, escolha uma espécie na lista ordenada por raridade e depois por nome. Confira as vagas disponíveis. Ovos chegam guardados e criaturas chegam no nível 1.

Confira a conta, escolha a ação, preencha o motivo e revise os dados antes de confirmar. O painel registra o histórico das ações e permite consultar denúncias, saldo e extrato. A suspensão termina automaticamente ou por reativação manual. O banimento dura até a reativação. Ambos encerram as sessões do jogo e preservam a colônia. Contas administrativas precisam perder o privilégio antes de ser bloqueadas.

## Como jogar na grade

Use **Selecionar** e toque na base de uma construção para ver o nível e as opções de edição. Para construir, abra **Construir** (casa com sinal de mais na lateral direita do mapa), escolha o edifício e toque em grama livre. Para sair do modo de construção, pressione Esc no mapa ou abra **Construir** e escolha **Selecionar**. Água e rochas bloqueiam a construção. Para reposicionar, use **Mover** e escolha o destino. **Selecionar** cancela o movimento. O centro é fixo. Remover exige confirmação e não devolve materiais.

Use a roda do mouse sobre a colônia, faça pinça com dois dedos ou use + e − para ajustar o zoom entre 100% e 400%. Arraste o mapa ampliado com o mouse ou o dedo. Toque na porcentagem para ver a colônia inteira.

No modo **Selecionar**, clique ou toque em uma criatura para selecioná-la também no painel. Se houver um contador, toque de novo para alternar entre os indivíduos da célula. Abaixo do mapa aparecem o nome, o número, a classe e o nível. Trabalhadores coletam e transportam. Carregadores se dedicam ao transporte.

Para mover uma criatura no modo **Selecionar**, arraste o indivíduo visível até a grama. A prévia verde indica terreno permitido e a vermelha indica bloqueio. O servidor confirma se há caminho. Em uma pilha, selecione primeiro quem vai sair. Pressione Esc, solte fora do mapa ou inicie uma pinça para cancelar.

Na grama o trabalhador pausa a tarefa. Solte sobre uma fonte para iniciar ou trocar a coleta. Se estiver carregando recursos, ele entrega antes de seguir a nova ordem. Se o centro encher, o trabalhador descarta a coleta nova que não couber. Para cargas retiradas de depósitos, consulte [Transporte dos depósitos](#transporte-dos-depósitos). Reprodutores ocupados ficam no ninho até terminar a geração.

A capacidade inicial é de 200 por recurso. Cada nível de depósito adiciona 100, ou 150 após pesquisar Engenharia. Não é possível remover um depósito se isso causar perda de recursos. Contas persistentes recebem até 60 ciclos completos de 10 segundos por ausência, respeitando a capacidade disponível antes da próxima ação. Os valores são provisórios.

## Ranking, chat e denúncias

Para atualizar uma instalação antiga, execute `npm run migrate` antes de iniciar o servidor. A migração 002 cria a tabela de denúncias. Entre com uma conta e clique no ícone de duas pessoas à direita do mapa para abrir **Amigos**.

- O **troféu dourado** à direita do mapa abre o ranking das 20 primeiras colônias por nível e XP atual, inclusive offline. Reabra ou use **Atualizar ranking** para consultar novamente.
- **Chat geral** fica aberto no canto inferior esquerdo no computador. No celular, toque em **Chat** acima do XP para abrir e na seta para baixo para minimizar. O ponto laranja indica mensagens novas. Minimizar preserva a conversa e o texto em edição. Ajuste a **Opacidade** do fundo entre 20% e 100%. O navegador guarda a preferência. Pressione Enter ou a seta para enviar e clique em **•••** para ver opções de amizade, visitas, bloqueio e denúncia. Até 200 caracteres por mensagem e 10 envios por minuto entre todas as abas. A conexão mantém as últimas 30 mensagens. Recarregar limpa essa lista.
- **Denunciar** ao lado de uma mensagem inclui o texto original. No painel de amigos, a denúncia registra somente o alvo e o motivo. São aceitas até cinco denúncias por hora por conta. A revisão é manual na tabela `player_reports`. Não há punição automática.
- **Bloquear** encerra amizade, convites e visitas entre as contas. As duas deixam de receber novas mensagens entre si. O ranking e o mercado continuam públicos. Para voltar a interagir, abra **Bloqueados** e escolha **Desbloquear**. Cada jogador controla sua própria lista.

## Multiplayer local e visitas

No **Chat geral**, clique em **•••** na mensagem de outro jogador e escolha **Enviar pedido de amizade**. Quem recebe o convite pode aceitar ou recusar, e quem envia pode cancelar. O destinatário precisa estar online no envio. Convites pendentes, amizades e as últimas 30 notificações, inclusive de venda de ovos, ficam salvos na conta. Marcar as notificações como lidas mantém o histórico.

A amizade não concede acesso à colônia. Em **Amigos**, escolha **Remover amizade** e confirme. As duas contas perdem as permissões de visita entre si.

Em **Amigos**, escolha **Permitir visita** para liberar seu mapa para aquele amigo, inclusive quando você estiver offline. Ele poderá clicar em **Visitar** para consultar o último mapa salvo. A permissão vale em um só sentido e permanece após sair ou reiniciar o servidor. Você pode conceder e revogar o acesso mesmo quando o amigo está offline. A janela mostra apenas o terreno, as fontes e as construções. Para atualizar, feche e abra a visita. A consulta não processa produção nem altera a colônia. Recursos, credenciais e dados das criaturas ficam fora da resposta.

Use **Revogar visita** para encerrar a permissão. Remover a amizade ou bloquear também elimina o acesso. Para quem ainda não é amigo, o menu do chat permite visitas temporárias enquanto ambos estão conectados. Ao aceitar uma amizade, autorize novamente se quiser manter o acesso. A revogação fecha a janela no cliente e impede novas consultas. Informações já recebidas podem ter sido copiadas pelo visitante.

Para testar sincronização, abra duas sessões da mesma conta. Ações confirmadas geram uma revisão no banco. O navegador recebe uma cópia inicial e depois os campos alterados. Se faltar uma atualização, o cliente solicita o estado completo. A reconexão usa a sessão da aba e não reenvia automaticamente comandos pendentes. Convidados usam estados completos e não participam de visitas.

O limite de entrada por conexão é de 20 mensagens por segundo e 2 KiB por mensagem. Esta versão usa um único processo local para coordenar presença e permissões.

## Trabalhadores e moradia

Clique no ícone de besouro acima da fusão para abrir **Suas criaturas**. Em mapas estreitos, o besouro fica ao lado do alto-falante. Selecione um trabalhador e escolha uma tarefa. A cor da raridade segue o Bestiário. Para conferir o estoque de um depósito, abra a estrutura no mapa. Feche com **Esc**, **×** ou um clique externo. O círculo no mapa identifica o indivíduo selecionado. A colônia começa com um coletor de madeira, um de pedra e um reprodutor. Os pontos de coleta são renováveis.

O servidor sorteia quatro pontos de coleta uma única vez ao criar a colônia. As posições ficam salvas e não mudam ao entrar novamente, construir, esgotar a mina ou reiniciar o servidor. Colônias anteriores mantêm os pontos que já usavam.

| Imagem | Recurso | Célula em novas colônias |
| --- | --- | --- |
| Árvore | Madeira | Sorteada |
| Rochas com musgo | Pedra | Sorteada |
| Nascente | Água | (5, 9) |
| Flores amarelas | Pólen | Sorteada |
| Mina violeta | Cristais | Sorteada |

Para minerar, selecione **Cristais** na tarefa de um trabalhador. A mina guarda cinco cristais e recupera uma unidade a cada dois minutos até encher. Para um trabalhador comum, uma extração leva três ciclos no local (30 s no nível 1, 24 s no nível 2 e 18 s no nível 3), além do deslocamento e de eventuais descansos. O saldo aumenta apenas na entrega. Abaixo do seletor aparecem as coordenadas e a reserva da mina.

**Bônus individuais (IVs).** A lista e o menu mostram a base e o bônus em verde, como **Energia 12 + 1**. O saldo disponível aparece separado do máximo. Novas criaturas iniciais e concessões administrativas recebem sorteios independentes. Em ovos e fusões, cada atributo tem 75% de chance de vir de um dos pais, com chances iguais entre eles. Nos outros 25%, há um novo sorteio. Criaturas e ovos anteriores à v15 preservam seus valores. Se o pai escolhido não tiver IVs, o servidor sorteia o atributo.

Os limites em [individual.config.ts](server/src/config/individual.config.ts) são +4 de vida, +2 de ataque, +1 de defesa, +1 casa por segundo e +1 de energia máxima. A velocidade afeta apenas o deslocamento. O ovo mantém os bônus em segredo até nascer, inclusive se for vendido.

**Energia.** O menu mostra a energia atual e a máxima. A capacidade básica de cada nível é definida em [energy.config.ts](server/src/config/energy.config.ts).

| Raridade | N1 | N2 | N3 |
| --- | ---: | ---: | ---: |
| Comum | 12 | 14 | 16 |
| Incomum | 15 | 17 | 19 |
| Rara | 18 | 20 | 22 |
| Épica | 22 | 24 | 26 |
| Lendária | 27 | 29 | 31 |

Cada gene diferente do padrão da espécie acrescenta 1 ponto ao máximo. Um Brotim N3 com elemento luz e forma musgo recebe 1 ponto pelo elemento e chega a 20 ou a 21 com o bônus individual de energia. Ovos e fusões geram criaturas com energia completa. Evoluir aumenta o limite e preserva o saldo atual.

### Afinidades de material

Cada criatura pode ter de zero a cinco afinidades. Consulte os ícones no menu da criatura. Cada material correspondente rende **50% a mais por lote**, arredondando para cima. Um trabalhador que coleta 6 de água passa a coletar 9 se tiver afinidade com água. Um carregador com essa afinidade leva até 18 de água e continua levando até 12 de madeira se não tiver afinidade com madeira. Se restar apenas 1 cristal na mina, a afinidade permite levar 2 quando há espaço no estoque. A reserva fica em zero e uma mina vazia não gera bônus.

Nos ovos e nas fusões, cada afinidade de cada pai tem uma tentativa independente. Se os dois transmitirem a mesma afinidade, o bônus vale uma vez. Uma mutação pode acrescentar um material que nenhum dos dois possui. Nos ovos, a raridade do filho altera a herança e a mutação conforme a tabela. Nas fusões, a herança é de 75% por afinidade de cada pai, e a mutação segue a mesma tabela. Qualquer espécie pode ter qualquer combinação ou nascer sem afinidades.

| Raridade do filho | Herança por afinidade de cada pai | Mutação por filho |
| --- | ---: | ---: |
| Comum | 20% | 5% |
| Incomum | 35% | 12% |
| Rara | 50% | 25% |
| Épica | 65% | 40% |
| Lendária | 80% | 60% |

As criaturas iniciais de uma nova colônia usam a chance de mutação. Em colônias anteriores à v11, o gene de água ou cristal já existente passa a conferir a afinidade correspondente. O elemento e a forma continuam determinando o bônus genético de energia.

**Descanso e cabana.** Caminhar não gasta energia. Cada coleta concluída ou retirada do depósito custa 1 ponto por lote. Entregar o lote custa mais 1 ponto. Ao chegar a zero, a criatura dorme onde estiver. A respiração e os “Zzz” indicam o sono.

Construa uma **Cabana** com 30 de madeira e 10 de pedra. Arraste uma criatura cansada até ela ou use **Escolher destino** e selecione a cabana. A cada 10 segundos de simulação, a criatura recupera 4 pontos no chão ou 8 na cabana. Ao completar a energia, ela retoma a tarefa e entrega a carga pendente. Cada cabana acomoda uma criatura por vez. O menu indica se está livre (0/1) ou ocupada (1/1). Aguarde a saída da criatura para mover ou demolir a estrutura.

**Fila da mina.** Com um cristal disponível, só o primeiro trabalhador da fila vai minerar. Quem extrai volta ao fim. Enquanto aguarda, o trabalhador coleta temporariamente o material acessível com menor saldo e espaço no centro. Ao chegar sua vez, termina a entrega em andamento e volta à mina. Sem alternativa, recupera energia. A indicação **Na fila da mina** aparece junto da tarefa temporária. Escolher outra tarefa, pausar ou mover o trabalhador para a grama cancela a fila.

Ajuste os valores em `server/src/config/mining.config.ts`. A posição preferida só é usada para recuperar uma mina ausente em um salvamento antigo.

### Transporte dos depósitos

Com um laboratório, use **Realizar fusão** com dois indivíduos livres para gerar uma criatura aleatória. A fusão consome ambos os pais, 2 cristais e 15 de pólen. Confira o aviso antes de confirmar. Ele mostra o risco de ficar sem trabalhador ou reprodutor e avisa se restará uma única criatura. Se Aquafin for seu único reprodutor, prepare outro antes para continuar gerando ovos.

Carregadores começam transportando automaticamente. A classe é permanente. Trabalhadores também podem receber a tarefa **Transportar ao centro**, com capacidade menor. Antigos carregadores passam a Cargol ou Nébul conforme a raridade, preservando identidade, genes, nível e carga.

Só o centro credita materiais no saldo disponível. Clique com o botão direito no depósito ou mantenha o toque para ver os ícones e as quantidades logo abaixo do nome. O painel de criaturas também mostra os itens por depósito. Só aparecem materiais com pelo menos uma unidade. Cada depósito guarda até 100 unidades por recurso e por nível, ou 150 com Engenharia. Se a carga não couber, a criatura procura outro ponto de entrega. Mover o depósito preserva os materiais. Esvazie-o antes de remover.

| Função | Unidades por viagem sem / com afinidade | N1 | N2 | N3 |
| --- | ---: | ---: | ---: | ---: |
| Carregador | 12 / 18 | 3 s | 2 s | 1 s |
| Trabalhador | 6 / 9 | 10 s | 8 s | 6 s |

Enquanto aguardam a regeneração da mina, material no depósito ou espaço no estoque, trabalhadores e carregadores recuperam até 4 pontos de energia a cada 10 segundos, até a energia máxima individual.

Os tempos da tabela são de criaturas comuns e cobrem apenas o carregamento de um recurso no depósito. Os valores ficam em `transportRules` em `server/src/workTiming.ts`. Cada retirada inicia uma viagem direta ao centro. As retiradas descontam do espaço livre as cargas em trânsito do mesmo material. Se o centro encher no caminho e houver outro material para transportar, a criatura devolve o excedente a um depósito com espaço e busca o outro material. Sem destino para a carga, ela aguarda sem perder recursos.

### Tempo por raridade

Em [task-speed.config.ts](server/src/config/task-speed.config.ts), a redução de tempo é de 0%, 10%, 20%, 30% ou 40%, de comum a lendária. Ela incide sobre a coleta, a mineração e o carregamento após o ajuste de nível. Na geração de ovos, o ninho usa a média dos tempos dos dois pais antes do desconto da estrutura. A incubação depende do ovo. Deslocamento, descarga e combate por turnos mantêm suas regras.

### Coleta e descarga

O trabalhador busca a fonte e leva a carga até uma célula ao lado do centro ou de um depósito. A descarga no centro leva um segundo de simulação a partir da chegada. Nos depósitos secundários, a descarga leva dois segundos após a chegada. O ícone acima da criatura mostra o recurso em coleta, com barra verde e tempo estimado. A barra dourada indica descarga. A lista **Suas criaturas** também mostra os segundos restantes para cada indivíduo, inclusive quando ocupam a mesma célula. Para cargas coletadas nas fontes, ao mudar de tarefa ou escolher **Descansar**, o trabalhador entrega o que couber e descarta o excedente. Se o estoque da carga já estiver cheio, a nova ordem vale imediatamente.

Quando o estoque do recurso em coleta enche, o trabalhador procura o recurso comum com menor saldo e caminho disponível. Se nenhum estiver disponível, tenta coletar cristais em uma mina com reserva. Sem alternativa, aguarda até que a coleta seja possível. Quem está em pausa manual continua em pausa. Se aparecer **Sem caminho**, libere a rota movendo construções. Uma construção antiga sobre uma fonte também precisa ser movida para liberar a coleta.

O centro oferece quatro vagas. Cada nível de casa adiciona duas. Cada fusão libera uma vaga, mesmo com a população no limite. As colônias antigas mantêm todos os indivíduos mesmo se ultrapassarem o limite.

O servidor salva posição, tarefa, energia e carga junto com o inventário para contas persistentes. O movimento avança a cada segundo. O limite de produção offline é de 10 minutos. Criaturas podem compartilhar células. Um contador indica a ocupação de uma célula compartilhada. A criatura selecionada fica visível no grupo. Ative a preferência de movimento reduzido do sistema para visualizar apenas as posições confirmadas.

## Configurações do jogo

Os arquivos de balanceamento ficam em [server/src/config/](server/src/config/). Depois de editar, reinicie o servidor com `npm start` e recarregue o jogo. A compilação gera as cópias em `dist`.

| Arquivo | O que ajustar |
| --- | --- |
| [affinities.config.ts](server/src/config/affinities.config.ts) | Herança, mutação e bônus por material |
| [combat.config.ts](server/src/config/combat.config.ts) | Atributos, habilidades e encontros |
| [egg-probabilities.config.ts](server/src/config/egg-probabilities.config.ts) | Chances dos ovos e bônus dos pais |
| [energy.config.ts](server/src/config/energy.config.ts) | Energia máxima por nível e raridade e bônus de elemento e forma |
| [expansion.config.ts](server/src/config/expansion.config.ts) | Custos, garantia e probabilidades da expansão. Alterar o preço em selos exige também uma nova migração. |
| [fusion.config.ts](server/src/config/fusion.config.ts) | Chances por raridade, herança, custo e requisitos das fusões |
| [mining.config.ts](server/src/config/mining.config.ts) | Reserva, extração e regeneração da mina |
| [progression.config.ts](server/src/config/progression.config.ts) | Níveis, evolução, pesquisa e recompensas |
| [reproduction.config.ts](server/src/config/reproduction.config.ts) | Classes, genes, reprodução, incubação e mercado de ovos |
| [task-speed.config.ts](server/src/config/task-speed.config.ts) | Redução do tempo das tarefas por raridade |

## Ajustar as fusões

Edite [fusion.config.ts](server/src/config/fusion.config.ts). Ajuste `affinityInheritancePercent` de 0 a 100. Com 75, uma afinidade presente nos dois pais tem 93,75% de chance de passar ao filho. Cada material aplica o bônus uma única vez.

Dois indivíduos distintos, inclusive da mesma espécie, podem gerar qualquer espécie. Some os pontos de raridade dos pais (comum 0, incomum 1, rara 2, épica 3, lendária 4). Em `rarityPercent`, ajuste a linha correspondente à soma, de 0 a 8. Cada linha deve totalizar 100%. Dois comuns têm 35% de chance de rara ou superior, dois raros têm 67% e dois lendários têm 92%. O servidor divide a chance de cada raridade igualmente entre suas espécies. Abra a raridade no modal para ver os retratos e as chances individuais.

Use ponto decimal e até duas casas. Os campos `cost`, `requiredBuilding` e `xp` valem para todos os pares. Use `null` em `requiredBuilding` para dispensar a construção. Reinicie com `npm start` e recarregue o jogo para ver as chances atualizadas.

## Ajustar a reprodução

Para ajustar as chances dos ovos e o bônus por raridade, edite [egg-probabilities.config.ts](server/src/config/egg-probabilities.config.ts) e reinicie com `npm start`. Os números são porcentagens com até duas casas decimais. O bônus por nível é um percentual inteiro. O servidor calcula a parcela comum e rejeita totais acima de 100% mesmo com o bônus máximo. A alteração só vale para novas gerações.

Para as demais regras, edite [server/src/config/reproduction.config.ts](server/src/config/reproduction.config.ts) e reinicie o servidor com `npm start`. Recarregue a página. Os arquivos em `dist` são gerados na compilação.

| Campo | Efeito |
| --- | --- |
| `mutationPercent` | Chance por gene. Use 1 para 1% ou 0.5 para 0,5%. |
| `firstParentGenePercent` | Chance de cada gene vir do primeiro progenitor. |
| `egg.generationSeconds` | Tempo de geração por raridade dos pais. Usa a média dos dois tempos. |
| `egg.nestDiscountPercent` | Desconto percentual do ninho nos níveis 1, 2 e 3. |
| `egg.nestCost` e `egg.incubatorCost` | Custos de construção do ninho e da incubadora. |
| `fixedRoles` | Classe obrigatória de cada espécie, inclusive para criaturas salvas, ovos antigos e fusões. |
| `egg.incubationSeconds` | Duração em segundos por raridade para novos ovos, em ordem crescente. |
| `egg.firstParentSpeciesPercent` | Chance de herdar a espécie do primeiro progenitor quando o ovo segue a herança parental. |
| `egg.cost` | Recursos cobrados por ovo. Use inteiros não negativos. |
| `egg.requiredRole` | Um reprodutor é obrigatório para gerar ovos. |
| `egg.xp` | XP concedido na confirmação. |
| `spawn` | Posição preferencial de nascimento. |
| `population`, `laboratoryCost` e `founderGenes` | Vagas, custo do laboratório e genes iniciais. |

Use ponto decimal e até duas casas nas porcentagens. Ovos já criados mantêm o prazo, custo e resultado registrados. Os testes de balanceamento incluem valores esperados para a configuração padrão.

Se o mapa abrir com aviso de versão anterior, encerre o processo antigo no terminal dele com Ctrl+C, execute `npm start` e recarregue a aba. O servidor atual completa os campos ausentes em colônias antigas no carregamento. Não é necessário apagar dados.

## Reprodução e fusão

Para reprodução ou fusão, escolha duas criaturas diferentes pelos números da lista. Para fundir, clique no ícone **Realizar fusão** no centro da borda direita do mapa ou use o menu da criatura. Os seletores do ninho e da fusão mostram retrato, nome, número, raridade, classe e afinidades de cada criatura. Cada resultado possível mostra retrato, nome, classe, raridade e chance. Use **Cancelar**, **Esc** ou clique fora da janela para sair sem fundir. Aguarde a entrega de cargas pendentes. Confira os nomes e marque a confirmação antes de fundir. A fusão remove os dois pais permanentemente e cria uma criatura de nível 1.

1. Construa um **Ninho** com 20 madeiras e 10 pedras. Clique no ninho livre e escolha **Escolher pais e reproduzir**. Os dois seletores aparecem dentro do menu flutuante. **Voltar ao ninho** retorna às ações da construção. Abra **Chances e incubação** para ver o ícone, a probabilidade e o tempo de incubação de cada raridade. Em **Se o ovo for comum**, as porcentagens ao lado dos retratos indicam a chance de cada espécie entre os ovos comuns.
2. Escolha o Aquafin reprodutor e um trabalhador. **Gerar ovo** custa 10 de água e 10 de pólen e reserva uma vaga. Os reprodutores escolhidos ficam no ninho até o fim. Cada geração simultânea exige outro ninho, um reprodutor livre e uma vaga.
3. O ovo pronto fica guardado. Clique na **mochila** abaixo do ícone de fusão, à direita do mapa. Selecione um ovo para consultar a raridade, a situação e o tempo de incubação. Os ninhos em produção aparecem separadamente. Você pode mantê-lo guardado, anunciá-lo, excluí-lo ou construir uma **Incubadora** com 20 madeiras e 15 pedras. No modo **Selecionar**, clique na incubadora e depois em **Incubar ovo**. Dentro do menu, escolha o ovo pelo número, ícone, raridade e tempo. Clique em **Iniciar incubação** para confirmar ou **Voltar à incubadora** para retornar às ações da construção. Cada incubadora recebe um ovo de cada vez. O ovo fica intransferível.
4. A espécie determina a classe. Veja as 23 espécies no [atlas de criaturas](docs/sprites.html) e o [plano das artes](docs/artes-classes.md). Geração e incubação continuam offline.

Ao combinar Aquafin com um trabalhador comum, a chance de outro Aquafin é 41,99%. Com dois Aquafin distintos, é 83,98%. Em ambos os casos há também 1% de chance de Cristalume, outro reprodutor.

Dois pais comuns geram um ovo em 60 segundos no ninho N1, 51 no N2 e 42 no N3. Esses tempos antecedem a incubação. Estruturas ocupadas ficam bloqueadas para mudança, remoção e melhoria.

- **Fusão** — construa um laboratório e selecione Lumifox e Musguito. Confira as chances exibidas antes de gastar 2 cristais e 15 de pólen. O resultado é imediato. O estoque de cristais ainda é limitado nesta etapa.
- **Bestiário** — abra o ícone de fichas com uma pegada à direita do mapa. Cada espécie aparece uma vez, com nome, classe e raridade. A silhueta ganha cor quando você obtém a criatura pela primeira vez e continua colorida mesmo após uma fusão. Ovos ainda não chocados não revelam a espécie.

### Bjorn, carregador raro

![Bjorn](client/assets/creatures/bjorn.png)

Bjorn é um besouro-rinoceronte azul-gelo com chifre de cristal e uma bolsa de carga com dois cristais. Transporta até 12 unidades por viagem ou 18 com afinidade. O carregamento leva 2,4 s no N1, 1,6 s no N2 e 0,8 s no N3. Em combate, **Carapaça** reduz em 3 o dano recebido, respeitando o mínimo de 1.

### Folhácero, guerreiro raro

![Folhácero](client/assets/creatures/folhacero.png)

Folhácero é um louva-a-deus com garras serrilhadas e asas em forma de folha. Sua habilidade **Investida** causa 4 de dano adicional nos turnos pares.

Na v16, cada espécie rara tem uma chance em seis dentro da faixa rara. Com dois pais comuns, a chance de obter uma espécie específica, como Bjorn ou Folhácero, é de aproximadamente **0,83% por ovo** ou **4,17% por fusão**. Ovos já gerados preservam o resultado.

### Raridade e mercado de ovos

A tabela mostra as chances para dois progenitores comuns. Cada nível acima de comum soma 10% de bônus relativo às quatro chances superiores. Comum vale 0, incomum 1, rara 2, épica 3 e lendária 4. Por exemplo, Cristalume e Estelisco somam 6 níveis. A chance de ovo raro sobe para 8% e a de lendário para 0,032%. O valor de `bonusPerTierPercent` controla o bônus.

Se o resultado for comum, dois pais comuns passam a espécie com chances iguais. Com um único pai comum, o filhote comum herda a espécie dele. Sem pais comuns, o servidor escolhe entre Lumifox, Musguito, Aquafin, Cargol e Bronzim com chances iguais. Acima de comum, o sorteio divide a chance igualmente entre as espécies da raridade obtida.

| Raridade | Probabilidade | Espécie | Incubação |
| --- | ---: | --- | ---: |
| Comum | 83,98% | Um dos pais | 1 min |
| Incomum | 10% | Brasecub, Brotim, Folina ou Trévol | 2 min |
| Rara | 5% | Cristalume, Azurim, Zafiro, Marol, Bjorn ou Folhácero | 5 min |
| Épica | 1% | Ametilo, Violeta, Noctis ou Nébul | 10 min |
| Lendária | 0,02% | Estelisco, Solário, Aurora ou Auréol | 15 min |

### O que fazer com cada ovo

| Situação | Onde agir | Opções |
| --- | --- | --- |
| Em geração | Ninho | Acompanhe a produção. A vaga já está reservada. |
| Guardado | Mochila, incubadora ou mercado | Guarde sem prazo, exclua pela mochila, inicie a incubação ou anuncie. |
| Anunciado | Mercado → Meus anúncios | Retire o anúncio para voltar a **Guardado**. |
| Incubando | Incubadora | Aguarde o nascimento. A criatura usa a vaga do ovo. |

**Para excluir**, selecione um ovo **Guardado** na mochila e clique em **Excluir ovo**. Confira o número, o retrato e a raridade. Marque a caixa e clique em **Excluir definitivamente**. A exclusão é permanente, libera uma vaga e não devolve materiais nem selos. Para desistir, use **Cancelar** ou **Esc**. Se a posição ou o estado do ovo mudar durante a confirmação, confira a mochila novamente.

### Mercado e Selos de Expedição

Para abrir o **Mercado de ovos**, clique no ícone de loja abaixo da mochila, à direita do mapa. A janela reúne saldo, ofertas, anúncios próprios e últimas negociações. Para vender, abra **Vender um ovo**, selecione o ícone do ovo na grade e escolha o preço em Selos de Expedição e a duração. A numeração corresponde à da mochila. Em **Meus anúncios**, cada cartão mostra a raridade, o vencimento, o preço, a taxa, o valor líquido e o botão **Retirar anúncio**. A prévia informa a taxa e o líquido. Para incubar um ovo anunciado, primeiro retire o anúncio. Ovos em incubação e criaturas de qualquer profissão não podem ser negociados.

**Refino diário.** Refine 30 cristais em **Pesquisa e evolução**. Depois, abra o pergaminho **Progresso da colônia** e resgate **1 selo** antes da meia-noite de Brasília. O refino não soma vitórias ou dias à Patrulha. O botão **Ver refino** apenas leva à receita.

**Patrulha da semana.** Em **Exploração e defesa**, vença dois encontros diferentes no mesmo dia, em três dias da semana. Os dias podem ser alternados. Vitórias em treino contam, inclusive nos mesmos encontros em dias diferentes. Com a equipe inicial, evoluir os dois trabalhadores para N2 ajuda a vencer o Bosque e o Pântano. Resgate **5 Selos de Expedição e 75 XP** no pergaminho **Progresso da colônia** antes da renovação de segunda-feira às 00h de Brasília. O progresso e a recompensa pendente expiram nessa hora.

Cada primeira vitória rende selos uma única vez por colônia. Bosque rende 2, Pântano 3, Serra 5 e Defesa 4. Vitórias anteriores contam. Treinos não pagam selos diretamente. Também é possível receber selos vendendo ovos.

A compra requer uma conta, saldo e vaga livre. Só o preço total é mostrado ao comprador. O vendedor pode estar offline. Anunciar e retirar são gratuitos. O prazo vai de 24 a 168 horas. A taxa começa em 10% e sobe um ponto percentual a cada 12 horas adicionais. Em 36 horas é 11% e em 48 horas é 12%. A dedução em selos é arredondada para cima e só ocorre na venda. Quando o anúncio vence, o ovo fica disponível na mochila sem custo. O vendedor precisa receber pelo menos um selo. Por exemplo, ao anunciar por 11 selos por 24 horas, a taxa é 2 e o líquido é 9. O histórico visível guarda as últimas 20 negociações.

### Proteção dos selos

A migração 003 registra o saldo de abertura das colônias existentes. Depois dela, cada operação em conta persistente registra créditos e débitos em `seal_ledger`. O PostgreSQL recusa uma transação cujo saldo divirja do histórico. Para conferir todas as contas sem alterar dados, execute `SELECT * FROM seal_discrepancies;`. O resultado esperado é vazio. Inclua o histórico no backup integral do banco.

A compra de selos com dinheiro real continua desativada. Consulte as [pendências para pagamentos](docs/SISTEMA.md#proteção-dos-selos) antes de integrar um provedor.

Ajuste `listingTerms`, `firstWins`, `maxPrice` e `maxListings` em `server/src/config/reproduction.config.ts`. Reinicie após alterar. Anúncios existentes preservam a taxa confirmada na publicação.

Consulte a seção 19 do [GDD](GDD.md) para ver a tabela de probabilidades e os limites atuais.
