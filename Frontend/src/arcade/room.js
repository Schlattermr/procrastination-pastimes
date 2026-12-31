import {
  AdditiveBlending, BoxGeometry, CatmullRomCurve3, Color, DirectionalLight, Fog, Frustum, Group, HemisphereLight, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Raycaster, Scene, SpotLight,
  Sprite, SpriteMaterial, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isCalm } from '../settings';
import { bake } from './bake';
import { buildCabinet, sharedMaterials, TOP, WIDTH } from './cabinet';
import { floorTexture, glowTexture, signTexture } from './textures';

// Where the machines stand: a shallow horseshoe, so the ones at the ends show their sides
const RIGHT = [[0.76, 0, -0.08], [2.28, 0.06, -0.2], [3.8, 0.3, -0.34], [5.27, 0.8, -0.5]]; // x, z, turn
const SPOTS = [...RIGHT.map(([x, z, turn]) => [-x, z, -turn]).reverse(), ...RIGHT];
const HALF_VISIBLE = 3.15; // Half of what the first view shows of the row, in meters. Pointing left or right shows the rest.
const PAN = 2.9;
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

export const createRoom = async (canvas, games) => {
  await Promise.all([document.fonts.load('80px Bungee'), document.fonts.load('20px "Press Start 2P"')]).catch(() => {});

  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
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
  const wallPaint = new MeshLambertMaterial({ color: '#1b2f66' });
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

  // The machines
  const shared = sharedMaterials();
  const shadows = new Group();
  const shade = new MeshBasicMaterial({ map: glow, color: '#000', transparent: true, opacity: 0.85, depthWrite: false });
  const machines = games.map((game, i) => {
    const colors = colorsOf(game.slug);
    const cabinet = buildCabinet(game, colors, shared);
    const [x, z, turn] = SPOTS[i];
    cabinet.group.position.set(x, 0, z);
    cabinet.group.rotation.y = turn;
    things.add(cabinet.group);
    cabinet.group.updateMatrixWorld();

    addGlow(things, colors.paint, x * 1.05, 1.7, WALL_Z + 0.12, 2.9, 4, 0.36); // Paints the wall in the machine's color
    const shadow = new Mesh(new PlaneGeometry(1.9, 1.8), shade);
    shadow.rotation.set(-Math.PI / 2, 0, turn);
    shadow.position.set(x, 0.006, z);
    shadows.add(shadow);

    const target = new Mesh(new BoxGeometry(WIDTH + 0.1, TOP + 0.55, 1), new MeshBasicMaterial()); // What the pointer hits
    target.position.y = (TOP + 0.55) / 2;
    target.visible = false;
    target.userData.live = true;
    target.userData.path = game.path;
    cabinet.group.add(target);
    return { ...game, ...cabinet, colors, target, light: 0 };
  });

  // Every light makes every pixel more work, so neighbors share theirs
  const lights = [];
  for (let i = 0; i < machines.length; i += 2) {
    const pair = machines.slice(i, i + 2);
    const middle = (point) => pair.reduce((sum, { group }) => sum.add(group.localToWorld(new Vector3(...point))), new Vector3()).divideScalar(pair.length);
    const tint = pair.map(({ colors }) => new Color(colors.paint)).reduce((one, other) => one.lerp(other, 0.5)).lerp(new Color('#fff'), 0.35);
    const spill = new PointLight(tint, 0, 4.2, 1.6); // Light from the screens
    spill.position.copy(middle([0, 1.45, 1.15]));
    scene.add(spill);

    const lamp = new SpotLight('#ffe7c2', 0, 9, 0.5, 0.7, 1.4);
    const { x, z } = middle([0, 0, 0]);
    lamp.position.set(x * 0.86, 4.3, z + 2.8);
    lamp.target.position.set(x, 0.3, z);
    scene.add(lamp.target);
    lamp.castShadow = !small;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.radius = 5;
    lamp.shadow.bias = -0.0006;
    lamp.shadow.normalBias = 0.02;
    scene.add(lamp);
    lights.push({ pair, spill, lamp });
  }

  scene.add(new HemisphereLight('#7f9cf0', '#3a2a4a', 1));
  for (const x of [-7, 7]) { // Shows the sides of the machines
    const fill = new DirectionalLight('#9db4ff', 0.9);
    fill.position.set(x, 3, 4);
    scene.add(fill);
  }

  sign.userData.live = true; // Hidden on upright phones
  bake(things);
  bake(shadows);
  scene.add(shadows);

  // A mirror image under a floor you can almost see through
  const mirror = things.clone();
  mirror.scale.y = -1;
  scene.add(mirror);
  const twinOf = (thing) => {
    const index = [];
    for (let node = thing; node !== things; node = node.parent) index.unshift(node.parent.children.indexOf(node));
    return index.reduce((node, i) => node.children[i], mirror);
  };
  // Too high up to be seen in the floor, or on top of the control panel
  const unseen = [sign, signGlow, ...machines.flatMap(({ topper, lamps }) => [topper, lamps])].map(twinOf);
  for (const twin of unseen) twin.removeFromParent();
  const floorMap = floorTexture();
  floorMap.repeat.set(15, 11);
  const floor = new Mesh(new PlaneGeometry(24, 13.2), new MeshStandardMaterial({ map: floorMap, color: '#a9afc4', roughness: 0.3, transparent: true, opacity: 0.74 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 4.6;
  floor.receiveShadow = true;
  scene.add(floor);

  // Positions are worked out once. Only the roof art turns.
  scene.updateMatrixWorld(true);
  scene.traverse((thing) => { thing.matrixAutoUpdate = false; });
  for (const { topper } of machines) topper.matrixAutoUpdate = true;

  // Camera positions
  const poseAt = (machine, from, to) => ({
    position: machine.group.localToWorld(new Vector3(...from)),
    look: machine.group.localToWorld(new Vector3(...to)),
  });
  const stationPose = (index) => {
    const portrait = camera.aspect < 0.85;
    if (index <= 0) {
      const distance = Math.min(Math.max(HALF_VISIBLE / (HALF_VIEW * camera.aspect) + 0.5, 6.1), 11);
      if (portrait) return { position: new Vector3(-6.4, 1.9, 7.2), look: new Vector3(-4.3, 1.5, 0.2) }; // Down the row from its left end
      return { position: new Vector3(0, 1.75, distance), look: new Vector3(0, 1.72, 0) };
    }
    const machine = machines[index - 1];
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
    return poseAt(machines.find((machine) => machine.slug === slug), [0, y, distance], [0, y, 0]);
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
  let drawn = false; // Whether every machine's screen has a picture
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
    const time = now / 1000;
    if (time - last < (mode === 'light' ? 1 / 32 : FRAME) - 0.002) {
      wake();
      return;
    }
    const step = Math.min(time - last, 0.1);
    last = time;
    started ??= time;
    const calm = isCalm();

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
      if (peeking && target !== undefined) aside = MathUtils.clamp(target * 0.7, -PAN, PAN);
      else if (pointed) aside = Math.abs(pointer.x) > 0.35 ? Math.sign(pointer.x) * MathUtils.smoothstep(Math.abs(pointer.x), 0.35, 0.95) * PAN : 0;
      else if (!calm) aside = Math.sin(Math.max(time - started - 3, 0) * 0.16) * PAN * 0.8;
      aside *= 1 - MathUtils.smoothstep(stop, 0, 1);
    }
    pan = calm ? aside : MathUtils.damp(pan, aside, 2.2, step);
    camera.position.x += pan + sway.x * 0.22;
    camera.position.y -= sway.y * 0.1;
    camera.lookAt(pose.look.x + pan, pose.look.y, pose.look.z);

    const playing = view.kind === 'game';
    const focus = Math.round(stop) - 1;
    const age = time - started;
    machines.forEach((machine, i) => {
      const { topper } = machine;
      let on = 1;
      if (playing ? view.slug !== machine.slug : view.kind === 'home' && focus >= 0 && focus !== i) on = 0.5;
      if (hovered === machine.path) on = 1.35;
      // The lights come on one machine after the other, with a flicker
      const since = age - 0.25 - i * 0.13;
      if (!calm && since < 0.45) on *= since < 0 ? 0 : since < 0.08 ? 1 : since < 0.2 ? 0.25 : 0.9;
      machine.light = calm || since < 0.45 ? on : MathUtils.damp(machine.light, on, 7, step);
      machine.setLight(machine.light);
      if (!calm) {
        topper.rotation.y = Math.sin(time * 0.8 + i * 1.3) * 0.55;
        machine.lightButton(Math.floor(time * 3 + i) % 6);
      }
    });
    for (const { pair, spill, lamp } of lights) {
      const light = pair.reduce((sum, machine) => sum + machine.light, 0) / pair.length;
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
      if (!drawn || (!calm && (!playing || flight) && inView.intersectsObject(target))) screen.draw(renderer, calm ? 3 : time);
    }
    drawn = true;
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
    const settled = !flight && pose.position.distanceTo(to.position) < 0.002 && (resting || sway.length() < 0.004);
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
  jump();

  const ray = new Raycaster();
  const pick = (x, y) => {
    if (view.kind !== 'home') return null;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2), camera);
    return ray.intersectObjects(machines.map((machine) => machine.target))[0]?.object.userData.path ?? null;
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
    setStop: (value) => { stop = MathUtils.clamp(value, 0, machines.length); wake(); },
    leap: (value) => {
      flight = { from: { position: pose.position.clone(), look: pose.look.clone() }, between: stop >= 1 && value >= 1 };
      stop = value;
      wake();
    },
    setLeaders: (rows) => {
      machines.forEach(({ name, screen }) => screen.setLeader(rows.find((row) => row.GameName === name) ?? null));
      drawn = false;
      wake();
    },
    show: (next, instantly = false) => {
      const between = view.kind === 'game' && next.kind === 'game';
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
      for (const { screen } of machines) screen.dispose();
      scene.environment.dispose();
      renderer.dispose();
    },
  };
};
