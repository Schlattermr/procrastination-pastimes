import { HalfFloatType, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, WebGLRenderTarget } from 'three';
import { cardTexture, glassTexture, scanlineTexture, SCREEN, textTexture } from './textures';

const clamp = (value) => Math.min(Math.max(value, 0), 1);

// What a machine shows while nobody plays it: its cards are dealt, float for a while and leave.
// The graphics chip puts the finished pictures together, so nothing is painted or uploaded per frame.
export const attractScreen = ({ cards }, { glass }) => {
  const { width, height } = SCREEN;
  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, anisotropy: 8 });
  const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, -1, 1);
  const scene = new Scene();

  const add = (map, x = 0, y = 0) => {
    const { width: w, height: h } = map.image;
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true, depthTest: false }));
    mesh.position.set(x, y, 0);
    mesh.renderOrder = scene.children.length;
    scene.add(mesh);
    return mesh;
  };
  add(glassTexture(glass));
  const pictures = cards.map((card) => {
    const mesh = add(cardTexture(card));
    mesh.geometry.translate(0, -8, 0); // The picture has room for a shadow below the card
    return mesh;
  });
  const leader = add(textTexture(''), 0, 158);
  leader.visible = false;
  const play = add(textTexture('PLAY'), 0, -162);
  add(scanlineTexture());

  const draw = (renderer, time) => {
    const loop = time % 7;
    pictures.forEach((picture, i) => {
      const enter = clamp((loop - i * 0.16) / 0.5);
      const leave = clamp((loop - 6 - i * 0.08) / 0.45);
      const there = (1 - (1 - enter) ** 3) * (1 - leave ** 2);
      const place = i - (cards.length - 1) / 2;
      picture.position.set(place * 88 * there, -4 - Math.abs(place) * 10 + (1 - there) * 330 - Math.sin(time * 2.2 + i * 0.8) * 6, 0);
      picture.rotation.z = -(place * 0.15 * there + (1 - there) * 1.4);
    });
    play.visible = time % 1.2 < 0.8;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  };

  const setLeader = (row) => {
    leader.visible = Boolean(row);
    leader.material.map.dispose();
    leader.material.map = textTexture(row ? `1ST ${row.Username.slice(0, 12)} ${row.Wins}` : '');
  };

  const dispose = () => {
    target.dispose();
    for (const { geometry, material } of scene.children) {
      geometry.dispose();
      material.map.dispose();
      material.dispose();
    }
  };
  return { texture: target.texture, draw, setLeader, dispose };
};
