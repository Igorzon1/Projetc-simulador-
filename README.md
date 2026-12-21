# Impacto • Galpão 07

Simulador 3D em terceira pessoa para experimentar impactos, reações e quedas. Abra `dist/index.html` em um navegador atualizado com WebGL 2 e aceleração gráfica. O HTML inclui os modelos procedurais, os materiais, as fontes e o código. O som é sintetizado no navegador.

## O que testar na versão 6

**Quedas diferentes.** Selecione NPCs, escopeta e 0,5×. Faça o mesmo disparo no pé em várias rodadas e use **T** entre elas. Observe qual pé está à frente, quando o joelho cede e como os braços se abrem. Tente também repetir o teste no modo Manequins.

O simulador alterna quatro formas de perder o apoio. O corpo pode avançar sobre o pé de apoio, ceder para o lado ferido, compensar para o lado oposto ou girar sobre a base. Cada alvo mantém o histórico das escolhas ao reiniciar. A resposta também leva em conta a posição dos pés, a distribuição do peso, a velocidade anterior e o sentido do impacto. As articulações e as colisões determinam a posição final. Ainda podem ocorrer quedas parecidas. Os pontos de vida e o limite de dano por arma permanecem iguais.

**Armados.** Selecione o terceiro botão no topo ou pressione **N** a partir do modo NPCs. Os três personagens carregam duas carabinas e uma escopeta ao todo. Andam por trechos do galpão, param para observar e não disparam. Para testar a reação do grupo, dispare no piso. Os NPCs se deslocam em ritmos diferentes, agacham atrás de barreiras numeradas, espiam e voltam a patrulhar quando a área fica em silêncio. Novos disparos prolongam o tempo de proteção. O botão de pausa e a câmera livre permitem examinar os movimentos de lado.

Os trajetos de patrulha e as barreiras são próprios deste cenário. Cada NPC tem uma área de proteção e ajusta a posição levando em conta a origem do disparo. As barreiras têm colisão e bloqueiam os projéteis que as atingem. Um NPC ferido na perna passa a andar mais devagar. Ao cair ou quando o braço é atingido, o personagem solta a arma. Um acerto direto apenas no objeto também pode desarmá-lo sem causar dano ao personagem. A arma solta tem física própria e volta à mão ao reiniciar.

O vídeo da versão 6 mostra poses capturadas no simulador e renderizadas sobre fundo neutro. A primeira sequência isola um projétil central de escopeta em cada um de três ensaios no mesmo pé. No jogo, outros projéteis do mesmo disparo podem atingir o alvo. A segunda sequência acompanha um personagem da patrulha em tempo normal. A terceira mostra a arma atingida a 0,5×.

## Experimento rápido

1. Comece em **NPCs**. Selecione **0,5×**. Observe como o personagem apoia o outro pé e levanta os braços quando perde o equilíbrio. Cada personagem tem 100 pontos de vida e pode continuar de pé mesmo depois de atingido.
2. Mude para **Manequins** no topo da tela e repita o disparo no mesmo ponto. Nesse modo o primeiro impacto libera as articulações.
3. Pause com **Espaço** e pressione **C**. A câmera livre permite andar ao redor dos personagens enquanto a simulação está parada. Arraste com o botão direito para girar. Pressione **C** de novo para voltar ao ombro.
4. Para acompanhar o projétil, pause antes de atirar. O disparo avança o primeiro passo. Use **1 passo** ou **.** para avançar mais 1/120 de segundo por vez.
5. Compare a pistola, a carabina automática e a escopeta. Em **Física**, altere o impulso ou a gravidade e reinicie com **T**. O cenário volta ao ponto de partida e os ajustes são preservados.

## Recuo do pé e reação no chão na versão 5

Para comparar, selecione **Manequins** e **0,5×**. Observe de lado o que acontece nos primeiros instantes de um impacto no pé. O calcanhar recua, o peso passa para o outro apoio e o tronco tende a inclinar para a frente. A direção final ainda depende das colisões, da altura do contato, do impulso e da gravidade.

Passe para **NPCs** e repita com a escopeta. Se o personagem cair com vida, deixe a simulação a **1×** e use **C** para observar de perto. Depois de estabilizar, ele respira, levanta a cabeça e o peito, tenta se apoiar com um braço e recolhe a perna ferida. As tentativas se alternam com pausas. O lado do apoio acompanha a posição da queda.

Um novo impacto devolve o controle à física a partir da posição atual. Se ainda houver pontos de vida, os gestos são retomados quando o corpo se apoia de novo. Quando a vida termina, as articulações podem entrar em repouso e os gestos cessam. Os manequins seguem apenas a física. Não há recuperação automática para a postura em pé.

O vídeo de comparação da versão 5 usa as poses registradas nas versões 4 e 5, com a mesma postura e as mesmas condições iniciais em cada par. A primeira sequência mostra o manequim de lado a 0,5×. A segunda acompanha um NPC ainda com vida em tempo normal.

## Reações por região e por arma

O terceiro vídeo de referência mostra um personagem já caído mudando de posição nos primeiros segundos. Entre 6 e 8 segundos, outro personagem recua, dobra as pernas e tomba. Na simulação, o personagem pode perder o apoio ainda com vida. A barra fica visível quando ele está no chão e os impactos seguintes continuam afetando a vida e o corpo. O personagem derrubado permanece no chão até o reinício.

Use **T** para comparar os efeitos com a mesma postura inicial e 100 pontos de vida. Um NPC em pé leva a mão à lateral da cabeça, ao peito, à barriga ou ao quadril conforme o local atingido. Quando o braço é atingido, o outro braço tenta protegê-lo. Um novo acerto muda o gesto, e a dificuldade para apoiar uma perna já ferida permanece.

| Arma | Reação a impactos na perna |
| --- | --- |
| Pistola | O primeiro acerto deixa o NPC mancando. O terceiro derruba. |
| Carabina | O primeiro acerto faz o NPC mancar. Dois acertos derrubam. |
| Escopeta | O projétil central ou dois projéteis periféricos na perna derrubam. Um único acerto periférico faz o NPC mancar. |

Os acertos nas duas pernas e de armas diferentes se acumulam. A perda de apoio e a vida são variáveis separadas. A intensidade do impulso altera o movimento e a queda. Os limites por arma são parâmetros de jogo em `src/arsenal.js`.

O clipe da versão 4 compara as reações da cabeça e da barriga, o efeito de duas armas na mesma perna e o repouso do NPC da direita antes e depois da correção. As poses vêm do simulador e foram renderizadas sobre fundo neutro. O ensaio da escopeta registra quatro projéteis na perna. A dispersão pode mudar o resultado.

## Outros detalhes para observar

O trecho de *Red Dead Redemption 2* enviado como referência mostra um personagem passando pela porta, dobrando uma perna e tombando de lado por volta de 6,7 a 7,6 segundos. A câmera e os cortes impedem determinar com segurança o ponto atingido ou as forças usadas pelo jogo. A simulação usa a sequência dos movimentos como referência visual.

- Na câmera livre, observe de lado um NPC que esteja mancando. O pé de apoio fica adiantado enquanto o outro recua, o joelho dobra e o tronco tenta compensar. Os passos acompanham a direção do disparo, inclusive quando ele vem de trás.
- Compare o movimento com uma reação no tórax. A posição do impacto determina o sentido da torção. Os braços começam a reagir em momentos diferentes.
- Observe os outros personagens durante um disparo. Eles se abaixam e levantam os braços para se proteger.
- Acerte apenas a borda do chapéu do personagem central. O chapéu tem movimento próprio e pode cair sem causar perda de vida. A tecla **T** repõe todos os acessórios.
- As caixas de madeira soltam lascas, o concreto levanta poeira e o metal produz faíscas. O som da queda e a poeira junto ao chão dependem do contato do corpo com o piso.

O vídeo anterior da versão 3 mostra dois ensaios a 0,25× com a mesma pose inicial, a mesma arma, 28 pontos de vida antes do impacto e gravidade normal. As poses foram registradas a 120 passos por segundo no simulador e renderizadas sobre fundo neutro. As velocidades selecionáveis dentro do jogo são 0,1×, 0,5× e 1×.

## Controles

| Comando | Resultado |
| --- | --- |
| Mouse e clique esquerdo | Apontar e disparar. Segure para uma rajada com a carabina. |
| Botão direito parado | Aproximar a mira |
| Arrastar com o botão direito ou usar as setas | Girar a câmera |
| Roda do mouse | Ajustar o zoom |
| C | Alternar entre câmera no ombro e câmera livre |
| Home | Recentrar a visão no ombro |
| W, A, S, D | Andar na área de tiro ou deslocar a câmera livre |
| E, X | Subir e descer na câmera livre |
| N | Alternar entre NPCs, Armados e Manequins, reiniciando o cenário |
| Q ou clique no indicador da arma | Trocar de arma |
| 4, 5, 6 | Pistola, carabina ou escopeta |
| R | Recarregar a arma selecionada |
| Espaço | Pausar ou retomar |
| . | Avançar um passo durante a pausa |
| 1, 2, 3 | Escolher 0,1×, 0,5× ou 1× |
| T | Repor alvos, vida, objetos e munição |
| P ou H | Ajustar a física ou consultar a ajuda |
| M ou F | Alternar som ou tela cheia, quando disponível |

No celular, arraste na cena para girar a câmera. Toque para disparar e segure para usar a carabina em modo automático. Toque na arma para trocar. Use o controle circular para andar, o ícone de câmera para mudar de visão e os botões à direita para mirar e recarregar.

## Como a simulação funciona

Na visão sobre o ombro, um raio parte da câmera para definir o ponto de mira. Um projétil sai da posição visual do cano. Na câmera livre, ele parte da linha de visão. A cada intervalo de 1/120 de segundo, o simulador integra a gravidade e testa o segmento percorrido contra os objetos. A distância e o tempo de voo são estimativas do jogo. A escopeta simula vários projéteis, cada um com trajetória própria.

Cada personagem tem 16 segmentos. No modo NPC, os passos e os gestos de proteção são animados a partir das articulações. A posição do quadril e dos pés determina os ângulos das pernas. O personagem pode cambalear, mancar ou proteger um membro. Ao perder o apoio ou esgotar os pontos de vida, o NPC tenta manter o equilíbrio por uma fração de segundo. Essa fase dura aproximadamente 0,09 a 0,48 segundo na gravidade padrão e pode ser interrompida por outro impacto. A física de corpos rígidos então assume a pose, a velocidade e a rotação de cada segmento. A direção da queda depende dos apoios, do movimento anterior, dos impulsos e das colisões. No modo manequim, isso acontece já no primeiro impacto. Os barris e as caixas de papelão também se movem.

## Verificação da queda

Os testes repetem impactos idênticos e comparam as trajetórias da cabeça, do tronco e das mãos. Também verificam o contato das duas mãos na arma, o bloqueio por barreiras, o retorno à patrulha, o desarmamento e a queda de um personagem andando. A sequência aleatória dos testes é reproduzível. Use a variável de ambiente `IMPACTO_SEED` para mudar a sequência dos testes de física. O jogo usa a aleatoriedade normal do navegador.

O tremor do NPC à direita ocorria porque os dois lados das articulações dos ombros usavam referências de torção incompatíveis. A orientação inicial do personagem tornava impossível satisfazer os limites. As articulações agora usam uma direção unitária comum, expressa no sistema de coordenadas de cada segmento. Quando o corpo está apoiado e quase imóvel, os segmentos entram em repouso juntos. Um novo impacto volta a ativá-los.

O teste em `tests/reactions.cjs` verifica o recuo dos dois pés em ambos os modos. Também verifica se a cabeça, o braço e a perna se mexem no chão enquanto o quadril se mantém no lugar, se novos impactos interrompem os gestos e se o corpo volta ao repouso ao final. O teste inclui os objetos do galpão, verifica a orientação inicial das articulações, a proximidade da mão em relação à região atingida, a troca de gesto, a perda de apoio por arma e o movimento depois da queda. Durante dois segundos, a partir do quinto segundo, mede o deslocamento e a rotação dos 16 segmentos do NPC da direita em quatro cenários.

A versão inicial usava um limite simétrico no joelho e impunha uma rotação fixa ao tórax em impactos baixos. O teste reproduziu hiperextensão de cerca de 50° no modelo. A nova junta limita a flexão e a extensão em torno de um eixo e deixa o tronco responder à perda de apoio. O teste em `tests/joints.cjs` cobre três manequins, dois lados do corpo e três segmentos da perna. Ele acompanha cada queda durante 240 passos e verifica o eixo, a flexão e a altura final do tórax. Também verifica cinco sequências com NPCs feridos, os passos em quatro direções, o contato na aba do chapéu, a reposição dos acessórios e a transição para a queda depois de perder o apoio de cada perna ou de sofrer um impacto no tórax.

O clipe anterior, sobre o joelho, foi renderizado a partir das poses gravadas dos dois modelos de manequim. As linhas unem o quadril, o joelho e o tornozelo. Os dois ensaios usam o mesmo ponto de impacto, direção inicial, gravidade e multiplicador de força.

A vida, as reações, o impulso e o recuo seguem regras de jogo. O modelo simplifica articulações, equilíbrio e colisões e ignora a deformação de tecidos. A comparação valida o comportamento do simulador. Ela não prevê a reação de uma pessoa a um ferimento real.

### Referências de movimento

- [Valores de referência para a amplitude das articulações](https://pubmed.ncbi.nlm.nih.gov/21070485/)
- [Passos e gestos de recuperação do equilíbrio](https://pubmed.ncbi.nlm.nih.gov/16926197/)
- [Movimentos protetores dos braços durante uma perda de equilíbrio](https://pmc.ncbi.nlm.nih.gov/articles/PMC9313371/)

## Desenvolvimento

Use Node.js 20 ou mais recente e npm. O comando de servidor local utiliza Python 3.

```sh
npm ci
npm run build
npm start
```

Acesse http://localhost:3000. Para testar com Chromium instalado em /usr/bin/chromium, execute `npm test`. Em outros sistemas, instale o navegador do Playwright com `npx playwright install chromium` ou configure a variável de ambiente `CHROMIUM` com o caminho do executável.

- `src/engine.js` contém a renderização, os materiais, a iluminação e as sombras.
- `src/hangar.js` e `src/player.js` constroem o galpão, o atirador e a arma.
- `src/patrol.js` controla os passos, a vigilância e a busca por abrigo.
- `src/longGun.js` fornece os modelos de carabina e escopeta ao jogador e aos NPCs.
- `src/balance.js` combina o estado de movimento e as tentativas de recuperar o apoio.
- `src/physics.js` contém as articulações, as colisões e os impulsos.
- `src/ground.js` usa a pose de contato para animar o NPC ferido no chão.
- `src/people.js` modela os personagens e anima suas reações.
- `src/arsenal.js` define os parâmetros de jogo das três armas.
- `src/effects.js` gera os efeitos visuais e o som.
- `src/main.js` coordena os controles, a câmera, os projéteis e a passagem do tempo.
- `build.mjs` gera um HTML independente com esbuild.

## Créditos

A cena e os personagens foram modelados em código para esta simulação, com os vídeos fornecidos como referências de enquadramento e movimento. O projeto usa Three.js, cannon-es e as fontes Barlow e Barlow Condensed. As licenças acompanham o HTML.

Texturas CC0 da [Poly Haven](https://polyhaven.com/license), redimensionadas e comprimidas para uso offline.

- [Hangar Concrete Floor](https://polyhaven.com/a/hangar_concrete_floor) — piso e mapa de normais
- [Concrete Wall 008](https://polyhaven.com/a/concrete_wall_008)
- [Rough Wood](https://polyhaven.com/a/rough_wood)
- [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02)
- [Denim Fabric 04](https://polyhaven.com/a/denim_fabric_04)
- [Leather White](https://polyhaven.com/a/leather_white)
- [Painted Metal Shutter](https://polyhaven.com/a/painted_metal_shutter)
