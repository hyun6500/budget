/* ===== js/charts.js ===== */
/* charts.js - 갈라지는 막대, 만기 타임라인, 사각형 지도, 눌러서 값 보기.
   막대와 선과 점과 잔디는 viz.js 에 있다 */
FILEV.charts = CONFIG.APP_VERSION;
/* ---------- 좌우로 갈라지는 막대 (손익) ---------- */
function divergeBars(items, opt) {
  const o = opt || {};
  if (!items.length) return '<div class="empty">그릴 값이 없습니다.</div>';
  const mx = Math.max(1, ...items.map(i => Math.abs(i.v)));
  return '<div class="dvg">' + items.map(i => {
    const p = Math.abs(i.v) / mx * 50;
    const pos = i.v >= 0;
    return '<div class="dv"><div class="k">' + esc(i.key) + "</div>" +
      '<div class="track"><i style="' + (pos ? "left:50%" : "right:50%") + ";width:" + p.toFixed(1) + "%;background:" +
      (pos ? "var(--jade)" : "var(--coral)") + '"></i><b class="mid"></b></div>' +
      '<div class="v" style="color:' + (pos ? "var(--jade)" : "var(--coral)") + '">' +
      (pos ? "+" : "-") + won(Math.abs(i.v)) + (o.sub ? '<em>' + esc(o.sub(i)) + "</em>" : "") + "</div></div>";
  }).join("") + "</div>";
}

/* ---------- 만기 타임라인 ---------- */
function timelineHTML(items) {
  if (!items.length) return "";
  const mx = Math.max(1, ...items.map(i => i.days == null ? 0 : Math.max(0, i.days)));
  const amx = Math.max(1, ...items.map(i => i.amt || 0));
  return '<div class="tline">' + items.map(i => {
    const d = i.days == null ? null : Math.max(0, i.days);
    const left = d == null ? 0 : d / mx * 88;
    const w = 6 + (i.amt || 0) / amx * 10;
    const soon = d != null && d <= 45;
    return '<div class="tl"><div class="k">' + esc(i.name) + "</div>" +
      '<div class="track"><i style="left:' + left.toFixed(1) + "%;width:" + w.toFixed(1) + "%;background:" +
      (soon ? "var(--coral)" : "var(--gold)") + '"></i></div>' +
      '<div class="v">' + (d == null ? "-" : d + "일") + "</div></div>";
  }).join("") + '<div class="tlfoot"><span>오늘</span><span>' + mx + "일 뒤</span></div></div>";
}

/* ---------- 넓이가 값인 사각형 지도 (treemap) ----------
   칸이 정사각형에 가깝도록 나누는 squarified 방식(Bruls, Huizing, van Wijk 2000).
   x, y, w, h 는 같은 단위. 값이 0 이하인 것은 자리를 받지 않는다(null) */
function squarify(vals, x, y, w, h) {
  const out = new Array(vals.length).fill(null);
  const idx = vals.map((v, i) => i).filter(i => vals[i] > 0).sort((a, b) => vals[b] - vals[a]);
  const total = idx.reduce((s, i) => s + vals[i], 0);
  if (!total || !(w > 0) || !(h > 0)) return out;
  const scale = (w * h) / total;
  let rest = idx.map(i => ({ i, a: vals[i] * scale }));
  let rx = x, ry = y, rw = w, rh = h;
  const worst = (row, side) => {
    const s = row.reduce((t, r) => t + r.a, 0), mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a));
    return Math.max(side * side * mx / (s * s), (s * s) / (side * side * mn));
  };
  while (rest.length) {
    const side = Math.min(rw, rh);
    const row = [rest[0]];
    let k = 1;
    while (k < rest.length && worst(row.concat(rest[k]), side) <= worst(row, side)) { row.push(rest[k]); k++; }
    rest = rest.slice(k);
    const s = row.reduce((t, r) => t + r.a, 0);
    if (rw >= rh) {                      /* 넓으면 왼쪽에 세로 한 줄 */
      const cw = rest.length ? s / rh : rw;
      let cy = ry;
      row.forEach(r => { const ch = r.a / cw; out[r.i] = { x: rx, y: cy, w: cw, h: ch }; cy += ch; });
      rx += cw; rw -= cw;
    } else {                             /* 높으면 위에 가로 한 줄 */
      const ch = rest.length ? s / rw : rh;
      let cx = rx;
      row.forEach(r => { const cw = r.a / ch; out[r.i] = { x: cx, y: ry, w: cw, h: ch }; cx += cw; });
      ry += ch; rh -= ch;
    }
  }
  return out;
}
/** groups = [{ key, cls, items: [{ name, v, cls, label, tip, open }] }]
    무리마다 먼저 자리를 나누고, 그 안에서 항목을 나눈다. 같은 무리는 붙어 있고 같은 색이다.
    칸 사이는 2px 바탕색 틈. 글씨가 칸에 안 들어가면 fitTreemaps 가 지운다(잘라 보이지 않게) */
function treemapHTML(groups, opt) {
  const o = opt || {};
  const R = o.ratio || 1.7, W = 100 * R, H = 100;
  const gs = groups.filter(g => g.items.some(i => i.v > 0));
  if (!gs.length) return '<div class="empty">그릴 값이 없습니다.</div>';
  const gRect = squarify(gs.map(g => g.items.reduce((s, i) => s + Math.max(0, i.v), 0)), 0, 0, W, H);
  const pct = (a, b) => (a / b * 100).toFixed(3) + "%";
  let s = '<div class="tmap" style="aspect-ratio:' + R + '"' + (o.label ? ' role="img" aria-label="' + esc(o.label) + '"' : "") + ">";
  gs.forEach((g, gi) => {
    const r = gRect[gi];
    if (!r) return;
    const iRect = squarify(g.items.map(i => i.v), r.x, r.y, r.w, r.h);
    g.items.forEach((it, ii) => {
      const c = iRect[ii];
      if (!c) return;
      s += '<div class="tm ' + (it.cls || g.cls || "") + '" style="left:calc(' + pct(c.x, W) + " + 1px);top:calc(" + pct(c.y, H) +
        " + 1px);width:calc(" + pct(c.w, W) + " - 2px);height:calc(" + pct(c.h, H) + ' - 2px)"' +
        (it.tip ? ' data-tip="' + esc(it.tip) + '"' : "") + (it.open ? ' data-open="' + esc(it.open) + '"' : "") + ' tabindex="0">' +
        '<span class="tl"><b>' + esc(it.name) + "</b>" + (it.label ? "<em>" + esc(it.label) + "</em>" : "") + "</span></div>";
    });
  });
  return s + "</div>";
}
/** 칸에 안 들어가는 글씨를 지운다. 이름만이라도 들어가면 이름만 남긴다. 잘린 글씨는 보이지 않게 */
function fitTreemap(box) {
  box.querySelectorAll(".tm").forEach(c => {
    c.classList.remove("nolab", "noem", "sm");
    const t = c.querySelector(".tl");
    if (!t || !c.clientWidth) return;
    /* 칸 안이 넘치면 scroll 크기가 client 크기보다 커진다. 이름은 띄어쓰기에서 줄을 바꿔 들어갈 수 있다.
       안 들어가면 글씨를 줄이고, 그래도 안 되면 숫자를 빼고, 그래도 안 되면 글씨를 지운다(누르면 뜬다) */
    const fits = () => c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth + 1;
    if (fits()) return;
    c.classList.add("sm");
    if (fits()) return;
    c.classList.add("noem");
    if (!fits()) c.classList.add("nolab");
  });
}
const TMAP_RO = typeof ResizeObserver === "function" ? new ResizeObserver(es => es.forEach(e => fitTreemap(e.target))) : null;
function fitTreemaps(root) {
  (root || document).querySelectorAll(".tmap").forEach(m => {
    fitTreemap(m);
    if (!m.dataset.fit) { m.dataset.fit = "1"; if (TMAP_RO) TMAP_RO.observe(m); }
  });
}

/* ---------- 눌러서 값 보기 ----------
   그래프 값은 예전에 SVG <title> 로만 있어 휴대폰에서는 볼 수 없었다.
   data-tip 이 달린 것을 누르면(마우스는 올리면) 작은 상자에 값을 띄운다. 첫 줄이 굵게 나온다.
   data-open 이 달린 것은 누르면 제 할 일(상세 창)을 하므로 누를 때는 띄우지 않는다.
   글은 textContent 로 넣는다. 시트에서 온 이름이 섞이므로 HTML 로 넣지 않는다 */
const TIP = { el: null, cur: null };
function tipShow(t, x, y) {
  if (!TIP.el) {
    TIP.el = document.createElement("div");
    TIP.el.id = "viztip"; TIP.el.setAttribute("role", "status"); TIP.el.hidden = true;
    document.body.appendChild(TIP.el);
  }
  if (TIP.cur && TIP.cur !== t) TIP.cur.classList.remove("tipon");
  TIP.cur = t; t.classList.add("tipon");
  TIP.el.textContent = "";
  String(t.getAttribute("data-tip") || "").split("\n").forEach((line, i) => {
    const e = document.createElement(i ? "span" : "b"); e.textContent = line; TIP.el.appendChild(e);
  });
  TIP.el.hidden = false;
  const r = TIP.el.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
  let left = x - r.width / 2, top = y - r.height - 14;
  if (top < 8) top = y + 18;
  left = Math.max(8, Math.min(vw - r.width - 8, left));
  top = Math.max(8, Math.min(vh - r.height - 8, top));
  TIP.el.style.left = left + "px"; TIP.el.style.top = top + "px";
}
function tipHide() {
  if (TIP.cur) TIP.cur.classList.remove("tipon");
  TIP.cur = null;
  if (TIP.el) TIP.el.hidden = true;
}
if (typeof document !== "undefined" && document.addEventListener) {
  const tipOf = e => e.target && e.target.closest ? e.target.closest("[data-tip]") : null;
  document.addEventListener("click", e => {
    const t = tipOf(e);
    if (t && !t.hasAttribute("data-open")) tipShow(t, e.clientX, e.clientY);
    else tipHide();
  });
  document.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const t = tipOf(e);
    if (t) { if (t !== TIP.cur || TIP.el.hidden) tipShow(t, e.clientX, e.clientY); else { TIP.el.style.left = Math.max(8, Math.min(window.innerWidth - TIP.el.offsetWidth - 8, e.clientX - TIP.el.offsetWidth / 2)) + "px"; } }
    else if (TIP.cur) tipHide();
  });
  document.addEventListener("focusin", e => {
    const t = tipOf(e);
    if (t) { const r = t.getBoundingClientRect(); tipShow(t, r.left + r.width / 2, r.top); }
  });
  document.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target && e.target.hasAttribute && e.target.hasAttribute("data-open")) { e.preventDefault(); e.target.click(); }
  });
  /* 창 안(상세 창의 시트)에서 밀어도 닫히게 capture 로 듣는다. scroll 은 거품이 일지 않는다 */
  document.addEventListener("scroll", tipHide, { passive: true, capture: true });
}
