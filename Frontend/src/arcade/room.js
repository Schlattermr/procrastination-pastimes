import {
  AdditiveBlending, BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, Fog, Frustum, Group, HemisphereLight, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Raycaster, Scene, SpotLight,
  Sprite, SpriteMaterial, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isCalm } from '../settings';
import { bake } from './bake';
import { buildCabinet, sharedMaterials, TOP, WIDTH } from './cabinet';
import { doorTexture, floorTexture, glowTexture, signTexture } from './textures';

// Where the machines stand: a shallow horseshoe, so the ones at the ends show their sides
const GAP = 1.52; // From one machine to the next, in meters
const BEND = [[0, 0, 0], [0.76, 0, 0.08], [2.28, 0.06, 0.2], [3.8, 0.3, 0.34], [5.32, 0.8, 0.5], [6.84, 1.6, 0.72]]; // Distance from the middle, z, turn
const spotAt = (x) => {
  const i = Math.max(BEND.findIndex(([distance]) => distance >= Math.abs(x) - 0.001), 1);
  const [[from, z1, turn1], [to, z2, turn2]] = [BEND[i - 1], BEND[i]];
  const share = (Math.abs(x) - from) / (to - from);
  return { x, z: MathUtils.lerp(z1, z2, share), turn: -Math.sign(x) * MathUtils.lerp(turn1, turn2, share) };
};
const HALF_VISIBLE = 3.15; // Half of what the first view shows of the row, in meters. Pointing left or right shows the rest.
const CROSSING = 0.38; // Seconds to walk out of a room, and again into the next one
const EXPOSURE = 1.15;
const WALLS = ['#1b2f66', '#5c1f1c', '#1c4a52', '#4a2348', '#5a4312']; // One color for each room
const WALL_Z = -1.5;
const FOV = 38;
const FLIGHT = 0.8; // Seconds
const MAX_PIXELS = 2.8e6; // Enough for a sharp picture without filling every pixel of a 4K screen
const FRAME = 1 / 80; // Shortest time between frames, so fast displays don't double the work
const QUALITIES = [1, 0.87, 0.75]; // Share of the pixels in each direction. Less than this looks blurry.
const HALF_VIEW = Math.tan(MathUtils.degToRad(FOV / 2));

const colorsOf = (slug) => { // app.css decides the paint
  const probe = Object.assign(document.createElement('i'), { className: slug });
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const read = (name) => style.getPropertyValue(name).trim();
  const colors = { paint: read('--paint'), trim: read('--trim'), onPaint: read('--on-paint'), glass: read('--glass') };
  probe.remove();
  return colors;
};

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

// rooms: the rows of machines, of which one is shown at a time. The walls, floor and lights are the same ones every time.
export const createRoom = async (canvas, rooms) => {
  await Promise.all([document.fonts.load('80px Bungee'), document.fonts.load('20px "Press Start 2P"')]).catch(() => {});

  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = !small;
  const scene = new Scene();
  scene.background = new Color('#0a1128');
  scene.fog = new Fog('#0a1128', 12, 26);
  const camera = new PerspectiveCamera(FOV, 1, 0.05, 40);

  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;
  pmrem.dispose();

  // Everything the polished floor mirrors
  const things = new Group();
  scene.add(things);
  const glow = glowTexture();
  const addGlow = (parent, color, x, y, z, width, height = width, opacity = 0.5) => {
    const sprite = new Sprite(new SpriteMaterial({ map: glow, color, opacity, blending: AdditiveBlending, depthWrite: false, fog: false }));
    sprite.position.set(x, y, z);
    sprite.scale.set(width, height, 1);
    parent.add(sprite);
    return sprite;
  };

  // The room: wall, wainscot, ceiling beams with strip lights
  const wallPaint = new MeshLambertMaterial({ color: WALLS[0] });
  const box = (width, height, depth, material, x, y, z) => {
    const mesh = new Mesh(new BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    things.add(mesh);
    return mesh;
  };
  const dark = new MeshLambertMaterial({ color: '#11182f' });
  box(24, 5, 0.1, wallPaint, 0, 2.5, WALL_Z);
  box(24, 0.8, 0.06, dark, 0, 0.4, WALL_Z + 0.08);
  box(24, 0.05, 0.1, new MeshBasicMaterial({ color: '#d8962a' }), 0, 0.82, WALL_Z + 0.1);
  box(24, 0.1, 16, dark, 0, 4.7, 5);
  for (const x of [-7.6, 7.6]) box(0.1, 5, 16, wallPaint, x, 2.5, 5);
  const strip = new MeshBasicMaterial({ color: '#9fc4ff' });
  for (const x of [-5.4, -1.8, 1.8, 5.4]) {
    box(0.4, 0.22, 16, dark, x, 4.55, 5);
    box(0.07, 0.03, 14, strip, x, 4.42, 5);
  }

  // Neon in the shapes of the carpet
  const neon = (points, color, x, y, closed = false, tension = closed ? 0.02 : 0.5) => {
    const curve = new CatmullRomCurve3(points.map(([px, py]) => new Vector3(px, py, 0)), closed, 'catmullrom', tension);
    const tube = new Mesh(new TubeGeometry(curve, 90, 0.026, 8, closed), new MeshBasicMaterial({ color }));
    tube.position.set(x, y, WALL_Z + 0.14);
    things.add(tube);
    addGlow(things, color, x, y, WALL_Z + 0.2, 1.9, 1.5, 0.34);
  };
  const wave = Array.from({ length: 13 }, (_, i) => [(i - 6) * 0.11, Math.sin(i * 1.05) * 0.16]);
  const circle = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8) * 0.3, Math.sin(i * Math.PI / 8) * 0.3]);
  neon([[0, 0.34], [0.36, -0.26], [-0.36, -0.26]], '#ffb92e', -3.38, 2.3, true);
  neon(circle, '#ff5a50', 3.38, 2.3, true, 0.5);
  neon([[0, 0.36], [0.3, 0], [0, -0.36], [-0.3, 0]], '#3fd28b', -5.6, 3.3, true);
  neon(wave, '#4fd0f5', 5.6, 3.3);

  const sign = new Mesh(new PlaneGeometry(7.3, 0.8), new MeshBasicMaterial({ map: signTexture(), transparent: true }));
  sign.position.set(0, 3.24, WALL_Z + 0.35);
  things.add(sign);
  const signGlow = addGlow(things, '#ff9a2e', 0, 3.24, WALL_Z + 0.2, 10, 2.8, 0.3);

  sign.userData.live = true; // Hidden on upright phones
  bake(things);

  // A mirror image under a floor you can almost see through
  const reflect = (original, unseen) => {
    const mirror = original.clone();
    mirror.scale.y = -1;
    const twinOf = (thing) => {
      const index = [];
      for (let node = thing; node !== original; node = node.parent) index.unshift(node.parent.children.indexOf(node));
      return index.reduce((node, i) => node.children[i], mirror);
    };
    for (const twin of unseen.map(twinOf)) twin.removeFromParent();
    scene.add(mirror);
    return mirror;
  };
  reflect(things, [sign, signGlow]); // Too high up to be seen in the floor

  // Every light makes every pixel more work, so neighbors share theirs, and all rows use the same ones
  const lights = Array.from({ length: Math.ceil(Math.max(...rooms.map(({ games }) => games.length)) / 2) }, () => {
    const spill = new PointLight('#fff', 0, 4.2, 1.6); // Light from the screens
    const lamp = new SpotLight('#ffe7c2', 0, 9, 0.5, 0.7, 1.4);
    lamp.castShadow = !small;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.radius = 5;
    lamp.shadow.bias = -0.0006;
    lamp.shadow.normalBias = 0.02;
    scene.add(spill, lamp, lamp.target);
    return { spill, lamp, pair: [] };
  });

  scene.add(new HemisphereLight('#7f9cf0', '#3a2a4a', 1));
  for (const x of [-7, 7]) { // Shows the sides of the machines
    const fill = new DirectionalLight('#9db4ff', 0.9);
    fill.position.set(x, 3, 4);
    scene.add(fill);
  }

  const floorMap = floorTexture();
  floorMap.repeat.set(15, 11);
  const floor = new Mesh(new PlaneGeometry(24, 13.2), new MeshStandardMaterial({ map: floorMap, color: '#a9afc4', roughness: 0.3, transparent: true, opacity: 0.74 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 4.6;
  floor.receiveShadow = true;
  scene.add(floor);

  const shared = sharedMaterials();
  const shade = new MeshBasicMaterial({ map: glow, color: '#000', transparent: true, opacity: 0.85, depthWrite: false });
  const doorway = new MeshBasicMaterial({ color: '#05070f' });
  const target = (parent, width, height, path) => { // What the pointer hits
    const mesh = new Mesh(new BoxGeometry(width, height, 1), new MeshBasicMaterial());
    mesh.position.y = height / 2;
    mesh.visible = false;
    Object.assign(mesh.userData, { live: true, path });
    parent.add(mesh);
    return mesh;
  };

  // A row of machines with a doorway to another room at both ends
  let leaders = [];
  const buildRow = (index) => {
    const { games } = rooms[index];
    const group = new Group();
    const shadows = new Group();
    const edge = ((games.length + 1) / 2) * GAP;
    const machines = games.map((game, i) => {
      const colors = colorsOf(game.slug);
      const cabinet = buildCabinet(game, colors, shared);
      const { x, z, turn } = spotAt((i - (games.length - 1) / 2) * GAP);
      cabinet.group.position.set(x, 0, z);
      cabinet.group.rotation.y = turn;
      group.add(cabinet.group);
      cabinet.group.updateMatrixWorld();

      addGlow(group, colors.paint, x * 1.05, 1.7, WALL_Z + 0.12, 2.9, 4, 0.36); // Paints the wall in the machine's color
      const shadow = new Mesh(new PlaneGeometry(1.9, 1.8), shade);
      shadow.rotation.set(-Math.PI / 2, 0, turn);
      shadow.position.set(x, 0.006, z);
      shadows.add(shadow);
      return { ...game, ...cabinet, colors, target: target(cabinet.group, WIDTH + 0.1, TOP + 0.55, game.path), light: 0 };
    });

    const doors = [-1, 1].map((side) => {
      const to = (index + side + rooms.length) % rooms.length;
      const door = new Group();
      const { x, z, turn } = spotAt(side * edge);
      door.position.set(x, 0, z);
      door.rotation.y = turn;
      const part = (width, height, depth, material, px, py, pz = 0) => {
        const mesh = new Mesh(new BoxGeometry(width, height, depth), material);
        mesh.position.set(px, py, pz);
        door.add(mesh);
      };
      const light = new MeshBasicMaterial({ color: '#ffb92e' });
      part(1.04, 2.1, 0.02, doorway, 0, 1.05, -0.1);
      for (const px of [-0.56, 0.56]) {
        part(0.12, 2.2, 0.24, shared.plastic, px, 1.1);
        part(0.03, 2.1, 0.02, light, px * 0.92, 1.05, 0.13);
      }
      part(1.24, 0.36, 0.26, shared.plastic, 0, 2.34);
      const plate = new Mesh(new PlaneGeometry(1.16, 0.29), new MeshBasicMaterial({ map: doorTexture(rooms[to].name) }));
      plate.position.set(0, 2.34, 0.14);
      const arrow = new Mesh(new CylinderGeometry(0.19, 0.19, 0.03, 3), light);
      arrow.rotation.set(Math.PI / 2, side * Math.PI / 2, 0, 'XYZ');
      arrow.position.set(0, 1.25, -0.05);
      door.add(plate, arrow);
      addGlow(door, '#ff9a2e', 0, 1.3, 0.1, 1.9, 2.8, 0.22);
      group.add(door);
      return { path: `room:${to}`, group: door, target: target(door, 1.3, 2.6, `room:${to}`), plate, light };
    });

    bake(group);
    bake(shadows);
    scene.add(group, shadows);
    const mirror = reflect(group, machines.flatMap(({ topper, lamps }) => [topper, lamps]));
    const parts = [group, shadows, mirror];
    for (const part of parts) {
      part.updateMatrixWorld(true);
      part.traverse((thing) => { thing.matrixAutoUpdate = false; });
    }
    for (const { topper } of machines) topper.matrixAutoUpdate = true;
    const row = { index, machines, doors, parts, pan: Math.max(edge + 0.5 - HALF_VISIBLE, 0), litAt: null, drawn: false };
    showLeaders(row);
    return row;
  };
  const showLeaders = (row) => {
    row.machines.forEach(({ name, screen }) => screen.setLeader(leaders.find((one) => one.GameName === name) ?? null));
    row.drawn = false;
  };

  const rows = []; // Built when they are first entered
  let row = null; // The one on screen
  const enterRow = (index) => {
    rows[index] ??= buildRow(index);
    row = rows[index];
    for (const other of rows) for (const part of other?.parts ?? []) part.visible = other === row;
    row.litAt = null;
    wallPaint.color.set(WALLS[index % WALLS.length]);
    lights.forEach((light, i) => {
      const pair = light.pair = row.machines.slice(i * 2, i * 2 + 2);
      if (pair.length === 0) return;
      const middle = (point) => pair.reduce((sum, { group }) => sum.add(group.localToWorld(new Vector3(...point))), new Vector3()).divideScalar(pair.length);
      light.spill.color.copy(pair.map(({ colors }) => new Color(colors.paint)).reduce((one, other) => one.lerp(other, 0.5)).lerp(new Color('#fff'), 0.35));
      light.spill.position.copy(middle([0, 1.45, 1.15]));
      const { x, z } = middle([0, 0, 0]);
      light.lamp.position.set(x * 0.86, 4.3, z + 2.8);
      light.lamp.target.position.set(x, 0.3, z);
      for (const thing of [light.spill, light.lamp, light.lamp.target]) {
        thing.updateMatrix();
        thing.updateMatrixWorld(true);
      }
    });
    renderer.shadowMap.needsUpdate = true;
  };

  // Positions are worked out once. Only the roof art turns.
  scene.updateMatrixWorld(true);
  scene.traverse((thing) => { thing.matrixAutoUpdate = false; });
  // Camera positions
  const poseAt = (machine, from, to) => ({
    position: machine.group.localToWorld(new Vector3(...from)),
    look: machine.group.localToWorld(new Vector3(...to)),
  });
  const stationPose = (index) => {
    const portrait = camera.aspect < 0.85;
    if (index <= 0) {
      const distance = Math.min(Math.max(HALF_VISIBLE / (HALF_VIEW * camera.aspect) + 0.5, 6.1), 11);
      if (portrait) { // Down the row from its left end
        const left = row.machines[0].group.position.x;
        return { position: new Vector3(left - 1.1, 1.9, 7.2), look: new Vector3(left + 1, 1.5, 0.2) };
      }
      return { position: new Vector3(0, 1.75, distance), look: new Vector3(0, 1.72, 0) };
    }
    const machine = row.machines[index - 1];
    if (portrait) return poseAt(machine, [-1.4, 1.95, 5.6], [0, 0.92, 0]);
    const aside = Math.min(0.42 * camera.aspect, 0.85); // Leaves room for the text on the left
    return poseAt(machine, [-1.15 - aside * 0.4, 1.7, 3.95], [-aside, 1.36, 0]);
  };
  // Close enough that the machine is just hidden by the page's own, which takes its place
  const playPose = (slug) => {
    const { innerWidth: width, innerHeight: height } = window;
    const perMeter = (Math.min(960, width) * 0.94) / WIDTH;
    const distance = height / (2 * HALF_VIEW * perMeter) + 0.45;
    const top = document.querySelector('.nav').offsetHeight + 34;
    const y = TOP - (height / 2 - top) / perMeter;
    return poseAt(row.machines.find((machine) => machine.slug === slug), [0, y, distance], [0, y, 0]);
  };

  let view = { kind: 'home' };
  let resting = false; // While the visitor reads something in front of the room
  let stop = 0; // Which station the visitor scrolled to; fractions are in between
  const goal = () => {
    if (view.kind === 'game') return playPose(view.slug);
    if (view.kind === 'desk') return { position: new Vector3(-1.2, 2.1, 7.5), look: new Vector3(1.4, 1.9, 0) };
    const [from, to] = [stationPose(Math.floor(stop)), stationPose(Math.ceil(stop))];
    const share = MathUtils.smoothstep(stop % 1, 0, 1);
    return { position: from.position.lerp(to.position, share), look: from.look.lerp(to.look, share) };
  };

  const pose = { position: new Vector3(), look: new Vector3() };
  let flight = null; // { from, start }
  let hovered = null;
  let peeking = false; // Pointing at a machine's tile instead of the machine
  let started = null;
  let roof = 1; // Size of the roof art, which sinks away while playing
  let last = 0;
  let crossing = null; // On the way to another room: { to, side, start }
  let frame = 0;
  let slow = 0;
  let smooth = 0;
  let patience = 240; // Smooth frames before trying more pixels again
  let level = 0; // In QUALITIES
  let mode = 'auto';
  let pan = 0;
  let pointed = false; // Whether there is a mouse to follow
  const inView = new Frustum();
  const pointer = new Vector2();
  const sway = new Vector2();

  const render = (now) => {
    frame = 0;
    if (!row) return; // Nobody said yet what to show
    const time = now / 1000;
    if (time - last < (mode === 'light' ? 1 / 32 : FRAME) - 0.002) {
      wake();
      return;
    }
    const step = Math.min(time - last, 0.1);
    last = time;
    started ??= time;
    const calm = isCalm();

    // Out through the doorway while the lights go down, and into the next room while they come up again
    let walk = 0;
    if (crossing) {
      crossing.start ??= time;
      let t = (time - crossing.start) / CROSSING;
      if (t >= 1 && crossing.to !== null) {
        enterRow(crossing.to);
        crossing.to = null;
        crossing.start = time - CROSSING * 0.999; // Building the machines may have taken a while
        t = 1;
        flight = null;
        stop = crossing.stop;
        pan = 0;
        jump();
      }
      const near = Math.min(Math.abs(1 - t), 1); // 1 in the middle of a room, 0 in between
      if (!calm) walk = crossing.side * (t < 1 ? 1 : -1) * (1 - ease(near)) * 3;
      renderer.toneMappingExposure = EXPOSURE * ease(near);
      if (t >= 2) crossing = null;
    }
    const { machines, doors } = row;

    const to = goal();
    if (flight) {
      flight.start ??= time;
      const t = calm ? 1 : Math.min((time - flight.start) / FLIGHT, 1);
      pose.position.lerpVectors(flight.from.position, to.position, ease(t));
      pose.look.lerpVectors(flight.from.look, to.look, ease(t));
      if (flight.between) pose.position.z += Math.sin(Math.PI * t) * 1.3; // Step back to walk past other machines
      if (t === 1) flight = null;
    } else {
      const share = calm ? 1 : 1 - Math.exp(-step * 7);
      pose.position.lerp(to.position, share);
      pose.look.lerp(to.look, share);
    }
    if (view.kind === 'home' && !calm) sway.lerp(pointer, 1 - Math.exp(-step * 3));
    else sway.multiplyScalar(calm ? 0 : Math.exp(-step * 6));
    camera.position.copy(pose.position);
    // In front of the whole row, the camera walks to the side the visitor points at, or strolls by itself
    let aside = 0;
    if (view.kind === 'home' && stop < 1 && camera.aspect >= 0.85) {
      const target = machines.find(({ path }) => path === hovered)?.group.position.x;
      if (peeking && target !== undefined) aside = MathUtils.clamp(target * 0.7, -row.pan, row.pan);
      else if (pointed) aside = Math.abs(pointer.x) > 0.35 ? Math.sign(pointer.x) * MathUtils.smoothstep(Math.abs(pointer.x), 0.35, 0.95) * row.pan : 0;
      else if (!calm) aside = Math.sin(Math.max(time - started - 3, 0) * 0.16) * row.pan * 0.8;
      aside *= 1 - MathUtils.smoothstep(stop, 0, 1);
    }
    pan = calm ? aside : MathUtils.damp(pan, aside, 2.2, step);
    camera.position.x += pan + walk + sway.x * 0.22;
    camera.position.y -= sway.y * 0.1;
    camera.lookAt(pose.look.x + pan + walk, pose.look.y, pose.look.z);

    const playing = view.kind === 'game';
    const focus = Math.round(stop) - 1;
    const age = time - started;
    row.litAt ??= time;
    const lit = time - row.litAt;
    machines.forEach((machine, i) => {
      const { topper } = machine;
      let on = 1;
      if (playing ? view.slug !== machine.slug : view.kind === 'home' && focus >= 0 && focus !== i) on = 0.5;
      if (hovered === machine.path) on = 1.35;
      // The lights come on one machine after the other, with a flicker
      const since = lit - 0.25 - i * 0.13;
      if (!calm && since < 0.45) on *= since < 0 ? 0 : since < 0.08 ? 1 : since < 0.2 ? 0.25 : 0.9;
      machine.light = calm || since < 0.45 ? on : MathUtils.damp(machine.light, on, 7, step);
      machine.setLight(machine.light);
      if (!calm) {
        topper.rotation.y = Math.sin(time * 0.8 + i * 1.3) * 0.55;
        machine.lightButton(Math.floor(time * 3 + i) % 6);
      }
    });
    for (const { path, plate } of doors) plate.material.color.setScalar(hovered === path ? 1.5 : 1);
    for (const { pair, spill, lamp } of lights) {
      const light = pair.reduce((sum, machine) => sum + machine.light, 0) / Math.max(pair.length, 1);
      spill.intensity = 3 * light;
      lamp.intensity = 38 * light;
    }
    roof = calm ? Number(!playing) : MathUtils.damp(roof, Number(!playing), 9, step);
    for (const { topper } of machines) topper.scale.setScalar(Math.max(roof, 0.001));
    signGlow.material.opacity = 0.3 * Math.min(age / 0.8, 1);

    // Only the screens that can be seen
    camera.updateMatrixWorld();
    inView.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { screen, target } of machines) {
      if (!row.drawn || (!calm && (!playing || flight) && inView.intersectsObject(target))) screen.draw(renderer, calm ? 3 : time);
    }
    row.drawn = true;
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = false; // Nothing that casts a shadow moves far, so one drawing is enough

    // Fewer pixels on devices that can't keep up
    if (mode === 'auto') {
      const late = age > 2.5 && step > 0.028 && step < 0.1; // Not while the page is still loading
      slow = late ? slow + 1 : Math.max(slow - 0.5, 0);
      smooth = late ? 0 : smooth + 1;
      if (slow > 25 && level < QUALITIES.length - 1) {
        level++;
        patience *= 2;
        slow = smooth = 0;
        resize();
      } else if (level > 0 && smooth > patience) { // Something else was keeping the graphics chip busy
        level--;
        smooth = 0;
        resize();
      }
    }

    // Once the page's own machine covers the view, or nothing moves, there is nothing left to draw
    const settled = !flight && !crossing && pose.position.distanceTo(to.position) < 0.002 && (resting || sway.length() < 0.004);
    if (!(settled && (resting || view.kind !== 'home' || calm) && age > 2)) wake();
  };
  const wake = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(render); };

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const wanted = mode === 'sharp' ? Math.max(window.devicePixelRatio, 1.5) : window.devicePixelRatio;
    const most = Math.min(wanted, small ? 1.5 : 2, Math.sqrt((mode === 'sharp' ? 2 : 1) * MAX_PIXELS / (width * height)));
    renderer.setPixelRatio(most * QUALITIES[level]);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    sign.visible = signGlow.visible = camera.aspect >= 0.85; // Upright phones show the name as text
    wake();
  }

  const jump = () => {
    const { position, look } = goal();
    pose.position.copy(position);
    pose.look.copy(look);
  };
  resize();

  const ray = new Raycaster();
  const pick = (x, y) => {
    if (view.kind !== 'home' || !row || crossing) return null;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2), camera);
    return ray.intersectObjects([...row.machines, ...row.doors].map((one) => one.target))[0]?.object.userData.path ?? null;
  };

  const onPointer = (e) => {
    if (e.pointerType !== 'mouse') return;
    pointed = true;
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  };
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer);
  document.addEventListener('visibilitychange', wake);

  return {
    pick,
    rest: (value) => { resting = value; wake(); },
    hover: (path, peek = false) => { hovered = path; peeking = peek; wake(); },
    setQuality: (next) => {
      if (next !== mode) {
        mode = next;
        level = 0;
        resize();
      }
      wake();
    },
    setStop: (value) => {
      if (crossing?.to != null) crossing.stop = value; // For the room behind the door
      else stop = MathUtils.clamp(value, 0, row?.machines.length ?? value);
      wake();
    },
    // Walks to another room. side is 1 for the doorway on the right and -1 for the one on the left.
    enter: (index, side = 1) => {
      if (crossing?.to != null) {
        crossing.to = index;
      } else if (!row || view.kind !== 'home') {
        if (row?.index !== index) enterRow(index);
      } else if (row.index !== index) {
        crossing = { to: index, side, start: null, stop: 0 };
      }
      wake();
    },
    leap: (value) => {
      flight = { from: { position: pose.position.clone(), look: pose.look.clone() }, between: stop >= 1 && value >= 1 };
      stop = value;
      wake();
    },
    setLeaders: (next) => {
      leaders = next;
      rows.forEach(showLeaders);
      wake();
    },
    show: (next, instantly = false) => {
      const between = view.kind === 'game' && next.kind === 'game';
      const index = next.kind === 'game' ? rooms.findIndex(({ games }) => games.some(({ slug }) => slug === next.slug)) : crossing?.to ?? row?.index ?? 0;
      if (row?.index !== index) enterRow(index);
      crossing = null;
      renderer.toneMappingExposure = EXPOSURE;
      view = next;
      hovered = null;
      if (instantly) jump();
      else flight = { from: { position: pose.position.clone(), look: pose.look.clone() }, between };
      wake();
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', wake);
      scene.traverse(({ geometry, material }) => {
        geometry?.dispose();
        for (const one of [material].flat()) { one?.map?.dispose(); one?.dispose(); }
      });
      for (const { machines } of rows.filter(Boolean)) for (const { screen } of machines) screen.dispose();
      scene.environment.dispose();
      renderer.dispose();
    },
  };
};
