# HABITARIUM EVOLUTION — Game Design Document (GDD)
**Versão:** 1.0  
**Status:** Planejamento aprovado / protótipo técnico 0.1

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
- Futuras visitas, amizades, comércio, ranking e combates.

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
- Laboratório e fusão experimental.
- Servidor multiplayer com presença e estado compartilhado.
- Salvamento persistente como próximo incremento técnico.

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
- Persistência em banco de dados ainda precisa ser implementada.
- O protótipo usa dados em memória; reiniciar o servidor reinicia as colônias.
- As probabilidades atuais são demonstrativas, não balanceamento final.
- Segurança de conta, autenticação e proteção contra abuso serão necessárias antes de abrir ao público.
- A arte atual é provisória; será substituída por assets originais.
