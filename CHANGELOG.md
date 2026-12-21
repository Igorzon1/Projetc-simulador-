# Histórico do IMPACTO

O código importado para este repositório começa na versão 6. As entradas anteriores resumem a evolução do jogo antes da importação.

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
