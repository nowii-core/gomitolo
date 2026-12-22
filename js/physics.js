/* Fisica pura (senza grafica): usata dal gioco e dai test */
(function (root) {
  const R = .9, G = 23, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function create(layout) {
    const plats = layout.map((def, i) => ({ def, i, x: def.x, y: def.y, z: def.z, dx: 0, dy: 0, dz: 0, stood: 0, fallen: 0 }));
    const s = {
      plats, t: 0, pos: { x: 0, y: R, z: 3 }, vel: { x: 0, y: 0, z: 0 }, spawn: { x: 0, y: R, z: 3 }, spawnIndex: 0,
      grounded: false, ground: null, coyote: 0, buffer: 0, power: 0, charge: 0, held: false, cling: false, falls: 0, events: []
    };

    function respawn() {
      Object.assign(s.pos, s.spawn);
      s.vel.x = s.vel.y = s.vel.z = 0;
      s.ground = null; s.grounded = false; s.charge = s.buffer = 0; s.cling = false;
      for (const p of plats) { p.stood = p.fallen = 0; }
    }

    // posizioni di piattaforme mobili e fragili
    function world(dt) {
      s.t += dt;
      for (const p of plats) {
        const d = p.def;
        const ox = p.x, oy = p.y, oz = p.z;
        if (d.axis) p[d.axis] = d[d.axis] + Math.sin(s.t * d.speed + d.phase) * d.amp;
        if (d.kind === 'crumble') {
          if (p.stood > 0) p.stood += dt;
          if (p.stood > .75) { p.fallen += dt; p.y = d.y - p.fallen * p.fallen * 14; }
          if (p.fallen > 3.5) { p.stood = p.fallen = 0; p.y = d.y; }
        }
        p.dx = p.x - ox; p.dy = p.y - oy; p.dz = p.z - oz;
      }
    }

    function push(ox, oy, oz, min, power) {
      const d = Math.hypot(ox, oy, oz);
      if (d >= min || !d) return;
      const k = (min - d) / d, h = Math.hypot(ox, oz) || 1;
      s.pos.x += ox * k; s.pos.y += oy * k; s.pos.z += oz * k;
      if (s.vel.x * ox + s.vel.z * oz < 3 * h) {
        s.vel.x = ox / h * power; s.vel.z = oz / h * power;
        s.events.push('hit');
      }
    }

    s.hazard = (p) => {
      const d = p.def;
      if (d.spinner) { const a = s.t * d.spinner; return { x: p.x, z: p.z, y: p.y + .75, ux: Math.cos(a), uz: -Math.sin(a), len: d.w * .6, angle: a }; }
      if (d.pendulum) { const a = Math.sin(s.t * d.pendulum + d.phase) * 1.1; return { x: p.x + Math.sin(a) * 4.2, y: p.y + 5.4 - Math.cos(a) * 4.2, z: p.z, angle: a }; }
      return null;
    };

    s.step = (input, dt) => {
      const { pos, vel } = s;
      world(dt);
      if (s.ground) { pos.x += s.ground.dx; pos.y += s.ground.dy; pos.z += s.ground.dz; }

      // salto: si carica tenendo premuto, parte al rilascio
      if (input.held) s.charge = Math.min(1, s.charge + dt / .6);
      else if (s.held) { s.power = s.charge; s.buffer = .15; s.charge = 0; }
      s.held = input.held;

      const gd = s.ground && s.ground.def;
      const len = Math.max(1, Math.hypot(input.x, input.z));
      const speed = 8 * (s.grounded && input.held ? 1 - s.charge * .2 : 1) + (s.cling && !s.grounded ? s.power * 2.4 : 0);
      const grip = !s.grounded ? 2.4 : gd && gd.ice ? 1.6 : 5.5;
      const k = 1 - Math.exp(-grip * dt);
      vel.x += (input.x / len * speed - vel.x) * k;
      vel.z += (input.z / len * speed - vel.z) * k;
      vel.y -= G * dt;

      s.coyote = s.grounded ? .14 : s.coyote - dt;
      s.buffer -= dt;
      if (s.buffer > 0 && s.coyote > 0) {
        vel.y = 10 + s.power * 5;
        s.cling = s.power > .3;
        s.coyote = s.buffer = 0; s.ground = null;
        s.events.push(s.cling ? 'superjump' : 'jump');
      }
      pos.x += vel.x * dt; pos.y += vel.y * dt; pos.z += vel.z * dt;
      if (gd && gd.belt) { pos.x += gd.belt[0] * dt; pos.z += gd.belt[1] * dt; }

      const was = s.grounded;
      s.grounded = false; s.ground = null;
      for (const p of plats) {
        const d = p.def;
        if (Math.abs(pos.z - p.z) > d.d / 2 + 6) continue;
        const nx = pos.x - clamp(pos.x, p.x - d.w / 2, p.x + d.w / 2);
        const ny = pos.y - clamp(pos.y, p.y - .8, p.y);
        const nz = pos.z - clamp(pos.z, p.z - d.d / 2, p.z + d.d / 2);
        const dist = Math.hypot(nx, ny, nz);
        if (dist < R && dist > 0) {
          const ux = nx / dist, uy = ny / dist, uz = nz / dist;
          pos.x += ux * (R - dist); pos.y += uy * (R - dist); pos.z += uz * (R - dist);
          const into = vel.x * ux + vel.y * uy + vel.z * uz;
          if (into < 0) {
            if (!was && into < -7) s.events.push('land');
            vel.x -= ux * into; vel.y -= uy * into; vel.z -= uz * into;
          }
          if (uy > .6) {
            s.grounded = true; s.ground = p; s.cling = false;
            if (d.kind === 'crumble' && !p.stood) { p.stood = .001; s.events.push('crack'); }
            if (d.kind === 'bounce') { vel.y = 16.5; s.grounded = false; s.ground = null; s.cling = true; s.events.push('bounce'); s.pad = p.i; }
          }
        }
        const h = s.hazard(p);
        if (h) {
          if (d.spinner) {
            const along = clamp((pos.x - h.x) * h.ux + (pos.z - h.z) * h.uz, -h.len / 2, h.len / 2);
            push(pos.x - h.x - h.ux * along, pos.y - h.y, pos.z - h.z - h.uz * along, R + .25, 7);
          } else push(pos.x - h.x, pos.y - h.y, pos.z - h.z, R + .8, 9);
        }
      }

      if (s.grounded && s.ground.def.check && s.spawnIndex < s.ground.i) {
        const d = s.ground.def;
        s.spawnIndex = s.ground.i;
        s.spawn = { x: d.x, y: d.y + R, z: d.z + 1.5 };
        s.events.push('check');
      }
      // allenamento: si riparte dall'ultima isola ferma
      if (input.practice && s.grounded && s.ground.i > 0) {
        const d = s.ground.def;
        if (!d.axis && !d.spinner && !d.pendulum && !d.belt && d.kind !== 'crumble' && d.kind !== 'bounce' && s.spawnIndex < s.ground.i) {
          s.spawnIndex = s.ground.i;
          s.spawn = { x: d.x, y: d.y + R, z: d.z };
        }
      }
      const goal = plats[plats.length - 1];
      if (s.grounded && s.ground === goal && pos.z < goal.z) s.events.push('win');

      let floor = Infinity;
      for (const p of plats) if (Math.abs(p.def.z - pos.z) < 30) floor = Math.min(floor, p.def.y);
      if (pos.y < Math.max(-16, (floor === Infinity ? 0 : floor) - 11)) { s.falls++; s.events.push('fall'); respawn(); }
    };
    return s;
  }

  const api = { create, R };
  if (typeof module !== 'undefined') module.exports = api; else root.Physics = api;
})(typeof window !== 'undefined' ? window : globalThis);
