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

## O que já funciona
- Mapa isométrico em grade.
- Construção de casa, depósito, laboratório e torre.
- Coleta e transporte por trabalhadores em ciclos de 10 segundos. O estoque aumenta na entrega.
- Bônus de coleta manual.
- Lista de jogadores conectados.
- Ovos, fusão por receita, genes herdados e bestiário.
- Estado autoritativo do servidor para ações do protótipo.

## Como testar a progressão
Faça uma coleta manual, construa uma casa e um laboratório e resgate as duas metas abaixo do mapa. No nível 2, pesquise Logística. Selecione um trabalhador em **Suas criaturas** e use **Evoluir** em **Pesquisa e evolução**.

Para renovar cristais, atribua a coleta de água e use **Refinar**. A feira oferece uma troca por dia, renovada à meia-noite UTC. No nível 3, melhore o laboratório para pesquisar Engenharia.

Edite `server/src/progression.config.ts` para ajustar custos, bônus, missões e XP. Preserve os IDs já usados em contas. Reinicie com `npm start` após editar. As regras de reprodução continuam separadas em `server/src/reproduction.config.ts`.

## Exploração e defesa
Abaixo do mapa, escolha até três criaturas e clique em **Explorar** no Bosque de névoa. A primeira vitória de cada encontro concede XP e um achado exclusivo. A Resina lunar abre o Pântano azul e o Sal azul abre a Serra de vidro. Evolua os dois trabalhadores para enfrentar o guardião. **Treinar** repete a batalha sem novo prêmio.

Construa uma torre para **Defender** a colônia contra o enxame. Cada nível da melhor torre absorve dois pontos por golpe na defesa. Expanda o último resultado para ver o dano por rodada. Contas salvam as vitórias, os achados e o último relatório. Ajuste atributos e encontros em `server/src/combat.config.ts`. Mantenha os IDs dos encontros para preservar o progresso.

## Limitações importantes
- Este é um protótipo técnico, não o jogo final.
- Sem DATABASE_URL, a partida é de convidado e fica somente na memória. Não há transferência de convidados para contas.
- A conexão multiplayer funciona entre clientes que acessam o mesmo servidor.
- Uso restrito ao desenvolvimento local. Não há TLS, PvP, comércio ou visitas interativas.
- O sistema de fusão e as chances são experimentais. A tabela de receitas e o balanceamento serão revisados.
- A arte é provisória e usa formas/emoji; não representa a arte final.

## Próximas entregas recomendadas
1. Amigos, convites e notificações.
2. Trocas e mercado com histórico e limites.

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

Use + e − para ampliar até 400% ou reduzir. Toque na porcentagem para ajustar o mapa à tela. Com zoom, arraste pelo toque ou use as barras de rolagem e as setas com o mapa em foco.

A capacidade inicial é de 200 por recurso. Cada nível de depósito adiciona 100. Não é possível remover um depósito se isso causar perda de recursos. Contas persistentes recebem até 60 ciclos completos de 10 segundos por ausência, respeitando a capacidade disponível antes da próxima ação. Os valores são provisórios.

## Multiplayer local e visitas

Com PostgreSQL ativo, entre em duas contas diferentes no mesmo servidor. Em **Jogadores online**, clique em **Permitir visita** ao lado do nome do visitante. Na outra conta, clique em **Visitar** ao lado do anfitrião. A janela mostra o terreno e as construções no momento da consulta. Para atualizar, feche e abra a visita. A consulta não processa produção nem altera a colônia. Recursos, credenciais e dados das criaturas ficam fora da resposta.

Use **Revogar** para encerrar a permissão. Ela também termina quando a conexão que autorizou a visita é fechada, quando o visitante fica offline em todas as abas ou quando o servidor reinicia. A revogação fecha a janela no cliente e impede novas consultas. Informações já recebidas podem ter sido copiadas pelo visitante.

Para testar sincronização, abra duas sessões da mesma conta. Ações confirmadas geram uma revisão no banco. O navegador recebe uma cópia inicial e depois os campos alterados. Se faltar uma atualização, o cliente solicita o estado completo. A reconexão usa a sessão da aba e não reenvia automaticamente comandos pendentes. Convidados usam estados completos e não participam de visitas.

O limite de entrada por conexão é de 20 mensagens por segundo e 2 KiB por mensagem. Esta versão usa um único processo local para coordenar presença e permissões.

## Trabalhadores e moradia

Em **Suas criaturas**, selecione um trabalhador e escolha uma tarefa. O círculo no mapa identifica o indivíduo selecionado. A colônia começa com um coletor de madeira, um de pedra e um reprodutor. Os pontos de coleta são renováveis.

| Marca | Recurso | Célula |
| --- | --- | --- |
| M | Madeira | (3, 6) |
| P | Pedra | (9, 6) |
| A | Água | (5, 9) |
| F | Pólen | (6, 3) |

O trabalhador busca a fonte e leva a carga até uma célula ao lado do centro ou de um depósito. Um depósito bem colocado pode encurtar a viagem. Ao mudar de tarefa ou escolher **Descansar**, o trabalhador entrega primeiro a carga pendente. Se o estoque estiver cheio, gaste o recurso ou amplie o depósito. Se aparecer **Sem caminho**, libere a rota movendo construções. Uma construção antiga sobre uma fonte também precisa ser movida para liberar a coleta.

O centro oferece quatro vagas. Cada nível de casa adiciona duas. Para fundir criaturas com a população no limite, construa ou melhore uma casa. As colônias antigas mantêm todos os indivíduos mesmo se ultrapassarem o limite.

O servidor salva posição, tarefa, energia e carga junto com o inventário para contas persistentes. A simulação avança em passos de 10 segundos, inclusive ao voltar após uma ausência, até o teto de 60 passos. Criaturas podem compartilhar células. O movimento é exibido por passos e os gráficos ainda são provisórios.

## Ajustar a reprodução

Edite [server/src/reproduction.config.ts](server/src/reproduction.config.ts) e reinicie o servidor com `npm start`. Recarregue a página. Os arquivos em `dist` são gerados na compilação.

| Campo | Efeito |
| --- | --- |
| `mutationPercent` | Chance por gene. Use 1 para 1% ou 0.5 para 0,5%. |
| `firstParentGenePercent` | Chance de cada gene vir do primeiro progenitor. |
| `egg.incubationSeconds` | Duração em segundos para novos ovos. |
| `egg.firstParentSpeciesPercent` | Chance de herdar a espécie do primeiro progenitor. |
| `egg.cost` e `fusion.cost` | Recursos cobrados em cada ação. Use inteiros não negativos. |
| `egg.requiredRole` e `fusion.requiredBuilding` | Requisitos de profissão e construção. Use `null` para dispensar. |
| `fusion.recipes` | Pares em ordem alfabética e chances de resultado. Cada linha soma 100%. |
| `egg.xp` e `fusion.xp` | XP concedido na confirmação. |
| `newbornRole` e `spawn` | Profissão inicial e posição preferencial de nascimento. |
| `population`, `laboratoryCost` e `founderGenes` | Vagas, custo do laboratório e genes iniciais. |

Use ponto decimal e até duas casas nas porcentagens. Ovos já criados mantêm o prazo, custo e resultado registrados. Os testes de balanceamento incluem valores esperados para a configuração padrão.

Se o mapa abrir com aviso de versão anterior, encerre o processo antigo no terminal dele com Ctrl+C, execute `npm start` e recarregue a aba. O servidor atual completa os campos ausentes em colônias antigas no carregamento. Não é necessário apagar dados.

## Reprodução e fusão

Em **Reprodução e fusão**, escolha dois indivíduos diferentes pelos números da lista. A colônia inicial tem uma vaga livre. Para testar os dois modos na mesma partida, construa uma casa.

- **Ovo** — selecione o Aquafin reprodutor e um trabalhador. Incubar custa 10 de água e 10 de pólen. O ovo reserva uma vaga por 60 segundos e nasce automaticamente na primeira atualização do servidor após o prazo, inclusive ao retornar à partida.
- **Fusão** — construa um laboratório e selecione Lumifox e Musguito. Confira as chances exibidas antes de gastar 2 cristais e 15 de pólen. O resultado é imediato. O estoque de cristais ainda é limitado nesta etapa.
- **Bestiário** — expanda o painel para conferir espécies descobertas, genes, pais, custos e mutações dos descendentes. Os pais permanecem na colônia.

Consulte a seção 19 do [GDD](GDD.md) para ver a tabela de probabilidades e os limites atuais.
