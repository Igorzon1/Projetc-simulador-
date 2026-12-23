# Orientações para trabalhar no IMPACTO

Este é o ponto de partida para qualquer assistente de programação neste repositório. As regras abaixo registram as decisões atuais do projeto. Uma solicitação explícita do responsável pode mudar uma decisão de produto. Nesse caso, registre também o que mudou.

## Antes de editar

1. Leia `docs/CONTEXTO.md` e o início de `CHANGELOG.md`. Confira o pedido atual e consulte `README.md` para comandos e controles.
2. Examine `git status --short` e o código da área afetada. Preserve edições de outras pessoas. Se um documento estiver desatualizado, compare com os testes e com o comportamento observado.
3. Para corrigir um defeito, tente reproduzi-lo. Identifique o modo, o estado do NPC, a arma, a região atingida e a velocidade da simulação.

## Regras do jogo

- Preserve os modos **Manequins**, **NPCs** e **Armados** do Treino. Os armados patrulham, observam e procuram proteção. **No Treino eles não atiram**, nem do chão: quem cai ferido em Armados só saca e aponta. Não adicione fogo inimigo ali sem um pedido explícito.
- No **Ataque**, a pedido do responsável, os inimigos atiram e o jogador tem vida (`src/enemy.js`, `src/vitals.js`). O que muda no Ataque não pode mudar o Treino. Exemplo: acertar a arma desarma no Treino, mas no Ataque o tiro no meio do corpo só fere. O sangue só aparece no Ataque e precisa continuar com opção de desligar.
- Vida, perda de apoio e reação física são independentes. Um NPC caído pode continuar vivo. Depois da estabilização, só os feridos com vida fazem gestos. Ao zerar a vida, o corpo deve conseguir repousar sem tremer.
- A reação acompanha a região, o lado, a postura e o movimento anterior. Um acerto no pé começa no pé. Evite repetir a mesma queda, sortear o dano para criar variedade ou impor uma pose final idêntica. A posição de quem fica ferido no chão nasce do ferimento e do espaço. Não a transforme em uma sequência fixa. O mesmo vale para a pistola: sacar depende do braço, da força e do espaço, e cabe em qualquer posição. Nenhuma parte do corpo atravessa outra, e nenhuma junta gira além do natural, nem no caminho entre a queda e a posição.
- Preserve os controles de mouse, teclado e toque, a câmera livre durante a pausa, a câmera lenta e o avanço de um passo. Mantenha os textos visíveis ao jogador em português do Brasil.
- A física é uma aproximação para jogo. Referências visuais orientam o movimento. Use personagens, modelos e recursos originais ou com licença compatível.

## Regras de implementação

- Edite `src/`, `assets/` e os testes relevantes. O HTML em `dist/index.html` é gerado por `build.mjs`. Para mudanças no jogo, gere novamente o HTML e inclua o resultado atualizado no mesmo conjunto de alterações.
- Preserve o passo fixo de 1/120 s. Faça os movimentos dependerem do tempo da simulação. Uma pausa deve congelar os personagens, objetos e projéteis.
- Não crie nem descarte materiais, geometrias ou texturas durante a partida: isso trava a imagem. Reaproveite o que existe e inclua efeitos novos em `samples()` (`src/effects.js`) e objetos de inimigos em `enlist()` (`src/enemy.js`), que são preparados na abertura. A exceção é o Arsenal, que monta as armas com o jogo parado e as prepara antes de fechar. O que faz parte do cenário não pode se mexer depois de `makePlace`. Objetos soltos entram em `movables` ou `barricades`.
- Uma otimização não pode mudar quedas, acertos ou aparência. Compare com o resultado anterior, como faz `tests/speed.cjs`.
- Mantenha o jogo utilizável offline com WebGL 2. Evite dependências de serviços externos durante a partida. Preserve as licenças e os créditos dos recursos.
- Não envie credenciais, configurações privadas de hospedagem, conversas, vídeos de referência ou `node_modules/`. O repositório do GitHub é separado da publicação no Sites. Preserve o público de cada um e só publique quando autorizado.

## Como concluir

- Com Node.js 20 ou mais recente, instale as dependências com `npm ci`. Execute `npm test` para mudanças de comportamento. O roteiro detalhado está em `docs/CONTEXTO.md`. Para mudanças só de documentação, confira os links e execute `npm run contexto`.
- Acrescente um teste de regressão quando corrigir um defeito reproduzível. Preserve as verificações existentes. Compare o movimento em mais de uma tentativa, inclusive nos dois lados do corpo quando aplicável.
- Se algo mudar para o jogador, atualize `README.md` e `CHANGELOG.md`. Se mudar o estado do projeto ou uma decisão, atualize `docs/CONTEXTO.md`. Mude este arquivo quando uma regra mudar. Os arquivos de integração apontam para estas mesmas regras.
- Ao entregar, explique em português o que mudou, como observar o resultado, quais testes passaram e o que ficou pendente. Diferencie uma alteração local, um envio ao GitHub e uma publicação confirmada.
