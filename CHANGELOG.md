# Histórico do IMPACTO

O código importado para este repositório começa na versão 6. As entradas anteriores resumem a evolução do jogo antes da importação.

## v6.1 · Câmera, movimento e patrulha mais naturais

- **Câmera no ombro.** A câmera gira em torno do jogador e só muda de direção quando ele manda. Andar de lado não puxa mais a visão para o centro do galpão. Ela recua ou se aproxima para não entrar em paredes, estantes, caixas e barreiras. A mira aproxima e afasta com aceleração suave, e cada disparo levanta a visão um pouco antes de voltar.
- **Mira no computador.** Segurar o botão direito aproxima a mira no ponto indicado. Enquanto o botão está pressionado, o mouse gira a visão e o botão esquerdo dispara no centro. Sem o botão direito, a mira continua acompanhando o cursor.
- **Mira no celular.** O dedo que segura **ATIRAR** também pode arrastar para corrigir a mira. O controle circular ganhou zona neutra e resposta gradual.
- **Movimento do jogador.** Há aceleração, frenagem e velocidades diferentes para a frente, para o lado e para trás. As diagonais não são mais rápidas. O jogador desliza em paredes e contorna cantos, barris e caixas giradas sem travar.
- **C** devolve a visão que o jogador tinha no ombro. **Home** olha de novo para os alvos a partir da posição atual.
- **Patrulha.** O corpo vira para o caminho antes de andar. O calcanhar toca o chão primeiro, a perna de apoio estica, a ponta do pé empurra, e o quadril, o tronco e os braços acompanham a passada. A cabeça olha para o caminho, para os cantos e para o jogador, e o NPC desvia de quem está na rota.
- **Proteção.** O NPC se assusta, olha para a origem do tiro, corre inclinado, contorna a barreira pelo lado mais curto, agacha e espia mais de uma vez, por cima ou pela lateral. O lado protegido depende de onde veio o disparo, inclusive quando o jogador está atrás das barreiras ou em diagonal.
- Novo teste `tests/movement.cjs` para movimento, câmera e animação dos NPCs. O teste de navegador pode ser dividido em partes.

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
