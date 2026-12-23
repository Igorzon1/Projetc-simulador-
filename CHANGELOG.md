# Histórico do IMPACTO

O código importado para este repositório começa na versão 6. As entradas anteriores resumem a evolução do jogo antes da importação.

## v7 (em desenvolvimento) · Câmera livre e quedas pelo ponto do tiro

### Movimento natural de quem fica ferido

- Correção: ao sair da queda para uma posição, braços e pernas giravam de um jeito impossível e passavam por dentro do corpo. Isso aparecia em cerca de 6 de cada 10 momentos da virada e em 8 de cada 10 com a pessoa já parada. Agora são cerca de 4 em 100 na virada e perto de zero na pose.
- Cada junta tem limite, velocidade e aceleração de gente. O quadril, o joelho, o ombro e o cotovelo só dobram para onde podem.
- Um membro que encontra outro para, contorna ou passa por cima. Pernas que caem cruzadas se soltam: a de cima sobe, passa e desce do próprio lado.
- As pernas pesam. Na virada, os pés arrastam no piso em vez de flutuar.
- A virada ficou mais lenta, em torno de dois segundos, e passa por uma posição encolhida quando precisa. Um braço que ficou embaixo do corpo faz a pessoa se erguer um pouco para tirá-lo dali.
- De lado, a perna de cima descansa sobre a outra. A palma encosta na superfície, e cada mão segura o ferimento pelo próprio lado.
- Novo teste `tests/limbs.cjs`, que mede o corpo desenhado: partes atravessadas, juntas torcidas, pés no ar e saltos.

### Pistola e última resistência no chão

- Quem cai com vida larga a arma longa e, aos poucos, saca a pistola. Olha primeiro para o ferimento, vira o corpo para o alvo e levanta o braço. Isso vale ajoelhado, sentado, de lado, de costas ou de bruços. Uma mão fica no ferimento ou no apoio, e as duas seguram a pistola quando dá.
- No Treino isso só acontece em **Armados**, e ninguém atira do chão. Em **NPCs** as pessoas continuam sem arma, e **Manequins** não mudou.
- No Ataque o caído atira de novo, em menos da metade do ritmo e com cerca do dobro do erro. Se só a cabeça do jogador aparece por cima de um obstáculo, ele ergue a mão e mira nela.
- Alguns desistem: largam a pistola e levantam a mão. Depende da vida, da coragem de cada um e do ferimento. O jogo avisa "Um inimigo desistiu".
- O inimigo só conta como derrotado quando perde a vida, desiste ou fica sem forças, em até 20 segundos. Enquanto luta no chão, ocupa uma das quatro vagas.
- Com o braço direito ferido, a pistola sai com a esquerda e demora mais. Com os dois braços feridos, as costas feridas ou pouca força, a pessoa não saca. O braço cansa e desce de vez em quando.
- Um tiro no braço da pistola, ou na própria pistola, derruba a arma. Em outro lugar, quem ainda tem força rola com ela na mão.
- Correção: quem se desequilibrava e caía um tempo depois do tiro deixava a arma longa parada no ar. Agora ela cai junto.
- A barra mostra também: Sacando a pistola, Apontando, Atirando e Desistiu. Novo teste `tests/laststand.cjs`.

### Feridos no chão e queda conforme o ponto da perna

- O ponto exato do tiro na perna muda a queda. No pé, a pessoa recua o calcanhar, pode dar um ou dois pulinhos e senta. No tornozelo, tomba para o lado ferido. Na canela, vai para a frente e apoia as mãos. O joelho desaba na hora. Na coxa, a força acaba aos poucos e ela senta para trás. Por trás, a perna dobra e o corpo vai para a frente.
- Quem cai com vida não fica mais largado. A pessoa vira, apoia o cotovelo, senta, ajoelha ou se arrasta um pouco. A posição depende do ferimento, de como ela caiu, da força que sobrou e do espaço em volta, e pode mudar com o tempo.
- A mão vai ao lugar exato do ferimento. Antes ela ficava a 30 ou 50 cm dele.
- Com pouca vida a pessoa fica deitada. Ninguém volta a andar, e no Treino ninguém perde vida sozinho.
- Um novo tiro interrompe o movimento a partir da posição em que a pessoa está, sem tranco nas juntas.
- No Ataque, um tiro firme no braço derruba a arma longa, e um raspão não. Com o braço direito ferido, o inimigo demora o dobro para sacar a pistola com a esquerda, treme mais, erra mais e atira mais devagar. Com o esquerdo ferido, ele atira quase como antes.
- A barra do personagem mostra o que ele está fazendo: Virando, Se erguendo, Sentado, Ajoelhado ou Se arrastando.
- Novo teste `tests/downed.cjs`. O tempo de cada quadro da luta não mudou.

### Arsenal com peças e sniper

- Novo **Arsenal**, no menu inicial, na pausa e na tela de fim. A arma aparece em 3D sobre uma bancada e gira com o mouse. As escolhas ficam salvas no navegador.
- Quatro armas: pistola, fuzil (a antiga carabina), escopeta 12 e a nova **sniper**, de cinco balas e um tiro por vez.
- Cada arma tem seis encaixes com três peças: mira, boca, cano, apoio, coronha (gatilho na pistola) e carregador. Toda peça melhora uma coisa e piora outra. As barras mostram a diferença antes de colocar.
- O peso conta. Armas leves saem mais rápido, principalmente correndo, e deixam o personagem andar melhor. Armas pesadas tremem menos e sobem menos.
- Trocar de arma e levantá-la leva tempo. Antes a troca era instantânea.
- Os tiros esquentam o cano. Quente demais, ele solta fumaça, o círculo não fecha e a rajada fica mais lenta. A arma não trava.
- O dano cai com a distância, de um jeito para cada arma. De perto, sem trocar peças, a pistola, o fuzil e a escopeta causam o mesmo dano de antes.
- A sniper abre a luneta com o botão direito. **Shift** prende a respiração por até quatro segundos. O fuzil também aceita uma luneta de 3×.
- Com silenciador, os inimigos distantes não descobrem a sua posição pelo som do tiro.
- No Ataque o jogador leva a pistola e uma arma longa. No Treino, as quatro estão liberadas. Os inimigos continuam com as armas deles, sem peças.
- Novo teste `tests/arsenal.cjs`. O teste do navegador também abre o Arsenal, troca peças e usa a luneta.

### Mira com abertura, tremor e recuo

- A mira virou um círculo, inspirado em The Last of Us. Ele abre quando a arma sobe, a cada tiro, ao andar e ao ser atingido, e fecha em cerca de um segundo com calma. Agachado ele fecha antes.
- O círculo mostra a área real do disparo: a bala cai em um ponto sorteado dentro dele. Se o alvo ocupa quase todo o círculo, o tiro conta como acerto.
- Cada arma tem a própria abertura. O fuzil é preciso no primeiro tiro e abre rápido na rajada. A pistola fica no meio. A escopeta é sempre aberta, e o círculo mostra por onde o chumbo se espalha.
- A mira balança devagar com as mãos e congela na pausa. O recuo joga a mira para cima e só volta em parte. Puxar o mouse para baixo compensa.
- Um clique rápido atrás da proteção continua subindo, atirando e voltando na hora, mas o tiro sai com o círculo aberto. Para acertar de longe, segure o botão direito.
- **Ajustes → Mira realista** desliga tudo isso e devolve a cruz com o tiro exato. A câmera livre sempre usa o tiro exato. No toque, o tremor e a abertura são menores.
- A mira dos inimigos continua igual. Novo teste `tests/aim.cjs`.

### Soldados no Ataque

- Os inimigos do Pátio de cargas agora são soldados de capacete, colete e joelheiras, feitos a partir de um modelo 3D gerado por IA. São seis fardas de tons diferentes e três rostos. O Treino e o personagem do jogador continuam como estavam.
- O modelo original tinha os olhos pintados na aba do capacete e manchas claras nas mangas, nas luvas e nas pernas. A textura foi refeita: o rosto ficou no lugar e as manchas saíram.
- O corpo do soldado é uma peça só, que dobra nas juntas sem abrir frestas. O modelo passou de 213 mil para 12 mil triângulos e de 10,5 MB para 360 KB. O HTML offline foi de 2,65 para 3,13 MB.
- Cada tiro continua acertando a parte do corpo que se vê. Um tiro no meio da cabeça derruba mesmo com capacete, e um raspão na borda dele não. O capacete não cai, porque faz parte da cabeça.
- A luta ficou mais leve: em um notebook com Intel Iris Xe, a 1.600 × 900, o tempo de cada quadro caiu de cerca de 19,7 para 14,2 ms.
- Novo teste `tests/soldier.cjs`.

### Acertos de perfil

- O jogo mede o trecho da trajetória dentro do contorno 3D da cabeça do NPC. Acertos largos de perfil passam a esgotar a vida mesmo perto da mandíbula. Um raspão com a pistola ainda pode deixar o personagem em pé.
- Um disparo lateral pelo centro da cabeça inicia a queda sem uma sequência de passos. No tórax, o impulso inicial acompanha o disparo. Os apoios e as colisões ainda podem mudar o rumo da queda.
- No Treino, os Armados começam a inclinar o corpo à medida que aceleram para o abrigo. O alerta do primeiro tiro deixava a cabeça mudar de posição em um único passo da simulação.
- No Pátio, o jogador agachado recolhe um pouco mais a cabeça enquanto mantém a arma baixa para ficar coberto pela barreira.

### Personagens e roupas

- O jogador e os três NPCs ganharam rostos originais com nariz, olhos, boca e mandíbula modelados numa superfície contínua. Uma imagem compartilhada dá cor à pele, aos olhos e à barba. As expressões são fixas.
- As roupas têm costuras e dobras. Os dedos acompanham a curvatura da palma, a manga se ajusta ao ombro e as botas têm sola e peito do pé modelados. O colete acompanha o tronco e as alças chegam às costas.
- A soma das malhas dos três NPCs com acessórios caiu de 77.044 para 46.084 triângulos. A do jogador com o equipamento completo passou de 98.792 para 76.300. O HTML offline passou de 2,48 para 2,65 MB, com as duas novas texturas incluídas.
- A física das articulações, os projéteis e o dano continuam iguais. O teste de acerto usa a malha visível, por isso um disparo de raspão pode acompanhar o novo contorno.

### Movimento no início da queda

- Quando um acerto no tórax esgota a vida, os ombros recuam na direção do impacto antes de o quadril ceder. Os braços acompanham o giro em ritmos diferentes.
- Um acerto central na cabeça transmite mais movimento à parte superior do tronco durante a passagem para a queda. Acertos de frente fora do centro continuam permitindo passos de desequilíbrio.
- O ajuste usa o movimento das articulações existentes. Dano, trajetória dos projéteis e cálculo de colisões permanecem iguais.

### Ataque: inimigos, vida e queda do jogador

- Inimigos armados com carabina e escopeta entram pelo portão e pelas laterais. Correm até uma proteção, espiam, atiram em rajadas, recarregam e mudam de lugar. São no máximo quatro por vez, e só dois se expõem juntos. Um tiro no meio do corpo fere, mas não derruba a arma. Ela cai com um acerto firme no braço ou na mão, com um ferimento grave na parte de cima do corpo ou na queda. Quem perde a arma longa saca uma pistola, com uma mão só se o outro braço estiver ferido, e só foge se perder também a pistola.
- Ferido ou desarmado ao lado da proteção, o inimigo volta para trás dela antes de atirar de novo.
- Eles miram onde viram você pela última vez. Correr atrapalha a mira deles. Um tiro seu perto da proteção faz com que se abaixem.
- O jogador tem 100 pontos de vida. Cabeça, tronco e pernas têm pesos diferentes. Agachado, os tiros passam por cima. A vida volta aos poucos após 4,2 s sem acerto.
- Um arco em volta da mira mostra de onde veio o tiro. A borda da tela avermelha, e os sons têm lado e distância.
- Sem vida, o personagem cai conforme o ponto do tiro, com as mesmas respostas dos NPCs. A tela **Você caiu** oferece **Tentar de novo** e **Menu inicial**.
- Sangue moderado só no Ataque, com opção de desligar em **Ajustes**. Fumaça no cano, marcas de bala e poeira no cenário.
- O Ataque fica parado enquanto o mouse está solto, para ninguém levar tiro sem poder reagir.
- O Treino continua igual: os armados do Galpão 07 não atiram.
- Correção: recarregar agachado levantava a arma e o corpo acima da proteção. Agora os dois ficam baixos até o próximo tiro ou mira.
- Correção: agachado, o jogador ficava exposto por 1,5 s depois de cada tiro. Agora volta para trás da proteção em cerca de 0,35 s. Segurar o botão direito ou a rajada mantém a mira levantada.
- Correção: quem perdia o equilíbrio encostado em uma caixa ou parede às vezes não terminava de se recuperar. Agora traz as botas para baixo do corpo.
- Novo teste `tests/attack.cjs`. O teste do navegador passou a percorrer dano, pausa, queda e nova tentativa.

### Pátio de cargas

- Novo cenário ao ar livre, no fim da tarde, atrás do Galpão 07: contêineres (um deles aberto para atravessar), caminhão baú, empilhadeira, barreiras de concreto, bobina, manilhas, caixas e barris. O portão e duas entradas laterais servem à chegada dos inimigos.
- No pátio, **Shift** corre e **C** agacha. Agachado, o corpo cabe atrás das barreiras. Ao mirar, o personagem sobe o bastante para atirar por cima. Correr abaixa a arma e levanta quem está agachado. No celular há um botão para cada um.
- O pátio não tem câmera livre nem troca de alvos. O Treino no Galpão 07 continua igual, com os mesmos controles, e os armados seguem sem atirar.
- O pátio só é montado quando alguém o escolhe no menu. Ao trocar de lugar, os corpos do outro cenário saem da física.
- Cada disparo consulta apenas os trechos do cenário por onde passa. O resultado é o mesmo, com menos trabalho por projétil.
- Novo teste `tests/yard.cjs`. O teste do navegador passou a percorrer o pátio no computador e no celular simulado.

### Menu

- O jogo abre em uma tela inicial, com o cenário escolhido em movimento ao fundo. **Treino** reúne Manequins, NPCs e Armados. **Ataque** abre o Pátio de cargas.
- **Esc** ou o botão **Menu** param a cena e abrem o menu de pausa, com Continuar, Reiniciar, Ajustes, Como jogar e Menu inicial. **Espaço** continua pausando sem menu, com câmera livre e avanço por passo.
- A barra do topo ficou só com Câmera, Ajustes, Reiniciar e Menu. A troca de modo, o som, a tela cheia e a ajuda passaram para o menu. As teclas continuam as mesmas.
- O painel **Física** passou a se chamar **Ajustes**.
- O teste do navegador percorre o menu no computador, sem captura do mouse e no celular simulado.

### Câmera e personagem do jogador

- O mouse gira a câmera em volta do personagem sem precisar segurar um botão. O botão **Jogar** captura o mouse e **Esc** solta, abrindo o menu. Se o navegador não permitir a captura, o movimento comum do mouse gira a câmera.
- O personagem do jogador aparece de corpo inteiro, com rosto, pernas e passos que acompanham a distância percorrida. Parado, ele não vira quando a câmera gira.
- A arma fica abaixada durante a caminhada. Segurar o botão direito levanta a arma e aproxima a câmera do ombro. Atirar sem mirar também levanta a arma antes do disparo.
- A câmera se aproxima quando há parede, pilar, estante, caixa ou barreira atrás do personagem. A mira continua no mesmo ponto.
- O jogador contorna os personagens em pé. A roda do mouse muda a distância da câmera. O painel de física ganhou o ajuste de sensibilidade.
- Ao olhar para baixo ou para cima, o pescoço continua preso na gola e só a parte de cima acompanha a cabeça.
- Novo teste `tests/camera.cjs`. O teste do navegador passou a mirar girando a câmera.

### Quedas dos NPCs

- O ponto e o ângulo do tiro decidem a reação. A testa derruba para trás na hora, a nuca derruba para a frente sem proteção dos braços, o lado da cabeça faz cambalear, o ombro gira o tronco, a barriga dobra o corpo e o quadril cede para o lado ferido.
- Um tiro que atravessa a cabeça tira toda a vida, com qualquer arma de projétil único. Na escopeta, isso vale para o projétil central. O tiro de raspão causa o dano normal e atordoa.
- Os passos do cambaleio surgem da tentativa de manter o peso sobre os pés. Alguns NPCs não dão nenhum passo, outros dão vários. Resistência, rigidez e postura mudam a cada reinício.
- Durante a queda, a força dos músculos some aos poucos e por partes. O corpo pode despencar, tombar rígido, ajoelhar ou se encolher.
- Tiros durante o cambaleio somam empurrão e tiram força sem cortar a reação. Um tiro central na cabeça encerra a reação.
- Um NPC muito ferido pode perder o equilíbrio e cair com vida.
- Os manequins e o recuo do pé continuam como na v6.
- Novo teste `tests/falls.cjs`, que repete cada ponto e confere direção, tempo em pé e variedade.

### Desempenho

- A placa de vídeo deixou de pintar o que fica escondido atrás de outros objetos. Só as placas e marcações pintadas, que têm partes vazadas, ainda usam o descarte de pixels.
- A sombra desenha cada peça uma única vez, sem repetir por material. A imagem continua a mesma.
- A resolução automática age antes de o jogo travar, em passos pequenos, e volta quando há folga. Se reduzir a nitidez não ajuda, ela desfaz o passo. Na pausa, a imagem fica com a nitidez total.
- O painel de ajustes ganhou a **Qualidade da imagem**, com Automática, Alta, Média e Baixa.
- Novo teste `tests/quality.cjs`, com computadores simulados de várias velocidades.
- A luta no pátio ficou mais leve e parou de engasgar ao atirar. Faíscas, clarões, cápsulas, lascas, sangue, pistolas e o corpo da queda são preparados na abertura e reaproveitados. Antes, a placa de vídeo remontava programas no meio da partida, mais de cem vezes em 43 segundos.
- A física das quedas dá exatamente o mesmo resultado em menos da metade do tempo. O trabalho repetido a cada repetição do cálculo passou a ser feito uma vez só (`src/solver.js`).
- Cada bala compara apenas com o que está perto dela. Ela acha o mesmo que a busca completa.
- A sombra do cenário parado é desenhada uma vez e guardada. A cada quadro entram só as pessoas e os objetos soltos.
- As peças do cenário e das pessoas deixaram de repetir cantos iguais, o que alivia a placa de vídeo sem mudar a imagem.
- Entrar no pátio pela primeira vez leva cerca de 0,3 s a mais, porque tudo é preparado ali.
- Novo teste `tests/speed.cjs`, que compara quedas e acertos com o cálculo original. O teste do navegador confere que nenhum programa da placa é refeito durante o Ataque.

## v6 · Variedade de quedas, patrulha e mobilidade

- No celular/toque, o disparo direto ao tocar na cena foi removido. A mira permanece fixa no centro da tela e foi adicionado um botão dedicado **ATIRAR** à direita (toque único para pistola/escopeta e segurar para rajada automática com a carabina). Arrastar na tela continua girando a câmera.
- A movimentação do jogador (`WASD` e joystick circular) foi liberada para percorrer todo o Galpão 07 na direção da câmera, com colisão nas paredes externas, estantes, caixas, barris e barreiras ativas do modo Armados.
- Quatro respostas de equilíbrio variam o apoio, a rotação, os braços e o tempo de queda. O reinício conserva o histórico de escolhas do alvo durante a sessão.
- O novo modo Armados acrescenta caminhada, vigilância, busca de abrigo, agachamento e observação por cima das barreiras. Os NPCs não disparam.
- As armas têm movimento próprio ao cair. O disparo isolado na arma permite desarmar o NPC sem dano à vida.
- Foram ampliados os testes de estabilidade, contato dos pés com o piso, variação entre rodadas e controles por toque.

## v5 · Pé e ferimentos no chão

- O pé atingido recua antes da queda e o outro assume o peso.
- O NPC caído com vida respira, levanta a cabeça, tenta se apoiar e recolhe a perna. A física volta a atuar se houver outro impacto.

## v4 · Reação por região

- A região atingida passou a orientar o gesto de proteção. O acúmulo de dano nas pernas afeta o apoio conforme a arma.
- Correção das articulações e do repouso do NPC da direita para evitar tremores persistentes.

## v1 a v3 · Base da simulação

- Galpão 3D, manequins articulados e limites de movimento dos joelhos.
- Personagens com vida, armas selecionáveis, câmera livre e controles de tempo para observar impactos.
