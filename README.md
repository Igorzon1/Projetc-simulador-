# IMPACTO • Galpão 07

Simulador 3D em terceira pessoa para observar como a direção do impacto, a postura e o equilíbrio mudam a reação dos personagens. A versão 6 traz uma patrulha armada que procura abrigo sem atirar.

![Três NPCs em patrulha no Galpão 07 com barreiras numeradas e controles de velocidade](docs/galpao-07.jpg)

[Guia do simulador](docs/GUIA.md) · [Regras para IAs](AGENTS.md) · [Contexto do projeto](docs/CONTEXTO.md) · [Versões](CHANGELOG.md)

## Jogar

Baixe [o HTML completo](https://raw.githubusercontent.com/Igorzon1/Projetc-simulador-/main/dist/index.html), salve como `index.html` e abra o arquivo em um navegador com WebGL 2 e aceleração gráfica. Se o navegador mostrar o código, use **Salvar como**. Também é possível baixar o ZIP do repositório, extraí-lo e abrir [dist/index.html](dist/index.html). O jogo funciona offline.

| Modo | Experimente |
| --- | --- |
| **NPCs** | Repita um impacto no mesmo pé em 0,5×. Use **T** entre as tentativas e compare o apoio dos pés e o movimento dos braços. |
| **Manequins** | Observe a resposta das articulações já no primeiro impacto. |
| **Armados** | Dispare no piso. Os NPCs se assustam, correm para o lado protegido das barreiras e espiam por cima ou pela lateral. |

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

Abra http://localhost:3000. Para testar a física, o movimento, a câmera e a interface, execute `npm test`. A suíte usa o Chromium do sistema em `/usr/bin/chromium`, o executável indicado em `CHROMIUM` ou o do Playwright. Se necessário, instale o último com `npx playwright install chromium`.

O [mapa dos arquivos e testes](docs/CONTEXTO.md) indica onde alterar cada comportamento. O jogo usa Three.js, cannon-es e esbuild. Edite os arquivos originais em `src/` e `assets/`. Gere e inclua `dist/index.html` nas atualizações do jogo. A publicação no Sites é independente do GitHub.

## Controles

| Comando | Resultado |
| --- | --- |
| Mouse e clique esquerdo | Apontar e disparar. Segure para uma rajada com a carabina. |
| Segurar o botão direito | Aproximar a mira no ponto indicado. Mova o mouse para girar a visão e use o botão esquerdo para disparar no centro. |
| Setas ou arrastar com o botão do meio | Girar a câmera sem aproximar |
| Roda do mouse | Ajustar o zoom |
| C | Alternar entre câmera no ombro e câmera livre |
| Home | Olhar de novo para os alvos a partir de onde o jogador está |
| W, A, S, D | Andar livremente pelo galpão ou deslocar a câmera livre. Andar para a frente é mais rápido que de lado, e de lado é mais rápido que para trás. |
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

No celular, arraste na cena para girar a câmera e a mira fixa no centro da tela. Toque no botão **ATIRAR** à direita para disparar (segure com a carabina para rajada automática). Arraste o dedo a partir do **ATIRAR** para corrigir a mira enquanto dispara. Toque na arma para trocar. Use o controle circular para andar livremente pelo galpão. Quanto mais longe do centro dele, mais rápido o passo. Use o ícone de câmera para mudar de visão e os demais botões à direita para mirar e recarregar.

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
