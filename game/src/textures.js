import * as THREE from 'three';

export const PALETTE = {
  red: '#e8303f', yellow: '#ffc61a', blue: '#1787e0', pink: '#ff5fa2', natural: '#e0a25c',
  cream: '#fff3d6', teal: '#0fa3a3', tealDark: '#0b8589', purple: '#7a3fc4', gold: '#ffc930',
};

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function starPath(ctx, cx, cy, radius) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.45 : radius;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
}

export const canLabel = (color) => canvasTexture(512, 256, (ctx, w, h) => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(0, h * 0.27, w, h * 0.46);
  ctx.fillStyle = color;
  for (let i = 0; i < 4; i++) {
    starPath(ctx, (i + 0.5) * (w / 4), h * 0.51, h * 0.19);
    ctx.fill();
  }
  ctx.fillStyle = '#dfe5ea';
  ctx.fillRect(0, 0, w, h * 0.07);
  ctx.fillRect(0, h * 0.93, w, h * 0.07);
  ctx.fillStyle = 'rgba(40,50,70,.35)';
  ctx.fillRect(0, h * 0.07, w, 3);
  ctx.fillRect(0, h * 0.93 - 3, w, 3);
});

export const canLid = () => canvasTexture(128, 128, (ctx, w) => {
  ctx.fillStyle = '#d5dce2';
  ctx.fillRect(0, 0, w, w);
  [['#9aa5b0', 56, 5], ['#f4f7f9', 47, 4], ['#aab4be', 30, 3]].forEach(([color, radius, line]) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = line;
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, radius, 0, Math.PI * 2);
    ctx.stroke();
  });
});

/** Painted wood with visible grain, so blocks and shelves never look like flat plastic. */
export const wood = (color) => canvasTexture(256, 256, (ctx, w, h) => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const y = Math.random() * h;
    ctx.strokeStyle = i % 3 ? 'rgba(90,40,10,.13)' : 'rgba(255,255,255,.16)';
    ctx.lineWidth = 1 + Math.random() * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + Math.random() * 14 - 7, w * 0.6, y + Math.random() * 14 - 7, w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(80,30,10,.35)';
  ctx.lineWidth = 7;
  ctx.strokeRect(0, 0, w, h);
});

export const stripes = (colorA, colorB, count) => canvasTexture(1024, 64, (ctx, w, h) => {
  const width = w / count;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 2 ? colorB : colorA;
    ctx.fillRect(i * width, 0, width + 1, h);
  }
});

export const backdrop = () => canvasTexture(1024, 1024, (ctx, w, h) => {
  const cx = w / 2;
  const cy = h * 0.56;
  const rays = 28;
  for (let i = 0; i < rays; i++) {
    ctx.fillStyle = i % 2 ? PALETTE.teal : '#19b8b0';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, w, (i / rays) * Math.PI * 2, ((i + 1) / rays) * Math.PI * 2 + 0.004);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,243,214,.5)';
  for (let i = 0; i < 40; i++) {
    const angle = i * 2.4;
    const distance = 150 + ((i * 97) % 420);
    starPath(ctx, cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, 9 + (i % 3) * 5);
    ctx.fill();
  }
});

export const ballSkin = () => canvasTexture(256, 128, (ctx, w, h) => {
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(0, 0, w, h);
  [PALETTE.red, PALETTE.blue, PALETTE.yellow, PALETTE.pink].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * (w / 4), 0, w / 8, h);
  });
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(0, h * 0.44, w, h * 0.12);
});

export const bullseye = () => canvasTexture(256, 256, (ctx, w) => {
  [PALETTE.red, PALETTE.cream, PALETTE.red, PALETTE.cream, PALETTE.red].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, (w / 2) * (1 - i * 0.2), 0, Math.PI * 2);
    ctx.fill();
  });
});
