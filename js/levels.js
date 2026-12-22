/* 10 mondi, 100 livelli: stesso numero di livello = stesso percorso */
(function (root) {
  const THEMES = [
    { id: 'porto', name: 'Porto delle Nuvole', top: 'wood', side: 'wood', sky: [0x35598f, 0xf0bd92], sun: 0xffc890, light: 2.0, below: 'clouds', cloud: [0xfff0e4, 0xc99a92], card: ['#d98e5f', '#4d6d9e'] },
    { id: 'prato', name: 'Prateria Alta', top: 'grass', side: 'rock', sky: [0x2a6cbe, 0xbfe0f2], sun: 0xfff0d0, light: 2.1, below: 'clouds', cloud: [0xffffff, 0x9fb8d4], tree: 'oak', card: ['#6fae45', '#2f6ca8'] },
    { id: 'mare', name: 'Spiaggia Corallo', top: 'sand', side: 'rock', sky: [0x1678b8, 0xc4ecf0], sun: 0xfff2d4, light: 2.0, below: 'sea', water: [0x04506e, 0x1fb5b0], tree: 'palm', card: ['#19b0bd', '#c9a668'] },
    { id: 'oasi', name: 'Oasi Dorata', top: 'sand', side: 'rock', sky: [0x5a7fb4, 0xf4bd74], sun: 0xffba66, light: 2.2, below: 'dunes', tree: 'palm', card: ['#d8973c', '#8a5a2b'] },
    { id: 'autunno', name: 'Bosco d’Autunno', top: 'grass', side: 'rock', tint: 0xd9a24a, sky: [0x5677a6, 0xf2cfa0], sun: 0xffc27a, light: 2.0, below: 'clouds', cloud: [0xfbe6cf, 0xb08a86], tree: 'autumn', flakes: ['#d9671f', .22, -1.2], card: ['#c0641f', '#6b3a22'] },
    { id: 'neve', name: 'Vette Innevate', top: 'snow', side: 'rock', sky: [0x46689c, 0xd6e4f4], sun: 0xe4efff, light: 1.6, below: 'clouds', cloud: [0xf2f7ff, 0x93a9c8], tree: 'pine', flakes: ['#ffffff', .14, -2.2], ice: true, card: ['#9bb8da', '#4d6890'] },
    { id: 'sakura', name: 'Giardini di Ciliegio', top: 'grass', side: 'rock', sky: [0x5b86c4, 0xf7d3da], sun: 0xffe2d0, light: 1.9, below: 'sea', water: [0x1d4f74, 0x6fb6c4], tree: 'sakura', flakes: ['#ffc1d6', .18, -.9], card: ['#e68aa8', '#6a6fa8'] },
    { id: 'notte', name: 'Borgo delle Lanterne', top: 'wood', side: 'wood', sky: [0x060a1f, 0x34406e], sun: 0xa9c0ff, light: 1.0, below: 'clouds', cloud: [0x59658f, 0x1b2140], night: true, lanterns: true, card: ['#3b4a86', '#0d1230'] },
    { id: 'lava', name: 'Cuore del Vulcano', top: 'basalt', side: 'rock', sky: [0x120a18, 0x7a2a1c], sun: 0xff8a50, light: 1.5, below: 'lava', flakes: ['#ff8a30', .12, 1.6], card: ['#c8421f', '#2a1420'] },
    { id: 'cielo', name: 'Santuario tra le Stelle', top: 'marble', side: 'marble', sky: [0x04041a, 0x4a2a70], sun: 0xd9c4ff, light: 1.5, below: 'clouds', cloud: [0x9a7cc8, 0x2a1d4c], night: true, flakes: ['#d8c8ff', .1, .5], card: ['#7b55c2', '#171038'] }
  ];
  const A = ['Primo', 'Lungo', 'Alto', 'Doppio', 'Vecchio', 'Grande', 'Stretto', 'Rapido', 'Segreto', 'Ultimo'];
  const B = ['passo', 'ponte', 'salto', 'sentiero', 'giro', 'balzo', 'filo', 'valico', 'percorso', 'volo'];
  const name = (i) => `${A[(i + Math.floor(i / 10) * 3) % 10]} ${B[(i * 3 + Math.floor(i / 10)) % 10]}`;

  // livello (0-99) da cui ogni ostacolo può comparire, e quanto spesso
  const KINDS = [['island', 0, 4], ['bridge', 0, 2], ['moveX', 0, 2], ['high', 1, 1.6], ['big', 3, 1.2], ['moveZ', 4, 1.5],
    ['stones', 6, 1.5], ['spinner', 10, 1.6], ['bounce', 14, 1.3], ['lift', 20, 1.3], ['crumble', 28, 1.5], ['ice', 34, .9], ['belt', 38, 1.2], ['pendulum', 46, 1.4]];

  // livelli rigenerati perché il test automatico non riusciva a finirli
  const SALT = {"74":1,"96":1,"98":1};

  function build(level) {
    let s = 4321 + level * 7919 + (SALT[level] || 0) * 104729;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4; i++) rnd();
    const range = (a, b) => a + rnd() * (b - a);
    const hard = level / 99, theme = THEMES[Math.floor(level / 10)];
    const list = [{ kind: 'start', x: 0, y: 0, z: 0, w: 12, d: 14 }];
    let prev = list[0], far = -7, sinceCheck = 0, last = '';
    const segments = 38 + Math.round(hard * 40) + (level % 10);
    // ogni livello predilige due ostacoli diversi
    const open = KINDS.filter((k) => level >= k[1]);
    const favA = open[(level * 5 + 2) % open.length][0], favB = open[(level * 3 + 7) % open.length][0];
    const weight = (k) => k[2] * (k[0] === favA || k[0] === favB ? 2.6 : 1);

    function add(p, gap, dy) {
      const reach = Math.max(0, Math.min(3.2, (prev.w + p.w) / 2 - 1.8));
      p.x = Math.max(-9, Math.min(9, prev.x + (p.straight ? 0 : range(-reach, reach))));
      p.y = prev.y + (p.amp && p.axis === 'y' ? 0 : dy);
      if (p.axis === 'z') { p.z = far - (p.amp + 1) - p.d / 2; far = p.z - p.d / 2 + 1; }
      else { p.z = far - gap - p.d / 2; far = p.z - p.d / 2; }
      list.push(p);
      prev = p;
    }
    const gapN = () => range(1.6, 2.8 + hard * 1.8);
    const dyN = () => prev.y > 8 ? range(-2.5, -1) : prev.y < -1 ? range(.3, 1) : range(-.8, .9);
    const move = (p, axis, amp, speed) => Object.assign(p, { axis, amp, speed, phase: rnd() * 6 });

    for (let n = 0; n < segments; n++) {
      if (sinceCheck >= 7) {
        add({ kind: 'check', w: 10, d: 9, check: true }, gapN(), dyN());
        sinceCheck = 0; last = 'check';
        continue;
      }
      let total = 0;
      for (const k of open) total += weight(k);
      let r = rnd() * total, kind = 'island';
      for (const k of open) { r -= weight(k); if (r <= 0) { kind = k[0]; break; } }
      if (kind === last && kind !== 'island') kind = 'island';
      if (level === 0 && n === 3) kind = 'high';
      if (kind === 'high' && prev.y > 6) kind = 'island';
      const calm = prev.amp || prev.kind === 'crumble' || prev.kind === 'bounce' || prev.kind === 'stones';
      if (calm && kind !== 'island' && kind !== 'bridge') kind = 'island';
      last = kind;
      sinceCheck++;

      if (kind === 'island') add({ kind, w: range(7, 10) - hard * 1.2, d: range(7, 11) }, gapN(), dyN());
      else if (kind === 'bridge') add({ kind, w: 3.6 - hard * 1.3, d: range(9, 14 + hard * 4) }, gapN(), dyN());
      else if (kind === 'moveX') add(move({ kind, w: 5.2 - hard, d: 5.2 - hard }, 'x', range(2, 3 + hard), range(.7, 1 + hard * .5)), gapN() * .8, dyN() * .5);
      else if (kind === 'moveZ') add(move({ kind, w: 5.4 - hard, d: 5.4 - hard }, 'z', 1.8, range(.8, 1.1 + hard * .4)), 0, .2);
      else if (kind === 'lift') add(move({ kind, w: 5.4 - hard, d: 5.4 - hard }, 'y', 1.4, range(.8, 1.1 + hard * .4)), 1.8, 0);
      else if (kind === 'high') add({ kind, w: 8.5, d: 8, high: true }, 2.5, range(3, 3.5));
      else if (kind === 'big') add({ kind, w: 9, d: 9, big: true }, range(7, 7.6 + hard), range(-1.2, -.2));
      else if (kind === 'stones') {
        const size = 3.8 - hard * 1.1;
        for (let i = 0; i < 3 + Math.floor(hard * 3); i++) add({ kind, w: size, d: size }, range(1.6, 2.4 + hard), range(-.3, .5) - (prev.y > 8 ? 1 : 0));
      } else if (kind === 'crumble') {
        for (let i = 0; i < 2 + Math.floor(hard * 3); i++) add({ kind, w: 5 - hard, d: 5 - hard }, range(1.6, 2.4 + hard), range(-.2, .4));
      } else if (kind === 'bounce') {
        add({ kind, w: 4.5, d: 4.5 }, 2, 0);
        add({ kind: 'island', w: 9, d: 9 }, range(4.5, 6), range(1.5, 2.8));
      } else if (kind === 'spinner') add({ kind, w: 10, d: 10, spinner: (rnd() < .5 ? -1 : 1) * range(.9, 1.3 + hard) }, gapN(), dyN());
      else if (kind === 'ice') add({ kind, w: 7, d: range(10, 14), ice: true }, gapN(), dyN());
      else if (kind === 'belt') add({ kind, w: 7, d: range(10, 13), belt: rnd() < .5 ? [0, 3 + hard * 1.5] : [(rnd() < .5 ? -1 : 1) * (2 + hard * 1.5), 0] }, gapN(), dyN());
      else add({ kind, w: 6, d: 12, pendulum: range(1.5, 2 + hard), phase: rnd() * 6 }, gapN(), dyN());
    }
    add({ kind: 'goal', w: 14, d: 14 }, 2.2, .3);
    if (theme.ice) for (const p of list) if (p.kind === 'island' || p.kind === 'bridge') p.ice = p.ice || rnd() < .45;
    return list;
  }

  const api = { THEMES, build, name };
  if (typeof module !== 'undefined') module.exports = api; else root.Levels = api;
})(typeof window !== 'undefined' ? window : globalThis);
