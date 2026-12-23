// Gameplay values, deliberately independent of real-world ammunition.
// Support loss accumulates separately from health. A total of 1 means
// the legs can no longer carry the actor. Peripheral pellets count less.
// `hold` is how the weapon behaves in the hands (see sights.js), in radians
// and seconds: the circle when settled, what raising it adds and how long it
// takes to close, what each shot adds, up to a limit, and how fast that goes,
// what walking adds, the sway, how much it climbs and the part that stays.
//
// `weight` rules how fast it comes up (`draw`), what coming out of a run adds
// (`dash`), how long changing to it takes (`swap`) and how fast one walks with
// it (`pace`). Up to `range` metres it does all of its damage, and from two and
// a half times that far on only the share in `far`. `heat` is what a shot warms
// it by, out of 1, and `vent` what it cools per second. Whoever is within
// `loud` metres knows where the shot came from.
import { clamp } from './engine.js'

const base = [
  {
    title: 'PISTOLA',
    tag: '9 MM',
    capacity: 12,
    gap: 0.16,
    speed: 170,
    force: 1,
    kick: 1,
    damage: 36,
    legLoad: 0.39,
    load: 0.92,
    sound: 'shot',
    weight: 1,
    draw: 0.08,
    dash: 0.07,
    swap: 0.28,
    pace: 1,
    range: 16,
    far: 0.5,
    heat: 0.045,
    vent: 0.12,
    loud: 90,
    flash: 1,
    text: 'A mais rápida de sacar. Perde força de longe.',
    hold: {
      steady: 0.0052,
      loose: 0.022,
      settle: 0.3,
      bloom: 0.013,
      limit: 0.034,
      cool: 0.28,
      stride: 0.008,
      sway: 0.006,
      climb: 0.012,
      keep: 0.45,
    },
    pellets: 1,
  },
  {
    title: 'FUZIL',
    auto: true,
    tag: 'AUTO',
    capacity: 30,
    gap: 0.108,
    speed: 245,
    force: 0.88,
    kick: 0.63,
    damage: 24,
    legLoad: 0.55,
    load: 1.29,
    sound: 'carbine',
    weight: 3.4,
    draw: 0.16,
    dash: 0.14,
    swap: 0.5,
    pace: 1,
    range: 30,
    far: 0.6,
    heat: 0.036,
    vent: 0.1,
    loud: 90,
    flash: 1,
    text: 'Equilibrado. Preciso no primeiro tiro e forte na rajada, mas esquenta.',
    // Precise for a single shot. In a burst it opens quickly.
    hold: {
      steady: 0.0016,
      loose: 0.025,
      settle: 0.36,
      bloom: 0.0062,
      limit: 0.032,
      cool: 0.32,
      stride: 0.011,
      sway: 0.0046,
      climb: 0.0052,
      keep: 0.6,
    },
    pellets: 1,
    icon: '<svg viewBox="0 0 146 64"><path d="M1 21h37v-5h16V8h17v8h7v3h43v4h23v6h-26v4H92v3H74l4 19-15 3-4-21H48l-5 16-11-2 6-17H23L5 45H1Z M57 11v5h11v-5Z M49 31l-1 4h9v-4Z M87 23v4h23v-4Z" fill-rule="evenodd"/></svg>',
  },
  {
    title: 'ESCOPETA 12',
    tag: '8 CHUMBOS',
    capacity: 6,
    gap: 0.76,
    speed: 142,
    force: 0.31,
    kick: 1.45,
    damage: 12,
    legLoad: 1.05,
    load: 1.66,
    sound: 'pump',
    rack: true,
    weight: 3.5,
    draw: 0.18,
    dash: 0.16,
    swap: 0.55,
    pace: 1,
    range: 12,
    far: 0.3,
    heat: 0.1,
    vent: 0.09,
    loud: 90,
    flash: 1.46,
    text: 'Devastadora de perto. O chumbo se espalha e some de longe.',
    // Always open: the circle is where the pellets go.
    hold: {
      steady: 0.043,
      loose: 0.016,
      settle: 0.32,
      bloom: 0.02,
      limit: 0.03,
      cool: 0.4,
      stride: 0.006,
      sway: 0.007,
      climb: 0.034,
      keep: 0.4,
    },
    pellets: 8,
    icon: '<svg viewBox="0 0 157 64"><path d="M2 35l30-8 4-5h31v-2h80v-4h4v5h5v5h-36v4h15v5H85v3H65V27h-5v9H48l-5 7H33l-1-4-26 14ZM39 36l-3 4h6l3-4Z" fill-rule="evenodd"/></svg>',
  },
  {
    title: 'SNIPER',
    tag: 'FERROLHO',
    capacity: 5,
    gap: 1.25,
    speed: 380,
    force: 1.5,
    kick: 1.9,
    damage: 88,
    legLoad: 1.3,
    load: 2.2,
    sound: 'sniper',
    // Worked by hand after each shot.
    rack: true,
    weight: 6.2,
    draw: 0.3,
    dash: 0.2,
    swap: 0.75,
    pace: 0.94,
    range: 80,
    far: 0.8,
    heat: 0.12,
    vent: 0.07,
    loud: 90,
    flash: 1.3,
    scope: 4,
    text: 'Um tiro por vez. Alcança tudo, mas é lenta e só firma pela luneta.',
    hold: {
      steady: 0.0006,
      loose: 0.055,
      settle: 0.42,
      bloom: 0.03,
      limit: 0.05,
      cool: 0.3,
      stride: 0.02,
      sway: 0.0042,
      climb: 0.03,
      keep: 0.35,
    },
    pellets: 1,
    icon: '<svg viewBox="0 0 178 64"><path d="M2 32l30-5 8-3h18v-5h-9v-9h9l4-2h30l5 2h9v9h-9l-5 0h-19v5h29v2h72v-3h4v9h-4v-3h-60v4H86v5h-8v10H66V38h-8l-4 14H42l4-15-14 3-28 9Z M70 20h16v3H70Z" fill-rule="evenodd"/></svg>',
  },
]

// The parts, by weapon. The first of each kind is the one it comes with. The
// numbers multiply the value of the same name, except `weight`, which is added,
// and the ones in `exact`, which replace it. No part is better at everything,
// see tests/arsenal.cjs.
const exact = ['capacity', 'scope', 'sound', 'brace']
const part = (id, name, text, mods = {}) => ({ id, name, text, mods })
const slot = (id, name, ...parts) => ({ id, name, parts })
const BIPOD = 'Agachado e parado (no pátio), a arma quase não treme nem sobe.'
export const slots = [
  [
    slot(
      'sight',
      'Mira',
      part('std', 'Ferro', 'A mira de fábrica, leve e simples.'),
      part('dot', 'Ponto vermelho', 'O círculo fecha antes e mais firme. Pesa e engancha ao sacar.', {
        settle: 0.72,
        steady: 0.85,
        weight: 0.08,
        draw: 1.08,
      }),
      part('laser', 'Laser', 'Ótimo para o tiro rápido. O ponto dança e atrapalha o tiro calmo.', {
        loose: 0.6,
        settle: 0.9,
        steady: 1.4,
        weight: 0.05,
      }),
    ),
    slot(
      'muzzle',
      'Boca',
      part('std', 'Livre', 'Nada na ponta do cano.'),
      part('hush', 'Silenciador', 'O inimigo longe não descobre de onde veio o tiro. Esquenta mais.', {
        loud: 0.09,
        range: 0.85,
        speed: 0.94,
        heat: 1.5,
        flash: 0.2,
        kick: 0.85,
        weight: 0.2,
        sound: 'hush',
      }),
      part('comp', 'Compensador', 'Segura a subida do cano. O círculo abre mais a cada tiro.', {
        climb: 0.55,
        kick: 0.85,
        bloom: 1.2,
        weight: 0.09,
      }),
    ),
    slot(
      'barrel',
      'Cano',
      part('std', 'Padrão', 'O equilíbrio de fábrica.'),
      part('short', 'Curto', 'Sai do coldre num instante. Perde alcance e precisão.', {
        weight: -0.12,
        draw: 0.85,
        dash: 0.8,
        range: 0.72,
        steady: 1.35,
      }),
      part('long', 'Longo', 'Mais alcance e precisão. Demora mais para sair.', {
        weight: 0.14,
        draw: 1.12,
        range: 1.4,
        speed: 1.12,
        steady: 0.72,
      }),
    ),
    slot(
      'grip',
      'Cabo',
      part('std', 'Padrão', 'O cabo de fábrica.'),
      part('rubber', 'Emborrachado', 'Não escorrega: treme menos e sobe menos. Prende ao sacar.', {
        sway: 0.72,
        climb: 0.88,
        draw: 1.12,
        weight: 0.05,
      }),
      part('slim', 'Fino', 'Encaixa rápido na mão. Treme e sobe mais.', {
        draw: 0.84,
        swap: 0.8,
        sway: 1.28,
        climb: 1.15,
        weight: -0.05,
      }),
    ),
    slot(
      'trigger',
      'Gatilho',
      part('std', 'Padrão', 'O peso de fábrica.'),
      part('light', 'Leve', 'Atira mais rápido. Cada tiro abre mais o círculo.', {
        gap: 0.78,
        bloom: 1.3,
        heat: 1.1,
      }),
      part('firm', 'Firme', 'O disparo sai limpo e preciso. Atira mais devagar.', {
        steady: 0.66,
        bloom: 0.85,
        gap: 1.35,
      }),
    ),
    slot(
      'mag',
      'Carregador',
      part('std', '12 tiros', 'O carregador de fábrica.'),
      part('big', 'Estendido: 18', 'Mais tiros antes de recarregar. Pesa e demora na troca.', {
        capacity: 18,
        weight: 0.18,
        load: 1.25,
      }),
      part('fast', 'Rápido: 9', 'Recarrega num piscar. Acaba logo.', {
        capacity: 9,
        weight: -0.06,
        load: 0.68,
      }),
    ),
  ],
  [
    slot(
      'sight',
      'Mira',
      part('std', 'Ponto vermelho', 'Boa para quase tudo.'),
      part('iron', 'Ferro', 'A mais leve. O círculo demora a fechar e fecha menos.', {
        weight: -0.3,
        draw: 0.94,
        settle: 1.2,
        steady: 1.6,
      }),
      part('scope', 'Luneta 3×', 'Enxerga e acerta longe. Você perde a visão dos lados.', {
        scope: 3,
        steady: 0.6,
        settle: 1.3,
        loose: 1.3,
        weight: 0.4,
      }),
    ),
    slot(
      'muzzle',
      'Boca',
      part('std', 'Quebra-chamas', 'A ponta de fábrica.'),
      part('hush', 'Silenciador', 'O inimigo longe não descobre de onde veio o tiro. Esquenta mais.', {
        loud: 0.12,
        range: 0.85,
        speed: 0.94,
        heat: 1.4,
        flash: 0.2,
        kick: 0.85,
        weight: 0.5,
        sound: 'hush',
      }),
      part('comp', 'Compensador', 'A rajada sobe bem menos. O círculo abre mais a cada tiro.', {
        climb: 0.55,
        keep: 0.9,
        bloom: 1.2,
        weight: 0.15,
      }),
    ),
    slot(
      'barrel',
      'Cano',
      part('std', 'Padrão', 'O equilíbrio de fábrica.'),
      part('short', 'Curto', 'Ágil em lugar apertado. Perde alcance e esquenta antes.', {
        weight: -0.4,
        draw: 0.86,
        dash: 0.8,
        range: 0.68,
        steady: 1.4,
        heat: 1.15,
      }),
      part('heavy', 'Pesado', 'Aguenta a rajada longa e vai mais longe. Pesa bastante.', {
        weight: 0.9,
        range: 1.3,
        steady: 0.8,
        heat: 0.6,
        draw: 1.08,
      }),
    ),
    slot(
      'grip',
      'Apoio',
      part('std', 'Liso', 'Nada embaixo do guarda-mão.'),
      part('fore', 'Empunhadura', 'Segura melhor a rajada. Um pouco mais lento para levantar.', {
        climb: 0.72,
        sway: 0.9,
        draw: 1.08,
        weight: 0.15,
      }),
      part('bipod', 'Bipé', BIPOD + ' Pesa o tempo todo.', { brace: 0.35, weight: 0.6 }),
    ),
    slot(
      'stock',
      'Coronha',
      part('std', 'Padrão', 'O equilíbrio de fábrica.'),
      part('light', 'Leve', 'Levanta e corre mais rápido. Treme e sobe mais.', {
        weight: -0.4,
        draw: 0.86,
        sway: 1.25,
        climb: 1.2,
      }),
      part('heavy', 'Pesada', 'Firme no ombro. Mais lenta para tudo.', {
        weight: 0.6,
        sway: 0.72,
        climb: 0.82,
        draw: 1.06,
      }),
    ),
    slot(
      'mag',
      'Carregador',
      part('std', '30 tiros', 'O carregador de fábrica.'),
      part('big', 'Estendido: 45', 'Rajada longa. Pesa e demora na troca.', {
        capacity: 45,
        weight: 0.5,
        load: 1.3,
      }),
      part('fast', 'Curto: 20', 'Leve e rápido de trocar. Acaba logo.', {
        capacity: 20,
        weight: -0.2,
        load: 0.74,
      }),
    ),
  ],
  [
    slot(
      'sight',
      'Mira',
      part('std', 'Massa', 'Só a bolinha na ponta do cano.'),
      part('dot', 'Ponto vermelho', 'O círculo fecha antes. Pesa um pouco.', {
        settle: 0.7,
        loose: 0.8,
        weight: 0.2,
        draw: 1.04,
      }),
      part('laser', 'Laser', 'Ótimo para atirar assim que levanta. O ponto dança na mira calma.', {
        loose: 0.45,
        sway: 1.2,
        weight: 0.1,
      }),
    ),
    slot(
      'muzzle',
      'Boca',
      part('std', 'Livre', 'O leque de fábrica.'),
      part('choke', 'Choke', 'Fecha o leque e alcança mais. Dá mais coice.', {
        steady: 0.66,
        range: 1.3,
        climb: 1.2,
        kick: 1.1,
        weight: 0.1,
      }),
      part('hush', 'Silenciador', 'O inimigo longe não descobre de onde veio o tiro. Pesa bastante.', {
        loud: 0.16,
        range: 0.85,
        heat: 1.4,
        flash: 0.2,
        kick: 0.85,
        weight: 0.7,
        sound: 'hush',
      }),
    ),
    slot(
      'barrel',
      'Cano',
      part('std', 'Padrão', 'O equilíbrio de fábrica.'),
      part('short', 'Serrado', 'Sai muito rápido e abre um leque enorme. Só serve de perto.', {
        weight: -0.6,
        draw: 0.8,
        dash: 0.75,
        range: 0.62,
        steady: 1.4,
      }),
      part('long', 'Longo', 'O leque fecha e alcança mais. Demora para levantar.', {
        weight: 0.5,
        range: 1.35,
        steady: 0.82,
        draw: 1.1,
      }),
    ),
    slot(
      'grip',
      'Telha',
      part('std', 'Madeira', 'A telha de fábrica.'),
      part('fore', 'Empunhadura', 'Segura o coice. O bombeio fica mais lento.', {
        climb: 0.72,
        gap: 1.14,
        weight: 0.15,
      }),
      part('fast', 'Curta', 'Bombeia mais rápido. Treme e sobe mais.', {
        gap: 0.8,
        climb: 1.18,
        sway: 1.15,
        weight: -0.05,
      }),
    ),
    slot(
      'stock',
      'Coronha',
      part('std', 'Madeira', 'O equilíbrio de fábrica.'),
      part('none', 'Sem coronha', 'Cabe em qualquer lugar. O coice é brutal.', {
        weight: -0.5,
        draw: 0.8,
        dash: 0.85,
        climb: 1.45,
        sway: 1.4,
      }),
      part('soft', 'Amortecida', 'Absorve o coice. Mais pesada.', {
        weight: 0.4,
        climb: 0.68,
        kick: 0.8,
        cool: 0.85,
      }),
    ),
    slot(
      'mag',
      'Tubo',
      part('std', '6 cartuchos', 'O tubo de fábrica.'),
      part('big', 'Estendido: 9', 'Mais cartuchos. Pesa e demora para encher.', {
        capacity: 9,
        weight: 0.5,
        load: 1.35,
      }),
      part('fast', 'Curto: 4', 'Enche rápido e alivia a ponta. Acaba logo.', {
        capacity: 4,
        weight: -0.25,
        load: 0.72,
      }),
    ),
  ],
  [
    slot(
      'sight',
      'Luneta',
      part('std', '4×', 'Boa para o pátio inteiro.'),
      part('far', '8×', 'Precisão máxima de longe. Fecha devagar e quase não vê os lados.', {
        scope: 8,
        steady: 0.6,
        settle: 1.3,
        weight: 0.4,
      }),
      part('near', '2×', 'Fecha rápido e vê mais em volta. Menos precisa.', {
        scope: 2,
        steady: 1.9,
        settle: 0.68,
        loose: 0.8,
        weight: -0.3,
      }),
    ),
    slot(
      'muzzle',
      'Boca',
      part('std', 'Livre', 'Nada na ponta do cano.'),
      part('hush', 'Silenciador', 'O inimigo longe não descobre de onde veio o tiro. Tira força.', {
        loud: 0.16,
        damage: 0.92,
        range: 0.85,
        speed: 0.9,
        heat: 1.4,
        flash: 0.2,
        kick: 0.8,
        weight: 0.8,
        sound: 'hush',
      }),
      part('brake', 'Freio de boca', 'Corta o coice. A poeira atrasa o próximo tiro firme.', {
        climb: 0.5,
        kick: 0.7,
        settle: 1.22,
        flash: 1.3,
        weight: 0.2,
      }),
    ),
    slot(
      'barrel',
      'Cano',
      part('std', 'Padrão', 'O equilíbrio de fábrica.'),
      part('short', 'Curto', 'Bem mais ágil. Perde força, alcance e precisão.', {
        weight: -1,
        draw: 0.9,
        damage: 0.86,
        range: 0.6,
        steady: 1.7,
      }),
      part('heavy', 'Pesado', 'Um tiro no peito derruba. Muito pesado.', {
        weight: 1.5,
        damage: 1.15,
        range: 1.25,
        steady: 0.75,
        heat: 0.75,
        draw: 1.1,
      }),
    ),
    slot(
      'grip',
      'Apoio',
      part('std', 'Liso', 'Nada embaixo da arma.'),
      part('bipod', 'Bipé', BIPOD + ' Pesa o tempo todo.', { brace: 0.25, weight: 0.7 }),
      part('sling', 'Bandoleira', 'Presa ao corpo, sai mais rápido na corrida. Balança mais na mira.', {
        dash: 0.7,
        swap: 0.7,
        sway: 1.18,
        weight: 0.1,
      }),
    ),
    slot(
      'stock',
      'Coronha',
      part('std', 'Padrão', 'O equilíbrio de fábrica.'),
      part('light', 'Vazada', 'Alivia o peso. Treme e sobe mais.', {
        weight: -0.7,
        draw: 0.94,
        sway: 1.3,
        climb: 1.2,
      }),
      part('fit', 'Ajustável', 'Encaixa no rosto: firme e estável. Mais pesada.', {
        weight: 0.6,
        sway: 0.7,
        settle: 0.88,
      }),
    ),
    slot(
      'mag',
      'Carregador',
      part('std', '5 tiros', 'O carregador de fábrica.'),
      part('big', 'Estendido: 8', 'Mais tiros. Pesa e demora na troca.', {
        capacity: 8,
        weight: 0.5,
        load: 1.25,
      }),
      part('fast', 'Leve: 3', 'Ferrolho curto: recarrega e atira mais rápido. Só três tiros.', {
        capacity: 3,
        weight: -0.3,
        load: 0.7,
        gap: 0.84,
      }),
    ),
  ],
]

const copy = (gun) => ({ ...gun, hold: { ...gun.hold } })
// Always the same four objects. Changing parts rewrites the numbers in them.
export const weapons = base.map(copy)
export const factory = (i) => Object.fromEntries(slots[i].map((s) => [s.id, 'std']))
export const chosen = (s, picks) => s.parts.find((p) => p.id === picks[s.id]) || s.parts[0]

// The weapon `i` with these parts. The weight of all of them has the last
// word: a heavy one is slow, but it kicks and shakes less.
export function build(i, picks) {
  const gun = copy(base[i])
  for (const s of slots[i])
    for (const [key, by] of Object.entries(chosen(s, picks).mods)) {
      if (exact.includes(key)) gun[key] = by
      else if (key === 'weight') gun.weight += by
      else if (key in gun.hold) gun.hold[key] *= by
      else gun[key] *= by
    }
  const heavy = gun.weight / base[i].weight
  gun.draw *= heavy ** 0.8
  gun.dash *= heavy ** 0.8
  gun.swap *= heavy ** 0.8
  gun.pace *= heavy ** -0.12
  gun.hold.sway *= heavy ** -0.5
  gun.hold.climb *= heavy ** -0.6
  return gun
}
export function fit(i, picks) {
  const { hold, ...rest } = build(i, picks)
  Object.assign(weapons[i].hold, hold)
  return Object.assign(weapons[i], { scope: undefined, brace: undefined }, rest)
}
// The share of the damage left at some distance.
export const fade = (gun, metres) =>
  1 - (1 - gun.far) * clamp((metres - gun.range) / (1.5 * gun.range), 0, 1)
// Above half of the heat the circle no longer closes and the shots slow down.
export const hot = (heat) => clamp((heat - 0.5) * 2, 0, 1)

// What the bars show, from 0 to 100, where more is always better. They come
// from the numbers the game uses, so they can't promise anything else.
const bar = (x, worst, best) => 100 * clamp(Math.log(x / worst) / Math.log(best / worst), 0.02, 1)
export const ratings = [
  ['damage', 'Dano', 'Força de cada disparo, de perto', (g) => bar(g.damage * g.pellets, 14, 112)],
  ['range', 'Alcance', 'Até onde o tiro mantém a força', (g) => bar(g.range, 5, 110)],
  ['precision', 'Precisão', 'O menor tamanho do círculo', (g) => bar(g.hold.steady, 0.09, 0.0002)],
  [
    'focus',
    'Foco',
    'Rapidez do círculo para fechar',
    (g) => bar(g.hold.loose * g.hold.settle, 0.042, 0.0026),
  ],
  [
    'control',
    'Controle',
    'Quanto a arma segura o coice',
    (g) => bar(g.hold.climb + 0.4 * g.hold.bloom, 0.09, 0.004),
  ],
  [
    'calm',
    'Firmeza',
    'Quanto a mira fica sem tremer',
    (g) => bar(g.hold.sway * Math.sqrt(g.brace ?? 1), 0.013, 0.0014),
  ],
  ['rate', 'Cadência', 'Rapidez entre um tiro e outro', (g) => bar(g.gap, 2, 0.09)],
  ['quick', 'Agilidade', 'Rapidez para sacar', (g) => bar(g.draw + g.dash, 0.85, 0.085)],
  ['reload', 'Recarga', 'Rapidez para recarregar', (g) => bar(g.load, 3.2, 0.55)],
  [
    'cooling',
    'Refrigeração',
    'Quanto o cano aguenta sem esquentar',
    (g) => bar(g.heat / g.vent, 3, 0.18),
  ],
  ['stealth', 'Discrição', 'Quanto o tiro esconde você', (g) => bar(g.loud, 100, 8)],
]
export const rate = (gun) => Object.fromEntries(ratings.map(([id, , , read]) => [id, read(gun)]))
