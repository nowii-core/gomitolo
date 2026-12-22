/* Scenografia di un livello */
(function () {
  const T = THREE;
  const std = (o) => {
    const m = new T.MeshStandardMaterial(Object.assign({ roughness: .85, envMapIntensity: .4 }, o));
    for (const k of ['color', 'emissive']) if (typeof o[k] === 'number') m[k].convertSRGBToLinear();
    return m;
  };

  // parallelepipedo con spigoli smussati e texture in scala con le dimensioni
  function rbox(w, h, d, r = .14) {
    const seg = (v) => Math.max(3, Math.min(6, Math.ceil(v)));
    const g = new T.BoxGeometry(w, h, d, seg(w), 3, seg(d)), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    const half = [w / 2, h / 2, d / 2], v = [0, 0, 0], q = [0, 0, 0], N = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      const face = Math.abs(n.getX(i)) > .5 ? 0 : Math.abs(n.getY(i)) > .5 ? 1 : 2;
      v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
      // avvicina il primo anello di vertici al bordo, per uno smusso netto
      for (let a = 0; a < 3; a++) {
        const cells = [seg(w), 3, seg(d)][a], step = half[a] * 2 / cells;
        if (Math.abs(Math.abs(v[a]) - (half[a] - step)) < 1e-4) v[a] = Math.sign(v[a]) * (half[a] - r);
        q[a] = Math.max(-half[a] + r, Math.min(half[a] - r, v[a]));
      }
      N.set(v[0] - q[0], v[1] - q[1], v[2] - q[2]).normalize();
      p.setXYZ(i, q[0] + N.x * r, q[1] + N.y * r, q[2] + N.z * r);
      n.setXYZ(i, N.x, N.y, N.z);
      uv.setXY(i, (face === 0 ? v[2] : v[0]) / 4, (face === 1 ? v[2] : v[1]) / 4);
    }
    return g;
  }

  function build(level, renderer, sim, quality) {
    const theme = Levels.THEMES[Math.floor(level / 10)];
    let s = 99 + level * 31;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const range = (a, b) => a + rnd() * (b - a);
    const scene = new T.Scene(), time = { value: 0 }, owned = [];
    const keep = (x) => (owned.push(x), x);
    const cache = {}, once = (k, f) => cache[k] || (cache[k] = keep(f()));
    const density = quality === 'alta' ? 1 : quality === 'media' ? .6 : .3;

    scene.fog = new T.Fog(theme.sky[1], 40, 150);
    scene.fog.color.set(theme.sky[1]);
    const dome = Env.sky(theme, time);
    const envScene = new T.Scene(); envScene.add(Env.sky(theme, time));
    const pm = new T.PMREMGenerator(renderer), rt = keep(pm.fromScene(envScene, 0, 1, 500));
    pm.dispose();
    envScene.children[0].geometry.dispose(); envScene.children[0].material.dispose();
    scene.environment = rt.texture;
    scene.add(dome);
    const hemi = new T.HemisphereLight(theme.sky[1], 0x4a3a34, theme.night ? .5 : .55);
    hemi.color.set(theme.sky[0]).lerp(new T.Color(0xffffff), .45);
    scene.add(hemi);
    const sun = new T.DirectionalLight(theme.sun, theme.light);
    sun.color.convertSRGBToLinear();
    sun.castShadow = quality !== 'bassa';
    sun.shadow.mapSize.setScalar(quality === 'alta' ? 2048 : 1024);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 70 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; sun.shadow.radius = 3;
    scene.add(sun, sun.target);

    const textured = (name, extra) => once('m' + name + JSON.stringify(extra || 0), () => {
      const t = Tex.get(name);
      const o = Object.assign({ map: t.map, normalMap: t.normalMap }, extra);
      if (name === 'basalt') Object.assign(o, { emissive: 0xff8855, emissiveMap: t.map, emissiveIntensity: .35 });
      return std(o);
    });
    const flat = (color, extra) => once('c' + color + JSON.stringify(extra || 0), () => std(Object.assign({ color }, extra)));
    const gm = (k, f) => once('g' + k, f);
    const M = {
      wood: () => textured('wood', { roughness: .7 }), rock: () => textured('rock', { color: theme.id === 'lava' ? 0x7a5a50 : 0xffffff }),
      rope: () => flat(0x6b4a2c), iron: () => flat(0x3b3d44, { metalness: .85, roughness: .4 }), bark: () => textured('wood', { color: 0x8a6a50, roughness: 1 }),
      white: () => flat(0xf4f8ff, { roughness: .6 }), red: () => flat(0xc23b2a, { roughness: .5 }), gold: () => flat(0xffae00, { metalness: .8, roughness: .26, emissive: 0x6a3c00, envMapIntensity: 1 }),
      glow: () => flat(0xffb648, { emissive: 0xff8c1a, emissiveIntensity: 1.2 }),
      crystal: () => flat(theme.id === 'lava' ? 0xff7a3a : 0xa98cff, { emissive: theme.id === 'lava' ? 0x9c2a08 : 0x4a2ca8, roughness: .12, metalness: .2 })
    };
    function mesh(geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) {
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = shadow; m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    const cyl = (a, b, h, n = 10) => gm(`cy${a},${b},${h},${n}`, () => new T.CylinderGeometry(a, b, h, n));
    const ball = (r) => gm('s' + r, () => new T.SphereGeometry(r, 16, 12));

    // sassi e roccia: poche forme riusate con scale diverse
    const boulder = (v) => gm('b' + v, () => {
      const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, q = new T.Vector3();
      for (let i = 0; i < p.count; i++) {
        q.fromBufferAttribute(p, i);
        q.multiplyScalar(1 + .2 * Math.sin(q.x * 3 + v) * Math.sin(q.y * 4 + v * 2) * Math.cos(q.z * 3) + .09 * Math.sin(q.x * 9 + q.z * 8 + v) * Math.sin(q.y * 10));
        p.setXYZ(i, q.x, q.y, q.z);
      }
      g.computeVertexNormals();
      return g;
    });
    function rock(parent, x, y, z, sx, sy, sz, shadow) {
      const m = mesh(boulder(Math.floor(rnd() * 5)), M.rock(), parent, x, y, z, shadow);
      m.scale.set(sx, sy, sz); m.rotation.y = rnd() * 6;
      return m;
    }
    // ritagli trasparenti (foglie, erba) istanziati
    const cardMat = (key, map, sway) => once('card' + key, () => {
      const m = std({ map, alphaTest: .45, side: T.DoubleSide, roughness: .9, envMapIntensity: .25 });
      m.emissive.setRGB(1, 1, 1); m.emissiveMap = map; m.emissiveIntensity = theme.night ? .04 : .12;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.time = time;
        sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*1.3;transformed.x+=sin(time*1.8+ph)*${sway.toFixed(3)}*(uv.y);`);
      };
      m.customProgramCacheKey = () => 'sway' + sway;
      return m;
    });
    const dummy = new T.Object3D();
    function instances(parent, geo, mat, count, place, shadow = false) {
      const im = new T.InstancedMesh(geo, mat, count), c = new T.Color();
      for (let i = 0; i < count; i++) {
        dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        place(dummy, i);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        const k = .78 + rnd() * .4;
        im.setColorAt(i, c.setRGB(k, k, k));
      }
      im.castShadow = shadow; im.receiveShadow = true;
      im.frustumCulled = false;
      parent.add(im);
      keep({ dispose: () => im.dispose && im.dispose() });
      return im;
    }
    const plane = () => gm('plane', () => new T.PlaneGeometry(1, 1));
    const tuft = () => gm('tuft', () => new T.PlaneGeometry(1, 1).translate(0, .5, 0));

    function tree(g, x, z, k) {
      const kind = theme.tree;
      if (kind === 'palm') {
        let px = x, py = 0;
        const lean = Math.sign(x || 1) * .05;
        for (let i = 0; i < 11; i++) {
          mesh(cyl(.15, .2, .52), M.bark(), g, px, py + .24, z).rotation.z = -lean * i * .8;
          py += .46; px += lean * i * .35;
        }
        const geo = gm('frond', () => {
          const f = new T.PlaneGeometry(1, 1, 8, 1).translate(.5, 0, 0).rotateX(-Math.PI / 2), p = f.attributes.position;
          for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setY(i, u * .55 - u * u * .95); }
          f.computeVertexNormals();
          return f;
        });
        instances(g, geo, cardMat('frond', Tex.frond(), 0), 9, (o, i) => {
          o.position.set(px, py + .1, z); o.rotation.y = i / 9 * 6.28 + rnd() * .3;
          o.scale.set(2.1 * k, 1.4, 1 * k);
        }, true);
        return;
      }
      const pine = kind === 'pine';
      const h = (pine ? 3.4 : 1.9) * k;
      mesh(cyl(.1, .24, 1, 9), M.bark(), g, x, h / 2, z).scale.set(k, h, k);
      const count = Math.round((pine ? 80 : 60) * Math.max(.5, density));
      instances(g, plane(), cardMat('leaf' + kind, Tex.foliage(kind), .03), count, (o, i) => {
        if (pine) {
          const u = i / count, r = (1.25 - u * 1.1) * k, a = i * 2.4;
          o.position.set(x + Math.cos(a) * r * .6, (.9 + u * 2.9) * k, z + Math.sin(a) * r * .6);
          o.rotation.set(-1.1 + rnd() * .4, a, 0, 'YXZ');
          o.rotation.y = Math.PI / 2 - a;
          o.scale.setScalar((1.5 - u) * k);
        } else {
          const a = rnd() * 6.28, v = rnd() * 2 - 1, r = Math.cbrt(rnd()) * 1.15 * k, q = Math.sqrt(1 - v * v);
          o.position.set(x + Math.cos(a) * q * r * 1.15, h + .35 + v * r * .8, z + Math.sin(a) * q * r);
          o.rotation.set(rnd() * 1.6 - .8, rnd() * 6.28, rnd() * 6.28);
          o.scale.setScalar((.8 + rnd() * .5) * k);
        }
      }, true);
      if (theme.id === 'neve') for (let i = 0; i < 3; i++) mesh(ball(.3), M.white(), g, x, (2 + i * .75) * k, z).scale.set((1.9 - i * .5) * k, .35, (1.9 - i * .5) * k);
    }

    function lantern(g, x, z) {
      mesh(cyl(.07, .09, 2.4), M.wood(), g, x, 1.2, z);
      mesh(cyl(.26, .26, .5, 8), M.glow(), g, x, 2.6, z, false);
      mesh(cyl(.02, .42, .25, 8), M.red(), g, x, 2.96, z);
      const halo = new T.Sprite(once('halo', () => new T.SpriteMaterial({ map: Tex.puff(), color: 0xff9a30, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending })));
      halo.position.set(x, 2.6, z); halo.scale.setScalar(2.6); g.add(halo);
    }

    function fence(g, d) {
      for (const sx of [-1, 1]) {
        const n = Math.max(2, Math.round(d.d / 2.6)), x = sx * (d.w / 2 - .18), dz = (d.d - .5) / n;
        const curve = gm('rope' + dz.toFixed(1), () => new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(0, -.45, dz / 2), new T.Vector3(0, 0, dz)), 8, .045, 5));
        for (let i = 0; i <= n; i++) {
          const z = -d.d / 2 + .25 + i * dz;
          mesh(cyl(.11, .15, 1.15), M.wood(), g, x, .5, z);
          mesh(cyl(.16, .14, .14), M.iron(), g, x, 1.1, z, false);
          if (i < n) mesh(curve, M.rope(), g, x, .98, z, false);
        }
      }
    }

    function props(g, d) {
      const hx = d.w / 2 - .8, hz = d.d / 2 - .9, side = rnd() < .5 ? -1 : 1;
      if (theme.side === 'wood') {
        fence(g, d);
        if (d.w > 6.5) {
          for (const [bx, bz] of [[side * (hx - .1), range(-hz, hz)], [-side * (hx - .1), range(-hz, hz)]]) {
            if (rnd() < .5) {
              const b = mesh(gm('barrel', () => new T.LatheGeometry([[0, -.6], [.42, -.6], [.52, -.25], [.54, 0], [.52, .25], [.42, .6], [0, .6]].map((p) => new T.Vector2(...p)), 16)), M.wood(), g, bx, .6, bz);
              for (const y of [-.34, .34]) mesh(gm('hoop', () => new T.TorusGeometry(.5, .04, 6, 22).rotateX(Math.PI / 2)), M.iron(), b, 0, y, 0, false);
            } else mesh(gm('crate', () => rbox(.95, .95, .95, .06)), M.wood(), g, bx, .48, bz).rotation.y = rnd() * 2;
          }
        }
        if (theme.lanterns) { lantern(g, hx + .3, -hz); lantern(g, -hx - .3, hz); }
        return;
      }
      if (d.w < 6.5) return;
      for (let i = 0; i < 4; i++) {
        const r = range(.18, .55);
        rock(g, (rnd() < .5 ? -1 : 1) * range(hx * .75, hx + .4), r * .35, range(-hz, hz), r, r * .75, r);
      }
      if (theme.tree) {
        tree(g, side * (hx + .1), range(-hz, hz * .3), range(.85, 1.15));
        if (rnd() < .7) tree(g, -side * (hx + .2), range(-hz * .2, hz), range(.6, .9));
      }
      if (theme.id === 'lava' || theme.id === 'cielo') {
        for (let i = 0; i < 5; i++) {
          const c = mesh(gm('shard', () => new T.CylinderGeometry(0, .28, 1.8, 6).translate(0, .9, 0)), M.crystal(), g, -side * hx + range(-.5, .5), 0, range(-1, 1));
          c.rotation.set(range(-.35, .35), rnd() * 6, range(-.35, .35)); c.scale.setScalar(range(.5, 1.2));
        }
      }
      if (theme.id === 'cielo') for (const z of [-hz, hz]) {
        mesh(cyl(.3, .36, 3, 14), textured('marble'), g, side * hx, 1.5, z);
        mesh(gm('cap', () => rbox(.95, .3, .95, .08)), textured('marble'), g, side * hx, 3.1, z);
        mesh(ball(.24), M.glow(), g, side * hx, 3.55, z, false);
      }
      if (theme.id === 'neve' && rnd() < .5) {
        const x = -side * (hx - .4), z = range(-hz, hz);
        for (const [r, y] of [[.55, .5], [.38, 1.25], [.27, 1.8]]) mesh(ball(r), M.white(), g, x, y, z);
        mesh(cyl(0, .07, .4, 8), M.red(), g, x, 1.82, z + .4).rotation.x = Math.PI / 2;
      }
      if (theme.id === 'mare' && rnd() < .6) {
        const x = -side * (hx - .4), z = range(-hz, hz);
        mesh(cyl(.05, .05, 2.2), M.white(), g, x, 1.1, z);
        mesh(gm('umbrella', () => new T.ConeGeometry(1.3, .55, 14, 1, true)), M.red(), g, x, 2.3, z);
      }
    }

    function meadow(g, d) {
      const green = theme.id === 'prato' || theme.id === 'autunno' || theme.id === 'sakura';
      if (!green) return;
      const n = Math.round(d.w * d.d * 1.5 * density);
      instances(g, tuft(), cardMat('blades', Tex.blades(), .14), n, (o) => {
        // erba più fitta ai bordi, il centro resta libero
        let x = (rnd() - .5) * (d.w - .3);
        if (Math.abs(x) < d.w * .25 && rnd() < .6) x = (rnd() < .5 ? -1 : 1) * range(d.w * .25, d.w / 2 - .15);
        o.position.set(x, 0, (rnd() - .5) * (d.d - .3));
        o.rotation.y = rnd() * 3.14;
        o.scale.set(range(.35, .7), range(.2, .55), 1);
      });
      const petals = [0xffffff, 0xffd34d, 0xff7a9c, 0xb48cff];
      instances(g, gm('flower', () => new T.IcosahedronGeometry(.07, 0)), flat(petals[level % 4], { emissive: 0x222222 }), Math.round(18 * density) + 2, (o) => {
        o.position.set((rnd() - .5) * (d.w - .5), .14, (rnd() - .5) * (d.d - .5));
      });
    }

    function woodDeck(g, d, color) {
      const n = Math.max(3, Math.round(d.w / .95)), pw = d.w / n;
      const geo = gm(`plank${pw.toFixed(2)},${d.d.toFixed(1)}`, () => rbox(pw - .05, .26, d.d, .055));
      instances(g, geo, M.wood(), n, (o, i) => {
        o.position.set(-d.w / 2 + pw * (i + .5), -.13 - rnd() * .015, 0);
      }, true);
      const trim = flat(color, { roughness: .55 });
      for (const sz of [-1, 1]) mesh(gm('tz' + d.w.toFixed(1), () => rbox(d.w + .12, .34, .2, .06)), trim, g, 0, -.4, sz * (d.d / 2 - .06));
      for (const sx of [-1, 1]) {
        mesh(gm('tx' + d.d.toFixed(1), () => rbox(.2, .34, d.d, .06)), trim, g, sx * (d.w / 2 - .06), -.4, 0);
        for (const sz of [-1, 1]) mesh(cyl(.2, .13, 2.6), M.wood(), g, sx * (d.w / 2 - .45), -1.75, sz * (d.d / 2 - .45));
      }
      for (const sz of [-1, 1]) mesh(cyl(.09, .09, 1), M.wood(), g, 0, -1.6, sz * (d.d / 2 - .45)).scale.set(1, d.w - .9, 1);
      for (const c of g.children) if (c.geometry && c.geometry.type === 'CylinderGeometry' && c.position.y === -1.6) c.rotation.z = Math.PI / 2;
    }

    function island(g, d) {
      const top = textured(theme.top, theme.tint ? { color: theme.tint } : theme.top === 'marble' ? { roughness: .3, envMapIntensity: .8 } : undefined);
      mesh(rbox(d.w, .8, d.d, .24), top, g, 0, -.4, 0);
      const depth = Math.min(d.w, d.d) * .42;
      mesh(rbox(d.w - .35, .5, d.d - .35, .12), M.rock(), g, 0, -.95, 0);
      rock(g, 0, -1 - depth * .95, 0, d.w * .36, depth * .72, d.d * .36, false);
      for (let i = 0; i < 7; i++) {
        const k = range(.5, 1.1);
        const tall = k * range(1.2, 2.2);
        rock(g, range(-d.w * .25, d.w * .25), -1 - tall * 1.3 - range(0, depth * .5), range(-d.d * .25, d.d * .25), k, tall, k, false);
      }
      for (let i = 0; i < 16; i++) {
        const along = rnd() < .5, sx = rnd() < .5 ? -1 : 1, k = range(.22, .48);
        rock(g, along ? range(-d.w / 2, d.w / 2) : sx * (d.w / 2 - .15), -.95, along ? sx * (d.d / 2 - .15) : range(-d.d / 2, d.d / 2), k, k, k, false);
      }
      // frangia di vegetazione che pende dal bordo
      if (theme.top === 'grass') instances(g, tuft(), cardMat('blades', Tex.blades(), .14), Math.round((d.w + d.d) * 2 * density), (o) => {
        const along = rnd() < .5, sx = rnd() < .5 ? -1 : 1;
        o.position.set(along ? range(-d.w / 2, d.w / 2) : sx * (d.w / 2 + .02), -.05, along ? sx * (d.d / 2 + .02) : range(-d.d / 2, d.d / 2));
        o.rotation.set(Math.PI, along ? 0 : Math.PI / 2, 0);
        o.scale.set(range(.5, .8), range(.3, .7), 1);
      });
    }

    const groups = [], hazards = [], coins = [];
    const TRIM = [0x2d5f9a, 0xb5402f, 0xd9a12c, 0x2f8a62];
    sim.plats.forEach((p, i) => {
      const d = p.def, g = new T.Group();
      g.position.set(p.x, p.y, p.z);
      const k = d.kind;
      const wooden = theme.side === 'wood' || d.axis || k === 'bridge' || k === 'stones' || k === 'crumble' || k === 'pendulum' || k === 'belt';
      if (d.ice) {
        mesh(rbox(d.w, .8, d.d, .2), once('ice', () => std({ color: 0x9fd8f0, roughness: .06, metalness: .25, envMapIntensity: 1.3, normalMap: Tex.get('snow').normalMap, normalScale: new T.Vector2(.25, .25) })), g, 0, -.4, 0);
        for (let j = 0; j < 10; j++) mesh(gm('icicle', () => new T.ConeGeometry(.16, 1, 6).rotateX(Math.PI)), M.white(), g, range(-d.w / 2, d.w / 2), -1.2, (rnd() < .5 ? -1 : 1) * (d.d / 2 - .1), false).scale.y = range(.5, 1.5);
      } else if (k === 'bounce') {
        mesh(rbox(d.w, .5, d.d, .2), M.wood(), g, 0, -.55, 0);
        mesh(cyl(1.7, 1.85, .42, 28), M.red(), g, 0, -.17, 0);
        for (const r of [1.55, .95, .4]) mesh(gm('r' + r, () => new T.TorusGeometry(r, .09, 8, 36).rotateX(Math.PI / 2)), M.white(), g, 0, .03, 0, false);
      } else if (wooden && !d.check && k !== 'start' && k !== 'goal') {
        woodDeck(g, d, d.axis ? 0xd9a12c : k === 'crumble' ? 0x6a3a26 : TRIM[i % 4]);
        if (k === 'crumble') for (let j = 0; j < 4; j++) mesh(gm('crack', () => new T.BoxGeometry(.07, .03, 1.5)), M.iron(), g, range(-1.2, 1.2), .01, range(-1, 1), false).rotation.y = range(-1.5, 1.5);
      } else if (theme.side === 'wood') woodDeck(g, d, TRIM[i % 4]);
      else island(g, d);

      if (k === 'belt') {
        const tex = keep(new T.CanvasTexture((() => {
          const c = document.createElement('canvas'); c.width = c.height = 128;
          const x = c.getContext('2d');
          x.fillStyle = '#2b2d33'; x.fillRect(0, 0, 128, 128);
          x.strokeStyle = '#f0b429'; x.lineWidth = 18;
          x.beginPath(); x.moveTo(14, 90); x.lineTo(64, 40); x.lineTo(114, 90); x.stroke();
          return c;
        })()));
        tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
        const sideways = d.belt[0] !== 0;
        tex.center.set(.5, .5);
        tex.rotation = sideways ? -Math.sign(d.belt[0]) * Math.PI / 2 : Math.PI;
        tex.repeat.set(sideways ? d.d / 3 : (d.w - 1) / 3, sideways ? (d.w - 1) / 3 : d.d / 3);
        const m = mesh(new T.PlaneGeometry(d.w - 1, d.d - .6).rotateX(-Math.PI / 2), keep(std({ map: tex, roughness: .6 })), g, 0, .025, 0, false);
        hazards.push({ update: (dt) => { tex.offset[sideways ? 'x' : 'y'] -= dt * 1.1; }, mesh: m });
      }
      if (k === 'island' || k === 'start' || d.check || k === 'goal') props(g, d);
      else if (theme.side === 'wood' && k === 'bridge') fence(g, d);
      if (!d.ice && theme.top === 'grass' && (k === 'island' || k === 'start' || d.check || k === 'goal' || k === 'high' || k === 'big' || k === 'spinner')) meadow(g, d);

      if (d.check || k === 'goal') {
        const color = k === 'goal' ? 0xffc22a : 0x2fd6b0;
        const mat = keep(std({ color, emissive: color, emissiveIntensity: .5 }));
        const z = k === 'goal' ? -2 : 0;
        for (const x of [-2.6, 2.6]) {
          mesh(cyl(.11, .16, 4.8), M.wood(), g, x, 2.4, z);
          mesh(ball(.2), mat, g, x, 4.9, z, false);
        }
        const banner = mesh(new T.PlaneGeometry(5.2, .4, 20, 1), mat, g, 0, 4.5, z, false);
        banner.material.side = T.DoubleSide;
        hazards.push({ update: () => {
          const q = banner.geometry.attributes.position;
          for (let j = 0; j < q.count; j++) q.setZ(j, Math.sin(q.getX(j) * 1.6 + time.value * 3) * .14);
          q.needsUpdate = true;
        } });
        if (d.check) groups.check = (groups.check || []).concat({ index: i, mat });
      }
      if (d.spinner) {
        const arm = new T.Group(), len = d.w * .6;
        mesh(cyl(.35, .48, 1.2, 14), M.iron(), arm, 0, .6, 0);
        mesh(cyl(.24, .24, 1, 14), M.wood(), arm, 0, .75, 0).scale.y = len;
        arm.children[1].rotation.z = Math.PI / 2;
        for (const x of [-len / 2, len / 2]) mesh(ball(.38), M.red(), arm, x, .75, 0);
        g.add(arm);
        hazards.push({ update: () => { arm.rotation.y = sim.t * d.spinner; } });
      }
      if (d.pendulum) {
        const swing = new T.Group(); swing.position.y = 5.4;
        mesh(cyl(.06, .06, 4.2), M.rope(), swing, 0, -2.1, 0, false);
        const bob = new T.Group(); bob.position.y = -4.2; swing.add(bob);
        mesh(ball(.62), M.iron(), bob);
        for (let j = 0; j < 14; j++) {
          const v = new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * (j + .5) / 14), j * 2.4);
          const sp = mesh(cyl(0, .13, .4, 6), M.iron(), bob);
          sp.position.copy(v).multiplyScalar(.72);
          sp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v);
        }
        for (const x of [-d.w / 2 - .5, d.w / 2 + .5]) mesh(cyl(.18, .22, 7), M.wood(), g, x, 2.2, 0);
        mesh(cyl(.16, .16, 1), M.wood(), g, 0, 5.5, 0).scale.y = d.w + 1.4;
        g.children[g.children.length - 1].rotation.z = Math.PI / 2;
        g.add(swing);
        hazards.push({ update: () => { swing.rotation.z = Math.sin(sim.t * d.pendulum + d.phase) * 1.1; } });
      }
      // monete lungo il percorso
      if (i > 0 && k !== 'goal' && !d.check && k !== 'bounce') {
        const n = k === 'island' || k === 'bridge' || k === 'ice' ? 3 : 1;
        for (let j = 0; j < n; j++) {
          const c = new T.Group();
          mesh(gm('coin', () => new T.CylinderGeometry(.34, .34, .09, 24).rotateX(Math.PI / 2)), M.gold(), c);
          mesh(gm('rim', () => new T.TorusGeometry(.34, .055, 8, 24)), M.gold(), c);
          mesh(gm('gem', () => new T.OctahedronGeometry(.16)), M.gold(), c, 0, 0, .05);
          scene.add(c);
          coins.push({ obj: c, plat: p, dx: d.spinner ? d.w / 2 - 1 : 0, dz: (j - (n - 1) / 2) * d.d / 4, taken: false });
        }
      }
      scene.add(g);
      groups.push(g);
    });

    // sotto le isole
    const last = sim.plats[sim.plats.length - 1].def;
    const floor = new T.Group();
    const base = Math.min(...sim.plats.map((p) => p.def.y)) - 15;
    if (theme.below === 'clouds') {
      floor.add(Env.layer('clouds', theme, time, base, 1), Env.layer('clouds', theme, time, base - 9, 1));
      const under = new T.Mesh(new T.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: theme.cloud[1], fog: true }));
      under.position.y = base - 14; floor.add(under);
    } else if (theme.below === 'dunes') {
      const geo = new T.PlaneGeometry(700, 700, 120, 120).rotateX(-Math.PI / 2), q = geo.attributes.position;
      for (let i = 0; i < q.count; i++) q.setY(i, Math.sin(q.getX(i) * .07 + Math.sin(q.getZ(i) * .03) * 2) * 3.4 + Math.sin(q.getZ(i) * .11 + q.getX(i) * .02) * 2);
      geo.computeVertexNormals();
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60, uv.getY(i) * 60);
      mesh(geo, textured('sand', { color: 0xb9774a }), floor, 0, base - 2, 0, false);
    } else floor.add(Env.layer(theme.below, theme, time, base, 1));
    scene.add(floor);

    // isole lontane per la profondità
    const far = [];
    for (let i = 0; i < 26; i++) {
      const g = new T.Group(), k = range(2, 7);
      rock(g, 0, -k * .7, 0, k, k * 1.3, k, false);
      mesh(cyl(1, .82, .25, 12), textured(theme.top === 'basalt' || theme.top === 'marble' ? theme.top : theme.top === 'wood' ? 'grass' : theme.top), g, 0, .3, 0, false).scale.set(k, 2, k);
      g.position.set((i % 2 ? 1 : -1) * range(30, 90), range(-8, 9), 20 - rnd() * (80 - last.z));
      scene.add(g);
      far.push(g);
    }

    let flakes = null;
    if (theme.flakes) {
      const [color, size, speed] = theme.flakes;
      const n = Math.round(700 * density), pts = new Float32Array(n * 3);
      for (let i = 0; i < pts.length; i += 3) { pts[i] = range(-25, 25); pts[i + 1] = range(-4, 18); pts[i + 2] = range(-25, 25); }
      const geo = keep(new T.BufferGeometry());
      geo.setAttribute('position', new T.BufferAttribute(pts, 3));
      flakes = new T.Points(geo, keep(new T.PointsMaterial({ color, size, map: Tex.puff(), transparent: true, depthWrite: false })));
      flakes.frustumCulled = false;
      scene.add(flakes);
    }

    function update(dt, pos) {
      time.value += dt;
      sim.plats.forEach((p, i) => {
        const g = groups[i], near = p.z - pos.z > -95 && p.z - pos.z < 24;
        g.visible = near;
        if (!near) return;
        g.position.set(p.x, p.y, p.z);
        if (p.def.kind === 'crumble' && p.stood > 0 && !p.fallen) g.position.x += Math.sin(time.value * 60) * .06;
      });
      for (const h of hazards) h.update(dt);
      for (const c of coins) {
        const p = c.plat;
        c.obj.visible = !c.taken && groups[p.i].visible;
        c.obj.position.set(p.x + c.dx, p.y + 1, p.z + c.dz);
        c.obj.rotation.y = time.value * 2.4 + c.dz;
      }
      for (const g of far) g.visible = g.position.z - pos.z < 30 && g.position.z - pos.z > -190;
      floor.position.z = pos.z;
      if (theme.below === 'dunes') floor.position.z = Math.round(pos.z / 90) * 90;
      dome.position.set(pos.x, pos.y, pos.z);
      if (flakes) {
        const a = flakes.geometry.attributes.position, v = theme.flakes[2];
        for (let i = 0; i < a.count; i++) {
          let y = a.getY(i) + v * dt;
          if (y < -4) y = 18; else if (y > 18) y = -4;
          a.setY(i, y);
          a.setX(i, a.getX(i) + Math.sin(time.value + i) * dt * .4);
        }
        a.needsUpdate = true;
        flakes.position.set(pos.x, Math.max(0, pos.y - 4), pos.z - 10);
      }
    }
    function dispose() {
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const x of owned) x.dispose();
      floor.traverse((o) => o.material && o.material.dispose());
      dome.material.dispose();
    }
    return { theme, scene, sun, coins, checks: groups.check || [], update, dispose };
  }
  window.World = { build, std };
})();
