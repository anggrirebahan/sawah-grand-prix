// main.js — Sawah Grand Prix race engine: 8 karts on the terrace circuit,
// drift-boost handling, item combat, rubber-band AI, 3 laps, chase camera,
// particles and a photo-finish results screen. Original game, built in code.
import { Track, ROAD_HALF, mulberry } from './track.js';
import { RACERS, buildKart } from './karts.js';
import { ITEMS, drawItem, buildItemBox, buildDurianTrap, buildCoconutShot } from './items.js';
import { SoundEngine } from './audio.js';
import { Hud, formatTime } from './hud.js';

const THREE = window.THREE;
const TOTAL_LAPS = 3;
const TOP_SPEED = 34;        // m/s, about 122 km/h on the HUD
const BOOST_SPEED = 46;
const ACCEL = 17;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // grid | race | item | finish (screenshot poses)

class Race {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: document.getElementById('game-canvas'), antialias: true,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = skyTexture();
    this.scene.fog = new THREE.Fog(0xffc98a, 190, 520);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
    this.buildLights();
    this.track = new Track(this.scene);
    this.hud = new Hud(this.track);
    this.sound = new SoundEngine();
    this.keys = {};
    this.rng = mulberry(20261223);
    this.hazards = [];   // dropped durian traps {s, lat, mesh, owner}
    this.shots = [];     // coconut projectiles {s, lat, speed, mesh, owner}
    this.buildRacers();
    this.buildItemCrates();
    this.particles = new ParticlePool(this.scene);
    this.state = 'menu'; // menu | countdown | racing | finished
    this.raceTime = 0;
    this.countdownT = 0;
    this.cameraPos = new THREE.Vector3(0, 8, 26);
    this.shake = 0;
    this.bindInput();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.placeAll(0);
    this.frameCamera(1, true);
    if (SHOT) this.setupShot(SHOT);
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  buildLights() {
    const sun = new THREE.DirectionalLight(0xffdfae, 2.6);
    sun.position.set(-140, 95, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
    sun.shadow.camera.far = 420;
    this.scene.add(sun);
    this.sun = sun;
    this.scene.add(new THREE.HemisphereLight(0xbfd9ff, 0x5d8a3c, 0.95));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunSprite(), transparent: true, depthWrite: false,
    }));
    glow.scale.set(150, 150, 1);
    glow.position.set(-330, 120, -260);
    this.scene.add(glow);
  }

  buildRacers() {
    this.racers = RACERS.map((spec, i) => {
      const built = buildKart(spec, i);
      this.scene.add(built.group);
      const row = Math.floor(i / 2), col = i % 2;
      return {
        ...spec, ...built, index: i, isPlayer: i === 0,
        colorHex: spec.color.toString(16).padStart(6, '0'),
        gridS: -14 - row * 9, gridLat: col === 0 ? -3.4 : 3.4,
        s: 0, lat: 0, speed: 0, steerVis: 0, driftCharge: 0, drifting: 0,
        item: null, boostT: 0, spinT: 0, shieldT: 0, finished: false,
        finishTime: 0, lap: 1, position: i + 1, worldPos: new THREE.Vector3(),
        skill: 0.9 + this.rng() * 0.13, aiLat: 0, aiItemDelay: 0, wobble: this.rng() * 9,
      };
    });
    this.player = this.racers[0];
    this.resetGrid();
  }

  resetGrid() {
    for (const r of this.racers) {
      r.s = r.gridS; r.lat = r.gridLat; r.speed = 0; r.item = null;
      r.boostT = r.spinT = r.shieldT = 0; r.finished = false; r.lap = 1;
      r.driftCharge = 0; r.drifting = 0;
    }
    for (const h of this.hazards) this.scene.remove(h.mesh);
    for (const s of this.shots) this.scene.remove(s.mesh);
    this.hazards = []; this.shots = [];
    this.raceTime = 0;
    this.updatePositions();
  }

  buildItemCrates() {
    this.crates = [];
    for (const frac of [0.16, 0.42, 0.68, 0.9]) {
      for (const lat of [-4.2, 0, 4.2]) {
        const mesh = buildItemBox();
        const s = frac * this.track.length;
        const f = this.track.frameAt(s, lat);
        mesh.position.copy(f.pos); mesh.position.y += 1.7;
        this.scene.add(mesh);
        this.crates.push({ s, lat, mesh, active: true, respawnT: 0, baseY: mesh.position.y });
      }
    }
  }

  bindInput() {
    addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.code === 'Space' && this.state === 'racing') this.useItem(this.player);
      if (e.code === 'KeyR' && this.state !== 'menu') this.startRace();
      if (e.code === 'Enter' && this.state === 'menu') this.startRace();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    document.getElementById('start-btn').addEventListener('click', () => this.startRace());
    document.getElementById('again-btn').addEventListener('click', () => this.startRace());
  }

  startRace() {
    this.sound.start();
    this.resetGrid();
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('results').classList.add('hidden');
    this.hud.show();
    this.state = 'countdown';
    this.countdownT = 3.6;
    this.countStep = 4;
    this.placeAll(0);
    this.frameCamera(1, true);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time = (this.time ?? 0) + dt;
    if (this.state === 'countdown') this.updateCountdown(dt);
    else if (this.state === 'racing' || this.state === 'finished') this.updateRace(dt);
    this.animateWorld(dt);
    this.placeAll(dt);
    this.frameCamera(dt);
    this.hud.update(dt, {
      player: this.player, racers: this.racers,
      raceTime: this.raceTime, totalLaps: TOTAL_LAPS,
    });
    this.sound.setEngine(
      this.state === 'racing' ? Math.abs(this.player.speed) / TOP_SPEED : 0,
      this.player.boostT > 0);
    this.renderer.render(this.scene, this.camera);
  }

  updateCountdown(dt) {
    this.countdownT -= dt;
    const step = Math.ceil(this.countdownT - 0.6);
    if (step !== this.countStep && step >= 0) {
      this.countStep = step;
      if (step > 0) { this.hud.countdown(String(step)); this.sound.countdown(false); }
      else {
        this.hud.countdown('GO!', true);
        this.sound.countdown(true);
        this.state = 'racing';
        setTimeout(() => this.hud.countdown(''), 900);
        // A held accelerator at GO earns a small launch boost.
        if (this.keys.KeyW || this.keys.ArrowUp) this.player.boostT = 0.9;
      }
    }
    for (const r of this.racers) r.speed = 0;
  }

  updateRace(dt) {
    this.raceTime += dt;
    this.drivePlayer(dt);
    for (const r of this.racers) if (!r.isPlayer) this.driveAI(r, dt);
    this.collideKarts();
    this.updateCrates(dt);
    this.updateHazardsAndShots(dt);
    this.updatePositions();
    for (const r of this.racers) this.checkLapAndFinish(r);
  }

  drivePlayer(dt) {
    const p = this.player;
    const up = this.keys.KeyW || this.keys.ArrowUp;
    const down = this.keys.KeyS || this.keys.ArrowDown;
    const left = this.keys.KeyA || this.keys.ArrowLeft;
    const right = this.keys.KeyD || this.keys.ArrowRight;
    const steer = (left ? 1 : 0) - (right ? 1 : 0);
    this.applyDrive(p, dt, { throttle: up ? 1 : down ? -0.55 : 0, steer, driftKey: !!this.keys.ShiftLeft || !!this.keys.ShiftRight });
  }

  // Shared kart physics: throttle, steering across the road, drift charging.
  applyDrive(r, dt, input) {
    if (r.spinT > 0) {
      r.spinT -= dt;
      r.speed = Math.max(0, r.speed - 26 * dt);
      r.s += r.speed * dt;
      return;
    }
    const offRoad = Math.abs(r.lat) > ROAD_HALF - 0.6;
    let top = r.boostT > 0 ? BOOST_SPEED : TOP_SPEED * (r.isPlayer ? 1 : r.skill);
    if (offRoad && r.boostT <= 0) top *= 0.55;
    if (input.throttle > 0) r.speed += ACCEL * input.throttle * dt * (1 - Math.max(0, r.speed) / (top * 1.25));
    else if (input.throttle < 0) r.speed += 24 * input.throttle * dt;
    else r.speed -= r.speed * 0.55 * dt;
    r.speed = Math.max(-9, Math.min(r.speed, top + (r.boostT > 0 ? 4 : 0)));
    if (r.boostT > 0) {
      r.boostT -= dt;
      r.speed = Math.min(BOOST_SPEED, r.speed + 30 * dt);
      this.particles.boost(r.worldPos, r.yaw ?? 0);
    }

    const speedFactor = Math.min(1, Math.abs(r.speed) / 16);
    const wantDrift = input.driftKey && input.steer !== 0 && r.speed > 17;
    if (wantDrift) {
      r.drifting = input.steer;
      r.driftCharge = Math.min(1, r.driftCharge + dt / 1.15);
      if (r.isPlayer) this.sound.driftCharge(r.driftCharge);
      this.particles.smoke(r.worldPos, r.driftCharge);
    } else {
      if (r.drifting !== 0 && r.driftCharge > 0.45) {
        r.boostT = Math.max(r.boostT, 0.55 + r.driftCharge * 0.9);
        if (r.isPlayer) { this.sound.boost(); this.hud.message('DRIFT BOOST!', 1.1); }
      }
      r.drifting = 0; r.driftCharge = 0;
    }
    const latSpeed = input.steer * (7.5 + speedFactor * 6) * (r.drifting ? 1.35 : 1);
    r.lat += latSpeed * dt * Math.sign(r.speed || 1);
    r.lat = Math.max(-ROAD_HALF - 2.6, Math.min(ROAD_HALF + 2.6, r.lat));
    r.steerVis += ((input.steer * 0.55 + r.drifting * 0.5) - r.steerVis) * Math.min(1, dt * 9);
    r.s += r.speed * dt;
    if (offRoad && Math.abs(r.speed) > 8) this.particles.dust(r.worldPos);
  }

  driveAI(r, dt) {
    const bend = this.track.bendAhead(r.s + 8, 34);
    // Racing line: swing wide before a bend, clip the inside through it.
    const lineLat = Math.sin((r.s / this.track.length) * Math.PI * 6 + r.wobble) * 3.1;
    let targetLat = lineLat;
    for (const h of this.hazards) { // dodge durian traps it can see
      const ds = wrapDelta(h.s - r.s, this.track.length);
      if (ds > 4 && ds < 30 && Math.abs(h.lat - r.lat) < 2.6) {
        targetLat = h.lat + (r.lat >= h.lat ? 4.4 : -4.4);
      }
    }
    targetLat = Math.max(-5.6, Math.min(5.6, targetLat));
    const steer = Math.max(-1, Math.min(1, (targetLat - r.lat) * 0.42));
    // Rubber-banding keeps the pack honest but beatable.
    const gap = r.s - this.player.s;
    const rubber = Math.max(-0.055, Math.min(0.075, -gap / 2600));
    const savedSkill = r.skill;
    r.skill = savedSkill + rubber;
    const cornerSpeed = TOP_SPEED * (1 - bend * 0.42);
    const throttle = r.speed > cornerSpeed + 3 && bend > 0.45 ? 0.15 : 1;
    this.applyDrive(r, dt, {
      throttle, steer,
      driftKey: bend > 0.62 && Math.abs(steer) > 0.55,
    });
    r.skill = savedSkill;
    if (r.item) {
      r.aiItemDelay -= dt;
      if (r.aiItemDelay <= 0) this.useItem(r);
    }
  }

  collideKarts() {
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i], b = this.racers[j];
        const ds = a.s - b.s, dl = a.lat - b.lat;
        if (Math.abs(ds) < 3.1 && Math.abs(dl) < 1.9) {
          const push = (1.9 - Math.abs(dl)) * 0.5 * Math.sign(dl || 1);
          a.lat += push; b.lat -= push;
          const slower = Math.min(a.speed, b.speed);
          if (a.speed > slower + 4) a.speed = slower + 4;
          if (b.speed > slower + 4) b.speed = slower + 4;
          if ((a.isPlayer || b.isPlayer) && Math.abs(ds) < 2.2) this.shake = Math.max(this.shake, 0.14);
        }
      }
    }
  }

  updateCrates(dt) {
    for (const crate of this.crates) {
      if (!crate.active) {
        crate.respawnT -= dt;
        if (crate.respawnT <= 0) { crate.active = true; crate.mesh.visible = true; }
        continue;
      }
      for (const r of this.racers) {
        if (r.item || r.finished) continue;
        const ds = Math.abs(wrapDelta(crate.s - r.s, this.track.length));
        if (ds < 2.6 && Math.abs(crate.lat - r.lat) < 2.2) {
          r.item = drawItem(r.position, this.rng);
          r.aiItemDelay = 1.2 + this.rng() * 3.4;
          crate.active = false; crate.respawnT = 6; crate.mesh.visible = false;
          this.particles.sparkle(crate.mesh.position);
          if (r.isPlayer) {
            this.sound.pickup();
            this.hud.message(`${ITEMS[r.item].icon} ${ITEMS[r.item].name}`, 1.6);
          }
          break;
        }
      }
    }
  }

  useItem(r) {
    if (!r.item || r.spinT > 0 || r.finished) return;
    const item = r.item;
    r.item = null;
    if (item === 'chili') {
      r.boostT = Math.max(r.boostT, 2.3);
      if (r.isPlayer) { this.sound.boost(); this.hud.message('🌶️ CHILI TURBO!', 1.4); }
    } else if (item === 'shield') {
      r.shieldT = 7;
      if (r.isPlayer) { this.sound.shieldUp(); this.hud.message('🥥 SHELL SHIELD UP', 1.4); }
    } else if (item === 'durian') {
      const mesh = buildDurianTrap();
      const s = r.s - 6, lat = r.lat;
      const f = this.track.frameAt(s, lat);
      mesh.position.copy(f.pos);
      this.scene.add(mesh);
      this.hazards.push({ s, lat, mesh, owner: r, age: 0 });
      if (r.isPlayer) this.hud.message('🍈 DURIAN DROPPED', 1.2);
    } else if (item === 'coconut') {
      const mesh = buildCoconutShot();
      this.scene.add(mesh);
      this.shots.push({ s: r.s + 4, lat: r.lat, speed: r.speed + 26, mesh, owner: r, age: 0 });
      if (r.isPlayer) { this.sound.throwShot(); this.hud.message('🎯 COCONUT AWAY!', 1.2); }
    }
  }

  hitRacer(r, byName) {
    if (r.finished || r.spinT > 0) return;
    if (r.shieldT > 0) {
      r.shieldT = 0;
      this.particles.sparkle(r.worldPos.clone().add(new THREE.Vector3(0, 1.4, 0)));
      if (r.isPlayer) { this.sound.blocked(); this.hud.message('🥥 SHIELD BLOCKED IT!', 1.6); }
      return;
    }
    r.spinT = 1.5;
    r.boostT = 0;
    this.particles.burst(r.worldPos);
    if (r.isPlayer) {
      this.sound.hit(); this.shake = 0.55;
      this.hud.message(`💥 ${byName} GOT YOU!`, 1.8);
    }
  }

  updateHazardsAndShots(dt) {
    for (const h of this.hazards) {
      h.age += dt;
      h.mesh.rotation.y += dt * 0.7;
      if (h.age < 0.7) continue;
      for (const r of this.racers) {
        if (r === h.owner && h.age < 3) continue;
        const ds = Math.abs(wrapDelta(h.s - r.s, this.track.length));
        if (ds < 2.3 && Math.abs(h.lat - r.lat) < 1.9) {
          this.hitRacer(r, h.owner.name.toUpperCase());
          h.age = 999; // consumed
          break;
        }
      }
    }
    this.hazards = this.hazards.filter((h) => {
      if (h.age > 45) { this.scene.remove(h.mesh); return false; }
      return true;
    });
    for (const shot of this.shots) {
      shot.age += dt;
      shot.s += shot.speed * dt;
      const f = this.track.frameAt(shot.s, shot.lat);
      shot.mesh.position.copy(f.pos); shot.mesh.position.y += 1.05;
      shot.mesh.rotation.y = f.yaw;
      shot.mesh.rotation.x += dt * 9;
      for (const r of this.racers) {
        if (r === shot.owner) continue;
        const ds = wrapDelta(r.s - shot.s, this.track.length);
        if (Math.abs(ds) < 2.6 && Math.abs(r.lat - shot.lat) < 2.0) {
          this.hitRacer(r, shot.owner.name.toUpperCase());
          shot.age = 999;
          break;
        }
      }
    }
    this.shots = this.shots.filter((s) => {
      if (s.age > 4.5) { this.scene.remove(s.mesh); return false; }
      return true;
    });
  }

  updatePositions() {
    const sorted = [...this.racers].sort((a, b) =>
      (b.finished - a.finished) || (a.finishTime && b.finishTime ? a.finishTime - b.finishTime : b.s - a.s));
    sorted.forEach((r, i) => { r.position = i + 1; });
  }

  checkLapAndFinish(r) {
    const lap = Math.floor(r.s / this.track.length) + 1;
    if (lap !== r.lap && lap >= 2 && lap <= TOTAL_LAPS && r.isPlayer && !r.finished) {
      this.sound.lap();
      this.hud.message(lap === TOTAL_LAPS ? '🏁 FINAL LAP!' : `LAP ${lap}`, 2.0);
    }
    r.lap = lap;
    if (!r.finished && r.s >= TOTAL_LAPS * this.track.length) {
      r.finished = true;
      r.finishTime = this.raceTime;
      if (r.isPlayer) this.finishRace();
    }
  }

  finishRace() {
    this.state = 'finished';
    this.sound.finish();
    this.updatePositions();
    const place = this.player.position;
    const titles = { 1: '🏆 CHAMPION!', 2: '🥈 SO CLOSE!', 3: '🥉 PODIUM!' };
    document.getElementById('results-title').textContent =
      titles[place] ?? `FINISHED ${place}${['st', 'nd', 'rd'][place - 1] ?? 'th'}`;
    const sorted = [...this.racers].sort((a, b) => a.position - b.position);
    document.getElementById('results-list').innerHTML = sorted.map((r) =>
      `<li class="${r.isPlayer ? 'me' : ''}"><span class="dot" style="background:#${r.colorHex}"></span>` +
      `${r.name}${r.isPlayer ? ' (you)' : ''} — ${r.finished ? formatTime(r.finishTime) : 'racing…'}</li>`
    ).join('');
    this.particles.confetti(this.player.worldPos);
    setTimeout(() => document.getElementById('results').classList.remove('hidden'), 1400);
  }

  animateWorld(dt) {
    const t = this.time ?? 0;
    for (const crate of this.crates) {
      if (!crate.mesh.visible) continue;
      crate.mesh.rotation.y += dt * 2.1;
      crate.mesh.position.y = crate.baseY + Math.sin(t * 2.6 + crate.s) * 0.22;
      crate.mesh.userData.ring.rotation.z += dt * 3;
    }
    this.track.animateCrowd(t);
    this.particles.update(dt);
    const p = this.player;
    this.sun.position.set(p.worldPos.x - 140, 95, p.worldPos.z + 60);
    this.sun.target.position.copy(p.worldPos);
    this.sun.target.updateMatrixWorld();
  }

  placeAll(dt) {
    for (const r of this.racers) {
      const f = this.track.frameAt(r.s, r.lat);
      r.worldPos.copy(f.pos);
      r.yaw = f.yaw;
      const spin = r.spinT > 0 ? (1.5 - r.spinT) * Math.PI * 4 : 0;
      r.group.position.copy(f.pos);
      r.group.position.y += 0.04 + Math.abs(Math.sin((this.time ?? 0) * 17 + r.index * 2)) * 0.03 * Math.min(1, Math.abs(r.speed) / 20);
      r.group.rotation.set(0, f.yaw + r.steerVis * 0.42 + spin, -r.steerVis * 0.16);
      const wheelSpin = (r.speed * dt) / 0.46;
      r.wheels.forEach((w, i) => {
        w.rotation.x += wheelSpin;
        if (i < 2) w.rotation.y = r.steerVis * 0.7;
      });
      r.steeringWheel.rotation.z = -r.steerVis * 1.5;
      r.flames.visible = r.boostT > 0;
      if (r.flames.visible) {
        const flicker = 0.85 + Math.random() * 0.45;
        r.flames.scale.set(1, 1, flicker);
      }
      r.shield.visible = r.shieldT > 0;
      if (r.shieldT > 0) r.shieldT -= dt;
      r.driverHead.rotation.y = r.steerVis * 0.5;
    }
  }

  frameCamera(dt, snap = false) {
    if (this.shotCamera) {
      this.camera.position.copy(this.shotCamera.pos);
      this.camera.lookAt(this.shotCamera.look);
      return;
    }
    const p = this.player;
    const f = this.track.frameAt(p.s - 13.5, p.lat * 0.55);
    const desired = f.pos.clone(); desired.y += 6.4;
    if (snap) this.cameraPos.copy(desired);
    else this.cameraPos.lerp(desired, Math.min(1, dt * 4.2));
    this.camera.position.copy(this.cameraPos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.6);
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.7;
    }
    const ahead = this.track.frameAt(p.s + 17, p.lat * 0.8);
    const look = ahead.pos.clone(); look.y += 1.7;
    this.camera.lookAt(look);
    const targetFov = p.boostT > 0 ? 71 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }
  }

  // Deterministic poses for the entry screenshots: real game state, posed.
  setupShot(kind) {
    document.getElementById('menu').classList.add('hidden');
    this.hud.show();
    this.state = 'racing';
    const L = this.track.length;
    const pose = (r, s, lat, speed, extra = {}) => Object.assign(r, { s, lat, speed }, extra);
    if (kind === 'grid') {
      this.state = 'countdown';
      this.hud.countdown('3');
      this.raceTime = 0;
      const back = this.track.frameAt(-52, 7.5);
      const pos = back.pos.clone(); pos.y += 15;
      const ahead = this.track.frameAt(-4, 0);
      const look = ahead.pos.clone(); look.y += 1.2;
      this.shotCamera = { pos, look };
    } else if (kind === 'race') {
      this.raceTime = 74.6;
      pose(this.player, L * 1.32, -2.2, 31, { item: 'chili', driftCharge: 0.72, drifting: 1, steerVis: 0.8 });
      const spots = [[26, 2.6], [15, -4.4], [6, 4.6], [-9, -1.4], [-19, 3.2], [-30, -4.8], [-42, 0.8]];
      this.racers.slice(1).forEach((r, i) => pose(r, L * 1.32 + spots[i][0], spots[i][1], 29));
      this.hud.message('🌶️ CHILI TURBO READY', 99);
    } else if (kind === 'item') {
      this.raceTime = 128.3;
      const s = L * 2.42;
      pose(this.player, s, 0.4, 33, { item: 'coconut', boostT: 1.6 });
      const spots = [[12, -3.8], [4, 4.4], [-7, -4.6], [-16, 2.2], [-27, -2.4], [-38, 4.8], [-50, -0.6]];
      this.racers.slice(1).forEach((r, i) => pose(r, s + spots[i][0], spots[i][1], 30,
        i === 2 ? { shieldT: 5 } : {}));
      const trap = buildDurianTrap();
      const tf = this.track.frameAt(s + 20, -1.2);
      trap.position.copy(tf.pos); this.scene.add(trap);
      this.hazards.push({ s: s + 20, lat: -1.2, mesh: trap, owner: this.racers[1], age: 2 });
      const shotMesh = buildCoconutShot();
      const sf = this.track.frameAt(s + 9, 0.4);
      shotMesh.position.copy(sf.pos); shotMesh.position.y += 1.05;
      shotMesh.rotation.y = sf.yaw;
      this.scene.add(shotMesh);
      this.shots.push({ s: s + 9, lat: 0.4, speed: 0, mesh: shotMesh, owner: this.player, age: 0 });
      this.hud.message('🎯 COCONUT AWAY!', 99);
    } else if (kind === 'finish') {
      this.raceTime = 196.8;
      pose(this.player, L * 3 - 16, 0, 35, { boostT: 1.2 });
      const spots = [[-11, 3.6], [-22, -3.9], [-34, 1.8], [-47, -4.6], [-60, 4.4], [-74, -1.6], [-88, 2.6]];
      this.racers.slice(1).forEach((r, i) => pose(r, L * 3 - 16 + spots[i][0], spots[i][1], 30));
      this.hud.message('🏁 FINAL LAP — GO FOR THE WIN!', 99);
    }
    this.updatePositions();
    for (const r of this.racers) r.lap = Math.floor(r.s / L) + 1;
    this.placeAll(0);
    this.frameCamera(1, true);
    this.shotMode = true;
  }
}

// Small pooled particle system: drift smoke, boost sparks, dust, confetti.
class ParticlePool {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.geo = new THREE.SphereGeometry(0.32, 7, 6);
  }
  spawn(pos, color, vel, life, size = 1, gravity = 0) {
    if (this.items.length > 420) return;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(this.geo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(size);
    this.scene.add(mesh);
    this.items.push({ mesh, vel, life, maxLife: life, gravity });
  }
  smoke(pos, charge) {
    const color = charge > 0.85 ? 0xffb52e : charge > 0.45 ? 0x37b6ff : 0xf2f2f2;
    this.spawn(pos.clone().add(new THREE.Vector3(0, 0.35, 0)), color,
      new THREE.Vector3((Math.random() - 0.5) * 2, 1.6 + Math.random(), (Math.random() - 0.5) * 2),
      0.55, 0.8 + charge);
  }
  boost(pos, yaw) {
    const back = new THREE.Vector3(-Math.sin(yaw), 0.25, -Math.cos(yaw)).multiplyScalar(9);
    this.spawn(pos.clone().add(new THREE.Vector3(0, 0.8, 0)),
      Math.random() < 0.5 ? 0xff8a2e : 0xffd93b, back, 0.34, 0.75);
  }
  dust(pos) {
    this.spawn(pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xc9a86a,
      new THREE.Vector3((Math.random() - 0.5) * 3, 2.2, (Math.random() - 0.5) * 3), 0.6, 1.1);
  }
  sparkle(pos) {
    for (let i = 0; i < 14; i++) {
      this.spawn(pos.clone(), i % 2 ? 0xffd93b : 0x37e0ff,
        new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 6, (Math.random() - 0.5) * 7),
        0.7, 0.55, -6);
    }
  }
  burst(pos) {
    for (let i = 0; i < 22; i++) {
      this.spawn(pos.clone().add(new THREE.Vector3(0, 1, 0)),
        [0xff5252, 0xffd93b, 0xffffff][i % 3],
        new THREE.Vector3((Math.random() - 0.5) * 11, Math.random() * 8, (Math.random() - 0.5) * 11),
        0.8, 0.7, -9);
    }
  }
  confetti(pos) {
    const colors = [0xff5252, 0xffd93b, 0x37b6ff, 0x69f06e, 0xff8ac2];
    for (let i = 0; i < 130; i++) {
      this.spawn(pos.clone().add(new THREE.Vector3(0, 4, 0)), colors[i % colors.length],
        new THREE.Vector3((Math.random() - 0.5) * 15, 6 + Math.random() * 9, (Math.random() - 0.5) * 15),
        2.4, 0.5, -7);
    }
  }
  update(dt) {
    this.items = this.items.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) { this.scene.remove(p.mesh); p.mesh.material.dispose(); return false; }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = 0.85 * (p.life / p.maxLife);
      return true;
    });
  }
}

function wrapDelta(d, length) {
  return ((d + length / 2) % length + length) % length - length / 2;
}

function skyTexture() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#3d7ac8');
  grad.addColorStop(0.42, '#7fb2e0');
  grad.addColorStop(0.68, '#ffc98a');
  grad.addColorStop(0.85, '#ff9e64');
  grad.addColorStop(1, '#ff8a5c');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sunSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,246,200,1)');
  grad.addColorStop(0.25, 'rgba(255,214,120,.85)');
  grad.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

const race = new Race();
window.__sawahGP = race; // lets the maker play-test and pose screenshots
