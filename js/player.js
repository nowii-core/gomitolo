/* Panda rosso con pelliccia a strati, in equilibrio sul gomitolo */
(function () {
  const T = THREE, R = .9, SHELLS = 12;

  function create() {
    const std = World.std, root = new T.Group();
    const furTex = Tex.fur().clone();
    furTex.repeat.set(3, 2); furTex.needsUpdate = true;
    function part(geo, color, parent, p = [0, 0, 0]) {
      const m = new T.Mesh(geo, std({ color: new T.Color(color).convertSRGBToLinear(), roughness: .9, envMapIntensity: .25 }));
      m.position.set(...p);
      m.castShadow = true;
      parent.add(m);
      return m;
    }
    const ball = (r) => new T.SphereGeometry(r, 28, 20);

    const yarn = new T.Group();
    part(ball(R * .93), 0x1f6f80, yarn);
    const colors = [0x2a93a3, 0x37a9b6, 0x1d7486, 0x4cbac2];
    let s = 5;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // matasse: gruppi di fili paralleli
    for (let k = 0; k < 16; k++) {
      const hank = new T.Group();
      hank.rotation.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3);
      const base = (rnd() - .5) * R;
      for (let i = 0; i < 6; i++) {
        const off = base + (i - 3) * .07, r = Math.sqrt(Math.max(.05, R * R - off * off)) - .03 + k * .0015;
        const ring = part(new T.TorusGeometry(r, .033, 5, 56), colors[(k + i) % 4], hank, [0, 0, off]);
        ring.material.roughness = .9;
      }
      yarn.add(hank);
    }
    const wrap = new T.Group();
    wrap.add(yarn);
    root.add(wrap);

    const panda = new T.Group();
    panda.position.y = R;
    const { ell, limb, mesh } = Sculpt;
    const c = (h) => new T.Color(h).convertSRGBToLinear();
    const RED = c(0xb9481a), DEEP = c(0x8a2c10), DARK = c(0x22100b), CREAM = c(0xf6e8d2);
    // sfumatura morbida fra due colori: 1 dentro la macchia, 0 fuori
    const spot = (x, y, z, cx, cy, cz, rx, ry, rz) =>
      1 - T.MathUtils.smoothstep(Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz), .75, 1.15);

    // pelliccia: gusci spinti lungo le normali
    function furry(geo, parent, length) {
      const base = new T.Mesh(geo, std({ vertexColors: true, roughness: 1 }));
      base.castShadow = true;
      parent.add(base);
      for (let i = 1; i <= SHELLS; i++) {
        const k = i / SHELLS;
        const m = std({ vertexColors: true, color: new T.Color().setScalar(.82 + k * .34),
          alphaMap: furTex, alphaTest: .12 + k * .68, roughness: 1, envMapIntensity: .3 });
        m.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
            `#include <begin_vertex>\ntransformed += normal * ${(k * length).toFixed(4)};\ntransformed.y -= ${(k * k * length * .35).toFixed(4)};`);
        };
        m.customProgramCacheKey = () => `fur${i}_${length}`;
        base.add(new T.Mesh(geo, m));
      }
      return base;
    }
    const glossy = (color, r, parent, p, s = [1, 1, 1]) => {
      const m = new T.Mesh(new T.SphereGeometry(r, 24, 18), std({ color, roughness: .08, envMapIntensity: 1.2 }));
      m.position.set(...p); m.scale.set(...s);
      parent.add(m);
      return m;
    };

    // busto
    furry(mesh([ell([0, .42, .02], [.34, .33, .29]), ell([0, .66, -.02], [.25, .27, .22])], .14, (o, x, y, z) => {
      o.copy(RED).lerp(DEEP, spot(x, y, z, 0, .65, .28, .22, .4, .2));
      o.lerp(DARK, spot(x, y, z, 0, .45, -.29, .24, .34, .17));
    }), panda, .06);

    // testa con guance, muso e orecchie fusi in un unico pezzo
    const head = new T.Group();
    head.position.y = 1.14;
    panda.add(head);
    const skull = [ell([0, .02, .01], [.4, .35, .34]), ell([0, -.11, -.27], [.17, .12, .16])];
    for (const d of [-1, 1]) skull.push(
      ell([d * .28, -.11, -.08], [.2, .15, .18]),
      limb([d * .22, .22, .02], [d * .43, .52, .03], .15, .025));
    furry(mesh(skull, .09, (o, x, y, z) => {
      const ax = Math.abs(x);
      o.copy(RED);
      o.lerp(CREAM, spot(ax, y, z, .34, -.11, -.18, .17, .12, .22));
      o.lerp(CREAM, spot(x, y, z, 0, -.14, -.38, .19, .13, .17));
      o.lerp(CREAM, spot(ax, y, z, .17, .21, -.3, .09, .06, .14));
      // segno scuro che scende dall'occhio
      for (let t = 0; t <= 1; t += .2)
        o.lerp(DEEP, spot(ax, y, z, .17 + t * .08, .02 - t * .18, -.33 + t * .08, .055, .065, .1) * .9);
      if (y > .25 && ax > .2) {
        o.lerp(CREAM, T.MathUtils.smoothstep(y, .36, .46));
        o.lerp(DARK, spot(ax, y, z, .34, .37, -.1, .09, .11, .12));
      }
    }, 64), head, .05);
    const eyes = [];
    for (const d of [-1, 1]) {
      const eye = new T.Group();
      eye.position.set(d * .165, .055, -.325);
      eye.rotation.y = -d * .3;
      glossy(0x3b1c0a, .082, eye, [0, 0, 0], [1, 1.08, .7]);
      glossy(0x050302, .052, eye, [0, 0, -.034], [1, 1.1, .7]);
      for (const [x, y, r] of [[-.028, .034, .019], [.024, -.022, .009]])
        glossy(0xffffff, r, eye, [x, y, -.072]).material.emissive.set(0xffffff);
      head.add(eye);
      eyes.push(eye);
    }
    glossy(0x140b08, .06, head, [0, -.075, -.455], [1.3, .85, .9]);
    const line = (pts, r, color) => {
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 16, r, 5), std({ color }));
      head.add(m);
    };
    for (const d of [-1, 1]) {
      line([[0, -.125, -.462], [0, -.16, -.455], [d * .045, -.183, -.435], [d * .085, -.165, -.41]], .007, 0x3a1a10);
      for (let i = 0; i < 3; i++)
        line([[d * .11, -.11 - i * .025, -.4], [d * .27, -.1 - i * .045, -.4], [d * .45, -.12 - i * .075, -.33]], .0028, 0xfff4e4);
    }

    // zampe e braccia
    const paw = (parent, shapes, length) => furry(mesh(shapes, .08, (o, x, y) => o.copy(DARK).lerp(DEEP, T.MathUtils.smoothstep(y, .12, .3) * .5), 40), parent, length);
    const feet = [-1, 1].map((d) => {
      const g = new T.Group();
      g.position.set(d * .2, .08, -.02);
      paw(g, [limb([0, .22, .04], [0, .03, -.02], .13, .095), ell([0, 0, -.08], [.12, .08, .17])], .035);
      panda.add(g);
      return g;
    });
    const arms = [-1, 1].map((d) => {
      const a = new T.Group();
      a.position.set(d * .24, .72, -.02);
      paw(a, [limb([0, 0, 0], [d * .3, -.12, -.03], .11, .08), ell([d * .34, -.14, -.04], [.095, .085, .1])], .035);
      panda.add(a);
      return a;
    });

    // coda folta ad anelli
    const tail = [];
    let parent = panda, pos = [0, .34, .26];
    for (let i = 0; i < 8; i++) {
      const seg = new T.Group();
      seg.position.set(...pos);
      const r = .115 + Math.sin((i + 1) / 9 * Math.PI) * .075;
      furry(mesh([limb([0, 0, 0], [0, .015, .14], r, r * .97)], .05, (o, x, y, z) => {
        o.copy(i % 2 ? CREAM : RED);
        if (i === 7) o.copy(DARK);
        o.lerp(i % 2 ? RED : DEEP, T.MathUtils.smoothstep(z, .09, .17) * .5);
      }, 36), seg, .075);
      parent.add(seg);
      tail.push(seg);
      parent = seg; pos = [0, .022, .125];
    }
    root.add(panda);

    const axis = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    let yaw = 0, squash = 0, was = true, hug = 0;

    function animate(vel, grounded, t, dt, charge = 0, cling = false) {
      // presa: si accuccia e abbraccia il gomitolo (in carica e durante il salto lungo)
      const want = cling ? 1 : Math.min(1, charge * 1.8);
      hug += (want - hug) * Math.min(1, dt * 14);
      const speed = Math.hypot(vel.x, vel.z);
      if (speed > .05) {
        axis.crossVectors(up, vel).setY(0).normalize();
        yarn.rotateOnWorldAxis(axis, speed * dt / R);
        const target = Math.atan2(-vel.x, -vel.z);
        yaw += Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) * Math.min(1, dt * 9);
      }
      if (grounded && !was) squash = .18;
      was = grounded;
      squash *= Math.exp(-9 * dt);
      panda.scale.set(1 + squash * .6, 1 - squash, 1 + squash * .6);
      panda.position.y = R + Math.sin(t * 2.4) * .012 - hug * .2;
      const press = grounded ? charge * .12 : 0;
      wrap.scale.set(1 + press * .6, 1 - press, 1 + press * .6);
      wrap.position.y = -press * R;
      panda.position.y -= press * R * 1.6;
      panda.rotation.set(-speed * .024 * (1 - hug) - hug * .5, yaw, Math.sin(t * 5) * .02 * speed / 8, 'YXZ');
      const run = Math.min(1, speed / 3);
      feet.forEach((f, i) => {
        const a = t * (4 + speed * 2) + i * Math.PI;
        f.position.y = .08 + Math.max(0, Math.sin(a)) * .15 * run * (1 - hug) + hug * .1;
        f.position.x = (i ? 1 : -1) * (.2 + hug * .16);
        f.position.z = -.02 + Math.cos(a) * .14 * run;
      });
      arms.forEach((a, i) => {
        const d = i ? 1 : -1;
        a.rotation.z = d * ((grounded ? .08 : 1) + Math.sin(t * 7 + i * 3) * .16 * run) * (1 - hug) - d * 1.15 * hug;
        a.rotation.y = d * hug * .5;
        a.scale.setScalar(1 + hug * .18);
      });
      tail.forEach((seg, i) => {
        seg.rotation.y = Math.sin(t * 3.5 - i * .55) * .12;
        seg.rotation.x = -.055 + hug * .14 - (grounded ? 0 : Math.max(-.1, vel.y * .012));
      });
      head.rotation.set((grounded ? 0 : vel.y * .012) + hug * .42, Math.sin(t * .9) * .12 * (1 - run), Math.sin(t * 1.7) * .03);
      eyes.forEach((e) => e.scale.y = t % 3.4 < .12 ? .12 : 1);
    }
    return { root, animate, R, hug: () => hug };
  }
  window.Player = { create };
})();
