/* ===== js/widgets.js ===== */
/* widgets.js - 화면 여기저기서 쓰는 조각. 막대, 순위 목록, 달력, 세그먼트, 창 머리. */
FILEV.widgets = CONFIG.APP_VERSION;

function segHTML(items, cur, attr) {
  return '<div class="seg" role="tablist">' + items.map(([k, n]) =>
    '<button role="tab" aria-selected="' + (k === cur) + '" class="' + (k === cur ? "on" : "") + '" data-' + attr + '="' + esc(k) + '">' + n + "</button>").join("") + "</div>";
}
/** 창의 제목과 한 줄 설명 */
function sheetHead(title, desc) {
  return '<div class="shead"><h2>' + title + "</h2>" + (desc ? "<p>" + desc + "</p>" : "") + "</div>";
}
/** 판 하나. 제목과 오른쪽 설명 */
function cardHTML(title, hint, body, cls) {
  return '<section class="card' + (cls ? " " + cls : "") + '"><div class="sec"><h2>' + title + "</h2>" + (hint ? '<span class="hint">' + hint + "</span>" : "") + "</div>" + body + "</section>";
}

/** 이중 막대. 채운 부분이 내 몫, 옅은 부분이 전액 */
function dbar(mine, full, max, color) {
  /* 환불 줄은 값이 음수다. 폭은 절댓값으로 그리고 색만 갈라 준다 */
  const neg = (mine || 0) < 0, mx = Math.abs(max || 0);
  const p = v => mx ? Math.max(0, Math.min(100, Math.abs(v || 0) / mx * 100)).toFixed(1) : 0;
  return '<div class="dbar' + (neg ? " neg" : "") + '"' + (color && !neg ? ' style="--c:' + color + '"' : "") + '><i class="full" style="width:' + p(full == null ? mine : full) +
    '%"></i><i class="mine" style="width:' + p(mine) + '%"></i></div>';
}

/** 증감. 지출이 늘면 붉게, 줄면 옥색으로. 거꾸로 봐야 할 때는 invert */
function deltaBadge(v, invert) {
  if (v == null || !isFinite(v)) return "";
  const p = Math.round(v * 100);
  if (p === 0) return '<span class="delta flat">그대로</span>';
  const worse = invert ? p < 0 : p > 0;
  return '<span class="delta ' + (worse ? "up" : "down") + ' num">' + (p > 0 ? "+" : "") + p.toLocaleString("ko-KR") + "%</span>";
}

/** 순위 목록. 이름과 금액이 한 줄, 그 아래 얇은 막대와 작은 설명 */
function rankList(items, max, opt) {
  const o = opt || {};
  if (!items.length) return '<div class="empty">아직 기록이 없습니다.</div>';
  const mx = Math.abs(max || items[0].mine || 1) || 1;
  return '<div class="rows">' + items.map(it => {
    const neg = it.mine < 0, c = o.color ? o.color(it) : "var(--v-out)", chip = o.noIcon ? "" : iconChip(o.icon ? o.icon(it) : it.key, c);
    return '<div class="row' + (chip ? " hasic" : "") + '"' + (o.click ? ' role="button" tabindex="0" data-k="' + esc(it.key) + '"' : "") + ">" + chip +
      '<div class="nm">' + esc(it.key) + (neg ? ' <span class="rfchip">환불</span>' : "") + "</div>" +
      '<div class="amt num' + (neg ? " pos" : "") + '">' + (o.val ? o.val(it) : won(it.mine)) + "</div>" +
      '<div class="bar">' + dbar(it.mine, o.full === false ? it.mine : it.amt, mx, c) + "</div>" +
      '<div class="meta">' + (o.unit === "" ? "" : "<span>" + it.n + (o.unit || "건") + "</span>") +
      (it.amt > it.mine && o.full !== false ? "<span>전액 " + won(it.amt) + "</span>" : "") +
      (o.extra ? "<span>" + o.extra(it) + "</span>" : "") + "</div></div>";
  }).join("") + "</div>";
}

/** 달력. 날마다 쓴 돈을 칸에 적는다. 칸을 누르면 그날 줄이 열린다 */
function calendar(ym, rs) {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7), first = new Date(y, m - 1, 1), last = new Date(y, m, 0).getDate(), byDay = {}, use = {};
  rs.filter(isOut).forEach(r => { const d = +r.date.slice(8, 10); byDay[d] = (byDay[d] || 0) + r.mine; });
  S.rows.concat(S.future).forEach(r => { if (r.use && r.use.slice(0, 7) === ym && r.use !== r.date) use[+r.use.slice(8, 10)] = 1; });
  const mx = Math.max(1, ...Object.values(byDay).map(Math.abs)), today = todayISO();
  let s = '<div class="cal">' + WD.map((w, i) => '<div class="h' + (i === 0 ? " sun" : i === 6 ? " sat" : "") + '">' + w + "</div>").join("");
  for (let i = 0; i < first.getDay(); i++) s += "<div></div>";
  for (let d = 1; d <= last; d++) {
    const v = byDay[d] || 0, iso = ym + "-" + pad2(d), wd = new Date(y, m - 1, d).getDay(), hol = holidayOf(iso);
    s += '<button type="button" class="d' + (v ? " has" : "") + (v < 0 ? " neg" : "") + ((hol || wd === 0) ? " sun" : wd === 6 ? " sat" : "") + (iso === today ? " today" : "") + (iso > today ? " later" : "") +
      '" data-day="' + iso + '" aria-label="' + m + "월 " + d + "일" + (hol ? " " + esc(hol) : "") + (v ? " " + won(v) + "원" : "") + '">' +
      '<span class="n">' + d + (use[d] ? '<i class="ud" title="쓰는 날"></i>' : "") + "</span>" +
      (v ? '<span class="v num">' + (v < 0 ? "-" : "") + wonS(v) + '</span><i class="fill" style="width:' + Math.max(8, Math.abs(v) / mx * 100).toFixed(0) + '%"></i>' : "") + "</button>";
  }
  return s + "</div>";
}
