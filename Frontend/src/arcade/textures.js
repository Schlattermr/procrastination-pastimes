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

const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8], [0, 2, 3, 4, 5, 6, 8], [0, 1, 2, 3, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8]];
const drawDomino = (g, tile, height) => {
  const width = height / 2;
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.roundRect(-width / 2, -height / 2, width, height, width * 0.12);
  g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = '#171225';
  g.fillRect(-width * 0.38, -1.5, width * 0.76, 3);
  tile.forEach((number, half) => PIPS[number].forEach((pip) => {
    g.beginPath();
    g.arc(((pip % 3) - 1) * width * 0.27, (half - 0.5) * width + (Math.floor(pip / 3) - 1) * width * 0.27, width * 0.1, 0, Math.PI * 2);
    g.fill();
  }));
};

// A tile with pixel art or text
const drawPicture = (g, { sprite, text, color }, width) => {
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.roundRect(-width / 2, -width * 0.7, width, width * 1.4, width * 0.07);
  g.fill();
  g.shadowColor = 'transparent';
  if (sprite) {
    drawSprite(g, sprite, -width * 0.36, -width * 0.36, width * 0.72, color);
    return;
  }
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${width * 0.6}px Bungee, sans-serif`;
  g.fillText(text, 0, 0);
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
  const [canvas, g] = canvasOf(2048, 224);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const text = 'Procrastination Pastimes';
  let size = 180;
  do g.font = `${size -= 2}px Bungee, sans-serif`; while (g.measureText(text).width > 1990);
  g.fillStyle = '#a3480f';
  for (let i = 12; i > 0; i--) g.fillText(text, 1024, 108 + i);
  g.fillStyle = '#ffb92e';
  g.fillText(text, 1024, 108);
  g.lineWidth = 4;
  g.strokeStyle = '#ffe9a8';
  g.strokeText(text, 1024, 108);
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

// The parts of a machine's screen, which screen.js puts together
export const SCREEN = { width: 512, height: 384 };

export const glassTexture = (glass) => {
  const [canvas, g] = canvasOf(SCREEN.width, SCREEN.height);
  g.fillStyle = glass;
  g.fillRect(0, 0, 512, 384);
  const light = g.createRadialGradient(256, 170, 20, 256, 170, 330);
  light.addColorStop(0, 'rgb(255 255 255 / 26%)');
  light.addColorStop(1, 'rgb(0 0 0 / 40%)');
  g.fillStyle = light;
  g.fillRect(0, 0, 512, 384);
  return textureOf(canvas);
};

export const scanlineTexture = () => {
  const [canvas, g] = canvasOf(SCREEN.width, SCREEN.height);
  g.fillStyle = 'rgb(0 0 0 / 6%)';
  for (let y = 0; y < 384; y += 4) g.fillRect(0, y, 512, 1.5);
  return textureOf(canvas);
};

export const cardTexture = (card) => {
  const [canvas, g] = canvasOf(176, 228);
  g.translate(88, 106);
  g.shadowColor = 'rgb(0 0 0 / 55%)';
  g.shadowBlur = 14;
  g.shadowOffsetY = 8;
  if (card.domino) drawDomino(g, card.domino, 178);
  else if (card.number) drawCard(g, card, 128);
  else drawPicture(g, card, 128);
  return textureOf(canvas);
};

// The lit sign over a doorway
export const doorTexture = (name) => {
  const [canvas, g] = canvasOf(512, 128);
  g.fillStyle = '#14161d';
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#ffe08a';
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 112);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffb92e';
  let size = 64;
  do g.font = `${size -= 2}px Bungee, sans-serif`; while (g.measureText(name).width > 460);
  g.fillText(name, 256, 68);
  return textureOf(canvas);
};

export const textTexture = (text) => {
  const [canvas, g] = canvasOf(SCREEN.width, 40);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `20px ${PIXEL_FONT}`;
  g.fillStyle = '#ffb92e';
  g.fillText(text, 256, 20);
  return textureOf(canvas);
};
