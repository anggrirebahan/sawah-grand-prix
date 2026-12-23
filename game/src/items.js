// items.js — item crates and the four Sawah Grand Prix items: chili turbo boost,
// coconut-shell shield, durian trap and a thrown coconut. Trailing racers draw
// stronger items, so a race is never decided on lap one.
const THREE = window.THREE;

export const ITEMS = {
  chili:   { icon: '🌶️', name: 'CHILI TURBO',   blurb: 'Fiery boost' },
  shield:  { icon: '🥥', name: 'SHELL SHIELD',  blurb: 'Blocks one hit' },
  durian:  { icon: '🍈', name: 'DURIAN TRAP',   blurb: 'Drop behind you' },
  coconut: { icon: '🎯', name: 'COCONUT SHOT',  blurb: 'Fires ahead' },
};

// position is 1..8. The leader mostly gets defence; last place gets firepower.
export function drawItem(position, rng = Math.random) {
  const table = position <= 2
    ? [['shield', 0.45], ['durian', 0.35], ['coconut', 0.2]]
    : position <= 5
      ? [['chili', 0.3], ['coconut', 0.3], ['shield', 0.2], ['durian', 0.2]]
      : [['chili', 0.5], ['coconut', 0.35], ['shield', 0.15]];
  let roll = rng();
  for (const [item, weight] of table) {
    if (roll < weight) return item;
    roll -= weight;
  }
  return 'chili';
}

export function buildItemBox() {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7),
    new THREE.MeshStandardMaterial({ map: crateTexture(), roughness: 0.45, emissive: 0x664d00, emissiveIntensity: 0.35 }));
  g.add(crate);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.65, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffd93b, transparent: true, opacity: 0.16 }));
  g.add(glow);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.09, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x37e0ff }));
  ring.rotation.x = Math.PI / 2.4;
  g.add(ring);
  g.userData = { crate, ring };
  return g;
}

export function buildDurianTrap() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.78, 14, 11),
    new THREE.MeshStandardMaterial({ color: 0x7a9a2e, roughness: 0.9, flatShading: true }));
  body.scale.y = 0.85; body.position.y = 0.66;
  g.add(body);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0x5d7a22, roughness: 0.9 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.5, 6), spikeMat);
    spike.position.set(Math.cos(a) * 0.72, 0.66 + Math.sin(i * 2.7) * 0.34, Math.sin(a) * 0.72);
    spike.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
    g.add(spike);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.55, 7),
    new THREE.MeshStandardMaterial({ color: 0x6d4c2a }));
  stem.position.y = 1.45; stem.rotation.z = 0.3;
  g.add(stem);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildCoconutShot() {
  const g = new THREE.Group();
  const nut = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 11),
    new THREE.MeshStandardMaterial({ color: 0x6d4c2a, roughness: 0.8 }));
  nut.scale.y = 0.9;
  g.add(nut);
  const trail = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.7, 9),
    new THREE.MeshBasicMaterial({ color: 0xffd93b, transparent: true, opacity: 0.75 }));
  trail.rotation.x = Math.PI / 2; trail.position.z = -1.05;
  g.add(trail);
  return g;
}

function crateTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#37e0ff'); grad.addColorStop(1, '#1b7fd4');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.strokeRect(7, 7, 114, 114);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}
