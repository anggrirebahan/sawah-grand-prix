// hud.js — the race HUD: position, lap, item slot, speed, live standings,
// minimap with every kart as a coloured dot, messages and the drift meter.
import { ITEMS } from './items.js';

export class Hud {
  constructor(track) {
    this.track = track;
    this.el = {};
    for (const id of ['hud', 'position', 'lap', 'race-time', 'item-icon', 'item-name',
      'speed', 'standings', 'message', 'countdown', 'drift-fill']) {
      this.el[id] = document.getElementById(id);
    }
    this.minimap = document.getElementById('minimap');
    this.mapCtx = this.minimap.getContext('2d');
    this.messageTimer = 0;
    this.buildMapPath();
  }

  buildMapPath() {
    const pts = [];
    for (let i = 0; i < 140; i++) {
      const f = this.track.frameAt((i / 140) * this.track.length);
      pts.push([f.pos.x, f.pos.z]);
    }
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const scale = Math.min(162 / (maxX - minX), 162 / (maxZ - minZ));
    this.mapPts = pts.map(([x, z]) => [
      14 + (x - minX) * scale + (162 - (maxX - minX) * scale) / 2,
      14 + (z - minZ) * scale + (162 - (maxZ - minZ) * scale) / 2,
    ]);
    this.mapScale = scale; this.mapMin = [minX, minZ];
    this.mapPad = [(162 - (maxX - minX) * scale) / 2, (162 - (maxZ - minZ) * scale) / 2];
  }

  show() { this.el.hud.classList.remove('hidden'); }

  message(text, seconds = 2.2) {
    this.el.message.textContent = text;
    this.messageTimer = seconds;
  }

  countdown(text, go = false) {
    this.el.countdown.textContent = text;
    this.el.countdown.classList.toggle('go', go);
  }

  update(dt, state) {
    const { player, racers, raceTime, totalLaps } = state;
    this.el.position.innerHTML = `${player.position}<span>/8</span>`;
    this.el.lap.textContent = `LAP ${Math.max(1, Math.min(player.lap, totalLaps))}/${totalLaps}`;
    this.el['race-time'].textContent = formatTime(raceTime);
    this.el.speed.textContent = String(Math.round(Math.abs(player.speed) * 3.6));
    const item = player.item ? ITEMS[player.item] : null;
    this.el['item-icon'].textContent = item ? item.icon : '?';
    this.el['item-name'].textContent = item ? item.name : 'NO ITEM';
    this.el['drift-fill'].style.width = `${Math.round(player.driftCharge * 100)}%`;
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) this.el.message.textContent = '';
    }
    const sorted = [...racers].sort((a, b) => a.position - b.position);
    this.el.standings.innerHTML = sorted.map((r) =>
      `<div class="${r.isPlayer ? 'me' : ''}"><span class="dot" style="background:#${r.colorHex}"></span>${r.position}. ${r.name}</div>`
    ).join('');
    this.drawMinimap(racers);
  }

  drawMinimap(racers) {
    const ctx = this.mapCtx;
    ctx.clearRect(0, 0, 190, 190);
    ctx.beginPath();
    this.mapPts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = '#3c4148'; ctx.lineWidth = 4.5; ctx.stroke();
    for (const r of [...racers].sort((a, b) => a.isPlayer - b.isPlayer)) {
      const [x, y] = this.toMap(r.worldPos);
      ctx.beginPath();
      ctx.arc(x, y, r.isPlayer ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = `#${r.colorHex}`; ctx.fill();
      ctx.strokeStyle = r.isPlayer ? '#ffd93b' : 'rgba(0,0,0,.55)';
      ctx.lineWidth = r.isPlayer ? 3 : 1.6; ctx.stroke();
    }
  }

  toMap(pos) {
    return [
      14 + (pos.x - this.mapMin[0]) * this.mapScale + this.mapPad[0],
      14 + (pos.z - this.mapMin[1]) * this.mapScale + this.mapPad[1],
    ];
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
