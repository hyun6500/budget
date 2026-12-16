/* ===== js/viz.js ===== */
/* viz.js - 그래프. 외부 라이브러리 없이 SVG 로 그린다.
   예전 그래프는 320 폭으로 그려 화면에 맞춰 늘렸다. 값은 어디에도 안 적혀 있었고 글씨는 늘어났다.
   이제 세 가지를 약속한다.
   1) 실제 폭을 재서 그린다. 폭이 바뀌면 다시 그린다
   2) 그래프 위에 읽기 줄이 늘 떠 있다. 누르거나 끌면 그 자리의 값이 읽기 줄에 나온다. 손가락이 값을 가리지 않는다
   3) 막대에는 들어가는 만큼 숫자를 직접 적고, 모든 값은 [표로 보기] 에 있다
   화면 파일은 viz({...}) 가 돌려주는 글을 그대로 끼워 넣으면 된다. 그리는 것은 화면에 붙은 뒤에 저절로 한다 */
FILEV.viz = CONFIG.APP_VERSION;

const VIZ = { n: 0, spec: new Map(), ctx: null, ro: null };
const isNumV = v => typeof v === "number" && isFinite(v);

function viz(spec) {
  const id = "v" + (++VIZ.n);
  VIZ.spec.set(id, spec);
  return '<figure class="viz" data-viz="' + id + '"' + (spec.label ? ' aria-label="' + esc(spec.label) + '"' : "") + ">" +
    '<figcaption class="vread" aria-live="polite"></figcaption>' +
    '<div class="vplot" style="height:' + vizH(spec) + 'px"></div>' +
    (spec.note ? '<p class="vnote">' + spec.note + "</p>" : "") +
    (spec.table === false ? "" : '<details class="vtab"><summary>표로 보기</summary></details>') + "</figure>";
}
function vizH(s) { return s.type === "heat" ? 96 : (s.h || 190); }

/* ---------- 글씨 폭 재기 ---------- */
function textW(t, px, bold) {
  if (!VIZ.ctx) VIZ.ctx = document.createElement("canvas").getContext("2d");
  VIZ.ctx.font = (bold ? "700 " : "500 ") + px + "px \"Pretendard Variable\", Pretendard, sans-serif";
  return VIZ.ctx.measureText(t).width;
}
/* 만 단위로 줄인 숫자. 3,172,383 은 317만, 그것도 안 들어가면 317 */
const manN = v => { const m = Math.abs(v) / 10000; return (v < 0 ? "-" : "") + (m >= 100 ? Math.round(m) : m >= 10 ? Math.round(m) : Math.round(m * 10) / 10).toLocaleString("ko-KR"); };
const shortWon = v => (v < 0 ? "-" : "") + wonS(v);

/* 보기 좋은 눈금 */
function niceTicks(lo, hi, n) {
  if (lo === hi) { hi = lo + 1; }
  const raw = (hi - lo) / Math.max(1, n || 3), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p, out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}
/* 위쪽 모서리만 둥근 막대. 음수면 아래쪽이 둥글다. 0 선에 닿는 쪽은 네모다 */
function barPath(x, y0, w, y1, r) {
  const h = Math.abs(y1 - y0), q = Math.min(r, w / 2, h), s = y1 < y0 ? -1 : 1;
  if (h < 0.5) return "M" + x + " " + y0 + "h" + w + "v" + (s * 0.5) + "h" + (-w) + "z";
  return "M" + x.toFixed(1) + " " + y0.toFixed(1) + "V" + (y1 - s * q).toFixed(1) + "Q" + x.toFixed(1) + " " + y1.toFixed(1) + " " + (x + q).toFixed(1) + " " + y1.toFixed(1) +
    "H" + (x + w - q).toFixed(1) + "Q" + (x + w).toFixed(1) + " " + y1.toFixed(1) + " " + (x + w).toFixed(1) + " " + (y1 - s * q).toFixed(1) + "V" + y0.toFixed(1) + "z";
}
const dayN = t => Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)) / 86400000;

/* ---------- 읽기 줄 ---------- */
function vizRead(fig, s, i) {
  const box = fig.querySelector(".vread");
  if (!box) return;
  if (s.read) { box.innerHTML = s.read(i); }
  else {
    const fmt = s.fmt || (v => won(v) + "원");
    const keys = s.series.map(se => {
      const v = se.v[i];
      if (s.type === "stack" && !v) return "";
      if (!isNumV(v)) return s.series.length > 1 ? '<span class="vk off"><i class="' + (se.as === "line" || s.type === "line" ? "ln" : "") + '" style="--c:' + se.color + '"></i>' + esc(se.name) + "</span>" : "";
      return '<span class="vk"><i class="' + (se.as === "line" || s.type === "line" ? "ln" : "") + (se.dash ? " ds" : "") + '" style="--c:' + se.color + '"></i>' +
        (se.name ? esc(se.name) + " " : "") + '<b class="num">' + esc(fmt(v)) + "</b></span>";
    });
    let sum = "";
    if (s.type === "stack") { const t = s.series.reduce((a, se) => a + (se.v[i] || 0), 0); sum = '<b class="vs num">' + esc(fmt(t)) + "</b>"; }
    const ex = s.extra ? s.extra(i) : "";
    box.innerHTML = '<span class="vt">' + esc(s.x[i].t || s.x[i].k) + "</span>" + sum +
      (s.series.length === 1 && !s.series[0].name ? '<b class="vs num">' + (isNumV(s.series[0].v[i]) ? esc(fmt(s.series[0].v[i])) : "기록 없음") + "</b>"
        : '<span class="vks">' + keys.join("") + "</span>") + (ex ? '<span class="vx">' + ex + "</span>" : "");
  }
  const lk = s.link && s.link(i);
  if (lk) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "vgo"; b.textContent = lk.text; b.onclick = lk.run;
    box.appendChild(b);
  }
  if (s.link) box.classList.add("lk");
  /* 값이 길어져 줄이 하나 늘면 그래프가 손가락 밑에서 밀린다. 한 번 늘어난 높이는 줄이지 않는다 */
  const h = box.offsetHeight;
  if (h > (s.rh || 0)) { s.rh = h; box.style.minHeight = h + "px"; }
}

/* ---------- 표 ---------- */
function vizTable(s) {
  const fmt = s.fmt || (v => won(v));
  if (s.type === "dots") return '<div class="tscroll"><table class="tbl"><tbody>' + s.pts.map(p => "<tr><td>" + esc(p.tip || "").split("\n").join('</td><td class="n">') + "</td></tr>").join("") + "</tbody></table></div>";
  if (s.type === "heat") {
    const a = s.cells.filter(c => c.v).slice().reverse().slice(0, 120);
    return '<div class="tscroll"><table class="tbl"><thead><tr><th>날짜</th><th class="n">쓴 돈</th></tr></thead><tbody>' +
      a.map(c => "<tr><td>" + c.k + " " + wdOf(c.k) + '</td><td class="n">' + won(c.v) + "</td></tr>").join("") + "</tbody></table></div>";
  }
  const many = s.series.length > 1, tot = s.type === "stack";
  const idx = s.x.map((x, i) => i).filter(i => s.series.some(se => isNumV(se.v[i])));
  if (s.time) idx.reverse();
  return '<div class="tscroll"><table class="tbl"><thead><tr><th></th>' + (tot ? '<th class="n">합계</th>' : "") +
    s.series.map(se => '<th class="n">' + esc(se.name || s.unit || "값") + "</th>").join("") + "</tr></thead><tbody>" +
    idx.map(i => "<tr><td>" + esc(s.x[i].t || s.x[i].k) + "</td>" +
      (tot ? '<td class="n"><b>' + esc(fmt(s.series.reduce((a, se) => a + (se.v[i] || 0), 0))) + "</b></td>" : "") +
      s.series.map(se => '<td class="n">' + (isNumV(se.v[i]) ? esc(fmt(se.v[i])) : "") + "</td>").join("") + "</tr>").join("") +
    "</tbody></table></div>";
}

/* ---------- 그리기 ---------- */
function vizDraw(fig) {
  const s = VIZ.spec.get(fig.dataset.viz), plot = fig.querySelector(".vplot");
  if (!s || !plot) return;
  const W = Math.floor(plot.clientWidth);
  if (!W) return;                                   /* 숨어 있는 판. 보일 때 다시 온다 */
  if (s.W !== W) { s.rh = 0; const r = fig.querySelector(".vread"); if (r) r.style.minHeight = ""; }
  s.W = W;
  if (s.type === "heat") return vizHeat(fig, s, plot, W);
  if (s.type === "dots") return vizDots(fig, s, plot, W);

  const H = vizH(s), n = s.x.length, fmt = s.short || shortWon;
  if (!n) { plot.innerHTML = '<div class="empty">그릴 값이 없습니다.</div>'; return; }
  const bars = s.series.filter(se => s.type !== "line" && se.as !== "line"), lines = s.series.filter(se => s.type === "line" || se.as === "line");
  const tot = s.type === "stack" ? s.x.map((x, i) => s.series.reduce((a, se) => a + Math.max(0, se.v[i] || 0), 0)) : null;
  const neg = s.type === "stack" ? s.x.map((x, i) => s.series.reduce((a, se) => a + Math.min(0, se.v[i] || 0), 0)) : null;
  const all = [].concat.apply([], s.series.map(se => se.v.filter(isNumV))).concat(tot || [], neg || [], (s.refs || []).map(r => r.y));
  let hi = Math.max.apply(null, all), lo = Math.min.apply(null, all);
  if (s.type !== "line" || s.zero !== false) { hi = Math.max(0, hi); lo = Math.min(0, lo); }
  else { const pd = (hi - lo) * 0.12 || Math.abs(hi) * 0.05 || 1; hi += pd; lo -= pd; }
  if (hi === lo) hi = lo + 1;

  /* 막대 위에 숫자가 들어가는가. 먼저 [317만], 안 되면 [317] 에 단위를 밑에 적고, 그래도 안 되면 큰 것과 고른 것만 */
  const LF = 10.5;
  let bw = W / n, lab = null, unitNote = "";
  if (bars.length === 1 || tot) {
    const vals = tot ? s.x.map((x, i) => tot[i] + neg[i]) : bars[0].v;
    const fit = f => Math.max.apply(null, vals.map(v => isNumV(v) && v ? textW(f(v), LF, true) : 0)) <= bw - 2;
    if (fit(fmt)) lab = { f: fmt, all: true };
    else if (!s.short && hi >= 100000 && fit(manN)) { lab = { f: manN, all: true }; unitNote = "단위 만원"; }
    else lab = { f: fmt, all: false };
    lab.vals = vals;
  }
  const pt = bars.length ? 20 : 12, pb = 20, ph = H - pt - pb - (lo < 0 && bars.length ? 14 : 0);
  const Y = v => pt + ph * (hi - v) / (hi - lo), y0 = Y(Math.max(lo, Math.min(hi, 0)));
  /* 눈금. 막대마다 숫자가 있으면 0 선만 긋는다. 아니면 왼쪽에 눈금 자리를 따로 비워 선과 글씨가 겹치지 않게 한다 */
  const allLab = !!(lab && lab.all), ticks = allLab ? [0] : niceTicks(lo, hi, 3), G = allLab ? 0 : Math.ceil(Math.max.apply(null, ticks.map(t => textW(fmt(t), LF)))) + 8;
  bw = (W - G) / n;
  let X;
  if (s.time) {
    const ds = s.x.map(x => dayN(x.d)), a = ds[0], b = ds[n - 1], L = G + (s.type === "line" ? 4 : bw / 2), R = W - (s.type === "line" ? 5 : bw / 2);
    X = i => b > a ? L + (R - L) * (ds[i] - a) / (b - a) : (L + R) / 2;
  } else X = s.type === "line" ? (i => n > 1 ? G + 4 + (W - G - 9) * i / (n - 1) : G + (W - G) / 2) : (i => G + bw * i + bw / 2);
  s.X = X; s.n = n;

  let g = "";
  ticks.forEach(t => {
    const y = Y(t);
    g += '<line class="' + (t === 0 ? "ax" : "gd") + '" x1="' + G + '" x2="' + W + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>';
    if (!allLab) g += '<text class="tk num" x="' + (G - 8) + '" y="' + (y + 3.6).toFixed(1) + '">' + esc(fmt(t)) + "</text>";
  });

  const cw = Math.min(s.bar || 26, Math.max(2, bw * (n > 20 ? 0.74 : 0.62)));
  if (s.type === "stack") {
    s.x.forEach((x, i) => {
      let up = 0, dn = 0, o = '<g class="bd" data-i="' + i + '">';
      s.series.forEach(se => {
        const v = se.v[i] || 0;
        if (!v) return;
        const a = v > 0 ? up : dn, b = a + v;
        if (v > 0) up = b; else dn = b;
        const top = Math.min(Y(a), Y(b)), h = Math.abs(Y(a) - Y(b));
        if (h < 0.6) return;
        o += '<rect x="' + (X(i) - cw / 2).toFixed(1) + '" width="' + cw.toFixed(1) + '" y="' + (top + (h > 4 ? 1 : 0)).toFixed(1) + '" height="' + (h > 4 ? h - 2 : h).toFixed(1) +
          '" rx="' + Math.min(2, h / 3).toFixed(1) + '" style="fill:' + se.color + '"' + (v < 0 ? ' opacity=".5"' : "") + "/>";
      });
      g += o + "</g>";
    });
  } else bars.forEach((se, bi) => {
    const k = bars.length, w = k > 1 ? Math.min(cw, bw * 0.8 / k) : cw;
    s.x.forEach((x, i) => {
      const v = se.v[i];
      if (!isNumV(v) || !v) return;
      const cx = k > 1 ? X(i) + (bi - (k - 1) / 2) * (w + 2) : X(i);
      g += '<path class="bd" data-i="' + i + '" d="' + barPath(cx - w / 2, y0, w, Y(v), 4) + '" style="fill:' + (v < 0 && !s.signed ? "var(--v-in)" : (x.c || se.color)) + '"/>';
    });
  });
  (s.refs || []).forEach(r => {
    const y = Y(r.y).toFixed(1);
    g += '<line class="rf" x1="' + G + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"/>';
  });
  lines.forEach(se => {
    const pts = se.v.map((v, i) => isNumV(v) ? [X(i), Y(v)] : null);
    let d = "", pen = false;
    pts.forEach((p, i) => {
      if (!p) { if (!s.time && !s.join) pen = false; return; }
      d += !pen ? "M" + p[0].toFixed(1) + " " + p[1].toFixed(1) : se.step ? "H" + p[0].toFixed(1) + "V" + p[1].toFixed(1) : "L" + p[0].toFixed(1) + " " + p[1].toFixed(1);
      pen = true;
    });
    if (se.area && pts.length > 1) {
      const a = pts.find(Boolean), z = pts.slice().reverse().find(Boolean);
      if (a && z) g += '<path class="ar" d="' + d + "L" + z[0].toFixed(1) + " " + y0.toFixed(1) + "L" + a[0].toFixed(1) + " " + y0.toFixed(1) + 'z" style="fill:' + se.color + '"/>';
    }
    g += '<path class="ln' + (se.dash ? " ds" : "") + (se.thin ? " th" : "") + '" d="' + d + '" style="stroke:' + se.color + '"/>';
    if (se.dot && pts.filter(Boolean).length <= 40) pts.forEach(p => { if (p) g += '<circle class="pt" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3" style="fill:' + se.color + '"/>'; });
  });
  /* 선 하나짜리는 들어가는 만큼 점마다 값을 적는다 */
  if (!bars.length && lines.length === 1 && s.labels) {
    let lastX = -99;
    lines[0].v.forEach((v, i) => {
      if (!isNumV(v)) return;
      const t = fmt(v), w = textW(t, LF, true), x = Math.max(w / 2, Math.min(W - w / 2, X(i)));
      if (x - w / 2 < lastX + 4) return;
      lastX = x + w / 2;
      g += '<text class="lb num" x="' + x.toFixed(1) + '" y="' + (Y(v) - 8).toFixed(1) + '">' + esc(t) + "</text>";
    });
  }
  const taken = [];
  if (lab) {
    const order = lab.vals.map((v, i) => [Math.abs(v || 0), i]).sort((a, b) => b[0] - a[0]);
    const show = lab.all ? null : new Set(order.slice(0, 2).map(x => x[1]));
    lab.vals.forEach((v, i) => {
      if (!isNumV(v) || !v) return;
      const base = tot ? tot[i] : v, t = lab.f(v), w = textW(t, LF, true), x = Math.max(w / 2, Math.min(W - w / 2, X(i))), ly = v < 0 && !tot ? Y(v) + 12 : Y(base) - 5;
      taken.push([x - w / 2, x + w / 2, ly - 10, ly + 2, 3], [X(i) - cw / 2, X(i) + cw / 2, Math.min(y0, Y(base)), Math.max(y0, Y(base)), 1]);
      g += '<text class="lb num' + (show && !show.has(i) ? " hid" : "") + '" data-i="' + i + '" x="' + x.toFixed(1) + '" y="' + ly.toFixed(1) + '">' + esc(t) + "</text>";
    });
  }
  /* 기준선 이름. 선 위아래로 훑어 막대와 숫자에 가장 덜 겹치는 자리에 놓는다 */
  (s.refs || []).forEach(r => {
    if (!r.name) return;
    const t = r.name + " " + fmt(r.y), w = textW(t, 11, true);
    let best = null;
    for (let x0 = G; x0 <= W - w; x0 += Math.max(4, bw / 2)) [Y(r.y) - 5, Y(r.y) + 13].forEach((y, k) => {
      if (y < 10 || y > H - pb - 2) return;
      const bad = taken.reduce((a, b) => a + (x0 < b[1] + 2 && x0 + w > b[0] - 2 && y - 10 < b[3] && y + 2 > b[2] ? b[4] : 0), 0) + k * 0.1;
      if (!best || bad <= best.bad) best = { x: x0, y, bad };
    });
    if (best) g += '<text class="rl num" x="' + (best.x + w).toFixed(1) + '" y="' + best.y.toFixed(1) + '">' + esc(t) + "</text>";
  });
  /* 가로축 글씨. 겹치지 않을 만큼만 */
  const xw = s.x.map(x => textW(x.k, 11)), need = Math.max.apply(null, xw) + 7;
  if (s.time) {
    let last = -99;
    (s.ticks || s.x.map((x, i) => ({ d: x.d, k: x.k }))).forEach(t => {
      const a = dayN(s.x[0].d), b = dayN(s.x[n - 1].d), d = dayN(t.d);
      if (d < a || d > b || b === a) return;
      const w = textW(t.k, 11), x = Math.max(w / 2, Math.min(W - w / 2, G + 4 + (W - G - 9) * (d - a) / (b - a)));
      if (x - w / 2 < last + 8) return;
      last = x + w / 2;
      g += '<text class="xl" x="' + x.toFixed(1) + '" y="' + (H - 5) + '">' + esc(t.k) + "</text>";
    });
  } else {
    const gap = s.type === "line" ? (W - G - 9) / Math.max(1, n - 1) : bw, step = Math.max(1, Math.ceil(need / gap));
    s.x.forEach((x, i) => {
      if ((n - 1 - i) % step) return;
      const w = xw[i], px = Math.max(w / 2, Math.min(W - w / 2, X(i)));
      g += '<text class="xl" data-i="' + i + '" x="' + px.toFixed(1) + '" y="' + (H - 5) + '">' + esc(x.k) + "</text>";
    });
  }
  plot.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" tabindex="0"' + (s.label ? ' aria-label="' + esc(s.label) + '"' : "") + ">" + g +
    '<line class="cx" y1="' + (pt - 6) + '" y2="' + (H - pb) + '" hidden/><g class="cd"></g></svg>' + (unitNote ? '<span class="vunit">' + unitNote + "</span>" : "");
  fig.classList.toggle("un", !!unitNote);

  s.paint = i => {
    s.i = i;
    /* 처음에는 다 제 색으로 둔다. 손을 댄 뒤에만 나머지를 흐린다 */
    plot.querySelectorAll(".bd").forEach(b => b.classList.toggle("dim", !!s.hot && +b.dataset.i !== i));
    plot.querySelectorAll(".lb[data-i], .xl[data-i]").forEach(b => b.classList.toggle("on", +b.dataset.i === i));
    if (lines.length) {
      const cx = plot.querySelector(".cx"), x = X(i).toFixed(1);
      cx.removeAttribute("hidden"); cx.setAttribute("x1", x); cx.setAttribute("x2", x);
      plot.querySelector(".cd").innerHTML = lines.map(se => isNumV(se.v[i]) ? '<circle cx="' + x + '" cy="' + Y(se.v[i]).toFixed(1) + '" r="4.5" style="fill:' + se.color + '"/>' : "").join("");
    }
    vizRead(fig, s, i);
  };
  const at = px => {
    if (s.type !== "line" && !s.time) return Math.max(0, Math.min(n - 1, Math.floor((px - G) / bw)));
    let best = 0, gap = 1e9;
    for (let i = 0; i < n; i++) { const d = Math.abs(X(i) - px); if (d < gap) { gap = d; best = i; } }
    return best;
  };
  vizBind(fig, s, plot, e => { const r = plot.getBoundingClientRect(); s.hot = true; s.paint(at(e.clientX - r.left)); }, k => { s.hot = true; s.paint(Math.max(0, Math.min(n - 1, s.i + k))); });
  const last = (() => { for (let i = n - 1; i >= 0; i--) if (s.series.some(se => isNumV(se.v[i]) && se.v[i])) return i; return n - 1; })();
  s.paint(s.i != null && s.i < n ? s.i : s.pick != null && s.pick >= 0 && s.pick < n ? s.pick : last);
}

/** 누르기, 끌기, 방향키. 세로로 미는 것은 화면 넘기기로 둔다(touch-action) */
function vizBind(fig, s, plot, go, step) {
  if (plot.dataset.on) { plot._go = go; plot._step = step; return; }
  plot.dataset.on = "1"; plot._go = go; plot._step = step;
  let down = false;
  plot.addEventListener("pointerdown", e => { down = true; plot._go(e); });
  plot.addEventListener("pointermove", e => { if (down || e.pointerType === "mouse") plot._go(e); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(k => plot.addEventListener(k, () => { down = false; }));
  plot.addEventListener("keydown", e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault(); e.stopPropagation(); plot._step(e.key === "ArrowLeft" ? -1 : 1);
  });
}

/* ---------- 흩뿌린 점 ----------
   pts = [{ x(숫자) 또는 d(날짜), y, r, color, tip }]. 정확히 맞히지 않아도 가장 가까운 점이 잡힌다 */
function vizDots(fig, s, plot, W) {
  const H = vizH(s), ps = s.pts.filter(p => isNumV(p.y) && (s.time ? p.d : isNumV(p.x)));
  if (!ps.length) { plot.innerHTML = '<div class="empty">그릴 값이 없습니다.</div>'; return; }
  const xv = p => s.time ? dayN(p.d) : p.x, pt = 12, pb = 20, fy = s.fy || shortWon;
  let x0 = Math.min.apply(null, ps.map(xv)), x1 = Math.max.apply(null, ps.map(xv));
  if (!s.time) x0 = Math.min(0, x0);
  if (x1 === x0) x1 = x0 + 1;
  const ys = ps.map(p => p.y).concat((s.refs || []).map(r => r.y));
  let lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
  const pad = (hi - lo) * 0.1 || Math.abs(hi) * 0.1 || 1;
  hi += pad; lo = s.zero ? Math.min(0, lo - (lo < 0 ? pad : 0)) : Math.max(lo >= 0 ? 0 : -1e15, lo - pad);
  const tk = niceTicks(lo, hi, 3), G = Math.ceil(Math.max.apply(null, tk.map(t => textW(fy(t), 10.5)))) + 8, X = v => G + 9 + (W - G - 18) * (v - x0) / (x1 - x0), Y = v => pt + (H - pt - pb) * (hi - v) / (hi - lo);
  let g = "";
  tk.forEach(t => {
    const y = Y(t);
    g += '<line class="' + (t === 0 ? "ax" : "gd") + '" x1="' + G + '" x2="' + W + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/><text class="tk num" x="' + (G - 8) + '" y="' + (y + 3.6).toFixed(1) + '">' + esc(fy(t)) + "</text>";
  });
  (s.refs || []).forEach(r => {
    const y = Y(r.y);
    g += '<line class="rf" x1="' + G + '" x2="' + W + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"' + (r.color ? ' style="stroke:' + r.color + '"' : "") + "/>";
  });
  ps.forEach((p, i) => { g += '<circle class="pt" data-i="' + i + '" cx="' + X(xv(p)).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) + '" r="' + (p.r || 4.5) + '" style="fill:' + p.color + '"/>'; });
  /* 기준선 이름. 점에 가장 덜 가리는 자리 */
  (s.refs || []).forEach(r => {
    if (!r.name) return;
    const w = textW(r.name, 11, true);
    let best = null;
    for (let x = G; x <= W - w; x += 12) [Y(r.y) - 5, Y(r.y) + 13].forEach((y, k) => {
      if (y < 10 || y > H - pb - 2) return;
      const bad = ps.reduce((a, p) => { const px = X(xv(p)), py = Y(p.y), q = (p.r || 4.5) + 2; return a + (px + q > x && px - q < x + w && py + q > y - 10 && py - q < y + 2 ? 1 : 0); }, 0) + k * 0.1 +
        (s.refs || []).reduce((a, o) => { const oy = Y(o.y); return a + (o !== r && oy > y - 11 && oy < y + 3 ? 0.6 : 0); }, 0);
      if (!best || bad <= best.bad) best = { x, y, bad };
    });
    if (best) g += '<text class="rl num" x="' + (best.x + w).toFixed(1) + '" y="' + best.y.toFixed(1) + '">' + esc(r.name) + "</text>";
  });
  (s.xt || []).forEach((t, i, a) => {
    const v = s.time ? dayN(t.d) : t.x;
    if (v < x0 || v > x1) return;
    const w = textW(t.k, 11);
    g += '<text class="xl" x="' + Math.max(w / 2, Math.min(W - w / 2, X(v))).toFixed(1) + '" y="' + (H - 5) + '">' + esc(t.k) + "</text>";
  });
  plot.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" tabindex="0">' + g + "</svg>";
  s.paint = i => {
    s.i = i;
    plot.querySelectorAll(".pt").forEach(c => c.classList.toggle("on", +c.dataset.i === i));
    const L = String(ps[i].tip || "").split("\n");
    fig.querySelector(".vread").innerHTML = '<span class="vt">' + esc(L[0]) + "</span>" + (L[1] ? '<b class="vs num">' + esc(L[1]) + "</b>" : "") + (L.length > 2 ? '<span class="vx">' + esc(L.slice(2).join(" / ")) + "</span>" : "");
  };
  vizBind(fig, s, plot, e => {
    const r = plot.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    let best = 0, gap = 1e9;
    ps.forEach((p, i) => { const d = Math.hypot(X(xv(p)) - px, (Y(p.y) - py) * 0.8); if (d < gap) { gap = d; best = i; } });
    s.paint(best);
  }, k => s.paint(Math.max(0, Math.min(ps.length - 1, s.i + k))));
  s.paint(s.i != null && s.i < ps.length ? s.i : s.pick != null ? s.pick : ps.length - 1);
}

/* ---------- 잔디 ---------- cells = [{ k: 날짜, v }] 일요일부터 시작하는 주 단위 */
function vizHeat(fig, s, plot, W) {
  const wk = Math.ceil(s.cells.length / 7), gp = W > 560 ? 3 : 1.5, c = (W - gp * (wk - 1)) / wk, H = Math.round(c * 7 + gp * 6 + 16);
  plot.style.height = H + "px";
  const nz = s.cells.map(x => x.v).filter(v => v > 0).sort((a, b) => a - b), q = p => nz.length ? nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] : 0;
  const t = [q(.25), q(.5), q(.75), q(.92)], lv = v => v < 0 ? "n" : !v ? 0 : v <= t[0] ? 1 : v <= t[1] ? 2 : v <= t[2] ? 3 : v <= t[3] ? 4 : 5;
  let g = "", mon = "", last = -99;
  s.cells.forEach((x, i) => {
    const col = Math.floor(i / 7), row = i % 7, px = col * (c + gp), py = 14 + row * (c + gp);
    g += '<rect class="h' + lv(x.v) + '" data-i="' + i + '" x="' + px.toFixed(1) + '" y="' + py.toFixed(1) + '" width="' + c.toFixed(1) + '" height="' + c.toFixed(1) + '" rx="' + (c > 8 ? 2 : 1) + '"/>';
    if (x.k.slice(8) === "01" && px > last + 26) { last = px; mon += '<text class="xl st" x="' + px.toFixed(1) + '" y="9">' + (+x.k.slice(5, 7)) + "월</text>"; }
  });
  plot.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" tabindex="0" class="heat">' + mon + g + "</svg>";
  s.n = s.cells.length;
  s.paint = i => {
    s.i = i;
    const o = plot.querySelector(".hs"); if (o) o.classList.remove("hs");
    const el = plot.querySelector('rect[data-i="' + i + '"]'); if (el) el.classList.add("hs");
    vizRead(fig, s, i);
  };
  vizBind(fig, s, plot, e => {
    const r = plot.getBoundingClientRect(), col = Math.floor((e.clientX - r.left) / (c + gp)), row = Math.floor((e.clientY - r.top - 14) / (c + gp));
    s.paint(Math.max(0, Math.min(s.n - 1, Math.max(0, Math.min(wk - 1, col)) * 7 + Math.max(0, Math.min(6, row)))));
  }, k => s.paint(Math.max(0, Math.min(s.n - 1, s.i + k))));
  s.paint(s.i != null ? s.i : s.n - 1);
}

/* ---------- 화면에 붙은 그래프를 그린다 ---------- */
function vizMount(root) {
  (root || document).querySelectorAll(".viz").forEach(fig => {
    if (fig.dataset.ok) return;
    const plot = fig.querySelector(".vplot");
    if (!plot || !plot.clientWidth) return;
    fig.dataset.ok = "1";
    vizDraw(fig);
    if (!VIZ.ro && typeof ResizeObserver === "function") VIZ.ro = new ResizeObserver(es => es.forEach(e => {
      const f = e.target.closest(".viz"), s = f && VIZ.spec.get(f.dataset.viz);
      if (s && e.target.clientWidth && Math.abs(e.target.clientWidth - (s.W || 0)) > 1) vizDraw(f);
    }));
    if (VIZ.ro) VIZ.ro.observe(plot);
    const tab = fig.querySelector(".vtab");
    if (tab) tab.addEventListener("toggle", () => {
      if (!tab.open || tab.dataset.ok) return;
      tab.dataset.ok = "1"; tab.insertAdjacentHTML("beforeend", vizTable(VIZ.spec.get(fig.dataset.viz)));
    });
  });
  /* 화면에서 사라진 그래프의 자료를 버린다 */
  if (VIZ.spec.size > 80) { const live = new Set($$(".viz").map(f => f.dataset.viz)); VIZ.spec.forEach((v, k) => { if (!live.has(k)) VIZ.spec.delete(k); }); }
}
/* 낮과 밤을 바꿔도 색은 CSS 변수라 저절로 따라온다. 글꼴이 늦게 오면 글씨 폭이 달라지므로 한 번 다시 그린다 */
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => $$(".viz[data-ok]").forEach(vizDraw));

/* ==========================================================================
   화면 파일이 쓰는 짧은 이름들
   ========================================================================== */
const ymLong = ym => ym.slice(2, 4) + "년 " + (+ym.slice(5, 7)) + "월";
/* 해가 바뀌는 달에만 해를 붙인다 */
const ymTick = (ym, i) => (i === 0 || ym.slice(5) === "01") ? ym.slice(2, 4) + "." + (+ym.slice(5, 7)) : String(+ym.slice(5, 7));

/** 세로 막대 하나짜리. pts = [{ key, mine, color, t, hi }] */
function barsHTML(pts, opt) {
  const o = opt || {};
  if (!pts.length) return '<div class="empty">그릴 값이 없습니다.</div>';
  const hi = pts.findIndex(p => p.hi);
  return viz(Object.assign({
    type: "bars", x: pts.map(p => ({ k: String(p.key), t: p.t || String(p.key), c: p.color })),
    series: [{ name: o.name || "", color: o.color || "var(--v-out)", v: pts.map(p => p.mine) }], pick: hi >= 0 ? hi : undefined,
  }, o));
}
/** 달마다 쌓은 막대. getter(달, 이름) */
function stackHTML(months, series, opt) {
  if (!months.length) return '<div class="empty">그릴 값이 없습니다.</div>';
  return viz(Object.assign({ type: "stack", x: months.map((m, i) => typeof m === "string" ? { k: ymTick(m, i), t: ymLong(m) } : m), series }, opt || {}));
}
/** 날짜에 비례하는 꺾은선. series = [{ name, color, dash, step, dot, pts: [{ t, y }] }]
    기록 간격이 들쭉날쭉한 자산 기록은 같은 간격으로 놓으면 기울기가 거짓말을 한다 */
function timeChart(series, opt) {
  const o = opt || {}, ok = p => p && /^\d{4}-\d{2}-\d{2}/.test(p.t || "") && isNumV(p.y);
  const days = Array.from(new Set([].concat.apply([], series.map(s => s.pts.filter(ok).map(p => p.t.slice(0, 10)))))).sort();
  if (!days.length) return '<div class="empty">그릴 값이 없습니다.</div>';
  const tk = [], y0 = +days[0].slice(0, 4), y1 = +days[days.length - 1].slice(0, 4), long = y1 - y0 >= 2;
  for (let y = y0; y <= y1; y++) for (let m = 1; m <= 12; m += long ? 12 : 1) tk.push({ d: y + "-" + pad2(m) + "-01", k: long || m === 1 ? (long ? y + "" : String(y).slice(2) + ".1") : String(m) + "월" });
  return viz(Object.assign({
    type: "line", time: true, zero: false, x: days.map(d => ({ d, k: d.slice(2, 7).replace("-", "."), t: d.slice(2).replace(/-/g, ".") })), ticks: tk,
    series: series.filter(s => s.pts.some(ok)).map(s => {
      const m = new Map(s.pts.filter(ok).map(p => [p.t.slice(0, 10), p.y]));
      let prev = null;
      return { name: s.name || "", color: s.color, dash: s.dash, step: s.step, dot: s.dot,
        v: days.map(d => { if (m.has(d)) { prev = m.get(d); return prev; } return s.step && prev != null ? prev : null; }) };
    }),
  }, o));
}
/** 잔디. map = 날짜마다 쓴 돈 */
function heatHTML(map, nDays, cnt) {
  const end = new Date(todayISO() + "T00:00:00"), start = new Date(end), cells = [];
  start.setDate(start.getDate() - (nDays || 371) + 1); start.setDate(start.getDate() - start.getDay());
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
    cells.push({ k, v: map.get(k) || 0 });
  }
  return viz({
    type: "heat", cells, label: "날마다 쓴 돈",
    read: i => {
      const c = cells[i], n = cnt ? cnt.get(c.k) || 0 : 0;
      return '<span class="vt">' + c.k.slice(2).replace(/-/g, ".") + " " + wdOf(c.k) + "</span>" +
        (c.v ? '<b class="vs num">' + won(Math.abs(c.v)) + "원" + (c.v < 0 ? " 돌려받음" : "") + "</b>" : '<b class="vs off">안 쓴 날</b>') + (n ? '<span class="vx">' + n + "건</span>" : "");
    },
    link: i => cells[i].v ? { text: "그날 보기", run: () => openDay(cells[i].k) } : null,
    note: '<span class="hleg">적음' + [1, 2, 3, 4, 5].map(k => '<i class="h' + k + '"></i>').join("") + "많음</span>",
  });
}

/* ---------- 한 줄로 나눈 막대 ----------
   전체를 몇 갈래로 나눴는지 한눈에 보는 것. 도넛 대신 쓴다. 바로 아래 목록에 이름과 금액이 있을 때만 쓴다 */
function splitBar(parts) {
  const ps = parts.filter(p => p.v > 0), t = ps.reduce((a, p) => a + p.v, 0);
  if (!t) return "";
  return '<div class="split">' + ps.map(p => '<i style="flex:' + (p.v / t).toFixed(4) + " 1 0;background:" + p.color + '" data-tip="' + esc(won(p.v) + "원\n" + p.name + " " + Math.round(p.v / t * 100) + "%") + '"></i>').join("") + "</div>";
}
