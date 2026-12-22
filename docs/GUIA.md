# Guia de simulação e testes

Simulador 3D em terceira pessoa para experimentar impactos, reações e quedas. Abra `dist/index.html` em um navegador atualizado com WebGL 2 e aceleração gráfica. O HTML inclui os modelos procedurais, os materiais, as fontes e o código. O som é sintetizado no navegador.

## O que testar na versão 7

**Menu.** O jogo abre em uma tela inicial com o cenário escolhido ao fundo. **Treino** mostra os três modos e o botão **Jogar**. **Ataque** mostra o pátio e o mesmo botão. Durante o jogo, **Esc** ou o botão **Menu** param a cena e abrem as opções Continuar, Reiniciar, Ajustes, Como jogar e Menu inicial. O modo do Treino também pode ser trocado ali. As setas e **Enter** funcionam no menu. Para observar a cena parada sem o menu, continue usando **Espaço**.

**Câmera livre em terceira pessoa.** Escolha **Jogar** e mova o mouse. Dê uma volta completa em torno do personagem parado: o corpo não vira. Ande com **W, A, S, D** e olhe para outro lado. Segure o botão direito e veja a arma subir e a câmera chegar perto do ombro, com a mira no mesmo ponto. Encoste em uma parede ou caixa: a câmera se aproxima sem atravessar.

## O que testar na versão 6

**Quedas diferentes.** Selecione NPCs, escopeta e 0,5×. Faça o mesmo disparo no pé em várias rodadas e use **T** entre elas. Observe qual pé está à frente, quando o joelho cede e como os braços se abrem. Tente também repetir o teste no modo Manequins.

Nos manequins e nos impactos nas pernas, o simulador alterna quatro formas de perder o apoio. O corpo pode avançar sobre o pé de apoio, ceder para o lado ferido, compensar para o lado oposto ou girar sobre a base. Cada alvo mantém o histórico das escolhas ao reiniciar. A resposta também leva em conta a posição dos pés, a distribuição do peso, a velocidade anterior e o sentido do impacto. As articulações e as colisões determinam a posição final. Ainda podem ocorrer quedas parecidas. Os pontos de vida e o limite de dano por arma permanecem iguais.

**Pátio de cargas (Ataque).** Escolha **Ataque** e **Jogar**. Você tem alguns segundos antes de os primeiros inimigos chegarem. Segure **Shift** com **W** para correr e veja o corpo inclinar e os dois pés saírem do chão. Pare atrás de uma barreira listrada e pressione **C**: o personagem se ajoelha e fica escondido, mas você ainda vê por cima. Segure o botão direito para subir a arma e atirar sobre a barreira. Recarregue com **R** ainda agachado: a arma fica baixa até você atirar. O contêiner amarelo é aberto dos dois lados. Os inimigos chegam pelo portão ao fundo e pelas duas entradas laterais.

**Inimigos e vida.** Os inimigos são soldados com fardas e rostos diferentes. Um tiro no meio da cabeça derruba mesmo com o capacete, mas um raspão na borda só atordoa. Fique em campo aberto e veja os inimigos correrem até uma proteção, espiarem e atirarem em rajadas. O arco vermelho em volta da mira mostra de onde veio o tiro. Agache atrás de uma barreira: depois de cerca de quatro segundos sem levar tiro, a vida volta aos poucos. Se você demorar escondido, eles procuram outro ângulo. Um tiro no meio do corpo fere sem desarmar. Acerte o braço de um deles: a arma longa cai, ele se protege, saca uma pistola e volta a atirar. Se perder também a pistola, foge. Agachado atrás da barreira, dê um clique: o personagem sobe, atira e já se esconde de novo. Segure o botão direito para continuar mirando. Quando a vida acaba, o personagem cai de acordo com o ponto do tiro, e a tela oferece **Tentar de novo** e **Menu inicial**. O sangue pode ser desligado em **Ajustes**.

**Armados.** Selecione **Armados** no menu ou pressione **N** a partir do modo NPCs. Os três personagens carregam duas carabinas e uma escopeta ao todo. Andam por trechos do galpão, param para observar e não disparam. Para testar a reação do grupo, dispare no piso. Os NPCs se deslocam em ritmos diferentes, agacham atrás de barreiras numeradas, espiam e voltam a patrulhar quando a área fica em silêncio. Novos disparos prolongam o tempo de proteção. O botão de pausa e a câmera livre permitem examinar os movimentos de lado.

Os trajetos de patrulha e as barreiras são próprios deste cenário. Cada NPC tem uma área de proteção e ajusta a posição levando em conta a origem do disparo. As barreiras têm colisão e bloqueiam os projéteis que as atingem. Um NPC ferido na perna passa a andar mais devagar. Ao cair ou quando o braço é atingido, o personagem solta a arma. Um acerto direto apenas no objeto também pode desarmá-lo sem causar dano ao personagem. A arma solta tem física própria e volta à mão ao reiniciar.

## Experimento rápido

1. Comece em **NPCs**. Selecione **0,5×**. Observe como o personagem apoia o outro pé e levanta os braços quando perde o equilíbrio. Cada personagem tem 100 pontos de vida e pode continuar de pé mesmo depois de atingido.
2. Mude para **Manequins** no menu (**Esc**) ou com **N** e repita o disparo no mesmo ponto. Nesse modo o primeiro impacto libera as articulações.
3. Pause com **Espaço** e pressione **C**. A câmera livre permite andar ao redor dos personagens enquanto a simulação está parada. Mova o mouse para girar. Pressione **C** de novo para voltar ao ombro.
4. Para acompanhar o projétil, pause antes de atirar. O disparo avança o primeiro passo. Use **1 passo** ou **.** para avançar mais 1/120 de segundo por vez.
5. Compare a pistola, a carabina automática e a escopeta. Em **Ajustes**, altere o impulso ou a gravidade e reinicie com **T**. O cenário volta ao ponto de partida e os ajustes são preservados.

## Recuo do pé e reação no chão na versão 5

Para comparar, selecione **Manequins** e **0,5×**. Observe de lado o que acontece nos primeiros instantes de um impacto no pé. O calcanhar recua, o peso passa para o outro apoio e o tronco tende a inclinar para a frente. A direção final ainda depende das colisões, da altura do contato, do impulso e da gravidade.

Passe para **NPCs** e repita com a escopeta. Se o personagem cair com vida, deixe a simulação a **1×** e use **C** para observar de perto. Depois de estabilizar, ele respira, levanta a cabeça e o peito, tenta se apoiar com um braço e recolhe a perna ferida. As tentativas se alternam com pausas. O lado do apoio acompanha a posição da queda.

Um novo impacto devolve o controle à física a partir da posição atual. Se ainda houver pontos de vida, os gestos são retomados quando o corpo se apoia de novo. Quando a vida termina, as articulações podem entrar em repouso e os gestos cessam. Os manequins seguem apenas a física. Não há recuperação automática para a postura em pé.

## Quedas pelo ponto do tiro na versão 7

Nos modos NPCs e Armados, o jogo mede por onde a linha do tiro passou no corpo e de que lado ela veio. A tabela mostra a tendência de cada ponto. O resultado de cada rodada também depende da postura, do movimento, dos ferimentos anteriores e da resistência do personagem, que muda a cada **T**.

| Ponto | Tendência |
| --- | --- |
| Meio da testa | Apaga na hora e cai para trás. Mais alto, tomba rígido. Perto dos olhos, desce mole. |
| Tiro de frente fora do centro da cabeça | A cabeça vira e o personagem pode cambalear para o lado atingido. |
| Tiro de perfil pelo centro da cabeça | A cabeça e os ombros acompanham o impacto e a queda começa sem passos de compensação. |
| Raspão na cabeça | Atordoa. A maioria recupera o equilíbrio. |
| Nuca | Cai para a frente sem proteger o rosto. |
| Meio do peito | Trava e perde a força aos poucos. Pode ajoelhar e ir para a frente ou tombar para trás. |
| Ombro ou lado do peito | O tronco gira e o personagem dá um passo para compensar. |
| Costas | Dá passos para a frente e cai de bruços. |
| Barriga | Dobra o corpo para a frente e os joelhos cedem. |
| Quadril ou coxa | A perna daquele lado falha e o corpo cai para o mesmo lado. |

Um acerto direto na cabeça tira toda a vida. O jogo distingue o raspão pelo comprimento do trecho que passa dentro do contorno da cabeça. Na escopeta, os projéteis de uma mesma descarga podem somar dano. Peito, barriga e quadril só mostram a queda completa quando a vida acaba. Antes disso, o personagem recua, dobra o corpo ou dá um passo e volta a se equilibrar. Com pouca vida, às vezes ele cai ainda vivo.

Um roteiro rápido em **0,5×**:

1. De frente, compare o meio da testa com um acerto fora do centro. Pressione **T** entre as tentativas e conte os passos.
2. Vá até a lateral do NPC e use a pistola. Compare um disparo pelo centro da cabeça com outro que só encoste na borda. Observe a vida e o início da queda.
3. Dê três tiros de pistola no meio do peito. Depois repita no ombro e na barriga.
4. Atire de novo enquanto o personagem cambaleia. O empurrão se soma à reação.

## Qualidade da imagem

O painel **Ajustes** tem quatro opções de qualidade. Elas mudam só a nitidez. A física, as quedas e a mira continuam iguais.

| Opção | O que faz |
| --- | --- |
| Automática | Começa nítida e reduz aos poucos se o jogo ficar lento. Na pausa, volta à nitidez total. |
| Alta | Nitidez total o tempo todo. |
| Média | Três quartos da largura e da altura. |
| Baixa | Pouco mais da metade da largura e da altura, para computadores e celulares mais simples. |

## Reações por região e por arma

Na simulação, o personagem pode perder o apoio ainda com vida. A barra fica visível quando ele está no chão e os impactos seguintes continuam afetando a vida e o corpo. O personagem derrubado permanece no chão até o reinício.

Use **T** para comparar os efeitos com a mesma postura inicial e 100 pontos de vida. Um NPC em pé leva a mão à lateral da cabeça, ao peito, à barriga ou ao quadril conforme o local atingido. Quando o braço é atingido, o outro braço tenta protegê-lo. Um novo acerto muda o gesto, e a dificuldade para apoiar uma perna já ferida permanece.

| Arma | Reação a impactos na perna |
| --- | --- |
| Pistola | O primeiro acerto deixa o NPC mancando. O terceiro derruba. |
| Carabina | O primeiro acerto faz o NPC mancar. Dois acertos derrubam. |
| Escopeta | O projétil central ou dois projéteis periféricos na perna derrubam. Um único acerto periférico faz o NPC mancar. |

Os acertos nas duas pernas e de armas diferentes se acumulam. A perda de apoio e a vida são variáveis separadas. A intensidade do impulso altera o movimento e a queda. Os limites por arma são parâmetros de jogo em `src/arsenal.js`.

## Outros detalhes para observar

- Na câmera livre, observe de lado um NPC que esteja mancando. O pé de apoio fica adiantado enquanto o outro recua, o joelho dobra e o tronco tenta compensar. Os passos acompanham a direção do disparo, inclusive quando ele vem de trás.
- Compare o movimento com uma reação no tórax. A posição do impacto determina o sentido da torção. Os braços começam a reagir em momentos diferentes.
- Observe os outros personagens durante um disparo. Eles se abaixam e levantam os braços para se proteger.
- Acerte apenas a borda do chapéu do personagem central. O chapéu tem movimento próprio e pode cair sem causar perda de vida. A tecla **T** repõe todos os acessórios.
- As caixas de madeira soltam lascas, o concreto levanta poeira e o metal produz faíscas. O som da queda e a poeira junto ao chão dependem do contato do corpo com o piso.

## Como a simulação funciona

Na visão sobre o ombro, um raio parte da altura do ombro, na linha da câmera, para definir o ponto de mira. Um projétil sai da posição visual do cano. Na câmera livre, ele parte da linha de visão. A cada intervalo de 1/120 de segundo, o simulador integra a gravidade e testa o segmento percorrido contra os objetos. A distância e o tempo de voo são estimativas do jogo. A escopeta simula vários projéteis, cada um com trajetória própria.

Cada personagem tem 16 segmentos. No modo NPC, os passos e os gestos de proteção são animados a partir das articulações. A posição do quadril e dos pés determina os ângulos das pernas. O personagem pode cambalear, mancar ou proteger um membro. Ao perder o apoio ou esgotar os pontos de vida, o NPC tenta manter o equilíbrio por uma fração de segundo. Essa fase vai de menos de um décimo de segundo, em um tiro no meio da testa, a cerca de dois segundos, em um tiro frontal fora do centro da cabeça. A física de corpos rígidos então assume a pose, a velocidade e a rotação de cada segmento. A direção da queda depende dos apoios, do movimento anterior, dos impulsos e das colisões. No modo manequim, isso acontece já no primeiro impacto. Os barris e as caixas de papelão também se movem.

## Verificação da queda

O teste em `tests/falls.cjs` repete cada ponto do corpo várias vezes. Ele confere o lado da queda, o tempo em pé, os passos e se a bota apoiada não desliza.

Os testes repetem impactos idênticos e comparam as trajetórias da cabeça, do tronco e das mãos. Também verificam o contato das duas mãos na arma, o bloqueio por barreiras, o retorno à patrulha, o desarmamento e a queda de um personagem andando. A sequência aleatória dos testes é reproduzível. Use a variável de ambiente `IMPACTO_SEED` para mudar a sequência dos testes de física. O jogo usa a aleatoriedade normal do navegador.

O tremor do NPC à direita ocorria porque os dois lados das articulações dos ombros usavam referências de torção incompatíveis. A orientação inicial do personagem tornava impossível satisfazer os limites. As articulações agora usam uma direção unitária comum, expressa no sistema de coordenadas de cada segmento. Quando o corpo está apoiado e quase imóvel, os segmentos entram em repouso juntos. Um novo impacto volta a ativá-los.

O teste em `tests/reactions.cjs` verifica o recuo dos dois pés em ambos os modos. Também verifica se a cabeça, o braço e a perna se mexem no chão enquanto o quadril se mantém no lugar, se novos impactos interrompem os gestos e se o corpo volta ao repouso ao final. O teste inclui os objetos do galpão, verifica a orientação inicial das articulações, a proximidade da mão em relação à região atingida, a troca de gesto, a perda de apoio por arma e o movimento depois da queda. Durante dois segundos, a partir do quinto segundo, mede o deslocamento e a rotação dos 16 segmentos do NPC da direita em quatro cenários.

A versão inicial usava um limite simétrico no joelho e impunha uma rotação fixa ao tórax em impactos baixos. O teste reproduziu hiperextensão de cerca de 50° no modelo. A nova junta limita a flexão e a extensão em torno de um eixo e deixa o tronco responder à perda de apoio. O teste em `tests/joints.cjs` cobre três manequins, dois lados do corpo e três segmentos da perna. Ele acompanha cada queda durante 240 passos e verifica o eixo, a flexão e a altura final do tórax. Também verifica cinco sequências com NPCs feridos, os passos em quatro direções, o contato na aba do chapéu, a reposição dos acessórios e a transição para a queda depois de perder o apoio de cada perna ou de sofrer um impacto no tórax.

A vida, as reações, o impulso e o recuo seguem regras de jogo. O modelo simplifica articulações, equilíbrio e colisões e ignora a deformação de tecidos. A comparação valida o comportamento do simulador. Ela não prevê a reação de uma pessoa a um ferimento real.

### Referências de movimento

- [Valores de referência para a amplitude das articulações](https://pubmed.ncbi.nlm.nih.gov/21070485/)
- [Passos e gestos de recuperação do equilíbrio](https://pubmed.ncbi.nlm.nih.gov/16926197/)
- [Movimentos protetores dos braços durante uma perda de equilíbrio](https://pmc.ncbi.nlm.nih.gov/articles/PMC9313371/)
