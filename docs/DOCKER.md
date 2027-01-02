# Minimun no Docker local

Este guia usa PowerShell no Windows e o ambiente de **homologação**. O jogo fica em [http://127.0.0.1:3002](http://127.0.0.1:3002) e pode ser habilitado na rede privada. Contas, colônias e administradores são independentes do jogo na porta 3000.

Abra o Docker Desktop e aguarde o mecanismo Linux iniciar. Execute os comandos na pasta que contém o `package.json`. Neste computador, use

```powershell
Set-Location 'C:\Users\Newalle\Documents\Projetos\habitarium_evolution_mvp'
```

## Referência rápida

| Objetivo | Comando |
| --- | --- |
| Iniciar ou atualizar só neste computador | `npm.cmd run homolog:docker` |
| Iniciar ou atualizar para a rede privada | `npm.cmd run homolog:docker:lan` |
| Iniciar ou atualizar o teste com acesso externo | `npm.cmd run homolog:docker:public` |
| Verificar o jogo em execução | `npm.cmd run homolog:check -- docker` |
| Monitorar continuamente pelo terminal | `npm.cmd run homolog:docker:monitor` |
| Validar o Compose sem subir serviços | `npm.cmd run homolog:docker:validate` |
| Listar administradores | `npm.cmd run homolog:docker:admin -- list` |
| Autorizar uma conta existente | `npm.cmd run homolog:docker:admin -- grant usuario` |
| Remover a permissão | `npm.cmd run homolog:docker:admin -- revoke usuario` |
| Parar o ambiente e manter os dados | `npm.cmd run homolog:docker:stop` |

## Primeira execução

Pré-requisitos no Windows são Node.js 24 ou superior, Docker Desktop com Compose e contêineres Linux. Neste computador o Docker usa WSL 2 e virtualização habilitada no firmware. Em uma cópia nova do projeto, instale as dependências e inicie o ambiente.

```powershell
npm.cmd ci
npm.cmd run homolog:docker
```

O primeiro início baixa imagens e dependências. O projeto gera credenciais em `.env.homolog.docker`, compila a imagem, inicia o PostgreSQL 17, aplica as migrações e testa a página, a prontidão do banco e a conexão WebSocket. Ao terminar, o terminal fica livre e o jogo continua em segundo plano.

Abra [o jogo](http://127.0.0.1:3002) e cadastre uma conta. Use sempre o mesmo endereço no navegador para manter a sessão.

## Troca de local

Antes de sair, encerre a homologação com `npm.cmd run homolog:docker:stop` e interrompa o desenvolvimento em rede no terminal com Ctrl + C. Um serviço em execução mantém sua configuração quando o computador troca de rede. Para desligar um teste externo, desative também o encaminhamento no roteador.

Em outro local, execute `npm.cmd start` para desenvolvimento ou `npm.cmd run homolog:docker` para homologação. Ambos usam o próprio computador mesmo que a nova rede atribua um IP igual ao anterior. O modo local do Docker dispensa o gateway, o certificado e os IPs salvos. A troca de modo preserva o volume do banco. Ao voltar, escolha o comando de rede desejado. Confira os endereços e a validade do certificado antes de usar o modo público.

Em outro computador, instale as dependências e prepare o banco desse computador. O Git não transporta o volume PostgreSQL, os arquivos de credenciais nem os certificados. A primeira montagem ou uma atualização pode precisar de internet para baixar dependências.

## Acesso pela rede local

Em `.env.homolog.docker`, defina `HOMOLOG_LAN_IP` usando o IPv4 privado atual do computador. Execute `npm.cmd run homolog:docker:lan`. O inicializador valida a interface e carrega `compose.homolog.lan.yaml` para publicar a porta 3002 também nesse endereço. Em outro dispositivo da rede, abra `http://IP_PRIVADO:3002`. O computador continua aceitando `127.0.0.1`. O acesso usa HTTP e WS sem criptografia. Use somente em rede confiável, com contas de teste.

O painel, o Mailpit e o PostgreSQL ficam fora dessa publicação. Pelo celular na rede local, use **Esqueci minha senha** com um endereço de teste já confirmado. Abra a mensagem no Mailpit do computador que executa o Docker e conclua a troca nesse computador. Não encaminhe as portas no roteador.

Se o IP mudar, atualize a variável e confira as regras de entrada do Windows antes de iniciar em rede. Limite a liberação ao processo do Docker Desktop, TCP 3002, perfil privado, IP local e sub-rede de origem. Para voltar ao modo local, execute `npm.cmd run homolog:docker` sem editar os arquivos.

## Teste externo pelo IPv4 público

Com `HOMOLOG_PUBLIC_IP` e `HOMOLOG_LAN_IP` preenchidos em `.env.homolog.docker`, o comando `npm.cmd run homolog:docker:public` seleciona `compose.homolog.public.yaml`. O HAProxy recebe a porta 3002 na interface privada. O endereço público usa `https://IP_PUBLICO:3002` e WSS. A origem HTTP do endereço privado permanece disponível para a LAN. O gateway filtra o cabeçalho Host, bloqueia as rotas administrativas e de saúde e redireciona a navegação HTTP pelo IP público para HTTPS. A filtragem de Host não autentica o dispositivo de origem.

Use uma única regra de encaminhamento TCP, da porta externa 3002 para a porta 3002 do computador. Desative o encaminhamento de 3000. Preserve 3003, 8025 e o PostgreSQL fora da internet. O modo externo da aplicação não oferece recuperação pelo Mailpit. O cadastro de contas de teste continua disponível.

O gateway lê o certificado e a chave em `.homolog/docker-secrets/game.pem`. O teste local usa apenas o certificado público em `.homolog/game.crt`. O certificado de teste é autoassinado e precisa ser conferido por um canal confiável. Não divulgue o arquivo PEM. Substitua os dois arquivos antes do vencimento ou se o IP mudar, atualize o IPv4 configurado e recrie o gateway. Para consultar a validade e a impressão digital, execute

```powershell
& 'C:\Program Files\Git\usr\bin\openssl.exe' x509 -in .homolog/game.crt -noout -dates -fingerprint -sha256
```

Para encerrar o acesso externo, desative o encaminhamento no roteador e a regra de entrada `Minimun-Homolog-IP-3002` no Windows, se existir. Execute `npm.cmd run homolog:docker:stop` ou inicie em modo local. Pode manter os endereços salvos.

## E-mail e recuperação de senha

O [Mailpit](http://127.0.0.1:8025/) recebe as mensagens de teste do jogo. A caixa é **compartilhada por quem tem acesso ao computador**. Quem consegue ler uma mensagem de recuperação pode trocar a senha daquela conta, inclusive se for administrativa. Use contas de teste, senhas exclusivas e endereços fictícios terminados em `.test`. Mantenha a porta 8025 restrita ao computador. Nenhum e-mail é enviado pela internet.

1. Entre no [jogo](http://127.0.0.1:3002/) com uma conta nova ou existente. Clique em **E-mail** ao lado de **Sair**. Também é possível solicitar o vínculo ou a troca pelo celular usando o endereço da rede local ou o IP público configurado na homologação Docker.
2. Informe um endereço como `newalle@minimun.test` e a senha atual. Clique em **Enviar link**.
3. No computador que executa o Docker, abra a caixa de testes, escolha a mensagem destinada ao endereço informado, abra o link em até 15 minutos e clique em **Confirmar e-mail**. Cada endereço confirmado pertence a uma única conta. Para trocar de endereço, repita esse procedimento. O anterior continua válido até a confirmação do novo.
4. Para recuperar o acesso, clique em **Esqueci minha senha** na tela de entrada. Informe o endereço já confirmado e abra a mensagem mais recente de redefinição no Mailpit.
5. Digite a nova senha de 12 a 128 caracteres duas vezes e salve. Entre novamente com seu nome de usuário. A troca encerra sessões do jogo e da administração.

Os links expiram em 15 minutos e só funcionam uma vez. Aguarde um minuto antes de pedir outro link de redefinição. A resposta ao pedido é a mesma para endereços cadastrados e desconhecidos. Uma conta sem endereço confirmado precisa vincular o e-mail enquanto ainda tem acesso. A caixa de testes é temporária. Para investigar falhas, use `docker @dc logs --tail 50 mail` após definir `$dc` na seção de diagnóstico e evite compartilhar os logs.

## Credenciais da homologação

O comando `npm.cmd run homolog:docker:validate` prepara as credenciais e valida o Compose sem iniciar os serviços. O início normal já executa essa preparação. O arquivo `.env.homolog.docker` é a fonte das senhas. O inicializador cria dois arquivos em `.homolog/docker-secrets/` para o Compose montar em modo somente leitura em `/run/secrets`.

| Serviço | Credenciais disponíveis |
| --- | --- |
| Jogo e painel | `homolog_app` |
| PostgreSQL | `homolog_owner` |
| Migrações e manutenção | Ambas |

Os arquivos locais contêm senhas em texto simples e ficam fora do Git e da imagem. Restrinja o acesso à pasta do projeto e guarde uma cópia protegida do arquivo original. O acesso administrativo ao Docker também permite ler as montagens.

Se a pasta de segredos existir e o arquivo original estiver ausente, ou se uma senha divergir, a preparação será interrompida. Recupere a versão correspondente ao volume e valide novamente. Não apague os dois conjuntos de arquivos para recriar senhas. Alterar os arquivos por conta própria não atualiza os papéis do PostgreSQL.

## Atualizar o jogo

1. Salve os arquivos modificados na pasta do projeto. Se a atualização estiver em outro repositório ou computador, traga a versão desejada para essa pasta primeiro.
2. Avise quem estiver jogando sobre a possível desconexão. Faça uma cópia do banco antes de mudanças de esquema.
3. Se as dependências mudaram, execute `npm.cmd ci`. Em seguida, execute o comando de início correspondente ao modo de acesso desejado.
4. Aguarde a confirmação de PostgreSQL e WebSocket disponíveis. Recarregue a página com **Ctrl + F5**.

O comando recompila a imagem com os arquivos locais, inclusive alterações salvas sem commit. O Compose reaproveita o volume e aplica migrações pendentes. Apenas reiniciar o contêiner mantém o código da imagem anterior. Evite editar arquivos dentro do contêiner.

## Administradores do Docker

Com o ambiente atualizado e em execução, substitua `usuario` pelo login cadastrado no Docker, em minúsculas, com 3 a 32 letras de a a z, números ou sublinhados. A conta precisa existir e estar desbloqueada. Nenhuma senha é solicitada no comando.

Para conceder a permissão e conferir a lista, execute

```powershell
npm.cmd run homolog:docker:admin -- grant usuario
npm.cmd run homolog:docker:admin -- list
```

Para revogar a permissão e invalidar as sessões administrativas dessa conta, execute

```powershell
npm.cmd run homolog:docker:admin -- revoke usuario
```

**Acesso ao painel.** Abra [Administração do Docker](http://127.0.0.1:3003/admin) no computador que executa o Docker e entre com a conta autorizada. A sessão administrativa dura 30 minutos. O link “Voltar ao jogo” abre a porta 3002. A rota `/admin` na porta do jogo retorna 404 por projeto.

O Compose publica a porta 3003 somente em `127.0.0.1`. Mantenha esse vínculo e a rede interna restrita aos serviços do projeto. O painel usa HTTP local. O painel da porta 3000 e o comando `npm.cmd run admin` usam o ambiente de desenvolvimento. O comando `npm.cmd run homolog:admin` usa a homologação local da porta 3001.

## Monitoramento local

Em outra janela do PowerShell, execute `npm.cmd run homolog:docker:monitor`. Mantenha essa janela aberta durante a partida. **Ctrl + C** encerra apenas o monitor. O processo roda no computador, fora dos contêineres, e continua verificando os serviços se o Docker parar.

O monitor consulta em paralelo a página do jogo (`jogo`), a resposta HTTP (`servidor`), a consulta de prontidão ao PostgreSQL (`prontidao`), a página de login administrativo (`painel`) e a mensagem inicial em modo de contas (`websocket`). Cada verificação tem limite de cinco segundos. Uma falha de prontidão com o servidor ativo é motivo para conferir os logs do banco e da aplicação.

O terminal mostra um resumo JSON ao iniciar e a cada dez ciclos. O campo `failed` lista as verificações que falharam naquele instante. Há uma pausa de 30 segundos entre ciclos. Duas falhas consecutivas geram um evento `alerta` por serviço. A primeira resposta válida após o alerta gera `recuperado`. Os horários estão em UTC. Nenhuma mensagem é enviada para fora da máquina.

Para consultar uma única vez, execute `npm.cmd run homolog:docker:monitor -- --once`. No PowerShell, `$LASTEXITCODE` vale 0 se tudo respondeu e 1 se alguma verificação falhou. A consulta não exige credenciais nem testa ações autenticadas.

## Estado, logs e diagnóstico

Para os comandos diretos do Compose, prepare esta variável uma vez em cada janela do PowerShell. Ela seleciona o projeto correto. O `compose.yaml` padrão inicia apenas o banco de desenvolvimento.

```powershell
$dc = @('compose', '--env-file', '.env.homolog.docker', '-f', 'compose.homolog.yaml')
docker @dc ps -a
docker @dc logs --tail 50 migrate
docker @dc logs --tail 50 game db
docker @dc logs -f game
```

Use **Ctrl + C** para sair do acompanhamento de logs. Os serviços `db` e `game` devem aparecer como `healthy`. É esperado que `migrate` termine com código 0. A mensagem `Migrações aplicadas 0` indica que o esquema já estava atualizado.

| Sintoma | O que conferir |
| --- | --- |
| Docker não responde | Abra o Docker Desktop. Confira `wsl.exe -l -v` e `docker info --format '{{.OSType}}'`. O mecanismo deve responder `linux`. |
| PowerShell não encontra `docker` | Reabra o terminal. Na instalação deste computador, use `$env:Path = "$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin;$env:Path"` na janela atual. |
| Porta 3002 ocupada | Confira `docker @dc ps -a` e `Get-NetTCPConnection -LocalPort 3002 -State Listen` antes de interromper qualquer processo. |
| Jogo indisponível | Consulte [servidor](http://127.0.0.1:3002/health/live) e [banco](http://127.0.0.1:3002/health/ready). Verifique os logs de `migrate` e `db` se o banco falhar. |
| Conta inexistente | Confira se o cadastro foi feito na porta 3002 e se o login está em minúsculas. |
| Falha de autenticação após perder credenciais | Recupere o arquivo original `.env.homolog.docker` antes de subir novamente. Gerar novas senhas não altera as senhas gravadas no volume. |

## Dados e cópia de segurança

O PostgreSQL usa o volume lógico `homolog_data`. **Evite remover o volume, usar `down -v` ou limpar os dados do Docker Desktop.** Guarde uma cópia protegida de `.env.homolog.docker` separada do código. Não publique esse arquivo nem a saída completa de `docker compose config`.

Para exportar o banco com o serviço `db` ativo, defina `$dc` como acima. O exemplo usa um arquivo binário e o copia diretamente para o computador, evitando conversão de texto pelo PowerShell.

```powershell
$nome = "minimun-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
$destino = Join-Path $HOME $nome
docker @dc exec -T db pg_dump -U homolog_owner -d minimun_homolog -Fc -f "/tmp/$nome"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao exportar o banco' }
docker @dc cp "db:/tmp/$nome" "$destino"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar o arquivo' }
Get-Item -LiteralPath $destino
```

Proteja a cópia, que contém dados das contas. O arquivo temporário também fica no contêiner até sua remoção ou recriação. A exportação precisa de um teste de restauração em banco separado antes de ser considerada verificada. O comando `npm.cmd run homolog:backup` atende à instalação local fora do Docker.
