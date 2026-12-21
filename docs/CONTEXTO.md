# IMPACTO • Galpão 07

## Estado atual

A versão jogável é a **v6**. O projeto é um simulador 3D de impactos em terceira pessoa, para navegador e celular. O objetivo é dar ao jogador meios de observar a relação entre impacto, perda de equilíbrio, reação e queda. O personagem pode estar parado, andando, agachado ou já ferido quando é atingido. A cena precisa continuar a partir desse estado.

O projeto começou com referências de movimento de GTA e Red Dead Redemption 2. A implementação usa uma cena própria, três personagens procedurais e parâmetros de jogo. Os vídeos de terceiros ficam fora do repositório. A simulação não permite prever a reação de uma pessoa real.

O número de versão do jogo é o registrado no histórico de versões. O campo `version` de `package.json` identifica o pacote npm privado e tem numeração independente.

## Decisões que vieram dos testes do jogador

| Observação | Comportamento a preservar |
| --- | --- |
| O NPC sempre levava a mão à barriga | A mão protege a área atingida. No braço, o outro braço tenta ajudar. |
| O acerto no pé parecia uma queda sentada | O calcanhar recua, o peso passa ao outro apoio e o joelho pode ceder. |
| Toda tentativa terminava do mesmo jeito | Quatro estratégias de equilíbrio com variação contínua. A física decide a posição final. |
| O personagem ferido ficava imóvel no chão | Se tiver vida, respira, tenta se apoiar e recolhe a perna. Novos impactos retomam a física a partir da pose atual. |
| O personagem da direita tremia após morrer | Referências articulares coerentes e repouso conjunto dos segmentos apoiados. |
| Faltavam ações antes do impacto | Os armados patrulham, se protegem, espiam e podem ser desarmados. Não há disparos dos NPCs. |

## Modos e controles essenciais

- **NPCs** é o modo inicial. Cada personagem começa com 100 pontos de vida. A perna pode falhar antes de a vida terminar. A pistola, a carabina e a escopeta acumulam perda de apoio em ritmos diferentes.
- **Manequins** libera as articulações no primeiro impacto. Esse modo permite isolar o movimento sem gestos de dor ou barra de vida.
- **Armados** usa os mesmos ferimentos dos NPCs. Há duas carabinas, uma escopeta e três barreiras físicas. Um acerto isolado no objeto pode derrubá-lo sem descontar vida do personagem.
- **N** alterna os modos. **T** reinicia a cena, preservando ajustes e o histórico de variações. **C** alterna a câmera. **Espaço** pausa. **.** avança um passo. **Q** troca a arma. **1**, **2** e **3** selecionam a velocidade.
- No celular/toque, a mira fica fixa no centro da tela: arrastar na cena gira a câmera e o botão dedicado **ATIRAR** dispara (segurar com a carabina ativa rajada). A movimentação do jogador (`WASD` e joystick circular) cobre todo o Galpão 07 respeitando colisões com paredes externas, objetos estáticos, móveis e barreiras ativas (`resolvePlayerCollision` em `src/physics.js`).

## Onde investigar

| Arquivos | Responsabilidade |
| --- | --- |
| `src/main.js`, `src/index.html`, `src/style.css` | Entrada, câmera, controles, interface, relógio e projéteis |
| `src/physics.js` | Mundo Cannon, colisores, juntas, acertos, transferência de movimento, repouso e reinício |
| `src/people.js`, `src/balance.js` | Corpo com 16 segmentos, gestos, apoio dos pés e escolha da resposta |
| `src/ground.js` | Captura da posição de queda, respiração e tentativas de apoio do ferido |
| `src/patrol.js`, `src/hangar.js` | Rotas, pés apoiados, abrigo, obstáculos e geometria do galpão |
| `src/arsenal.js`, `src/longGun.js`, `src/player.js` | Parâmetros das armas, modelos compartilhados e personagem do jogador |
| `src/engine.js`, `src/effects.js` | Three.js, materiais, sombras, efeitos e som |
| `build.mjs`, `assets/` | esbuild incorpora texturas, fontes, código e licenças em um HTML autônomo |

### Caminho de um impacto

1. `shoot` avisa os NPCs de um disparo. `updateProjectiles` testa o segmento percorrido a cada passo com `hitTest`. A escopeta pode gerar vários contatos no mesmo disparo.
2. `applyHit` distingue corpo, chapéu, arma, barreira e objetos do cenário. Em um NPC de pé, `wound` calcula o ferimento e `balance` escolhe a resposta. Os valores `hp` e `legLoad` representam vida e perda de apoio.
3. `animateActor` usa os pontos de apoio e a pose anterior. Durante `collapse`, ainda há uma tentativa breve de equilíbrio. `release` entrega à física a pose, as velocidades e os impulsos pendentes.
4. `stepPhysics` acompanha as colisões. Quando o NPC caído com vida se estabiliza, `captureGround` registra a pose. `moveGround` mantém os gestos e os colisores alinhados. Um novo acerto pode reativar os corpos.

## Verificação reproduzível

Use Node.js 20 ou superior e npm. O servidor de desenvolvimento usa Python 3. Na raiz, execute `npm ci` e `npm run build`. Abra `dist/index.html` diretamente ou use `npm start` e visite `http://localhost:3000`.

| Comando | O que verifica |
| --- | --- |
| `npm test` | Recria o HTML e roda os três testes abaixo |
| `node tests/joints.cjs` | Joelhos, limites de rotação, chapéu, direção e passagem para a queda |
| `node tests/reactions.cjs` | Regiões, armas, variedade, repouso, feridos, patrulha, barreiras, desarmamento e botas ao agachar |
| `node tests/play.cjs` | HTML já gerado no Chromium, imagem WebGL, controles, câmera, troca de modos e toque em tela simulada |

O teste de navegador usa `CHROMIUM`, `/usr/bin/chromium` ou um navegador instalado com `npx playwright install chromium`. A variável `CAPTURES` indica uma pasta para imagens do teste. Os testes de física aceitam `IMPACTO_SEED` para repetir uma sequência. O jogo usa aleatoriedade normal.

Para comparar quedas, repita o mesmo acerto quatro vezes com **T** entre elas, observando a 0,5×. Compare o tornozelo, o pé de apoio, as mãos e o tronco durante a queda. Em Armados, dispare no piso e acompanhe o grupo até voltar à patrulha. Teste também uma queda com vida e um segundo impacto no chão.

## Limites e continuidade

Os percursos e abrigos são específicos do galpão. Os NPCs caídos ainda não se levantam automaticamente. As quedas podem se parecer quando o espaço ou as colisões limitam o movimento. Não há uma próxima funcionalidade aprovada por padrão. Use o próximo pedido do responsável para definir a tarefa.

Ao mudar o projeto, registre aqui o comportamento atual e as limitações que ainda existem. Registre a evolução em `CHANGELOG.md`. Não inclua dados pessoais nem transcrições de conversas. O envio ao GitHub não atualiza automaticamente a versão publicada no Sites.
