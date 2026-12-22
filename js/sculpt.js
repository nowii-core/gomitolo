/* Scultura procedurale: forme fuse (SDF) trasformate in mesh lisce (surface nets) */
(function () {
  const T = THREE;
  const len = Math.hypot;
  // ellissoide
  const ell = (c, r) => (x, y, z) => {
    x -= c[0]; y -= c[1]; z -= c[2];
    const a = len(x / r[0], y / r[1], z / r[2]), b = len(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
    return b ? a * (a - 1) / b : -Math.min(...r);
  };
  // capsula con raggio che cambia da un capo all'altro
  const limb = (a, b, ra, rb) => (x, y, z) => {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz)));
    return len(x - a[0] - bx * t, y - a[1] - by * t, z - a[2] - bz * t) - (ra + (rb - ra) * t);
  };

  function mesh(shapes, blend, paint, res = 56) {
    const f = (x, y, z) => {
      let d = shapes[0](x, y, z);
      for (let i = 1; i < shapes.length; i++) {
        const e = shapes[i](x, y, z), h = Math.max(blend - Math.abs(d - e), 0) / blend;
        d = Math.min(d, e) - h * h * blend * .25;
      }
      return d;
    };
    const B = 1.1, step = 2 * B / res, N = res + 1;
    const val = new Float32Array(N * N * N);
    for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
      val[i + N * (j + N * k)] = f(i * step - B, j * step - B, k * step - B);
    const pos = [], nor = [], col = [], uv = [], idx = [], cell = new Int32Array(res * res * res).fill(-1);
    const color = new T.Color();
    const at = (i, j, k) => val[i + N * (j + N * k)];
    // un vertice per ogni cella attraversata dalla superficie
    for (let k = 0; k < res; k++) for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let a = 0; a < 3; a++) for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) {
        const p = [i, j, k], q = [i, j, k];
        p[(a + 1) % 3] += u; p[(a + 2) % 3] += v;
        q[(a + 1) % 3] += u; q[(a + 2) % 3] += v; q[a] += 1;
        const d0 = at(...p), d1 = at(...q);
        if ((d0 < 0) === (d1 < 0)) continue;
        const t = d0 / (d0 - d1);
        sx += p[0] + (q[0] - p[0]) * t; sy += p[1] + (q[1] - p[1]) * t; sz += p[2] + (q[2] - p[2]) * t; n++;
      }
      if (!n) continue;
      const x = sx / n * step - B, y = sy / n * step - B, z = sz / n * step - B, e = .012;
      cell[i + res * (j + res * k)] = pos.length / 3;
      pos.push(x, y, z);
      const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
      const l = len(gx, gy, gz) || 1;
      nor.push(gx / l, gy / l, gz / l);
      paint(color, x, y, z);
      col.push(color.r, color.g, color.b);
      uv.push(Math.atan2(x, z) / 6.283 * 3, y * 2.2);
    }
    const v = (i, j, k) => cell[i + res * (j + res * k)];
    const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();
    function tri(a, b, c) {
      va.fromArray(pos, a * 3); vb.fromArray(pos, b * 3).sub(va); vc.fromArray(pos, c * 3).sub(va);
      vb.cross(vc);
      const out = vb.x * nor[a * 3] + vb.y * nor[a * 3 + 1] + vb.z * nor[a * 3 + 2];
      idx.push(a, out > 0 ? b : c, out > 0 ? c : b);
    }
    for (let k = 1; k < res; k++) for (let j = 1; j < res; j++) for (let i = 1; i < res; i++)
      for (let a = 0; a < 3; a++) {
        const p = [i, j, k], q = [i, j, k]; q[a] += 1;
        if ((at(...p) < 0) === (at(...q) < 0)) continue;
        const u = [0, 0, 0], w = [0, 0, 0]; u[(a + 1) % 3] = 1; w[(a + 2) % 3] = 1;
        const A = v(i, j, k), Bb = v(i - u[0], j - u[1], k - u[2]), D = v(i - w[0], j - w[1], k - w[2]);
        const C = v(i - u[0] - w[0], j - u[1] - w[1], k - u[2] - w[2]);
        if (A < 0 || Bb < 0 || C < 0 || D < 0) continue;
        tri(A, Bb, C); tri(A, C, D);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  window.Sculpt = { ell, limb, mesh };
})();
