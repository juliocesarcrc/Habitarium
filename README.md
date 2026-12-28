# Habitarium Evolution — Protótipo 0.7

## Requisitos
- Node.js 24 ou superior
- Navegador moderno

## Executar
1. Use um checkout local.
2. Abra um terminal na pasta `habitarium_evolution_mvp`.
3. Execute `npm ci`. Para salvar o progresso, configure e migre o PostgreSQL conforme a seção abaixo antes de iniciar.
4. Execute `npm start`.
5. Abra `http://127.0.0.1:3000`.

Para testar o multiplayer local, abra o endereço em duas abas ou em dois navegadores. Abra abas independentes sem duplicar a sessão. Com PostgreSQL, crie duas contas diferentes. O servidor mantém as colônias separadas e mostra a presença online.

## Acesso pela rede local

Por padrão, o jogo só aceita conexões neste computador. Para testar em uma rede confiável, defina `LAN_IP` no `.env` com o IPv4 privado da interface ativa do servidor (consulte `ipconfig`). Reinicie com `npm start` e abra o endereço exibido em **Rede local** no outro dispositivo. A porta padrão é 3000. Use o IP indicado, inclusive para o WebSocket.

O processo aceita a interface configurada e clientes da mesma sub-rede IPv4, além do acesso pelo próprio computador. Se o IP mudar, atualize o arquivo e reinicie. Com `LAN_IP` vazio ou indisponível, o jogo volta ao acesso exclusivo pelo próprio computador. HTTP e WebSocket estão sem TLS. Use apenas em rede confiável, sem encaminhar a porta para a internet.

## O que já funciona
- Mapa isométrico em grade.
- Construção de casa, depósito, laboratório e torre.
- Coleta e transporte por trabalhadores em ciclos de 10 segundos. O estoque aumenta na entrega.
- Bônus de coleta manual. Os ganhos líquidos aparecem brevemente sobre o centro da colônia. O ícone acima do trabalhador indica o recurso que ele transporta. A preferência do sistema por movimento reduzido desativa os avisos animados.
- Lista de jogadores conectados.
- Ovos, fusão por receita, genes herdados e bestiário.
- Estado autoritativo do servidor para ações do protótipo.

## Som da colônia
Abra **Som da colônia** acima do mapa e ative **Efeitos sonoros**. Use a coleta manual para ouvir o aviso de ganho. O navegador guarda a opção e os dois volumes. Após recarregar, clique na página para liberar os sons.

Para tocar música, escolha um arquivo de áudio do dispositivo e clique em **Reproduzir**. A faixa se repete e pausa ao ocultar a aba ou desconectar. Use **Reproduzir** para continuar. O arquivo fica no dispositivo e deve ser selecionado novamente após recarregar. A trilha própria do jogo ainda está pendente.

## Primeiros passos
Abra **Primeiros passos** acima do mapa. Use **Escolher terreno** e toque em uma célula livre de grama. Pelo teclado, use as setas com o mapa em foco e pressione **Enter** para construir ou **Esc** para cancelar. Resgate o XP da casa e do laboratório no guia e pesquise Logística. O guia acompanha as mesmas metas do painel de progresso e pode ser recolhido a qualquer momento.

## Como testar a progressão
Faça uma coleta manual, construa uma casa e um laboratório e resgate as duas metas abaixo do mapa. No nível 2, pesquise Logística. Selecione um trabalhador ou reprodutor em **Suas criaturas** e use **Evoluir** em **Pesquisa e evolução**. Ao selecionar um reprodutor, o seletor de tarefas fica desabilitado. Selecione um trabalhador para voltar a atribuir tarefas.

Para renovar cristais, atribua a coleta de água e use **Refinar**. A feira oferece uma troca por dia, renovada à meia-noite UTC. No nível 3, melhore o laboratório para pesquisar Engenharia.

Edite `server/src/progression.config.ts` para ajustar custos, bônus, missões e XP. Preserve os IDs já usados em contas. Reinicie com `npm start` após editar. As regras de reprodução continuam separadas em `server/src/reproduction.config.ts`.

## Exploração e defesa
Abaixo do mapa, escolha até três criaturas e clique em **Explorar** no Bosque de névoa. A primeira vitória de cada encontro concede XP e um achado exclusivo. A Resina lunar abre o Pântano azul e o Sal azul abre a Serra de vidro. Evolua os dois trabalhadores para enfrentar o guardião. **Treinar** repete a batalha sem novo prêmio.

Construa uma torre para **Defender** a colônia contra o enxame. Cada nível da melhor torre absorve dois pontos por golpe na defesa. Expanda o último resultado para ver o dano por rodada. Contas salvam as vitórias, os achados e o último relatório. Ajuste atributos e encontros em `server/src/combat.config.ts`. Mantenha os IDs dos encontros para preservar o progresso.

## Limitações importantes
- Este é um protótipo técnico, não o jogo final.
- Sem DATABASE_URL, a partida é de convidado e fica somente na memória. Não há transferência de convidados para contas.
- A conexão multiplayer funciona entre clientes que acessam o mesmo servidor.
- Uso restrito ao desenvolvimento local. Não há TLS, PvP ou visitas interativas.
- O sistema de fusão e as chances são experimentais. A tabela de receitas e o balanceamento serão revisados.
- O [mapa jogável](docs/mapa-inicial.png) usa animações de caminhada e voo. Durante o carregamento ou se uma imagem falhar, o mapa mantém formas e símbolos de reserva.

## Próximas entregas recomendadas
1. Abra [Atlas da colônia](docs/sprites.html) diretamente no navegador para inspecionar os sprites, alternar o fundo e conferir a escala de 32 px. Veja o [guia visual](docs/guia-visual.html).
2. Integrar a trilha original e concluir a F10. Retomar a estabilização funcional pela F09.04 em seguida.

Consulte `GDD.md` para o documento de design.
## Verificação local
Execute npm run lint, npm run typecheck e npm test (inclui npm run build). npm start recompila e lê PORT do arquivo .env opcional. No PowerShell use npm.cmd. Se 3000 estiver ocupada, configure PORT=31981 no .env e abra http://127.0.0.1:31981.

O servidor aceita somente conexões locais. A sessão anônima em sessionStorage permite retomar a partida na mesma aba por até 30 minutos após desconexão, enquanto o processo estiver vivo. Limite provisório de 256 sessões em memória e uma coleta manual por segundo. O renderizador JS continua fora da verificação estática de tipos.

## Auditoria de 26/12/2026
Na revisão 9387d07, npm install e npm start funcionaram com Node 26.15.1 e npm 11.21.3 na porta 31981 (3000 ocupada). HTTP 200 e entrada WebSocket confirmados. Para repetir em PowerShell, execute `$env:PORT=31981` antes de `npm.cmd start`.

Manter Canvas, regras experimentais e ws durante a migração incremental. A versão inicial aceita identidade declarada pelo cliente, interpreta nomes como HTML e perde dados ao reiniciar. O servidor valida custos e ocupação, mas faltam limites de coleta, transações e proteção contra repetição. A pasta node_modules já está versionada. Consulte ROADMAP.md para o andamento.


## PostgreSQL local para desenvolvimento

Para ativar o modo persistente, configure DATABASE_URL e reinicie o servidor após migrar. Em uma cópia de .env.example chamada .env, preencha POSTGRES_PASSWORD e DATABASE_URL usando a mesma senha local. Com Docker Compose, execute `docker compose up -d --wait db`. Também é possível usar um banco vazio dedicado no PostgreSQL 17 instalado localmente e configurar apenas DATABASE_URL.

Execute `npm run migrate` duas vezes. A segunda execução deve aplicar zero migrações. O script verifica a ordem e o checksum dos arquivos em server/migrations e usa uma transação com bloqueio para serializar execuções. Crie um novo arquivo numerado para cada alteração.

Para incluir o teste SQL, defina TEST_DATABASE_URL no ambiente do processo apontando para um banco de testes já migrado. Em PowerShell, se DATABASE_URL estiver exportada e apontar para esse banco, execute `$env:TEST_DATABASE_URL=$env:DATABASE_URL` e `npm.cmd test`. Use um banco dedicado com permissão para criar esquemas. A suíte usa rollback e esquemas temporários exclusivos, removidos ao final. Sem a variável, dois testes de integração são pulados. Para parar o serviço Compose preservando o volume, use `docker compose stop db`.

## Contas locais

Com DATABASE_URL configurada, escolha um nome de 3 a 32 letras ASCII, dígitos ou sublinhados e uma senha de 12 a 128 caracteres. Clique em **Criar conta**. O nome é normalizado para minúsculas. Ao retornar, use **Entrar**. **Sair** revoga a sessão atual. Cada aba guarda o token em sessionStorage por até 12 horas. Fechar a aba não revoga o token no servidor.

O servidor limita cadastro e login a 6 tentativas por nome e 30 por IP a cada minuto no processo atual. O cliente envia intenções pelo WebSocket local. Custos, propriedade e saldo são validados no servidor. O salvamento ocorre a cada ação aceita e ciclo de produção. Cada ação usa o próximo commandId da colônia. Um número fora de ordem recebe STALE e o estado atualizado.

## Como jogar na grade

Use **Selecionar** e toque na base de uma construção para ver o nível e as opções de edição. Para construir, escolha o edifício e toque em grama livre. Água e rochas bloqueiam a construção. Para reposicionar, use **Mover** e escolha o destino. **Selecionar** cancela o movimento. O centro é fixo. Remover exige confirmação e não devolve materiais.

Use a roda do mouse sobre a colônia, faça pinça com dois dedos ou use + e − para ajustar o zoom entre 100% e 400%. Arraste o mapa ampliado com o mouse ou o dedo. Toque na porcentagem para ver a colônia inteira.

No modo **Selecionar**, clique ou toque em uma criatura para selecioná-la também no painel. Se houver um contador, toque de novo para alternar entre os indivíduos da célula. Abaixo do mapa aparecem o nome, o número, a classe e o nível. As tarefas continuam exclusivas dos trabalhadores.

Para mover uma criatura no modo **Selecionar**, arraste o indivíduo visível até a grama. A prévia verde indica terreno permitido e a vermelha indica bloqueio. O servidor confirma se há caminho. Em uma pilha, selecione primeiro quem vai sair. Pressione Esc, solte fora do mapa ou inicie uma pinça para cancelar.

Na grama o trabalhador pausa a tarefa. Solte sobre uma fonte para iniciar ou trocar a coleta. Se estiver carregando recursos, ele entrega antes de seguir a nova ordem. Quando faltar espaço, libere estoque para concluir a entrega. Reprodutores ocupados ficam no ninho até terminar a geração.

A capacidade inicial é de 200 por recurso. Cada nível de depósito adiciona 100. Não é possível remover um depósito se isso causar perda de recursos. Contas persistentes recebem até 60 ciclos completos de 10 segundos por ausência, respeitando a capacidade disponível antes da próxima ação. Os valores são provisórios.

## Ranking, chat e denúncias

Para atualizar uma instalação antiga, execute `npm run migrate` antes de iniciar o servidor. A migração 002 cria a tabela de denúncias. Entre com uma conta e abra o painel social.

- **Ranking** mostra as 20 primeiras colônias por nível e XP atual, inclusive offline. Reabra ou use **Atualizar ranking** para consultar novamente.
- **Chat geral** recebe mensagens públicas enquanto a conta estiver conectada. Até 200 caracteres por mensagem e 10 envios por minuto entre todas as abas. A conexão mantém as últimas 30 mensagens. Recarregar limpa essa lista.
- **Denunciar** ao lado de uma mensagem inclui o texto original. No perfil da lista de jogadores, a denúncia registra somente o alvo e o motivo. São aceitas até cinco denúncias por hora por conta. A revisão é manual na tabela `player_reports`. Não há punição automática.
- **Bloquear** encerra amizade, convites e visitas entre as contas. As duas deixam de ver uma à outra na lista online e de receber novas mensagens entre si. O ranking e o mercado continuam públicos. Para voltar a interagir, abra **Bloqueados** e escolha **Desbloquear**. Cada jogador controla sua própria lista.

## Multiplayer local e visitas

Em **Jogadores online**, use **Adicionar amigo**. Quem recebe o convite pode aceitar ou recusar, e quem envia pode cancelar. O destinatário precisa estar online no envio. Convites pendentes, amizades e as últimas 30 notificações, inclusive de venda de ovos, ficam salvos na conta. Marcar as notificações como lidas mantém o histórico.

A amizade não concede acesso à colônia. Ao remover um amigo, as duas contas perdem as permissões de visita entre si.

Com PostgreSQL ativo, entre em duas contas diferentes no mesmo servidor. Em **Jogadores online**, clique em **Permitir visita** ao lado do nome do visitante. Na outra conta, clique em **Visitar** ao lado do anfitrião. A janela mostra o terreno e as construções no momento da consulta. Para atualizar, feche e abra a visita. A consulta não processa produção nem altera a colônia. Recursos, credenciais e dados das criaturas ficam fora da resposta.

Use **Revogar** para encerrar a permissão. Ela também termina quando a conexão que autorizou a visita é fechada, quando o visitante fica offline em todas as abas ou quando o servidor reinicia. A revogação fecha a janela no cliente e impede novas consultas. Informações já recebidas podem ter sido copiadas pelo visitante.

Para testar sincronização, abra duas sessões da mesma conta. Ações confirmadas geram uma revisão no banco. O navegador recebe uma cópia inicial e depois os campos alterados. Se faltar uma atualização, o cliente solicita o estado completo. A reconexão usa a sessão da aba e não reenvia automaticamente comandos pendentes. Convidados usam estados completos e não participam de visitas.

O limite de entrada por conexão é de 20 mensagens por segundo e 2 KiB por mensagem. Esta versão usa um único processo local para coordenar presença e permissões.

## Trabalhadores e moradia

Em **Suas criaturas**, selecione um trabalhador e escolha uma tarefa. O círculo no mapa identifica o indivíduo selecionado. A colônia começa com um coletor de madeira, um de pedra e um reprodutor. Os pontos de coleta são renováveis.

| Imagem | Recurso | Célula |
| --- | --- | --- |
| Árvore | Madeira | (3, 6) |
| Rochas com musgo | Pedra | (9, 6) |
| Nascente | Água | (5, 9) |
| Flores amarelas | Pólen | (6, 3) |
| Mina violeta | Cristais | (9, 9) ou grama livre próxima |

Para minerar, selecione **Cristais** na tarefa de um trabalhador. A mina guarda cinco cristais e recupera uma unidade a cada dois minutos até encher. Uma extração leva três ciclos de dez segundos no local, além do deslocamento e de eventuais descansos. O saldo aumenta apenas na entrega. Abaixo do seletor aparecem as coordenadas e a reserva da mina.

Ajuste os valores em `server/src/mining.config.ts`. A posição preferida vale para minas novas. Em mapas antigos, o servidor preserva as construções e grava a posição da mina ao carregar a colônia.

O trabalhador busca a fonte e leva a carga até uma célula ao lado do centro ou de um depósito. Um depósito bem colocado pode encurtar a viagem. Ao mudar de tarefa ou escolher **Descansar**, o trabalhador entrega primeiro a carga pendente. Se o estoque estiver cheio, gaste o recurso ou amplie o depósito. Se aparecer **Sem caminho**, libere a rota movendo construções. Uma construção antiga sobre uma fonte também precisa ser movida para liberar a coleta.

O centro oferece quatro vagas. Cada nível de casa adiciona duas. Para fundir criaturas com a população no limite, construa ou melhore uma casa. As colônias antigas mantêm todos os indivíduos mesmo se ultrapassarem o limite.

O servidor salva posição, tarefa, energia e carga junto com o inventário para contas persistentes. O movimento avança a cada segundo. A produção mantém ciclos de 10 segundos e o limite offline de 10 minutos. Criaturas podem compartilhar células. Um contador indica a ocupação de uma célula compartilhada. A criatura selecionada fica visível no grupo. Ative a preferência de movimento reduzido do sistema para visualizar apenas as posições confirmadas.

## Ajustar a reprodução

Edite [server/src/reproduction.config.ts](server/src/reproduction.config.ts) e reinicie o servidor com `npm start`. Recarregue a página. Os arquivos em `dist` são gerados na compilação.

| Campo | Efeito |
| --- | --- |
| `mutationPercent` | Chance por gene. Use 1 para 1% ou 0.5 para 0,5%. |
| `firstParentGenePercent` | Chance de cada gene vir do primeiro progenitor. |
| `egg.generationSeconds` | Tempo de geração por raridade dos pais. Usa a média dos dois tempos. |
| `egg.nestDiscountPercent` | Desconto percentual do ninho nos níveis 1, 2 e 3. |
| `egg.nestCost` e `egg.incubatorCost` | Custos de construção do ninho e da incubadora. |
| `fixedRoles` | Classe obrigatória de cada espécie, inclusive para criaturas salvas, ovos antigos e fusões. |
| `egg.incubationSeconds` | Duração em segundos por raridade para novos ovos, em ordem crescente. |
| `egg.firstParentSpeciesPercent` | Chance de herdar a espécie do primeiro progenitor. |
| `egg.cost` e `fusion.cost` | Recursos cobrados em cada ação. Use inteiros não negativos. |
| `egg.requiredRole` e `fusion.requiredBuilding` | Um reprodutor é obrigatório para gerar ovos. O requisito de edifício da fusão pode ser `null`. |
| `fusion.recipes` | Pares em ordem alfabética e chances de resultado. Cada linha soma 100%. |
| `egg.xp` e `fusion.xp` | XP concedido na confirmação. |
| `spawn` | Posição preferencial de nascimento. |
| `population`, `laboratoryCost` e `founderGenes` | Vagas, custo do laboratório e genes iniciais. |

Use ponto decimal e até duas casas nas porcentagens. Ovos já criados mantêm o prazo, custo e resultado registrados. Os testes de balanceamento incluem valores esperados para a configuração padrão.

Se o mapa abrir com aviso de versão anterior, encerre o processo antigo no terminal dele com Ctrl+C, execute `npm start` e recarregue a aba. O servidor atual completa os campos ausentes em colônias antigas no carregamento. Não é necessário apagar dados.

## Reprodução e fusão

Em **Reprodução e fusão**, escolha dois indivíduos diferentes pelos números da lista. A colônia inicial tem uma vaga livre. Para testar os dois modos na mesma partida, construa uma casa.

1. Construa um **Ninho** com 20 madeiras e 10 pedras. Clique nele e em **Escolher pais** ou selecione o ninho em **Reprodução e fusão**.
2. Escolha o Aquafin reprodutor e um trabalhador. **Gerar ovo** custa 10 de água e 10 de pólen e reserva uma vaga. Os reprodutores escolhidos ficam no ninho até o fim. Cada geração simultânea exige outro ninho, um reprodutor livre e uma vaga.
3. O ovo pronto fica guardado. Você pode vendê-lo ou construir uma **Incubadora** com 20 madeiras e 15 pedras. No modo **Selecionar**, clique na incubadora, escolha um ovo guardado e clique em **Iniciar incubação**. Cada incubadora recebe um ovo de cada vez. O ovo fica intransferível.
4. A espécie determina a classe. Lumifox e Musguito são trabalhadores, Aquafin e Cristalume são reprodutores, Brasecub e Estelisco são guerreiros. Geração e incubação continuam offline.

Para obter outro reprodutor, combine Aquafin com um trabalhador. Na configuração padrão há 50% de chance de nascer um Aquafin. Dois Aquafin distintos geram sempre outro Aquafin.

Dois pais comuns geram um ovo em 60 segundos no ninho N1, 51 no N2 e 42 no N3. Esses tempos antecedem a incubação. Estruturas ocupadas ficam bloqueadas para mudança, remoção e melhoria.

- **Fusão** — construa um laboratório e selecione Lumifox e Musguito. Confira as chances exibidas antes de gastar 2 cristais e 15 de pólen. O resultado é imediato. O estoque de cristais ainda é limitado nesta etapa.
- **Bestiário** — expanda o painel para conferir espécies descobertas, genes, pais, custos e mutações dos descendentes. Os pais permanecem na colônia.

### Raridade e mercado de ovos

O ovo recebe a raridade da espécie sorteada na criação do ovo. A previsão de nascimento aparece no painel. Ovos comuns levam 1 minuto, incomuns 2, raros 5 e lendários 15. A faixa épica de 10 minutos fica reservada para futuras espécies. Com os três indivíduos iniciais, todos os ovos são comuns. Para obter outras raridades, use na reprodução um indivíduo de outra raridade obtido por fusão ou por eclosão.

Ovos guardados não têm prazo de eclosão. No **Mercado de ovos**, abra **Vender um ovo**, selecione o ovo e defina o preço total em Selos de Expedição. A prévia informa a taxa e o líquido. Para incubar um ovo anunciado, primeiro retire o anúncio. Ovos em incubação e criaturas de qualquer profissão não podem ser negociados.

Cada primeira vitória rende selos uma única vez por colônia. Bosque rende 2, Pântano 3, Serra 5 e Defesa 4. Vitórias anteriores contam. Os selos não se regeneram e treinos não rendem moedas. Também é possível receber selos vendendo ovos.

A compra requer uma conta, saldo e vaga livre. Só o preço total é mostrado ao comprador. O vendedor pode estar offline. Anunciar e retirar são gratuitos. A taxa padrão de 10% é arredondada para cima e descontada apenas na venda. O vendedor precisa receber pelo menos um selo. Por exemplo, ao anunciar por 11, a taxa é 2 e o líquido é 9. O histórico guarda as últimas 20 negociações.

Ajuste `eggMarket.feePercent`, `firstWins`, `maxPrice` e `maxListings` em `server/src/reproduction.config.ts`. Reinicie após alterar. Anúncios existentes preservam a taxa confirmada na publicação.

Consulte a seção 19 do [GDD](GDD.md) para ver a tabela de probabilidades e os limites atuais.
