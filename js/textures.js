/* Texture procedurali: colore + rilievo + fogliame */
(function () {
  const T = THREE, cache = {};
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function make(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    return c;
  }
  function tex(canvas, color) {
    const t = new T.CanvasTexture(canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    if (color) t.encoding = T.sRGBEncoding;
    return t;
  }
  function normal(src, strength) {
    const s = src.width, a = src.getContext('2d').getImageData(0, 0, s, s).data;
    return make(s, (g) => {
      const out = g.createImageData(s, s);
      const h = (x, y) => a[(((y + s) % s) * s + ((x + s) % s)) * 4] / 255;
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const nx = (h(x - 1, y) - h(x + 1, y)) * strength, ny = (h(x, y + 1) - h(x, y - 1)) * strength;
        const l = Math.hypot(nx, ny, 1);
        out.data.set([(nx / l * .5 + .5) * 255, (ny / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], (y * s + x) * 4);
      }
      g.putImageData(out, 0, 0);
    });
  }
  // disegna ripetendo ai bordi, così la texture si affianca senza giunte
  function wrap(s, x, y, m, fn) {
    for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s])
      if (x + dx > -m && x + dx < s + m && y + dy > -m && y + dy < s + m) fn(x + dx, y + dy);
  }
  function grain(g, s, base, tones, n, r) {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) {
      g.fillStyle = tones[i % tones.length];
      g.globalAlpha = .25 + rnd() * .55;
      const q = .5 + rnd() * r;
      wrap(s, rnd() * s, rnd() * s, q, (x, y) => { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); });
    }
    g.globalAlpha = 1;
  }
  function strokes(g, s, hue, sat, l, n, len, w) {
    for (let i = 0; i < n; i++) {
      g.strokeStyle = `hsl(${hue + rnd() * 24 - 12},${sat}%,${l + rnd() * 26 - 13}%)`;
      g.lineWidth = w * (.5 + rnd());
      const a = rnd() * 6.3, k = len * (.4 + rnd());
      wrap(s, rnd() * s, rnd() * s, len * 2, (x, y) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); g.stroke(); });
    }
  }
  const painters = {
    wood(g, s) {
      g.fillStyle = '#8a5a32'; g.fillRect(0, 0, s, s);
      for (let k = 0; k < 420; k++) {
        g.strokeStyle = `hsla(${22 + rnd() * 10},52%,${18 + rnd() * 34}%,.55)`;
        g.lineWidth = .5 + rnd() * 2.2;
        const x = rnd() * s, w = rnd() * 16 - 8;
        g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + w, s / 3, x - w, s * .66, x, s); g.stroke();
      }
      for (let k = 0; k < 9; k++) {
        const x = rnd() * s, y = rnd() * s;
        for (let r = 12; r > 1; r -= 2.5) { g.strokeStyle = `rgba(45,22,8,${.7 - r * .04})`; g.beginPath(); g.ellipse(x, y, r * .6, r * 1.6, 0, 0, 7); g.stroke(); }
      }
    },
    grass(g, s) { grain(g, s, '#47752a', ['#5f9433', '#345c1d', '#789f3c'], 2600, 7); strokes(g, s, 95, 52, 38, 5200, 9, 1.4); },
    sand(g, s) {
      grain(g, s, '#d4b075', ['#e6ca92', '#bd975c', '#f0dab0', '#9d7c4c'], 9000, 1.6);
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = 'rgba(150,115,66,.28)'; g.lineWidth = 3;
        const y = i * s / 26;
        g.beginPath(); for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x / s * Math.PI * 6 + i) * 5); g.stroke();
      }
    },
    snow: (g, s) => grain(g, s, '#e6eef8', ['#ffffff', '#cddcef', '#f7faff'], 3000, 8),
    rock(g, s) {
      grain(g, s, '#776a60', ['#968678', '#564a42', '#a99a8a', '#453b35'], 3600, 12);
      for (let i = 0; i < 60; i++) {
        let x = rnd() * s, y = rnd() * s;
        g.strokeStyle = 'rgba(30,22,18,.55)'; g.lineWidth = 1 + rnd() * 1.5;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 4; k++) { x += rnd() * 44 - 22; y += rnd() * 20; g.lineTo(x, y); }
        g.stroke();
      }
    },
    basalt(g, s) {
      grain(g, s, '#2e2724', ['#463b35', '#171211', '#54463e'], 3000, 9);
      for (let i = 0; i < 20; i++) {
        let x = rnd() * s, y = rnd() * s;
        g.strokeStyle = i % 3 ? '#c9481a' : '#ff9a2a'; g.lineWidth = 1 + rnd() * 1.6;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += rnd() * 30 - 15; y += rnd() * 30 - 15; g.lineTo(x, y); }
        g.stroke();
      }
    },
    marble(g, s) {
      grain(g, s, '#d9d2e4', ['#eee9f6', '#c3b9d6', '#ffffff'], 900, 20);
      for (let i = 0; i < 22; i++) {
        let x = rnd() * s, y = rnd() * s;
        g.strokeStyle = 'rgba(96,76,140,.4)'; g.lineWidth = .6 + rnd() * 1.6;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 9; k++) { x += rnd() * 50 - 14; y += rnd() * 36 - 18; g.lineTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = 'rgba(70,56,100,.55)'; g.lineWidth = 3;
      for (let k = 0; k <= s; k += s / 4) { g.strokeRect(k, -5, 0, s + 10); g.strokeRect(-5, k, s + 10, 0); }
    }
  };
  // ciuffi ritagliati (sfondo trasparente) per chiome, erba e fronde
  function card(name, draw) {
    if (!cache[name]) { const t = tex(make(256, draw), true); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; cache[name] = t; }
    return cache[name];
  }
  function leaf(g, x, y, a, l, w, color) {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l / 2, -w, l, 0); g.quadraticCurveTo(l / 2, w, 0, 0); g.fill();
    g.restore();
  }
  const LEAF = { oak: [98, 48, 34], autumn: [26, 74, 48], sakura: [343, 72, 80], pine: [155, 30, 24], palm: [105, 52, 34] };

  window.Tex = {
    get(name) {
      if (!cache[name]) {
        const c = make(512, painters[name]);
        cache[name] = { map: tex(c, true), normalMap: tex(normal(c, name === 'snow' ? 1.5 : 3.2)) };
      }
      return cache[name];
    },
    foliage(kind) {
      const [h, sat, l] = LEAF[kind];
      return card('leaf-' + kind, (g) => {
        for (let i = 0; i < 260; i++) {
          const a = rnd() * 6.3, d = Math.sqrt(rnd()) * 100;
          const color = `hsl(${h + rnd() * 18 - 9},${sat}%,${l + rnd() * 22 - 11}%)`;
          const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
          if (kind === 'pine') { g.strokeStyle = color; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 30 - 15, y + rnd() * 26); g.stroke(); }
          else leaf(g, x, y, rnd() * 6.3, 22 + rnd() * 12, 9, color);
        }
      });
    },
    frond() {
      return card('frond', (g) => {
        g.strokeStyle = '#5d6b22'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 128); g.lineTo(250, 128); g.stroke();
        for (let x = 8; x < 244; x += 7) for (const d of [-1, 1])
          leaf(g, x, 128, d * (1 - x / 500), 100 * Math.sin((x + 20) / 290 * Math.PI) + 10, 6, `hsl(${92 + rnd() * 20},55%,${24 + rnd() * 18}%)`);
      });
    },
    blades() {
      return card('blades', (g) => {
        for (let i = 0; i < 46; i++) {
          const x = 30 + rnd() * 196, h = 90 + rnd() * 160, bend = rnd() * 90 - 45;
          g.fillStyle = `hsl(${84 + rnd() * 26},${46 + rnd() * 20}%,${30 + rnd() * 26}%)`;
          g.beginPath(); g.moveTo(x - 5, 256); g.quadraticCurveTo(x, 256 - h * .6, x + bend, 256 - h); g.quadraticCurveTo(x + 6, 256 - h * .6, x + 6, 256); g.fill();
        }
      });
    },
    fur() {
      return cache.fur || (cache.fur = tex(make(256, (g, s) => {
        g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
        g.fillStyle = '#fff';
        for (let i = 0; i < 6500; i++) g.fillRect(rnd() * s, rnd() * s, 1.6, 1.6);
      })));
    },
    puff() {
      return cache.puff || (cache.puff = tex(make(128, (g, s) => {
        const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, s, s);
      }), true));
    }
  };
})();
