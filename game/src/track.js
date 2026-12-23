// track.js — the Sawah Grand Prix circuit: a closed spline through golden rice
// terraces at sunset, with road, curbs, start gantry, palms, houses and a volcano.
const THREE = window.THREE;

export const ROAD_HALF = 7; // half the drivable width, in metres

const CONTROL_POINTS = [
  [0, 0, 0], [58, 1, -14], [108, 3, -38], [138, 6, -84], [118, 9, -132],
  [66, 11, -152], [26, 9, -118], [-14, 7, -152], [-62, 5, -142],
  [-92, 3, -92], [-72, 1, -40], [-36, 0, -14],
];

export class Track {
  constructor(scene) {
    const pts = CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.55);
    this.length = this.curve.getLength();
    this.buildRoad(scene);
    this.buildScenery(scene);
  }

  // Position and heading at distance s along the track, offset sideways by lat.
  frameAt(s, lat = 0) {
    const u = ((s % this.length) + this.length) % this.length / this.length;
    const pos = this.curve.getPointAt(u);
    const tan = this.curve.getTangentAt(u);
    tan.y = 0; tan.normalize();
    const side = new THREE.Vector3(-tan.z, 0, tan.x);
    pos.addScaledVector(side, lat);
    return { pos, tan, side, yaw: Math.atan2(tan.x, tan.z) };
  }

  // How sharply the track bends ahead of s (0 = straight, 1 = hairpin).
  bendAhead(s, look = 26) {
    const a = this.frameAt(s).tan;
    const b = this.frameAt(s + look).tan;
    return Math.min(1, a.angleTo(b) / 0.85);
  }

  ribbon(inner, outer, y, material, vScale = 1) {
    const SEG = 420, pos = [], uv = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const s = (i / SEG) * this.length;
      const a = this.frameAt(s, inner), b = this.frameAt(s, outer);
      pos.push(a.pos.x, a.pos.y + y, a.pos.z, b.pos.x, b.pos.y + y, b.pos.z);
      uv.push(0, s / vScale, 1, s / vScale);
      if (i < SEG) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return new THREE.Mesh(geo, material);
  }

  buildRoad(scene) {
    const asphalt = new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.94 });
    scene.add(this.ribbon(-ROAD_HALF, ROAD_HALF, 0.02, asphalt, 9));
    const curb = new THREE.MeshStandardMaterial({ map: curbTexture(), roughness: 0.8 });
    scene.add(this.ribbon(-ROAD_HALF - 1.1, -ROAD_HALF, 0.05, curb, 4));
    scene.add(this.ribbon(ROAD_HALF, ROAD_HALF + 1.1, 0.05, curb, 4));
    const dirt = new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 1 });
    scene.add(this.ribbon(-ROAD_HALF - 3.4, -ROAD_HALF - 1.1, -0.02, dirt));
    scene.add(this.ribbon(ROAD_HALF + 1.1, ROAD_HALF + 3.4, -0.02, dirt));

    // Checkered finish line across the road at s = 0.
    const f = this.frameAt(0);
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_HALF * 2, 3.2),
      new THREE.MeshStandardMaterial({ map: checkerTexture(14, 3), roughness: 0.7 }));
    line.rotation.x = -Math.PI / 2; line.rotation.z = -f.yaw;
    line.position.copy(f.pos).y += 0.07;
    scene.add(line);
    this.buildGantry(scene);
    this.buildBoostPads(scene);
  }

  buildGantry(scene) {
    const f = this.frameAt(0);
    const g = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x2e7d46, roughness: 0.6 });
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 9.5, 10), postMat);
      post.position.set(side * (ROAD_HALF + 1.6), 4.75, 0); g.add(post);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xffd93b, roughness: 0.35 }));
      ball.position.set(side * (ROAD_HALF + 1.6), 9.9, 0); g.add(ball);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry((ROAD_HALF + 1.6) * 2 + 1, 2.5, 0.5),
      new THREE.MeshStandardMaterial({ map: bannerTexture(), roughness: 0.55 }));
    beam.position.y = 8.4; g.add(beam);
    const flags = new THREE.Mesh(new THREE.PlaneGeometry((ROAD_HALF + 1.6) * 2, 1.1),
      new THREE.MeshStandardMaterial({ map: checkerTexture(22, 2), side: THREE.DoubleSide }));
    flags.position.y = 6.6; g.add(flags);
    g.position.copy(f.pos); g.rotation.y = f.yaw;
    scene.add(g);
  }

  // Glowing boost pads on the racing line; main.js reads these fractions.
  buildBoostPads(scene) {
    this.boostPads = [0.30, 0.58, 0.86].map((frac) => frac * this.length);
    const mat = new THREE.MeshBasicMaterial({ map: boostTexture(), transparent: true });
    for (const s of this.boostPads) {
      const f = this.frameAt(s, 0);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 7), mat);
      pad.rotation.x = -Math.PI / 2; pad.rotation.z = -f.yaw;
      pad.position.copy(f.pos).y += 0.09;
      scene.add(pad);
    }
  }

  buildScenery(scene) {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(340, 48),
      new THREE.MeshStandardMaterial({ color: 0x5da244, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(20, -0.35, -75);
    scene.add(ground);
    this.buildTerraces(scene);
    this.buildVolcanoAndSky(scene);

    const rng = mulberry(20261223);
    for (let i = 0; i < 90; i++) { // palms and banana trees beside the road
      const s = rng() * this.length;
      const side = rng() < 0.5 ? -1 : 1;
      const f = this.frameAt(s, side * (13 + rng() * 26));
      scene.add(rng() < 0.72 ? palmTree(rng) : bananaTree(rng)).children;
      const tree = scene.children[scene.children.length - 1];
      tree.position.copy(f.pos); tree.position.y -= 0.3;
      tree.rotation.y = rng() * Math.PI * 2;
    }
    for (let i = 0; i < 14; i++) { // village houses with tiled roofs
      const s = (i / 14 + rng() * 0.03) * this.length;
      const side = i % 2 ? 1 : -1;
      const f = this.frameAt(s, side * (24 + rng() * 18));
      const house = villageHouse(rng);
      house.position.copy(f.pos); house.position.y -= 0.3;
      house.rotation.y = f.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      scene.add(house);
    }
    for (let i = 0; i < 46; i++) { // tire stacks guarding the corners
      const s = (i / 46) * this.length;
      if (this.bendAhead(s) < 0.34) continue;
      const f = this.frameAt(s, (i % 2 ? 1 : -1) * (ROAD_HALF + 2.6));
      const stack = tireStack(i);
      stack.position.copy(f.pos);
      scene.add(stack);
    }
    for (let i = 0; i < 26; i++) { // paper lanterns on bamboo poles
      const s = (i / 26) * this.length;
      const f = this.frameAt(s, (i % 2 ? 1 : -1) * (ROAD_HALF + 4.4));
      const lamp = lantern(i);
      lamp.position.copy(f.pos);
      scene.add(lamp);
    }
    this.buildGrandstand(scene);
  }

  buildTerraces(scene) {
    // Stepped rice terraces: flat green-gold rings climbing the infield hill.
    const greens = [0x7fbf3f, 0x93cc46, 0xa8d94e, 0xc4e05a, 0xe3d95e, 0xf2cf57];
    for (let i = 0; i < greens.length; i++) {
      const r = 88 - i * 12;
      const step = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 4, 2.6, 44),
        new THREE.MeshStandardMaterial({ color: greens[i], roughness: 1 }));
      step.position.set(18, -1.6 + i * 2.35, -78);
      step.scale.z = 0.72;
      scene.add(step);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(r - 5, r - 5, 0.24, 44),
        new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.18, metalness: 0.55 }));
      water.position.set(18, -0.18 + i * 2.35, -78);
      water.scale.z = 0.72;
      scene.add(water);
    }
  }

  buildVolcanoAndSky(scene) {
    const volcano = new THREE.Mesh(new THREE.ConeGeometry(120, 105, 36),
      new THREE.MeshStandardMaterial({ color: 0x5d6e8c, roughness: 1, flatShading: true }));
    volcano.position.set(-215, 40, -330);
    scene.add(volcano);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(34, 30, 36),
      new THREE.MeshStandardMaterial({ color: 0xf4f7ff, roughness: 0.9, flatShading: true }));
    cap.position.set(-215, 78, -330);
    scene.add(cap);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x4c8a4f, roughness: 1, flatShading: true });
    for (const [x, z, r, h] of [[230, -260, 130, 55], [265, 40, 110, 42], [-250, 90, 120, 48]]) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 28), hillMat);
      hill.position.set(x, h / 2 - 4, z);
      scene.add(hill);
    }
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1dd, emissiveIntensity: 0.55, roughness: 1, flatShading: true });
    const rng = mulberry(777);
    for (let i = 0; i < 16; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + Math.floor(rng() * 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(6 + rng() * 7, 10, 8), cloudMat);
        puff.position.set(p * 8 - puffs * 4, rng() * 3, rng() * 5);
        puff.scale.y = 0.55;
        cloud.add(puff);
      }
      cloud.position.set(-260 + rng() * 560, 78 + rng() * 42, -320 + rng() * 420);
      scene.add(cloud);
    }
  }

  buildGrandstand(scene) {
    const f = this.frameAt(this.length - 58, -(ROAD_HALF + 23));
    const g = new THREE.Group();
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xb3541e, roughness: 0.85 });
    for (let row = 0; row < 4; row++) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(34, 1.1, 2.4), benchMat);
      bench.position.set(0, 1 + row * 1.7, -row * 2.3);
      g.add(bench);
    }
    const crowdColors = [0xff5252, 0xffd93b, 0x37b6ff, 0xff8ac2, 0x69f06e, 0xffffff, 0xff7b2e];
    const rng = mulberry(4242);
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 26; i++) {
        if (rng() < 0.22) continue;
        const fan = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.95, 8),
          new THREE.MeshStandardMaterial({ color: crowdColors[(rng() * crowdColors.length) | 0] }));
        body.position.y = 0.48; fan.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0xe8b088 }));
        head.position.y = 1.22; fan.add(head);
        fan.position.set(-16 + i * 1.28 + rng() * 0.4, 1.55 + row * 1.7, -row * 2.3);
        fan.userData.bobPhase = rng() * Math.PI * 2;
        g.add(fan);
        (this.crowd ??= []).push(fan);
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(37, 0.5, 13),
      new THREE.MeshStandardMaterial({ color: 0x2e7d46, roughness: 0.7 }));
    roof.position.set(0, 10.6, -3.4); roof.rotation.x = 0.16;
    g.add(roof);
    for (const x of [-17, 17]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 10.6, 8), benchMat);
      pole.position.set(x, 5.3, -7.5); g.add(pole);
    }
    g.position.copy(f.pos); g.rotation.y = f.yaw + Math.PI;
    scene.add(g);
  }

  animateCrowd(t) {
    if (!this.crowd) return;
    for (const fan of this.crowd) {
      fan.position.y += Math.sin(t * 5 + fan.userData.bobPhase) * 0.012;
    }
  }
}

// ---------- scenery builders ----------
function palmTree(rng) {
  const g = new THREE.Group();
  const h = 6.5 + rng() * 3.5;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, h, 7),
    new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 1 }));
  trunk.position.y = h / 2; trunk.rotation.z = (rng() - 0.5) * 0.24;
  g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f9e4f, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.6, 5), leafMat);
    const a = (i / 7) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 1.7, h + 0.55, Math.sin(a) * 1.7);
    leaf.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
    leaf.scale.z = 0.28;
    g.add(leaf);
  }
  for (let i = 0; i < 3; i++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.34, 9, 8),
      new THREE.MeshStandardMaterial({ color: 0x6d4c2a }));
    nut.position.set((rng() - 0.5) * 0.9, h - 0.25, (rng() - 0.5) * 0.9);
    g.add(nut);
  }
  return g;
}

function bananaTree(rng) {
  const g = new THREE.Group();
  const h = 3.6 + rng() * 1.6;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, h, 7),
    new THREE.MeshStandardMaterial({ color: 0x7fae4c, roughness: 1 }));
  trunk.position.y = h / 2; g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x43b95c, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 3.9), leafMat);
    const a = (i / 6) * Math.PI * 2 + rng() * 0.4;
    leaf.position.set(Math.cos(a) * 1.35, h + 0.8, Math.sin(a) * 1.35);
    leaf.rotation.set(0.9, -a + Math.PI / 2, 0, 'YXZ');
    g.add(leaf);
  }
  return g;
}

function villageHouse(rng) {
  const g = new THREE.Group();
  const walls = [0xfff2d9, 0xffe3c2, 0xf7e8ff, 0xe2f4ff][(rng() * 4) | 0];
  const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 5.2),
    new THREE.MeshStandardMaterial({ color: walls, roughness: 0.9 }));
  body.position.y = 1.8; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.7, 4),
    new THREE.MeshStandardMaterial({ color: 0xa84a32, roughness: 0.95, flatShading: true }));
  roof.position.y = 4.95; roof.rotation.y = Math.PI / 4; roof.scale.z = 0.82;
  g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x6d4c2a }));
  door.position.set(-1.4, 1.1, 2.66); g.add(door);
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xcc8822, emissiveIntensity: 0.55 });
  for (const x of [1.2, 2.3]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.1), winMat);
    win.position.set(x - 0.55, 2.1, 2.66); g.add(win);
  }
  return g;
}

function tireStack(i) {
  const g = new THREE.Group();
  const colors = [0x22262b, 0xd63a2f, 0xf2f2f2];
  for (let k = 0; k < 3; k++) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.3, 9, 18),
      new THREE.MeshStandardMaterial({ color: colors[(i + k) % 3], roughness: 0.95 }));
    tire.rotation.x = Math.PI / 2;
    tire.position.y = 0.32 + k * 0.58;
    g.add(tire);
  }
  return g;
}

function lantern(i) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x9a7b4f }));
  pole.position.y = 2.3; g.add(pole);
  const colors = [0xff5252, 0xffb52e, 0xff8ac2, 0x37b6ff];
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10),
    new THREE.MeshStandardMaterial({
      color: colors[i % 4], emissive: colors[i % 4], emissiveIntensity: 0.5, roughness: 0.6,
    }));
  lamp.scale.y = 0.82; lamp.position.y = 4.55;
  g.add(lamp);
  return g;
}

// ---------- canvas textures ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function asphaltTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3c4148'; ctx.fillRect(0, 0, w, h);
    const rng = mulberry(99);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.16)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(6, 0, 7, h); ctx.fillRect(w - 13, 0, 7, h); // edge lines
    ctx.fillStyle = '#ffd93b';
    ctx.fillRect(w / 2 - 4, 18, 8, 92); // centre dash
  });
}

function curbTexture() {
  return canvasTexture(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d63a2f'; ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = '#f7f7f7'; ctx.fillRect(0, h / 2, w, h / 2);
  });
}

function checkerTexture(cols, rows) {
  const tex = canvasTexture(cols * 16, rows * 16, (ctx) => {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#14181d' : '#ffffff';
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function bannerTexture() {
  const tex = canvasTexture(1024, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#1d6b35'); grad.addColorStop(0.5, '#2e9e4f'); grad.addColorStop(1, '#1d6b35');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffd93b'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffd93b';
    ctx.font = '900 64px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SAWAH GRAND PRIX', w / 2, h / 2 + 3);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function boostTexture() {
  const tex = canvasTexture(128, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? '#ffd93b' : 'rgba(55,182,255,.9)';
      const y = 18 + i * 46;
      ctx.beginPath();
      ctx.moveTo(14, y + 34); ctx.lineTo(w / 2, y); ctx.lineTo(w - 14, y + 34);
      ctx.lineTo(w - 34, y + 34); ctx.lineTo(w / 2, y + 16); ctx.lineTo(34, y + 34);
      ctx.closePath(); ctx.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
