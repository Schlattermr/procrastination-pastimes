import {
  BoxGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Path, PlaneGeometry, Shape, SphereGeometry, TorusGeometry,
} from 'three';
import { SPRITES } from '../components/PixelArt';
import { attractScreen } from './screen';
import { marqueeTexture, sideTexture } from './textures';

export const WIDTH = 0.92; // Of a machine, in meters
export const TOP = 2.04;
const INSIDE = WIDTH - 0.08;
const SCREEN = { width: 0.68, height: 0.47 };

// A machine seen from the side, as [distance from its middle, height]
const SIDE = [
  [-0.42, 0], [0.32, 0], [0.32, 0.12], [0.36, 0.84], [0.56, 0.93], [0.56, 1.03], [0.28, 1.12], [0.12, 1.66], [0.4, 1.74], [0.45, 2.04], [-0.42, TOP],
];

const roundedOutline = (points, radius) => {
  const shape = new Shape();
  points.forEach(([x, y], i) => {
    const toward = ([px, py]) => {
      const share = Math.min(radius / Math.hypot(px - x, py - y), 0.5);
      return [x + (px - x) * share, y + (py - y) * share];
    };
    const [from, to] = [toward(points.at(i - 1)), toward(points[(i + 1) % points.length])];
    if (i === 0) shape.moveTo(...from);
    else shape.lineTo(...from);
    shape.quadraticCurveTo(x, y, ...to);
  });
  shape.closePath();
  return shape;
};

// Lays a board between two points of the outline. Inside the group, x runs across, y along the board and z out of it.
const board = ([z1, y1], [z2, y2], material, thickness = 0.03) => {
  const group = new Group();
  const length = Math.hypot(z2 - z1, y2 - y1);
  const mesh = new Mesh(new BoxGeometry(INSIDE, length, thickness), material);
  mesh.position.z = -thickness / 2;
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  group.position.set(0, (y1 + y2) / 2, (z1 + z2) / 2);
  group.rotation.x = Math.atan2(z2 - z1, y2 - y1);
  return group;
};

const place = (parent, geometry, material, x, y, z, turn = 0) => {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.x = turn;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
};

// Pixel art with every pixel a cube
const voxels = (name, color) => {
  const rows = SPRITES[name];
  const size = 0.4 / rows[0].length;
  const cells = rows.flatMap((row, y) => [...row].flatMap((pixel, x) => (pixel === '#' ? [[x, y]] : [])));
  const mesh = new InstancedMesh(
    new BoxGeometry(size * 0.94, size * 0.94, size * 2.6),
    new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.35 }),
    cells.length
  );
  cells.forEach(([x, y], i) => mesh.setMatrixAt(i, new Matrix4().makeTranslation((x - (rows[0].length - 1) / 2) * size, (rows.length - y - 0.5) * size, 0)));
  mesh.castShadow = true;
  return mesh;
};

// Used by every machine, which lets bake.js join their parts
export const sharedMaterials = () => ({
  plastic: new MeshStandardMaterial({ color: '#1a1d26', roughness: 0.42, metalness: 0.1 }),
  metal: new MeshStandardMaterial({ color: '#565d70', roughness: 0.3, metalness: 0.75 }),
  chrome: new MeshStandardMaterial({ color: '#c9cfdd', roughness: 0.18, metalness: 1 }),
  knob: new MeshStandardMaterial({ color: '#c92521', roughness: 0.2 }),
  slot: new MeshBasicMaterial({ color: '#ffb92e' }),
  tinted: new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }),
});

export const buildCabinet = (game, colors, { plastic, metal, chrome, knob, slot, tinted }) => {
  const group = new Group();
  const paint = new MeshStandardMaterial({ color: colors.paint, userData: { tinted } });

  // Painted side panels with a lighter plastic edge
  const art = sideTexture(game.topper, colors);
  art.repeat.set(1 / 0.98, 1 / TOP);
  art.offset.set(0.42 / 0.98, 0);
  const sides = [
    new MeshStandardMaterial({ map: art, roughness: 0.4 }),
    new MeshStandardMaterial({ color: new Color(colors.paint).lerp(new Color('#fff'), 0.12), userData: { tinted } }),
  ];
  const outline = new ExtrudeGeometry(roundedOutline(SIDE, 0.05), { depth: 0.032, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 5 });
  for (const x of [-WIDTH / 2 + 0.006, WIDTH / 2 - 0.038]) {
    const side = new Mesh(outline, sides);
    side.rotation.y = -Math.PI / 2;
    side.position.x = x + 0.032;
    side.castShadow = side.receiveShadow = true;
    group.add(side);
  }

  // Front, control panel, screen and marquee, each set back a little from the sides
  const front = board([0.29, 0.1], [0.33, 0.84], paint);
  const deck = board([0.525, 1.01], [0.25, 1.1], metal);
  const face = board([0.25, 1.1], [0.09, 1.65], plastic);
  const marquee = board([0.37, 1.745], [0.42, 2.02], plastic);
  group.add(
    front, deck, face, marquee,
    board([0.28, 0], [0.28, 0.1], plastic),
    board([0.33, 0.85], [0.525, 0.935], plastic),
    board([0.53, 0.93], [0.53, 1.01], paint),
    board([0.09, 1.65], [0.37, 1.745], plastic),
    board([0.42, 2.02], [-0.4, 2.02], plastic),
    board([-0.4, 0], [-0.4, 2.02], plastic)
  );

  const screen = attractScreen(game, colors);
  const glass = new PlaneGeometry(SCREEN.width, SCREEN.height, 14, 10);
  const points = glass.attributes.position;
  for (let i = 0; i < points.count; i++) { // Bulges like a picture tube
    points.setZ(i, 0.028 - 0.12 * (points.getX(i) ** 2 + points.getY(i) ** 2));
  }
  const screenLight = new MeshBasicMaterial({ map: screen.texture });
  Object.assign(place(face, glass, screenLight, 0, 0.005, 0.004), { castShadow: false, userData: { live: true } });
  const frame = roundedOutline([[-0.41, -0.265], [0.41, -0.265], [0.41, 0.275], [-0.41, 0.275]], 0.03);
  const hole = roundedOutline([[-0.33, -0.22], [0.33, -0.22], [0.33, 0.23], [-0.33, 0.23]], 0.05);
  frame.holes.push(new Path(hole.getPoints(6)));
  place(face, new ExtrudeGeometry(frame, { depth: 0.03, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }), plastic, 0, 0, 0.012);

  const sign = new MeshBasicMaterial({ map: marqueeTexture(game.name, colors) });
  place(marquee, new PlaneGeometry(INSIDE - 0.02, 0.262), sign, 0, 0, 0.004).castShadow = false;
  for (const y of [-0.137, 0.137]) place(marquee, new BoxGeometry(INSIDE, 0.018, 0.03), chrome, 0, y, 0.005);

  // Joystick and buttons
  place(deck, new CylinderGeometry(0.055, 0.06, 0.012, 24), plastic, -0.25, 0, 0.006, Math.PI / 2);
  place(deck, new CylinderGeometry(0.011, 0.011, 0.13, 10), chrome, -0.25, 0, 0.07, Math.PI / 2);
  place(deck, new SphereGeometry(0.036, 20, 14), knob, -0.25, 0, 0.145);
  const cap = new CylinderGeometry(0.029, 0.031, 0.026, 24);
  const ring = new TorusGeometry(0.035, 0.007, 8, 28);
  const caps = ['#ffb92e', '#c92521', '#f4e6c3', '#c92521', '#ffb92e', '#f4e6c3'].map((color) => new Color(color));
  const lamps = new InstancedMesh(cap, new MeshStandardMaterial({ roughness: 0.25 }), caps.length);
  caps.forEach((color, i) => {
    const [x, y] = [0.0 + (i % 3) * 0.115 + (i > 2 ? 0.02 : 0), i > 2 ? 0.045 : -0.05];
    lamps.setMatrixAt(i, new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, 0.016));
    lamps.setColorAt(i, color);
    place(deck, ring, plastic, x, y, 0.004);
  });
  deck.add(lamps);

  // Coin door
  place(front, new BoxGeometry(0.42, 0.4, 0.02), plastic, 0, -0.08, 0.008);
  place(front, new BoxGeometry(0.38, 0.36, 0.014), metal, 0, -0.08, 0.016);
  for (const x of [-0.09, 0.09]) {
    place(front, new BoxGeometry(0.09, 0.13, 0.02), plastic, x, 0, 0.022);
    place(front, new BoxGeometry(0.014, 0.07, 0.006), slot, x, 0.005, 0.034);
  }

  const topper = voxels(game.topper, new Color(colors.paint));
  topper.position.set(0, TOP + 0.09, 0.02);
  place(group, new CylinderGeometry(0.1, 0.14, 0.05, 24), plastic, 0, TOP + 0.03, 0.02);
  group.add(topper);

  // on: 0 is switched off, 1 is lit, and a little more is highlighted
  let light = -1;
  const setLight = (on) => {
    if (Math.abs(on - light) < 0.002) return;
    light = on;
    sign.color.setScalar(MathUtils.lerp(0.06, 1, on));
    screenLight.color.setScalar(MathUtils.lerp(0.04, 1, on));
    topper.material.emissiveIntensity = 0.6 * on;
  };
  // One of the buttons is lit at a time
  let lit = -1;
  const color = new Color();
  const lightButton = (index) => {
    if (index === lit) return;
    lit = index;
    caps.forEach((cap, i) => lamps.setColorAt(i, color.copy(cap).multiplyScalar(i === index ? 2.6 : 1.1)));
    lamps.instanceColor.needsUpdate = true;
  };
  lightButton(-2);
  return { group, topper, lamps, screen, setLight, lightButton };
};
