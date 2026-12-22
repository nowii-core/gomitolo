/* Suoni sintetizzati e musica, con volumi separati */
(function () {
  let ac, timer = 0, step = 0;
  const vol = { music: .7, sfx: .8 };
  function tone(f, to, dur, type, level, bus = 'sfx', when = 0) {
    if (!ac || !vol[bus]) return;
    const o = ac.createOscillator(), g = ac.createGain(), now = ac.currentTime + when;
    o.type = type;
    o.frequency.setValueAtTime(f, now);
    o.frequency.exponentialRampToValueAtTime(to, now + dur);
    g.gain.setValueAtTime(.0001, now);
    g.gain.exponentialRampToValueAtTime(level * vol[bus], now + .02);
    g.gain.exponentialRampToValueAtTime(.0001, now + dur);
    o.connect(g).connect(ac.destination);
    o.start(now); o.stop(now + dur + .02);
  }
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
  const S = window.Sound = {
    music: false, world: 0,
    volume(bus, v) { vol[bus] = v; },
    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !ac) ac = new AC();
      if (ac) ac.resume();
      if (!timer) timer = setInterval(() => {
        if (!S.music) return;
        const shift = 2 ** ((S.world * 5 % 12 - 5) / 12);
        const root = [220, 174.6, 196, 164.8][(step >> 3) % 4] * shift;
        const freq = (n) => root * 2 ** (n / 12);
        if (step % 8 === 0) { tone(root / 2, root / 2, 2.6, 'sine', .09, 'music'); tone(freq(7), freq(7), 2.4, 'sine', .03, 'music'); }
        const n = SCALE[(step * (3 + S.world % 3) + (step >> 3)) % SCALE.length];
        tone(freq(n), freq(n), .6, 'triangle', .04, 'music');
        step++;
      }, 330);
    },
    jump: () => tone(240, 520, .18, 'triangle', .14),
    superjump: () => { tone(200, 900, .4, 'triangle', .17); tone(400, 1400, .35, 'sine', .08); },
    bounce: () => tone(150, 700, .35, 'sine', .22),
    land: () => tone(120, 55, .14, 'sine', .2),
    hit: () => tone(180, 70, .2, 'square', .08),
    crack: () => tone(320, 90, .25, 'sawtooth', .07),
    coin: () => { tone(988, 988, .09, 'square', .05); tone(1319, 1319, .18, 'square', .05, 'sfx', .07); },
    check: () => [523, 659, 784].forEach((f, i) => tone(f, f, .3, 'triangle', .12, 'sfx', i * .09)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .55, 'triangle', .14, 'sfx', i * .14)),
    fall: () => tone(380, 60, .6, 'sawtooth', .07)
  };
})();
