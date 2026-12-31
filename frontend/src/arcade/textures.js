import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { SPRITES } from '../components/PixelArt';

// Everything printed or lit in the room is drawn on canvases, so there are no image files to load
const SUITS = ['clubs', 'diamonds', 'hearts', 'spades'];
const FACES = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'joker' };
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const PIXEL_FONT = '"Press Start 2P", monospace';

const canvasOf = (width, height) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return [canvas, canvas.getContext('2d')];
};

const textureOf = (canvas) => {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

const drawSprite = (g, name, x, y, size, color) => {
  const rows = SPRITES[name];
  const cell = size / Math.max(rows.length, rows[0].length);
  g.fillStyle = color;
  rows.forEach((row, r) => [...row].forEach((pixel, c) => {
    if (pixel === '#') g.fillRect(x + c * cell, y + r * cell, cell + 0.4, cell + 0.4);
  }));
};

const drawCard = (g, { number, suit }, width) => {
  const height = width * 1.4;
  const color = number === 14 ? '#1c5fbd' : suit === 1 || suit === 2 ? '#c81d25' : '#171225';
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.roundRect(-width / 2, -height / 2, width, height, width * 0.07);
  g.fill();
  if (number !== 14) {
    g.fillStyle = color;
    g.font = `${width * 0.21}px ${PIXEL_FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(RANKS[number - 1], -width * 0.41, -height * 0.42);
    drawSprite(g, SUITS[suit], -width * 0.41, -height * 0.22, width * 0.2, color);
  }
  const art = width * (number === 14 ? 0.7 : 0.5);
  drawSprite(g, FACES[number] ?? SUITS[suit], width * 0.42 - art, height * (number === 14 ? 0.3 : 0.43) - art, art, color);
};

export const marqueeTexture = (name, { paint, onPaint }) => {
  const [canvas, g] = canvasOf(1024, 320);
  g.fillStyle = paint;
  g.fillRect(0, 0, 1024, 320);
  const glow = g.createRadialGradient(512, 160, 30, 512, 160, 560);
  glow.addColorStop(0, 'rgb(255 255 255 / 42%)');
  glow.addColorStop(1, 'rgb(0 0 0 / 22%)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 1024, 320);
  g.fillStyle = '#ffe9a8';
  for (let x = 32; x < 1024; x += 64) {
    for (const y of [26, 294]) {
      g.beginPath();
      g.arc(x, y, 10, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = onPaint;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 170;
  do g.font = `${size -= 4}px Bungee, sans-serif`; while (g.measureText(name).width > 930);
  g.fillText(name, 512, 168);
  return textureOf(canvas);
};

export const sideTexture = (sprite, { paint, trim }) => {
  const [canvas, g] = canvasOf(256, 560);
  g.fillStyle = paint;
  g.fillRect(0, 0, 256, 560);
  for (const [offset, width, color] of [[0, 60, trim], [60, 24, '#f4e6c3'], [84, 60, trim]]) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 470 - offset);
    g.lineTo(256, 330 - offset);
    g.lineTo(256, 330 - offset - width);
    g.lineTo(0, 470 - offset - width);
    g.fill();
  }
  drawSprite(g, sprite, 34, 88, 130, '#f4e6c3');
  return textureOf(canvas);
};

// The carpet's shapes, printed on a polished floor
export const floorTexture = () => {
  const [canvas, g] = canvasOf(640, 480);
  g.scale(4, 4);
  g.fillStyle = '#0b1026';
  g.fillRect(0, 0, 160, 120);
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (const [x, y, color] of [[12, 30, '#2b8fb3'], [96, 88, '#c23a34']]) {
    g.strokeStyle = color;
    g.stroke(new Path2D(`M${x} ${y}q10-18 20 0t20 0`));
  }
  for (const [d, color] of [
    ['M84 18l14 22h-26z', '#d8962a'], ['M132 24l10 10-10 10-10-10z', '#23875a'], ['M66 74h12v12H66z', '#2b8fb3'],
    ['M21 84a9 9 0 1 0 18 0a9 9 0 1 0-18 0z', '#23875a'], ['M146 66a4 4 0 1 0 8 0a4 4 0 1 0-8 0z', '#d8962a'], ['M52 108a4 4 0 1 0 8 0a4 4 0 1 0-8 0z', '#c23a34'],
  ]) {
    g.fillStyle = color;
    g.fill(new Path2D(d));
  }
  const texture = textureOf(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
};

export const signTexture = () => {
  const [canvas, g] = canvasOf(2048, 512);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  [['Procrastination', 140, 200], ['Pastimes', 370, 200]].forEach(([text, y, size]) => {
    g.font = `${size}px Bungee, sans-serif`;
    g.fillStyle = '#a3480f';
    for (let i = 14; i > 0; i--) g.fillText(text, 1024, y + i);
    g.fillStyle = '#ffb92e';
    g.fillText(text, 1024, y);
    g.lineWidth = 5;
    g.strokeStyle = '#ffe9a8';
    g.strokeText(text, 1024, y);
  });
  return textureOf(canvas);
};

// A soft round light, used behind lamps and neon and, in black, as the shadow under a machine
export const glowTexture = () => {
  const [canvas, g] = canvasOf(128, 128);
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgb(255 255 255 / 100%)');
  glow.addColorStop(0.35, 'rgb(255 255 255 / 36%)');
  glow.addColorStop(1, 'rgb(255 255 255 / 0%)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  return textureOf(canvas);
};

// What a machine shows while nobody plays it: its cards being dealt, fanned out and gathered up again
export const attractScreen = ({ cards }, { glass }) => {
  const [canvas, g] = canvasOf(512, 384);
  const texture = textureOf(canvas);
  let leader = null;

  // Drawn once and then only copied
  const [back, b] = canvasOf(512, 384);
  b.fillStyle = glass;
  b.fillRect(0, 0, 512, 384);
  const light = b.createRadialGradient(256, 170, 20, 256, 170, 330);
  light.addColorStop(0, 'rgb(255 255 255 / 26%)');
  light.addColorStop(1, 'rgb(0 0 0 / 40%)');
  b.fillStyle = light;
  b.fillRect(0, 0, 512, 384);
  const [lines, l] = canvasOf(512, 384);
  l.fillStyle = 'rgb(0 0 0 / 13%)';
  for (let y = 0; y < 384; y += 4) l.fillRect(0, y, 512, 1.5);
  const pictures = cards.map((card) => {
    const [picture, p] = canvasOf(176, 228);
    p.translate(88, 106);
    p.shadowColor = 'rgb(0 0 0 / 55%)';
    p.shadowBlur = 14;
    p.shadowOffsetY = 8;
    drawCard(p, card, 128);
    return picture;
  });

  const draw = (time) => {
    g.drawImage(back, 0, 0);

    const loop = time % 7;
    pictures.forEach((picture, i) => {
      const enter = Math.min(Math.max((loop - i * 0.16) / 0.5, 0), 1);
      const leave = Math.min(Math.max((loop - 6 - i * 0.08) / 0.45, 0), 1);
      const there = (1 - (1 - enter) ** 3) * (1 - leave ** 2);
      const place = i - (cards.length - 1) / 2;
      g.save();
      g.translate(256 + place * 88 * there, 196 + Math.abs(place) * 10 + (1 - there) * -330 + Math.sin(time * 2.2 + i * 0.8) * 6);
      g.rotate(place * 0.15 * there + (1 - there) * 1.4);
      g.drawImage(picture, -88, -106);
      g.restore();
    });

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `20px ${PIXEL_FONT}`;
    g.fillStyle = '#ffb92e';
    if (leader) g.fillText(`1ST ${leader.Username.slice(0, 12)} ${leader.Wins}`, 256, 34);
    if (time % 1.2 < 0.8) g.fillText('PLAY', 256, 354);
    g.drawImage(lines, 0, 0);
    texture.needsUpdate = true;
  };
  return { texture, draw, setLeader: (row) => { leader = row; } };
};
