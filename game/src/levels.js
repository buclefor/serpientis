// Level definitions. All positions are relative to the top surface of the shelf
// that holds the piece: x = sideways, y = height of the piece's base, z = depth
// (positive values are closer to the player).

export const CAN = { radius: 0.33, height: 0.9 };

const can = (x, y, z = 0, color = 'red') => ({ kind: 'can', x, y, z, color });
const goldCan = (x, y, z = 0) => ({ kind: 'goldCan', x, y, z });
const block = (x, y, w, h, z = 0, d = 0.6, color = 'natural') => ({ kind: 'block', x, y, z, w, h, d, color });

/** Classic triangular can pyramid, `base` cans wide at the bottom. */
function pyramid(centerX, baseY, base, colors, z = 0) {
  const spacing = 0.76;
  const pieces = [];
  for (let row = 0; row < base; row++) {
    const count = base - row;
    for (let i = 0; i < count; i++) {
      const x = centerX + (i - (count - 1) / 2) * spacing;
      pieces.push(can(x, baseY + row * CAN.height, z, colors[row % colors.length]));
    }
  }
  return pieces;
}

function tower(centerX, colorA, colorB) {
  return [
    block(centerX - 0.72, 0, 0.5, 0.95, 0, 0.7, 'blue'),
    block(centerX + 0.72, 0, 0.5, 0.95, 0, 0.7, 'yellow'),
    can(centerX, 0, 0, colorA),
    block(centerX, 0.95, 2.0, 0.24, 0, 0.75),
    can(centerX - 0.45, 1.19, 0, colorB),
    can(centerX + 0.45, 1.19, 0, colorB),
    can(centerX, 1.19 + CAN.height, 0, colorA),
  ];
}

export const LEVELS = [
  {
    name: 'La pirámide',
    hint: 'Desliza la bola hacia las latas y suéltala. Cuanto más rápido, más fuerte.',
    balls: 5,
    showGuide: true,
    shelves: [{ y: 3, w: 4.2, d: 1.1, pieces: pyramid(0, 0, 3, ['red', 'yellow', 'blue']) }],
  },
  {
    name: 'Las dos torres',
    hint: 'Tira la madera y las latas caerán con ella.',
    balls: 6,
    showGuide: true,
    shelves: [{ y: 2.8, w: 5.2, d: 1.1, pieces: [...tower(-1.35, 'red', 'yellow'), ...tower(1.35, 'blue', 'pink')] }],
  },
  {
    name: 'El fuerte',
    hint: 'Las latas se esconden tras el muro. Ya no hay guía de tiro.',
    balls: 4,
    shelves: [{
      y: 2.7, w: 5.0, d: 1.8,
      pieces: [
        ...[-1.65, -0.55, 0.55, 1.65].map((x, i) => block(x, 0, 1.05, 0.7, 0.5, 0.55, i % 2 ? 'yellow' : 'blue')),
        ...[-1.1, 0, 1.1].map((x) => block(x, 0.7, 1.05, 0.6, 0.5, 0.55, 'red')),
        ...pyramid(0, 0, 4, ['pink', 'yellow', 'blue', 'red'], -0.4).filter((p) => p.y < 2.5),
      ],
    }],
  },
  {
    name: 'El tiovivo',
    hint: 'Las repisas se mueven. Apunta por delante de ellas.',
    balls: 6,
    shelves: [
      { y: 2.4, w: 3.0, d: 1.1, move: { amplitude: 1.0, period: 6.5, phase: 0 }, pieces: pyramid(0, 0, 3, ['blue', 'pink', 'yellow']) },
      {
        y: 5.9, w: 2.6, d: 1.0, move: { amplitude: 1.2, period: 5.5, phase: Math.PI },
        pieces: [can(-0.85, 0, 0, 'red'), block(0, 0, 0.7, 0.7, 0, 0.6, 'yellow'), can(0, 0.7, 0, 'pink'), can(0.85, 0, 0, 'red')],
      },
    ],
  },
  {
    name: 'La gran final',
    hint: 'Esquiva el péndulo. La lata dorada pesa mucho: tírale fuerte.',
    balls: 6,
    pendulum: { x: 0, y: 9.4, z: -1.9, length: 5.0, angle: 0.42, period: 3.4 },
    shelves: [
      {
        y: 2.4, w: 4.0, d: 1.7, move: { amplitude: 0.6, period: 7, phase: 0 },
        pieces: [
          block(-1.35, 0, 0.6, 0.95, -0.1, 0.7, 'blue'),
          block(1.35, 0, 0.6, 0.95, -0.1, 0.7, 'blue'),
          can(-0.7, 0, -0.1, 'red'), goldCan(0, 0, -0.1), can(0.7, 0, -0.1, 'red'),
          block(0, 0.95, 3.4, 0.24, -0.1, 0.8),
          can(-0.8, 1.19, -0.1, 'yellow'), can(0, 1.19, -0.1, 'pink'), can(0.8, 1.19, -0.1, 'yellow'),
          block(-0.6, 0, 1.1, 0.5, 0.6, 0.4, 'yellow'), block(0.6, 0, 1.1, 0.5, 0.6, 0.4, 'red'),
        ],
      },
      {
        y: 6.0, w: 2.6, d: 1.0, move: { amplitude: 1.2, period: 4.8, phase: Math.PI },
        pieces: [can(-0.8, 0, 0, 'blue'), goldCan(0, 0), can(0.8, 0, 0, 'blue')],
      },
    ],
  },
];
