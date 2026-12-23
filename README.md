# IMPACTO • Galpão 07

Simulador 3D em terceira pessoa para observar como a direção do impacto, a postura e o equilíbrio mudam a reação dos personagens. A versão 7, em desenvolvimento, traz a câmera livre em terceira pessoa, com o personagem de corpo inteiro, e quedas que dependem do ponto exato do tiro.

![Três NPCs em patrulha no Galpão 07 com barreiras numeradas e controles de velocidade](docs/galpao-07.jpg)

[Guia do simulador](docs/GUIA.md) · [Regras para IAs](AGENTS.md) · [Contexto do projeto](docs/CONTEXTO.md) · [Versões](CHANGELOG.md)

## Jogar

Baixe [o HTML completo](https://raw.githubusercontent.com/Igorzon1/Projetc-simulador-/main/dist/index.html), salve como `index.html` e abra o arquivo em um navegador com WebGL 2 e aceleração gráfica. Se o navegador mostrar o código, use **Salvar como**. Também é possível baixar o ZIP do repositório, extraí-lo e abrir [dist/index.html](dist/index.html). O jogo funciona offline.

O jogo abre no menu. Escolha **Treino**, um dos três modos e **Jogar**. No **Ataque**, soldados armados entram no **Pátio de cargas** pelo portão e pelas laterais e atiram em você. Agache atrás das proteções: a vida volta aos poucos depois de alguns segundos sem levar tiro. Quem cai ferido ainda pode atirar do chão por alguns segundos, e alguns desistem. As ondas e as três dificuldades ainda não existem.

A mira é um círculo, e o tiro cai em algum ponto dentro dele. Ele abre a cada disparo e ao andar, e fecha quando você segura o botão direito parado. Cada arma tem a própria abertura. Para voltar ao tiro exato, desligue **Mira realista** em **Ajustes**.

No **Arsenal**, que abre no menu e na pausa, há quatro armas: pistola, fuzil, escopeta 12 e sniper. Cada uma tem seis encaixes com três peças. Toda peça melhora uma coisa e piora outra, e as barras mostram a diferença. As escolhas ficam salvas no navegador. No Treino, as quatro armas estão liberadas. No Ataque, você leva a pistola e a arma longa marcada em **Levar para o Ataque**.

| Modo do Treino | Experimente |
| --- | --- |
| **NPCs** | Em 0,5×, observe como os braços e o tórax reagem antes de as pernas cederem. Vá até a lateral de um NPC e compare um acerto pelo centro da cabeça com um raspão no contorno. Use **T** entre as tentativas. Depois atire no pé, na canela, no joelho e na coxa e espere alguns segundos: cada ponto derruba de um jeito, e a pessoa vira, senta, ajoelha ou se arrasta com a mão no ferimento. |
| **Manequins** | Observe a resposta das articulações já no primeiro impacto. |
| **Armados** | Dispare no piso. Os NPCs interrompem a patrulha, buscam abrigo e espiam por cima das barreiras. Quem cai ferido saca a pistola aos poucos e aponta, sem atirar. |

### Ver os personagens de perto

Em **Treino → NPCs**, pressione **Espaço** e aproxime a câmera livre. Gire em torno dos personagens para ver os rostos de perfil, as mãos, as costuras e as dobras das roupas. Os quatro rostos usam uma única textura. No computador, outra opção é girar a câmera em torno do jogador com a arma abaixada.

## Continuar com outra IA

Em uma ferramenta que consiga ler o repositório, cole o pedido abaixo e complete a última linha.

> Leia `AGENTS.md`, `docs/CONTEXTO.md` e `CHANGELOG.md` do repositório https://github.com/Igorzon1/Projetc-simulador-. Confira a implementação atual, preserve as decisões do projeto e explique como testar sua mudança. Atualize os documentos afetados antes de entregar.
>
> Minha tarefa de hoje é …

**Para chats sem acesso ao GitHub**, rode `npm run contexto` na raiz e anexe o arquivo `CONTEXTO-IA.md` gerado. Esse comando funciona só com Node.js, sem instalar pacotes. Para alterar código, envie também os arquivos relevantes ou o ZIP do projeto. Gere o anexo novamente após mudanças de contexto.

| Integração | Arquivo de entrada |
| --- | --- |
| Codex e agentes compatíveis | [AGENTS.md](AGENTS.md) |
| Claude Code | [CLAUDE.md](CLAUDE.md) |
| Gemini CLI | [GEMINI.md](GEMINI.md) |
| GitHub Copilot | [Instruções do repositório](.github/copilot-instructions.md) |
| Cursor | [Regra do projeto](.cursor/rules/impacto.mdc) |

O carregamento automático depende da ferramenta e de suas configurações. As regras comuns ficam em um único lugar, `AGENTS.md`. O [contexto](docs/CONTEXTO.md) registra o que existe e por que funciona assim. O [histórico](CHANGELOG.md) acompanha a evolução do jogo.

## Desenvolvimento

Use Node.js 20 ou superior e npm. O servidor local requer Python 3.

```sh
npm ci
npm run build
npm start
```

Abra http://localhost:3000. Para testar a física e a interface, execute `npm test`. A suíte usa o Chromium do sistema em `/usr/bin/chromium`, o executável indicado em `CHROMIUM` ou o do Playwright. Se necessário, instale o último com `npx playwright install chromium`.

O [mapa dos arquivos e testes](docs/CONTEXTO.md) indica onde alterar cada comportamento. O jogo usa Three.js, cannon-es e esbuild. Edite os arquivos originais em `src/` e `assets/`. Gere e inclua `dist/index.html` nas atualizações do jogo. A publicação no Sites é independente do GitHub.

## Controles

| Comando | Resultado |
| --- | --- |
| Esc | Parar o jogo e abrir o menu. Com a simulação pausada em **Espaço**, só solta o mouse para usar os botões da tela. Mais um Esc abre o menu. |
| Clique na cena com o mouse solto | Entregar o mouse à câmera |
| Mover o mouse ou usar as setas | Girar a câmera em volta do personagem |
| Clique esquerdo | Levantar a arma e disparar. Segure para uma rajada com o fuzil. |
| Segurar o botão direito | Levantar a arma, aproximar a câmera do ombro e deixar o círculo da mira fechar |
| Roda do mouse | Afastar ou aproximar a câmera (zoom na câmera livre) |
| C | No galpão, alternar entre câmera no ombro e câmera livre. No pátio, agachar ou levantar. |
| Shift | Correr no pátio, segurando junto com a direção. Na luneta, prender a respiração por até quatro segundos |
| Home | Voltar a câmera para trás do personagem |
| W, A, S, D | Andar livremente pelo cenário (com colisão nas paredes e obstáculos) ou deslocar a câmera livre |
| E, X | Subir e descer na câmera livre |
| N | Alternar entre NPCs, Armados e Manequins, reiniciando o cenário |
| Q ou clique no indicador da arma | Trocar de arma |
| 4, 5, 6, 7 | Pistola, fuzil, escopeta ou sniper. No Ataque, só as duas que você levou |
| R | Recarregar a arma selecionada |
| Espaço | Pausar ou retomar |
| . | Avançar um passo durante a pausa |
| 1, 2, 3 | Escolher 0,1×, 0,5× ou 1× |
| T | Repor alvos, vida, objetos e munição |
| P ou H | Abrir os **Ajustes** para mudar a física, a sensibilidade da câmera, a mira e a qualidade da imagem ou consultar a ajuda |
| M ou F | Alternar som ou tela cheia, quando disponível |

No celular, o botão de menu fica no canto de cima. Arraste na cena para girar a câmera e a mira fixa no centro da tela. Toque no botão **ATIRAR** à direita para disparar (segure com o fuzil para rajada automática). Toque na arma para trocar. Use o controle circular para andar livremente pelo galpão, o ícone de câmera para mudar de visão e os demais botões à direita para mirar e recarregar. No pátio há mais dois botões: correr e agachar.

## Créditos

A cena, o jogador e os personagens do Treino foram modelados em código para esta simulação, com os vídeos fornecidos como referências de enquadramento e movimento. O soldado do Ataque partiu de um modelo gerado com o [Tripo](https://www.tripo3d.ai/), com malha, textura e rostos refeitos para o jogo. O projeto usa Three.js, cannon-es e as fontes Barlow e Barlow Condensed. As licenças acompanham o HTML.

Texturas CC0 da [Poly Haven](https://polyhaven.com/license), redimensionadas e comprimidas para uso offline.

- [Hangar Concrete Floor](https://polyhaven.com/a/hangar_concrete_floor) — piso e mapa de normais
- [Concrete Wall 008](https://polyhaven.com/a/concrete_wall_008)
- [Rough Wood](https://polyhaven.com/a/rough_wood)
- [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02)
- [Denim Fabric 04](https://polyhaven.com/a/denim_fabric_04)
- [Leather White](https://polyhaven.com/a/leather_white)
- [Painted Metal Shutter](https://polyhaven.com/a/painted_metal_shutter)
