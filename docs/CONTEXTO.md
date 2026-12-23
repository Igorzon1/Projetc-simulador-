# IMPACTO • Galpão 07

## Estado atual

A versão jogável é a **v6**. A **v7** está em desenvolvimento e já tem a câmera livre em terceira pessoa e as quedas pelo ponto do tiro. O projeto é um simulador 3D de impactos em terceira pessoa, para navegador e celular. O objetivo é dar ao jogador meios de observar a relação entre impacto, perda de equilíbrio, reação e queda. O personagem pode estar parado, andando, agachado ou já ferido quando é atingido. A cena precisa continuar a partir desse estado.

O projeto começou com referências de movimento de GTA e Red Dead Redemption 2. A implementação usa uma cena própria, três personagens procedurais no Treino, um soldado gerado por IA e refeito para o Ataque e parâmetros de jogo. Os vídeos de terceiros ficam fora do repositório. A simulação não permite prever a reação de uma pessoa real.

O número de versão do jogo é o registrado no histórico de versões. O campo `version` de `package.json` identifica o pacote npm privado e tem numeração independente.

## Decisões que vieram dos testes do jogador

| Observação | Comportamento a preservar |
| --- | --- |
| O NPC sempre levava a mão à barriga | A mão protege a área atingida. No braço, o outro braço tenta ajudar. |
| O último acerto parecia não ter impacto | Nos primeiros 100 ms, observe o recuo do tórax em relação ao quadril e a abertura dos braços. Em `stagger.js`, `upperKick` atua nas molas de rotação já existentes. Quando o acerto central na cabeça dispensa o cambaleio, `animateActor` conduz a reação até a passagem para a física. |
| O acerto no pé parecia uma queda sentada | O calcanhar recua, o peso passa ao outro apoio e o joelho pode ceder. |
| Toda tentativa terminava do mesmo jeito | Quatro estratégias de equilíbrio com variação contínua. A física decide a posição final. |
| Cada tiro parecia sempre igual | O ponto e o ângulo do tiro geram empurrão, giro e perda de força. Os passos e a queda são consequência. Não há sorteio de animação. |
| Dois tiros na cabeça para derrubar | O trecho da trajetória dentro da cabeça do NPC distingue o acerto direto do raspão. O ângulo de entrada, sozinho, não determina o dano nem o tempo em pé. |
| O jogo ficava lento em vídeo integrado | O descarte de pixels ficou só nos materiais com partes vazadas (`CUTOUT`). As peças criadas com `batch` têm uma cópia única para a sombra, na camada 1, que a câmera e os tiros ignoram. |
| O personagem ferido ficava imóvel no chão | Se tiver vida, ele procura uma posição: vira, apoia o cotovelo, senta, ajoelha ou se arrasta. A posição nasce do ferimento, nunca de uma sequência fixa. Novos impactos retomam a física a partir da pose atual. |
| A queda e a mão não combinavam com o ponto da perna | Pé, tornozelo, canela, joelho e coxa cedem cada um do seu jeito (`GIVES` em `src/balance.js`). A mão vai ao ponto de entrada da bala. |
| Um tiro no braço não mudava a pontaria | No Ataque, o tiro firme no braço derruba a arma longa. Com o braço direito ferido, a pistola vai para a esquerda e tudo piora: saque, tremor, pontaria e ritmo (`unsteady` em `src/enemy.js`). |
| O personagem da direita tremia após morrer | Referências articulares coerentes e repouso conjunto dos segmentos apoiados. |
| A câmera não deixava olhar para onde se queria | O mouse gira a câmera em volta do personagem em 360°. O corpo só vira ao andar, mirar ou atirar. A arma fica abaixada fora da mira. |
| Faltavam ações antes do impacto | Os armados patrulham, se protegem, espiam e podem ser desarmados. No Treino não há disparos dos NPCs. |
| Um tiro no meio do corpo derrubava a arma do inimigo | No Ataque, o tiro atravessa a arma e o antebraço e fere o tronco. A arma cai com acerto no braço ou na mão, ferimento grave ou queda. Quem a perde saca uma pistola. |
| O jogador ficava exposto depois de atirar agachado | O corpo desce em cerca de 0,35 s, a menos que a mira ou a rajada continue. |
| Acertar era fácil demais, a mira não tremia nem abria | A mira é um círculo com a abertura real do tiro. Cada arma tem a sua, os tiros a aumentam e a calma a fecha. Vale no Treino e no Ataque, com opção de desligar. |
| As armas eram fixas e parecidas entre si | No Arsenal, cada arma tem seis encaixes. Toda peça dá e tira, o peso decide a rapidez e a firmeza, e nenhuma combinação pode ser melhor que outra em tudo. |
| Recarregar atrás da proteção levantava a arma | Agachado, a arma e o corpo ficam baixos durante a recarga. Eles só sobem para mirar ou atirar. |

## Modos e controles essenciais

- O jogo abre na tela inicial. **Treino** reúne os três modos abaixo. **Ataque** abre o Pátio de cargas com inimigos que atiram. Eles chegam pelo portão e pelas duas laterais (`entries` em `src/yard.js`), no máximo quatro por vez. Quem cai é substituído, e a partida segue até o jogador cair. Faltam as ondas, as três dificuldades, a barra de câmera lenta e o recorde.
- No Ataque, a vida do jogador vai de 0 a 100 e volta após 4,2 s sem acerto. A direção de cada tiro aparece em volta da mira. Com o mouse solto, o Ataque fica parado. **Sangue no Ataque** pode ser desligado em Ajustes.
- No pátio, **Shift** corre e **C** agacha, também com botões no toque. Não há câmera livre nem **N**. A altura do corpo agachado (1,15 m) fica abaixo das barreiras (1,16 m): mude as duas juntas. A câmera desce menos que o corpo para o jogador ver por cima da proteção.
- **NPCs** é o modo selecionado ao abrir. Cada personagem começa com 100 pontos de vida. A perna pode falhar antes de a vida terminar. As armas acumulam perda de apoio em ritmos diferentes.
- **Manequins** libera as articulações no primeiro impacto. Esse modo permite isolar o movimento sem gestos de dor ou barra de vida.
- **Armados** usa os mesmos ferimentos dos NPCs. Há dois fuzis, uma escopeta e três barreiras físicas. Um acerto isolado no objeto pode derrubá-lo sem descontar vida do personagem.
- **N** alterna os modos. **T** reinicia a cena, preservando ajustes e o histórico de variações. **C** alterna a câmera. **Esc** para a cena e abre o menu de pausa. **Espaço** pausa sem menu, com câmera livre e avanço por passo. Nessa pausa, Esc só solta o mouse. **.** avança um passo. **Q** ou **4** a **7** troca a arma. **1**, **2** e **3** selecionam a velocidade. **Shift** prende a respiração na luneta.
- No celular/toque, a mira fica fixa no centro da tela: arrastar na cena gira a câmera e o botão dedicado **ATIRAR** dispara (segurar com o fuzil ativa rajada). A movimentação do jogador (`WASD` e joystick circular) cobre todo o Galpão 07 respeitando colisões com paredes externas, objetos estáticos, móveis e barreiras ativas (`resolvePlayerCollision` em `src/physics.js`).

## Onde investigar

| Arquivos | Responsabilidade |
| --- | --- |
| `src/main.js`, `src/index.html`, `src/style.css` | Entrada, câmera, controles, interface, relógio e projéteis |
| `src/menu.js` | Tela inicial e menu de pausa: o que aparece e qual opção está escolhida. `src/main.js` decide o efeito no jogo. |
| `src/physics.js` | Mundo Cannon, colisores, juntas, acertos, transferência de movimento, repouso e reinício |
| `src/solver.js` | Cálculo das juntas e dos contatos. Mesmo resultado do cannon-es, número a número, com menos trabalho repetido |
| `src/people.js`, `src/balance.js` | Corpo com 16 segmentos, gestos, apoio dos pés e escolha da resposta |
| `src/portrait.js`, `assets/faces.jpg` | Perfis de cabeça, cabelo, orelhas e mapeamento dos quatro rostos. A malha é montada durante o carregamento. |
| `src/soldier.js`, `assets/soldier.*` | Soldado do Ataque: leitura do modelo, pele única sobre os 16 segmentos, rostos, tons de farda e peças que recebem os tiros |
| `src/headVolume.js` | Medição do trecho dentro da malha do rosto. Reutiliza um índice espacial por perfil de NPC. |
| `src/stagger.js` | Leitura do ponto do tiro, efeito de cada ponto e equilíbrio com passos enquanto o NPC está em pé |
| `src/muscle.js` | Força muscular das juntas durante a queda e repouso do corpo sem vida |
| `src/ground.js` | Captura da posição de queda e primeiros gestos do ferido, até ele escolher uma posição |
| `src/downed.js` | Feridos no chão: ponto do ferimento, posições possíveis, caminho até elas, mão no ferimento, arrasto e mudança de posição |
| `src/limbs.js` | Braços e pernas dos feridos: limites e velocidade de cada junta, contato entre as partes do corpo, piso e membros cruzados |
| `src/shoulder.js` | Câmera em volta do personagem, enquadramento inicial e aproximação diante de obstáculos |
| `src/sights.js` | Firmeza da arma do jogador: abertura do círculo, tremor, recuo e sorteio do tiro. Os números de cada arma ficam em `hold`, em `src/arsenal.js`. |
| `src/patrol.js`, `src/hangar.js` | Rotas, pés apoiados, abrigo, obstáculos e geometria do galpão |
| `src/place.js` | Lugar ativo (`here`): paredes, objetos, limites, luz e ponto de partida. Física, câmera e disparos só enxergam esse lugar. `moveTo` em `src/physics.js` faz a troca. |
| `src/yard.js`, `src/props.js` | Geometria do Pátio de cargas e as cargas usadas nos dois lugares |
| `src/lastStand.js` | Pistola de quem está caído: quem pode sacar, saque aos poucos, cansaço e pontaria. No Treino, só aponta |
| `src/enemy.js` | Inimigos do Ataque: chegada, escolha do abrigo, mira, tiros, pistola reserva, luta no chão, desistência, fuga e substituição. `rules` concentra os números da dificuldade. |
| `src/nav.js` | Caminhos, linha de visão e abrigos, calculados a partir das caixas de colisão do lugar ativo |
| `src/vitals.js` | Vida do jogador, o que conta como acerto, recuperação e avisos na tela |
| `src/arsenal.js` | Números das quatro armas (`base`), peças (`slots`), conta de cada combinação (`build`), queda do dano com a distância e barras da tela (`ratings`) |
| `src/workshop.js` | Tela do Arsenal: bancada em 3D, escolha das peças, comparação e gravação no navegador |
| `src/gunsmith.js`, `src/longGun.js` | Montagem do modelo de cada arma com as peças escolhidas. `longGun.js` guarda as partes e as armas dos NPCs e inimigos. |
| `src/player.js` | Personagem do jogador de corpo inteiro (poses, braços, pernas e passos) e a arma nas mãos |
| `src/engine.js`, `src/effects.js` | Three.js, materiais, sombras, efeitos e som |
| `src/quality.js` | Resolução automática e níveis de qualidade da imagem |
| `build.mjs`, `assets/` | esbuild incorpora texturas, fontes, código e licenças em um HTML autônomo |

### Câmera e mira

A câmera orbita um ponto acima do ombro direito (`orbit`). Quando há um obstáculo, ela avança pela mesma linha de visão, para a mira não sair do alvo. O raio do disparo parte desse ponto, então nada entre a câmera e o ombro é atingido. O projétil sai do cano, ou do peito quando o cano atravessaria um objeto. `screens` em `src/hangar.js` lista pilares e passarela, que só interessam à câmera. O disparo sem mirar fica em `queued` até a arma subir. Durante a pausa, ele sai na hora.

`stepSights` avança a mira a cada passo da simulação. `cone` é metade do ângulo do cone e soma a abertura firme da arma com o que falta de calma, os tiros, os passos e os ferimentos. O raio do círculo na tela sai desse ângulo e do campo de visão, então o desenho e o tiro não podem se separar. O tremor desloca a câmera junto, e o círculo fica no centro. O recuo muda `look` de verdade e devolve só parte (`keep`). Em `shoot`, `chance` sorteia o ponto e aceita o acerto se o alvo ocupa quase todo o círculo. A pontaria compensa a queda da bala até a distância mirada. Com **Mira realista** desligada, e sempre na câmera livre, valem a cruz e o tiro exato. Os testes que comparam quedas usam esse caminho.

### Arsenal

`build` parte dos números de fábrica, multiplica os efeitos das peças, soma os pesos e só então aplica o peso total: mais pesada, a arma demora mais para sair e deixa o jogador mais lento, mas treme e sobe menos. `fit` grava o resultado em `weapons`, que o resto do jogo lê. Os inimigos e os NPCs usam os próprios números e modelos, sem peças.

Ao incluir ou mudar uma peça, rode `tests/arsenal.cjs`. Ele percorre as 2.916 combinações e recusa uma peça sem perda, uma peça sem ganho ou uma combinação pior que outra em tudo. Sem peças, o dano e a mira da pistola, do fuzil e da escopeta precisam continuar iguais aos de antes do Arsenal.

`assemble` cria geometrias, então só pode rodar com o jogo parado: ao abrir a página ou dentro do Arsenal. Na saída, `warm` envia as peças novas à placa de vídeo. O tiro espera a troca (`swap`) e a arma subir (`aimed`). `rush` guarda quanto o jogador corria quando levantou a arma. `heats` guarda o calor de cada arma, e `hot` só começa a atrapalhar acima da metade. O metal das armas do jogador usa a textura `gunmetal`, que é a de aço sem a ferrugem.

Na luneta, a câmera vai para o ombro, de onde o tiro já partia, e tudo o que a mão faz diminui na mesma proporção do aumento (`glass`). No toque, a respiração prende sozinha. `shotHeard` recebe o alcance do barulho (`loud`). O silenciador só vale para o Ataque: os NPCs do Treino continuam se assustando com qualquer tiro.

### Ataque

`deploy` liga os inimigos e `stepSquad` avança chegada, tiros e corpos. Cada inimigo tem um modo (`enter`, `run`, `cover`, `peek`, `fire`, `open`, `hunt`, `flee`) em `patrol.brain`, que substitui a patrulha do Treino. Só dois se expõem ao mesmo tempo (`rules.tokens`). Eles miram onde viram o jogador pela última vez, erram mais quando ele corre e procuram outro ângulo quando ele some por mais de 3,5 s. A queda do jogador usa um corpo físico invisível (`dropPlayer`), com as mesmas respostas dos NPCs, e `fold` em `src/player.js` copia a pose para o personagem visível.

### Malhas e texturas dos personagens

`assets/faces.jpg` é uma textura original gerada por IA para o projeto. Reúne os três NPCs e o jogador em quatro quadrantes de uma imagem de 768 × 768. Os valores de `profile` e `panel` em `src/portrait.js` usam as coordenadas da arte original de 1.254 × 1.254. A conversão para UV preserva essas proporções ao reduzir a imagem. A expressão é fixa. A textura de sarja `assets/serge.jpg` foi gerada por procedimento, com dobras e costuras em tons de cinza, para reutilização nas roupas de cores diferentes. Os vídeos de referência não fornecem imagens ao jogo.

Preserve os encaixes dos 16 segmentos ao ajustar roupas e proporções. O jogador reutiliza a mão relaxada e as pernas de `src/people.js`. O teste `wardrobe.cjs` soma as malhas da camada principal com chapéus nos NPCs e todo o equipamento do jogador, incluindo armas inativas. Exclui as cópias de sombra. A medição serve para comparar modelos e não estima quadros por segundo.

### Soldado do Ataque

`squadOf` em `src/physics.js` cria seis soldados só do pátio (`{ soldier: true }`). Eles usam a mesma física, os mesmos ferimentos e as mesmas quedas, mas nunca entram no Treino, que mantém os três personagens de `src/people.js`.

O que se vê é `a.skin`, um `SkinnedMesh` cujos ossos são os grupos dos 16 segmentos. O que o tiro encontra são cópias invisíveis da pele, uma por segmento, em `o.uniform`. Elas se sobrepõem nas juntas: com menos sobreposição, cerca de 1% dos tiros passava pela fresta de um joelho ou quadril dobrado. A cabeça reutiliza a medida de `src/headVolume.js`, então o capacete não muda a regra do tiro direto. O número do personagem decide arma, postura e rosto. O número 2 pisa com o outro pé à frente e usa a malha espelhada.

`assets/soldier.bin` guarda cabeçalho (vértices, índices e caixa), posições e UVs em 16 bits, normais, ossos e pesos em 8 bits e triângulos. A leitura está em `open`. Em `assets/soldier.jpg`, a faixa de baixo tem os três rostos lado a lado, tirados de `assets/faces.jpg`. O tom da farda (`DYES`) só tinge o tecido, por meio de `DYED` em `src/engine.js`. Os dois arquivos foram feitos no Blender a partir de um modelo do Tripo: redução da malha, textura refeita por posição e passagem da pose em T para a pose de repouso do jogo. O modelo original, de 10,5 MB, não está no repositório.

`warm` também desenha a sombra no mapa de sombras, porque a pele usa ali um programa próprio.

### Feridos no chão

`mark` guarda em `a.sore` o osso e o ponto da bala e em `a.hurt` os membros feridos. Quando o corpo se apoia, `captureGround` chama `plan`, e `carry` conduz a pessoa enquanto houver vida. `WAYS` lista as posições de cada ferimento, `EFFORT` diz a força mínima e `EASY` favorece o que combina com a queda. A força (`strength`) soma a vida e a resistência do personagem. `fits` recusa posições sem espaço, com `roomFor` de `src/physics.js`.

`build` calcula a pose desejada e `between` leva o corpo até ela junta por junta, com uma posição encolhida no meio quando a volta é grande. Depois `settle`, de `src/limbs.js`, decide onde braços e pernas ficam de verdade, nesta ordem:

1. Cada junta anda do estado anterior até o desejado, com velocidade e aceleração limitadas.
2. Até cinco rodadas separam cada membro do tronco, dos outros membros e, por último, do piso. O piso nunca cede.
3. `untangle` solta os membros que se prendem um no outro: o de cima sobe, passa e desce.
4. `spread` escreve a pose. O que a queda deixou atravessado é resolvido de imediato no cálculo (`limb.own`), e só o desenho (`limb.seen`) desliza até lá. Por isso nada salta.

O tronco conta como caixas arredondadas e os membros como cápsulas, um pouco menores do que a roupa. Toda mudança na posição de um membro precisa passar por `settle`. Escrever a rotação direto na pose traz de volta partes atravessadas. A memória fica em `g.limbs`, `g.kept` e `key.lean`. Quem mudar esses cálculos precisa rodar `tests/limbs.cjs` e `tests/downed.cjs` com várias sementes (`IMPACTO_SEED`).

Um novo tiro chama `giveWay`. Sentada ou ajoelhada, a pessoa dobra juntas além do limite de um corpo que cai. `loosen` alarga esses limites e `tighten` os fecha aos poucos. O valor precisa mudar na junta (`angle` e `twistAngle`), porque a biblioteca copia dali a cada passo. `rehearse` percorre todas as posições na abertura, para a primeira queda não travar.

Nos Manequins e em quem perdeu a vida, nada disso roda.

### Pistola no chão

Posição e ação são escolhas separadas. `src/lastStand.js` decide se a pessoa pode sacar (`canDraw`) e avança o saque, o olhar, o cansaço e a pontaria em `a.hold` (`holdOut`). `src/downed.js` só desenha: `attend` vira cabeça e tronco para o alvo, `pivot` gira o corpo aos poucos, `clear` testa o espaço do braço e do cano, `shuffle` tenta outra posição quando a pessoa está presa e `grasp` prende a pistola à mão. `a.threat` faz a primeira posição evitar as costas para o alvo.

`trainees` cuida do Treino. Ali só se aponta: nenhum caminho leva a um disparo. No Ataque, `lastStand` em `src/enemy.js` cuida de quem caiu. `will` soma força e coragem e desconta o ferimento, e abaixo de `NERVE` a pessoa desiste. `rules.low` é o erro a mais no chão e `rules.last` o tempo máximo. `beat` conta o derrotado uma única vez. Quem ainda luta entra em `engaged()` e ocupa vaga e turno de tiro. `reinforce` só retira do pátio quem já foi derrotado.

Toda queda passa por `keepGrip` em `src/physics.js`: a arma longa se solta e a pistola fica em mão firme. Nunca deixe uma pessoa cair sem passar por ali, ou a arma fica parada no ar.

### Desempenho durante a luta

A imagem trava quando a placa de vídeo recebe um programa, uma forma ou uma textura nova. Por isso `warm` (`src/engine.js`) desenha tudo uma vez ao abrir o jogo e ao entrar no pátio, e os efeitos voltam para uma reserva em vez de serem descartados (`glow`/`dim`, `wire`, `makeChips`).

`fix` congela o cenário de cada lugar: posição calculada uma vez, sombra na camada 2 e uma caixa que descarta tiros distantes. A sombra das camadas fixas fica em `sceneryMap`, refeito ao trocar de lugar. A cada quadro ele é copiado e recebe a camada 1, de pessoas e objetos soltos. As manchas sob o corpo são números (`blob`) desenhados de uma vez.

`world.updateMatrixWorld()` roda uma vez por quadro, em `render`. `hitTest` atualiza só os grupos próximos do raio. Quem precisar de `matrixWorld` fora disso deve atualizar o grupo antes.

Em um notebook com Intel Iris Xe e o processador limitado a um terço, a luta passou de cerca de 45 para 58 quadros por segundo, e de 33 para 56 logo depois de um tiro. O limite passou a ser a placa de vídeo, controlada pela resolução automática.

### Acertos laterais

O primeiro contato continua sendo o da malha visível. Para a cabeça do NPC, `read` mede a distância entre a primeira e a última interseção da linha com a superfície do rosto, sem cabelo, orelhas ou acessórios. Os blocos de triângulos são preparados no carregamento e consultados apenas ao avaliar um contato. O limite de 8 cm em `stagger.js` é um ajuste de jogabilidade para as proporções atuais. Na escopeta, só o projétil central pode zerar a vida por essa regra. Os demais acumulam dano normalmente. A medição não faz o projétil atravessar o alvo.

Em `foresee`, a distância ao centro controla o desequilíbrio. A direção do tiro orienta o impulso e limita o tempo dos passos em acertos laterais fatais na cabeça. Na patrulha do Treino, `runSpeed` é a velocidade desejada e `rush` acompanha a velocidade efetiva. O alerta pode mudar o destino sem deslocar a cabeça antes da corrida.

### Caminho de um impacto

1. `shoot` avisa os NPCs de um disparo. `updateProjectiles` testa o segmento percorrido a cada passo com `hitTest`. A escopeta pode gerar vários contatos no mesmo disparo.
2. `applyHit` distingue corpo, chapéu, arma, barreira e objetos do cenário. Em um NPC de pé, `wound` calcula o ferimento e `balance` escolhe a resposta. Os valores `hp` e `legLoad` representam vida e perda de apoio.
3. `animateActor` usa os pontos de apoio e a pose anterior. Fora das pernas, `foresee` transforma o ponto do tiro em causas e `balanceStep` move o quadril e os pés enquanto houver força (`sway`). `collapse` marca que o NPC já vai cair. `release` entrega à física a pose, as velocidades e os impulsos pendentes.
4. `stepPhysics` acompanha as colisões. Quando o NPC caído com vida se estabiliza, `captureGround` registra a pose. `moveGround` mantém os gestos e os colisores alinhados e entrega o corpo a `carry` (`src/downed.js`) quando há uma posição escolhida. Um novo acerto pode reativar os corpos.

## Verificação reproduzível

Use Node.js 20 ou superior e npm. O servidor de desenvolvimento usa Python 3. Na raiz, execute `npm ci` e `npm run build`. Abra `dist/index.html` diretamente ou use `npm start` e visite `http://localhost:3000`.

| Comando | O que verifica |
| --- | --- |
| `npm test` | Recria o HTML e roda os testes abaixo |
| `node tests/aim.cjs` | Mira: abertura e fechamento por arma, tremor, recuo, sorteio dentro do círculo e chance de acerto a 15 m |
| `node tests/arsenal.cjs` | Armas de fábrica iguais às de antes, equilíbrio entre todas as combinações, peso, calor e volta às peças de fábrica |
| `node tests/wardrobe.cjs` | Posições, normais e UVs válidas, quantidade de malhas e triângulos dos personagens |
| `node tests/joints.cjs` | Joelhos, limites de rotação, chapéu, direção e passagem para a queda |
| `node tests/reactions.cjs` | Regiões, armas, variedade, repouso, feridos, patrulha, barreiras, desarmamento e botas ao agachar |
| `node tests/falls.cjs` | Tendência de queda por ponto do tiro, tempo em pé, passos, tiros seguidos e reinício |
| `node tests/falls.cjs lateral` | Contatos de perfil nos dois sentidos, raspões, eixos da cabeça, impulso do tórax e primeiro alerta dos Armados |
| `node tests/downed.cjs` | Feridos no chão: queda por ponto da perna, posições por ferimento, mão no lugar, sem saltos nem piso atravessado, espaço em volta, novo tiro e repouso |
| `node tests/limbs.cjs` | Braços e pernas dos feridos, medidos no corpo desenhado: partes atravessadas, juntas torcidas, pés no ar, saltos e pernas cruzadas |
| `node tests/camera.cjs` | Câmera fora de paredes e obstáculos, mira estável ao aproximar, botas sem deslizar e desvio dos personagens |
| `node tests/yard.cjs` | Pátio: caminhos até as entradas, câmera, barreiras, altura agachado, botas ao correr e volta ao galpão sem sobras |
| `node tests/laststand.cjs` | Pistola no chão: Treino que só aponta, quem não pode sacar, mão certa, novo tiro, arma que cai junto, ritmo, vagas, tempo máximo, desistência e contagem única |
| `node tests/attack.cjs` | Ataque: entradas, abrigos, tiros, limite de quatro, desarme e pistola, equilíbrio encostado em caixas, vida, queda do jogador, Treino sem tiros e volta ao galpão sem sobras |
| `node tests/soldier.cjs` | Soldados: malha e pesos válidos, Treino sem mudanças, pele sem rasgos, tiro na parte que se vê e capacete |
| `node tests/speed.cjs` | Quedas idênticas às do cálculo original e balas que acham o mesmo que a busca completa |
| `node tests/quality.cjs` | Resolução automática em computadores simulados: rápido, lento, limitado pelo processador e com tela de 30 a 144 Hz |
| `node tests/play.cjs` | HTML já gerado no Chromium, imagem WebGL, menu, controles, câmera, troca de modos, luneta, Arsenal e toque em tela simulada |

O teste de navegador usa `CHROMIUM`, `/usr/bin/chromium` ou um navegador instalado com `npx playwright install chromium`. A variável `CAPTURES` indica uma pasta para imagens do teste. `IMPACTO_GPU=1` usa a placa de vídeo e reduz o tempo de cerca de 2 minutos para cerca de 20 segundos. Os testes de física aceitam `IMPACTO_SEED` para repetir uma sequência. O jogo usa aleatoriedade normal.

Para comparar quedas, repita o mesmo acerto quatro vezes com **T** entre elas, observando a 0,5×. Compare o tornozelo, o pé de apoio, as mãos e o tronco durante a queda. Em Armados, dispare no piso e acompanhe o grupo até voltar à patrulha. Teste também uma queda com vida e um segundo impacto no chão.

## Limites e continuidade

Em cantos apertados, o personagem do jogador fica oculto quando a câmera encosta na cabeça dele. Os percursos e abrigos são específicos do galpão. Os NPCs caídos ainda não se levantam automaticamente. As quedas podem se parecer quando o espaço ou as colisões limitam o movimento. No Ataque, os inimigos não pulam obstáculos nem lançam objetos, e o equilíbrio foi medido com jogadores simulados. O capacete dos soldados não se solta. Em cerca de 2 a 3% dos casos, quem morre de pé fica escorado em uma caixa e ainda se ajeita depois de cinco segundos. Um inimigo em fuga pode ficar indo e voltando perto da saída do pátio. Isso já acontecia antes dos feridos no chão. Quem cai espremido entre obstáculos pode não achar posição para apontar. Quem cai sobre a própria mão pode mostrá-la dentro do corpo por cerca de meio segundo, até ela sair. O plano aprovado pelo responsável avança uma etapa por vez, com teste dele entre elas. A próxima traz ondas, três dificuldades, barra de câmera lenta e recorde. As peças do Arsenal estão todas liberadas. Conquistá-las jogando pode entrar junto com as ondas. Depois, o NPC ferido poderá se apoiar nas caixas e barreiras.

Ao mudar o projeto, registre aqui o comportamento atual e as limitações que ainda existem. Registre a evolução em `CHANGELOG.md`. Não inclua dados pessoais nem transcrições de conversas. O envio ao GitHub não atualiza automaticamente a versão publicada no Sites.
