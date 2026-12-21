# Guia de simulação e testes

Simulador 3D em terceira pessoa para experimentar impactos, reações e quedas. Abra `dist/index.html` em um navegador atualizado com WebGL 2 e aceleração gráfica. O HTML inclui os modelos procedurais, os materiais, as fontes e o código. O som é sintetizado no navegador.

## O que testar na versão 6.1

**Câmera e movimento.** Ande de lado com **A** e **D** enquanto olha para um alvo. A visão deve continuar na mesma direção. Segure o botão direito sobre um alvo para aproximar a mira, mova o mouse para acompanhar o movimento e use o botão esquerdo para disparar. No celular, arraste o dedo a partir do **ATIRAR**. Encoste em uma caixa em diagonal e continue andando para ver o jogador contornar o canto. **Home** volta a olhar para os alvos.

**Quedas diferentes.** Selecione NPCs, escopeta e 0,5×. Faça o mesmo disparo no pé em várias rodadas e use **T** entre elas. Observe qual pé está à frente, quando o joelho cede e como os braços se abrem. Tente também repetir o teste no modo Manequins.

O simulador alterna quatro formas de perder o apoio. O corpo pode avançar sobre o pé de apoio, ceder para o lado ferido, compensar para o lado oposto ou girar sobre a base. Cada alvo mantém o histórico das escolhas ao reiniciar. A resposta também leva em conta a posição dos pés, a distribuição do peso, a velocidade anterior e o sentido do impacto. As articulações e as colisões determinam a posição final. Ainda podem ocorrer quedas parecidas. Os pontos de vida e o limite de dano por arma permanecem iguais.

**Armados.** Selecione o terceiro botão no topo ou pressione **N** a partir do modo NPCs. Os três personagens carregam duas carabinas e uma escopeta ao todo. Andam por trechos do galpão, param para observar e não disparam. Para testar a reação do grupo, dispare no piso. Os NPCs se deslocam em ritmos diferentes, agacham atrás de barreiras numeradas, espiam por cima ou pela lateral e voltam a patrulhar quando a área fica em silêncio. Dê a volta e dispare por trás das barreiras: eles trocam de lado. Novos disparos prolongam o tempo de proteção. O botão de pausa e a câmera livre permitem examinar os movimentos de lado.

Os trajetos de patrulha e as barreiras são próprios deste cenário. Cada NPC tem uma área de proteção e ajusta a posição levando em conta a origem do disparo. As barreiras têm colisão e bloqueiam os projéteis que as atingem. Um NPC ferido na perna passa a andar mais devagar. Ao cair ou quando o braço é atingido, o personagem solta a arma. Um acerto direto apenas no objeto também pode desarmá-lo sem causar dano ao personagem. A arma solta tem física própria e volta à mão ao reiniciar.

## Experimento rápido

1. Comece em **NPCs**. Selecione **0,5×**. Observe como o personagem apoia o outro pé e levanta os braços quando perde o equilíbrio. Cada personagem tem 100 pontos de vida e pode continuar de pé mesmo depois de atingido.
2. Mude para **Manequins** no topo da tela e repita o disparo no mesmo ponto. Nesse modo o primeiro impacto libera as articulações.
3. Pause com **Espaço** e pressione **C**. A câmera livre permite andar ao redor dos personagens enquanto a simulação está parada. Arraste com o botão direito ou use as setas para girar. Pressione **C** de novo para voltar ao ombro.
4. Para acompanhar o projétil, pause antes de atirar. O disparo avança o primeiro passo. Use **1 passo** ou **.** para avançar mais 1/120 de segundo por vez.
5. Compare a pistola, a carabina automática e a escopeta. Em **Física**, altere o impulso ou a gravidade e reinicie com **T**. O cenário volta ao ponto de partida e os ajustes são preservados.

## Recuo do pé e reação no chão na versão 5

Para comparar, selecione **Manequins** e **0,5×**. Observe de lado o que acontece nos primeiros instantes de um impacto no pé. O calcanhar recua, o peso passa para o outro apoio e o tronco tende a inclinar para a frente. A direção final ainda depende das colisões, da altura do contato, do impulso e da gravidade.

Passe para **NPCs** e repita com a escopeta. Se o personagem cair com vida, deixe a simulação a **1×** e use **C** para observar de perto. Depois de estabilizar, ele respira, levanta a cabeça e o peito, tenta se apoiar com um braço e recolhe a perna ferida. As tentativas se alternam com pausas. O lado do apoio acompanha a posição da queda.

Um novo impacto devolve o controle à física a partir da posição atual. Se ainda houver pontos de vida, os gestos são retomados quando o corpo se apoia de novo. Quando a vida termina, as articulações podem entrar em repouso e os gestos cessam. Os manequins seguem apenas a física. Não há recuperação automática para a postura em pé.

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

Na visão sobre o ombro, um raio parte da câmera para definir o ponto de mira. Um projétil sai da posição visual do cano. Na câmera livre, ele parte da linha de visão. A cada intervalo de 1/120 de segundo, o simulador integra a gravidade e testa o segmento percorrido contra os objetos. A distância e o tempo de voo são estimativas do jogo. A escopeta simula vários projéteis, cada um com trajetória própria.

Cada personagem tem 16 segmentos. No modo NPC, os passos e os gestos de proteção são animados a partir das articulações. A posição do quadril e dos pés determina os ângulos das pernas. O personagem pode cambalear, mancar ou proteger um membro. Ao perder o apoio ou esgotar os pontos de vida, o NPC tenta manter o equilíbrio por uma fração de segundo. Essa fase dura aproximadamente 0,09 a 0,48 segundo na gravidade padrão e pode ser interrompida por outro impacto. A física de corpos rígidos então assume a pose, a velocidade e a rotação de cada segmento. A direção da queda depende dos apoios, do movimento anterior, dos impulsos e das colisões. No modo manequim, isso acontece já no primeiro impacto. Os barris e as caixas de papelão também se movem.

## Verificação da queda

Os testes repetem impactos idênticos e comparam as trajetórias da cabeça, do tronco e das mãos. Também verificam o contato das duas mãos na arma, o bloqueio por barreiras, o retorno à patrulha, o desarmamento e a queda de um personagem andando. A sequência aleatória dos testes é reproduzível. Use a variável de ambiente `IMPACTO_SEED` para mudar a sequência dos testes de física. O jogo usa a aleatoriedade normal do navegador.

O tremor do NPC à direita ocorria porque os dois lados das articulações dos ombros usavam referências de torção incompatíveis. A orientação inicial do personagem tornava impossível satisfazer os limites. As articulações agora usam uma direção unitária comum, expressa no sistema de coordenadas de cada segmento. Quando o corpo está apoiado e quase imóvel, os segmentos entram em repouso juntos. Um novo impacto volta a ativá-los.

O teste em `tests/reactions.cjs` verifica o recuo dos dois pés em ambos os modos. Também verifica se a cabeça, o braço e a perna se mexem no chão enquanto o quadril se mantém no lugar, se novos impactos interrompem os gestos e se o corpo volta ao repouso ao final. O teste inclui os objetos do galpão, verifica a orientação inicial das articulações, a proximidade da mão em relação à região atingida, a troca de gesto, a perda de apoio por arma e o movimento depois da queda. Durante dois segundos, a partir do quinto segundo, mede o deslocamento e a rotação dos 16 segmentos do NPC da direita em quatro cenários.

A versão inicial usava um limite simétrico no joelho e impunha uma rotação fixa ao tórax em impactos baixos. O teste reproduziu hiperextensão de cerca de 50° no modelo. A nova junta limita a flexão e a extensão em torno de um eixo e deixa o tronco responder à perda de apoio. O teste em `tests/joints.cjs` cobre três manequins, dois lados do corpo e três segmentos da perna. Ele acompanha cada queda durante 240 passos e verifica o eixo, a flexão e a altura final do tórax. Também verifica cinco sequências com NPCs feridos, os passos em quatro direções, o contato na aba do chapéu, a reposição dos acessórios e a transição para a queda depois de perder o apoio de cada perna ou de sofrer um impacto no tórax.

A vida, as reações, o impulso e o recuo seguem regras de jogo. O modelo simplifica articulações, equilíbrio e colisões e ignora a deformação de tecidos. A comparação valida o comportamento do simulador. Ela não prevê a reação de uma pessoa a um ferimento real.

### Referências de movimento

- [Valores de referência para a amplitude das articulações](https://pubmed.ncbi.nlm.nih.gov/21070485/)
- [Passos e gestos de recuperação do equilíbrio](https://pubmed.ncbi.nlm.nih.gov/16926197/)
- [Movimentos protetores dos braços durante uma perda de equilíbrio](https://pmc.ncbi.nlm.nih.gov/articles/PMC9313371/)
