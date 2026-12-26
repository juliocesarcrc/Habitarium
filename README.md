# Habitarium Evolution — Protótipo 0.1

## Requisitos
- Node.js 18 ou superior
- Navegador moderno

## Executar
1. Extraia o ZIP.
2. Abra um terminal na pasta `habitarium_evolution_mvp`.
3. Execute `npm install`.
4. Execute `npm start`.
5. Abra `http://localhost:3000`.

Para testar o multiplayer local, abra o endereço em duas abas ou em dois navegadores. Cada aba pode usar um nome/ID diferente; o servidor mantém as colônias separadas e mostra a presença online.

## O que já funciona
- Mapa isométrico em grade.
- Construção de casa, depósito, laboratório e torre.
- Recursos iniciais e coleta automática a cada 10 segundos por trabalhador.
- Bônus de coleta manual.
- Lista de jogadores conectados.
- Fusão experimental no servidor.
- Estado autoritativo do servidor para ações do protótipo.

## Limitações importantes
- Este é um protótipo técnico, não o jogo final.
- Os dados ficam em memória e são perdidos quando o servidor reinicia.
- A conexão multiplayer funciona entre clientes que acessam o mesmo servidor.
- Ainda não há cadastro seguro, senha, banco de dados, combate, comércio ou visitas interativas.
- O sistema de fusão e as chances são experimentais. A tabela de receitas e o balanceamento serão revisados.
- A arte é provisória e usa formas/emoji; não representa a arte final.

## Próximas entregas recomendadas
1. Persistência PostgreSQL e contas de jogador.
2. Grade com posicionamento/seleção e edifícios com ocupação real.
3. Sprites originais e animações.
4. Genética com genes herdáveis, catálogo de espécies e probabilidades transparentes.
5. Visita a colônias, amizades, comércio e combate.

Consulte `GDD.md` para o documento de design.
