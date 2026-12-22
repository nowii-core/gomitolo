/* Ciclo di gioco, comandi, menu, impostazioni e salvataggi */
(function () {
  const T = THREE, $ = (id) => document.getElementById(id), R = Physics.R;
  const DEFAULTS = { music: 70, sfx: 80, quality: 'media', camera: 'normale', side: 'destra', vibrate: true, practice: false, unlock: false };
  let save = { done: {}, settings: {} };
  try { const s = JSON.parse(localStorage.getItem('gomitolo2')); if (s && s.done) save = s; } catch (e) { /* salvataggio non disponibile */ }
  const set = Object.assign({}, DEFAULTS, save.settings);
  const persist = () => { save.settings = set; try { localStorage.setItem('gomitolo2', JSON.stringify(save)); } catch (e) { /* ignora */ } };

  const renderer = new T.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const camera = new T.PerspectiveCamera(60, 1, .1, 900);
  const player = Player.create();

  let world, sim, level = 0, state = 'home', clock = 0, time = 0, coins = 0, used = false, back = 'home';

  // particelle, anello di atterraggio
  const fx = Array.from({ length: 48 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: Tex.puff(), transparent: true, depthWrite: false }));
    s.userData = { life: 0, v: new T.Vector3() };
    s.visible = false;
    return s;
  });
  let fxNext = 0;
  function burst(at, color, count, size, up) {
    for (let i = 0; i < count; i++) {
      const s = fx[fxNext++ % fx.length], a = i / count * Math.PI * 2;
      s.position.copy(at);
      s.material.color.set(color);
      s.userData.life = .5; s.userData.size = size;
      s.userData.v.set(Math.cos(a) * 3, up * (.5 + Math.random()), Math.sin(a) * 3);
      s.visible = true;
    }
  }
  const marker = new T.Mesh(new T.RingGeometry(.45, .68, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7, depthWrite: false }));

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, { alta: 2, media: 1.5, bassa: 1 }[set.quality]));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 66 : 54;
    camera.updateProjectionMatrix();
  }

  function load(i) {
    if (world) { world.scene.remove(marker, player.root, ...fx); world.dispose(); }
    level = i;
    sim = Physics.create(Levels.build(i));
    world = World.build(i, renderer, sim, set.quality);
    fx.forEach((s) => { s.visible = false; world.scene.add(s); });
    world.scene.add(marker, player.root);
    time = coins = 0; used = set.practice;
    Sound.world = Math.floor(i / 10);
    $('name').textContent = `${i + 1} · ${Levels.name(i)}`;
    $('coins').textContent = 0;
    snap();
  }
  const offset = () => ({ vicina: [2.9, 5.2], normale: [3.6, 6.6], lontana: [5, 9] }[set.camera]);
  function snap() { const [h, d] = offset(); camera.position.set(sim.pos.x, sim.pos.y + h, sim.pos.z + d); }

  let toastTimer;
  function toast(text, ms = 1800) {
    $('toast').textContent = text;
    $('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
  }
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  const unlocked = (i) => set.unlock || i === 0 || !!save.done[i - 1];
  const nextLevel = () => { for (let i = 0; i < 100; i++) if (!save.done[i]) return i; return 99; };

  function show(next) {
    state = next;
    for (const id of ['home', 'levels', 'settings']) $(id).classList.toggle('hidden', next !== id);
    $('panel').classList.toggle('hidden', next !== 'pause' && next !== 'win');
    for (const id of ['hud', 'bar', 'controls']) $(id).classList.toggle('hidden', next !== 'play');
    Sound.music = next === 'play' || next === 'home';
    if (next !== 'play') $('toast').classList.remove('on');
    if (next === 'home') {
      const n = Object.keys(save.done).length;
      $('progress').textContent = `${n}/100 livelli · ${Object.values(save.done).reduce((a, d) => a + d.stars, 0)}/300 stelle`;
      document.querySelector('[data-act=continue]').textContent = n ? `Continua · livello ${nextLevel() + 1}` : 'Gioca';
    }
    release();
  }

  let worldTab = 0;
  function levels(w) {
    worldTab = w;
    const theme = Levels.THEMES[w];
    $('worldName').textContent = theme.name;
    $('worlds').textContent = $('grid').textContent = '';
    const paint = (el, th) => el.style.background = `linear-gradient(140deg,${th.card[0]},${th.card[1]})`;
    Levels.THEMES.forEach((th, i) => {
      const b = document.createElement('button');
      b.textContent = i + 1;
      b.className = i === w ? 'sel' : '';
      paint(b, th);
      b.onclick = () => levels(i);
      $('worlds').appendChild(b);
    });
    for (let i = w * 10; i < w * 10 + 10; i++) {
      const b = document.createElement('button'), d = save.done[i];
      b.disabled = !unlocked(i);
      paint(b, theme);
      b.innerHTML = `<div>${i + 1}. ${Levels.name(i)}</div><span>${b.disabled ? 'Bloccato' : d ? `<b>${stars(d.stars)}</b> ${fmt(d.time)}` : 'Da giocare'}</span>`;
      b.onclick = () => start(i);
      $('grid').appendChild(b);
    }
    $('worlds').children[w].scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  function start(i) {
    Sound.unlock();
    $('fade').classList.add('on');
    setTimeout(() => {
      load(i);
      show('play');
      $('fade').classList.remove('on');
      toast(i === 0 ? 'Tieni premuto SALTA per saltare in alto' : `${world.theme.name} · ${Levels.name(i)}`, 2600);
    }, 60);
  }
  function panel(title, starText, info, next) {
    $('title').textContent = title; $('stars').textContent = starText; $('info').textContent = info; $('next').textContent = next;
  }
  function pause() {
    if (state !== 'play') return;
    show('pause');
    panel('Pausa', '', `Livello ${level + 1} · ${Levels.name(level)}`, 'Riprendi');
  }
  function win() {
    const par = sim.plats.length * 2.6, total = world.coins.length;
    const n = used ? 1 : 1 + (coins >= total * .7) + (time <= par);
    const old = save.done[level];
    save.done[level] = { stars: Math.max(n, old ? old.stars : 0), time: Math.min(time, old ? old.time : 1e9) };
    persist();
    show('win');
    Sound.win();
    panel(level === 99 ? 'Hai finito il gioco!' : 'Livello completato', stars(n),
      `Tempo ${fmt(time)} (obiettivo ${fmt(par)}) · monete ${coins}/${total} · cadute ${sim.falls}${used ? ' · allenamento: 1 stella' : ''}`,
      level === 99 ? 'Menu' : 'Prossimo livello');
  }

  const actions = {
    continue: () => start(nextLevel()),
    levels: () => { show('levels'); levels(Math.floor(level / 10)); },
    settings: () => { back = state; fill(); show('settings'); },
    closeSettings: () => {
      show(back);
      // qualità cambiata a partita in corso: si ricostruisce la scenografia
      if (back === 'home') load(level);
    },
    next: () => state === 'pause' ? show('play') : level === 99 ? show('home') : start(level + 1),
    retry: () => start(level),
    home: () => show('home'),
    wipe: (b) => {
      if (b.dataset.sure) { save.done = {}; persist(); b.textContent = 'Progressi azzerati'; delete b.dataset.sure; }
      else { b.dataset.sure = 1; b.textContent = 'Tocca di nuovo per confermare'; }
    }
  };
  document.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => { Sound.unlock(); actions[b.dataset.act](b); });

  $('pause').onclick = pause;

  function apply() {
    Sound.volume('music', set.music / 100);
    Sound.volume('sfx', set.sfx / 100);
    document.body.classList.toggle('left', set.side === 'sinistra');
    if (set.practice) used = true;
    resize();
  }
  function fill() {
    document.querySelectorAll('[data-set]').forEach((el) => el[el.type === 'checkbox' ? 'checked' : 'value'] = set[el.dataset.set]);
    const w = document.querySelector('[data-act=wipe]');
    w.textContent = 'Azzera progressi'; delete w.dataset.sure;
  }
  document.querySelectorAll('[data-set]').forEach((el) => el.oninput = () => {
    set[el.dataset.set] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    apply(); persist();
  });

  // --- comandi ---
  const keys = {}, touch = { x: 0, y: 0, jump: false };
  let stickId = null;
  function release() {
    touch.x = touch.y = 0; touch.jump = false; stickId = null; $('knob').style.transform = '';
    for (const k in keys) keys[k] = false;
    if (sim) { sim.held = false; sim.charge = 0; }
  }
  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' && state === 'play') e.preventDefault();
    if (e.code === 'Escape') state === 'pause' ? show('play') : pause();
  });
  addEventListener('keyup', (e) => keys[e.code] = false);
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  const stick = $('stick'), jump = $('jump');
  function moveStick(e) {
    if (e.pointerId !== stickId) return;
    const r = stick.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46;
    const l = Math.max(1, Math.hypot(x, y));
    touch.x = x / l; touch.y = y / l;
    $('knob').style.transform = `translate(${touch.x * 40}px,${touch.y * 40}px)`;
  }
  function endStick(e) {
    if (e.pointerId !== stickId) return;
    stickId = null; touch.x = touch.y = 0; $('knob').style.transform = '';
  }
  stick.addEventListener('pointerdown', (e) => { stickId = e.pointerId; stick.setPointerCapture(stickId); moveStick(e); });
  stick.addEventListener('pointermove', moveStick);
  stick.addEventListener('pointerup', endStick);
  stick.addEventListener('pointercancel', endStick);
  jump.addEventListener('pointerdown', (e) => { e.preventDefault(); jump.setPointerCapture(e.pointerId); touch.jump = true; });
  for (const t of ['pointerup', 'pointercancel']) jump.addEventListener(t, () => touch.jump = false);

  const buzz = (ms) => set.vibrate && navigator.vibrate && navigator.vibrate(ms);
  const at = new T.Vector3();
  function step(dt) {
    const input = {
      x: touch.x + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0),
      z: touch.y + (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0),
      held: touch.jump || !!keys.Space, practice: set.practice
    };
    time += dt;
    sim.step(input, dt);
    for (const e of sim.events) {
      if (e === 'win') { sim.events.length = 0; return win(); }
      Sound[e]();
      if (e === 'land' || e === 'superjump' || e === 'bounce') { burst(at.set(sim.pos.x, sim.pos.y - R + .15, sim.pos.z), 0xfff0d8, 12, .8, .9); buzz(e === 'land' ? 12 : 25); }
      if (e === 'hit') buzz(50);
      if (e === 'fall') { buzz(90); $('fade').classList.add('on'); setTimeout(() => $('fade').classList.remove('on'), 120); snap(); }
      if (e === 'check') { toast('Checkpoint'); for (const c of world.checks) if (c.index === sim.spawnIndex) c.mat.emissiveIntensity = 1.4; }
    }
    sim.events.length = 0;
    for (const c of world.coins) {
      if (c.taken || !c.obj.visible) continue;
      const p = c.obj.position, x = p.x - sim.pos.x, y = p.y - sim.pos.y, z = p.z - sim.pos.z;
      if (x * x + y * y + z * z < 2.3) {
        c.taken = true; c.obj.visible = false;
        $('coins').textContent = ++coins;
        Sound.coin();
        burst(p, 0xffc52e, 8, .45, 2.5);
      }
    }
  }

  const want = new T.Vector3(), sunDir = new T.Vector3(-11, 13, 7);
  function draw(dt) {
    const pos = sim.pos;
    world.update(state === 'pause' ? 0 : dt, pos);
    player.root.position.set(pos.x, pos.y, pos.z);
    player.animate(sim.vel, sim.grounded || state !== 'play', clock, state === 'pause' ? 0 : dt, sim.charge, sim.cling);
    jump.style.setProperty('--c', sim.charge);
    for (const s of fx) {
      if (!s.visible) continue;
      s.userData.life -= dt;
      s.position.addScaledVector(s.userData.v, dt);
      s.material.opacity = Math.max(0, s.userData.life * 2);
      s.scale.setScalar(s.userData.size * (1.5 - s.userData.life));
      if (s.userData.life <= 0) s.visible = false;
    }
    let top = -Infinity;
    for (const p of sim.plats) {
      if (Math.abs(pos.x - p.x) < p.def.w / 2 && Math.abs(pos.z - p.z) < p.def.d / 2 && p.y <= pos.y - R + .1) top = Math.max(top, p.y);
    }
    marker.visible = state === 'play' && !sim.grounded && top > -Infinity;
    if (marker.visible) marker.position.set(pos.x, top + .06, pos.z);

    const [h, d] = offset();
    if (state === 'play' || state === 'pause') {
      want.set(pos.x, pos.y + h, pos.z + d);
      camera.position.x += (want.x - camera.position.x) * (1 - Math.exp(-6 * dt));
      camera.position.y += (want.y - camera.position.y) * (1 - Math.exp(-4 * dt));
      camera.position.z += (want.z - camera.position.z) * (1 - Math.exp(-9 * dt));
      camera.lookAt(camera.position.x, camera.position.y - h + .9, camera.position.z - d - 3.5);
    } else {
      // vetrina nel menu: la telecamera gira attorno al personaggio
      const a = clock * .22;
      camera.position.set(pos.x + Math.sin(a) * 5.2, pos.y + 2.3, pos.z + Math.cos(a) * 5.2);
      camera.lookAt(pos.x, pos.y + 1, pos.z);
    }
    world.sun.position.set(pos.x, pos.y, pos.z - 3).add(sunDir);
    world.sun.target.position.set(pos.x, pos.y, pos.z - 3);
    const goal = sim.plats[sim.plats.length - 1].def.z;
    $('fill').style.width = `${T.MathUtils.clamp((3 - pos.z) / (3 - goal), 0, 1) * 100}%`;
    $('time').textContent = fmt(time);
    renderer.render(world.scene, camera);
  }

  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000));
    last = now;
    clock += dt;
    if (state === 'play') {
      acc += dt;
      while (acc >= 1 / 120 && state === 'play') { step(1 / 120); acc -= 1 / 120; }
    }
    draw(dt);
    requestAnimationFrame(frame);
  }

  addEventListener('resize', resize);
  apply();
  load(nextLevel());
  show('home');
  requestAnimationFrame(frame);

  window.Game = { start, show, sim: () => sim, world: () => world, renderer };
})();
