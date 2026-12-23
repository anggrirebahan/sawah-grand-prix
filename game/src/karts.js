// karts.js — the eight racers and their karts: rounded body, driver with helmet,
// spinning wheels, steering wheel, exhausts and a number plate, all in code.
const THREE = window.THREE;

export const RACERS = [
  { name: 'Rian',  color: 0x12b5a5, suit: 0x0e7c86, number: 7 },
  { name: 'Sinta', color: 0xff5d8f, suit: 0xc2185b, number: 3 },
  { name: 'Bimo',  color: 0xff7b2e, suit: 0xd35400, number: 9 },
  { name: 'Dewi',  color: 0x9b5de5, suit: 0x6a1fb0, number: 5 },
  { name: 'Joko',  color: 0x43b95c, suit: 0x1d6b35, number: 2 },
  { name: 'Ayu',   color: 0xffd93b, suit: 0xe08a00, number: 8 },
  { name: 'Rudi',  color: 0xd63a2f, suit: 0x8e1f16, number: 1 },
  { name: 'Tania', color: 0x37b6ff, suit: 0x1565c0, number: 6 },
];

const SKIN = [0xe8b088, 0xd99a68, 0xc68642, 0xf0c8a0];

export function buildKart(racer, index) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: racer.color, roughness: 0.32, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.85 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.25, metalness: 0.8 });

  const floor = mesh(new THREE.BoxGeometry(1.7, 0.22, 3.1), paint, 0, 0.42, 0);
  g.add(floor);
  const nose = mesh(new THREE.BoxGeometry(1.25, 0.42, 1.15), paint, 0, 0.62, 1.35);
  nose.rotation.x = -0.16; g.add(nose);
  const noseTip = mesh(new THREE.SphereGeometry(0.58, 14, 10), paint, 0, 0.55, 1.95);
  noseTip.scale.set(1.05, 0.62, 0.8); g.add(noseTip);
  for (const side of [-1, 1]) { // side pods
    const pod = mesh(new THREE.BoxGeometry(0.5, 0.5, 1.7), paint, side * 0.95, 0.62, -0.25);
    g.add(pod);
    const stripe = mesh(new THREE.BoxGeometry(0.54, 0.16, 1.72),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), side * 0.95, 0.72, -0.25);
    g.add(stripe);
  }
  const seat = mesh(new THREE.BoxGeometry(1.05, 1.15, 0.28), dark, 0, 1.05, -1.02);
  seat.rotation.x = 0.22; g.add(seat);
  const seatBase = mesh(new THREE.BoxGeometry(1.05, 0.24, 0.95), dark, 0, 0.66, -0.62);
  g.add(seatBase);
  const engine = mesh(new THREE.BoxGeometry(1.15, 0.72, 0.8), chrome, 0, 0.85, -1.5);
  g.add(engine);
  for (const side of [-1, 1]) { // exhaust pipes
    const pipe = mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.85, 9), chrome, side * 0.42, 0.95, -2.05);
    pipe.rotation.x = Math.PI / 2 - 0.18; g.add(pipe);
  }
  const spoiler = mesh(new THREE.BoxGeometry(1.9, 0.12, 0.55), paint, 0, 1.62, -1.78);
  spoiler.rotation.x = 0.28; g.add(spoiler);
  for (const side of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.12, 0.62, 0.3), dark, side * 0.7, 1.28, -1.72));
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.72),
    new THREE.MeshStandardMaterial({ map: numberPlate(racer), roughness: 0.5 }));
  plate.position.set(0, 0.78, 2.28); plate.rotation.x = -0.12;
  g.add(plate);
  const rearPlate = plate.clone();
  rearPlate.position.set(0, 1.05, -1.94); rearPlate.rotation.y = Math.PI;
  g.add(rearPlate);

  // Driver: suit torso, helmet with visor, arms reaching the wheel.
  const suit = new THREE.MeshStandardMaterial({ color: racer.suit, roughness: 0.75 });
  const torso = mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.95, 12), suit, 0, 1.28, -0.62);
  torso.rotation.x = 0.14; g.add(torso);
  const belt = mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xffffff }), 0, 1.02, -0.58);
  belt.rotation.x = Math.PI / 2 - 0.14; g.add(belt);
  const head = mesh(new THREE.SphereGeometry(0.42, 16, 13),
    new THREE.MeshStandardMaterial({ color: SKIN[index % SKIN.length], roughness: 0.65 }), 0, 2.02, -0.5);
  g.add(head);
  const helmet = mesh(new THREE.SphereGeometry(0.5, 18, 13, 0, Math.PI * 2, 0, Math.PI * 0.58), paint, 0, 2.08, -0.52);
  g.add(helmet);
  const helmetStripe = mesh(new THREE.BoxGeometry(0.2, 0.1, 0.95),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), 0, 2.52, -0.52);
  g.add(helmetStripe);
  const visor = mesh(new THREE.BoxGeometry(0.72, 0.26, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x14202e, roughness: 0.15, metalness: 0.4 }), 0, 2.06, -0.14);
  visor.rotation.x = 0.1; g.add(visor);
  for (const side of [-1, 1]) {
    const arm = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.95, 8), suit, side * 0.42, 1.42, -0.08);
    arm.rotation.set(1.05, 0, side * 0.5); g.add(arm);
    const glove = mesh(new THREE.SphereGeometry(0.17, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff }), side * 0.34, 1.32, 0.38);
    g.add(glove);
    const leg = mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.0, 8), suit, side * 0.3, 0.78, 0.12);
    leg.rotation.x = Math.PI / 2 - 0.25; g.add(leg);
  }
  const column = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), dark, 0, 1.12, 0.42);
  column.rotation.x = 0.7; g.add(column);
  const wheel = new THREE.Group();
  const rim = mesh(new THREE.TorusGeometry(0.42, 0.07, 9, 22), dark, 0, 0, 0);
  wheel.add(rim);
  wheel.add(mesh(new THREE.BoxGeometry(0.8, 0.09, 0.06), chrome, 0, 0, 0));
  wheel.position.set(0, 1.34, 0.36); wheel.rotation.x = -0.55;
  g.add(wheel);

  // Wheels with coloured hubs; main.js spins and steers them.
  const wheels = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x191d22, roughness: 0.95 });
  for (const [x, z, r] of [[-0.98, 1.28, 0.42], [0.98, 1.28, 0.42], [-1.02, -1.28, 0.52], [1.02, -1.28, 0.52]]) {
    const w = new THREE.Group();
    const tire = mesh(new THREE.CylinderGeometry(r, r, 0.42, 18), tireMat, 0, 0, 0);
    tire.rotation.z = Math.PI / 2; w.add(tire);
    const hub = mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.46, 12), paint, 0, 0, 0);
    hub.rotation.z = Math.PI / 2; w.add(hub);
    w.position.set(x, r, z);
    g.add(w); wheels.push(w);
  }

  // Boost flames and shield bubble, toggled by the race logic.
  const flames = new THREE.Group();
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a2e, transparent: true, opacity: 0.9 });
  const flameCore = new THREE.MeshBasicMaterial({ color: 0xffe873, transparent: true, opacity: 0.95 });
  for (const side of [-1, 1]) {
    const flame = mesh(new THREE.ConeGeometry(0.3, 1.9, 10), flameMat, side * 0.42, 0.95, -3.1);
    flame.rotation.x = -Math.PI / 2; flames.add(flame);
    const core = mesh(new THREE.ConeGeometry(0.16, 1.3, 8), flameCore, side * 0.42, 0.95, -2.85);
    core.rotation.x = -Math.PI / 2; flames.add(core);
  }
  flames.visible = false;
  g.add(flames);
  const shield = mesh(new THREE.SphereGeometry(2.15, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0x7fe7ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
    0, 1.15, 0);
  shield.visible = false;
  g.add(shield);

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, wheels, steeringWheel: wheel, flames, shield, driverHead: head };
}

function mesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function numberPlate(racer) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 128, 96);
  ctx.strokeStyle = '#173d17'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 120, 88);
  ctx.fillStyle = '#173d17';
  ctx.font = '900 62px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(racer.number), 64, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}
