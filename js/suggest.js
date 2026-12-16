/* ===== js/suggest.js ===== */
/* suggest.js - 지난 기록에서 배워 입력을 미리 채운다.
   따로 학습을 돌리지 않는다. 앱을 켤 때마다 장부를 통째로 읽으므로 줄이 쌓일수록 저절로 나아진다 */
FILEV.suggest = CONFIG.APP_VERSION;

/** 가맹점 이름을 견줄 수 있게 다듬는다. 지점명과 괄호와 띄어쓰기를 털어 낸다 */
function normPlace(s) {
  return String(s || "").normalize("NFKC")
    .replace(/\(.*?\)/g, " ").replace(/[0-9]+호점|[0-9]+점/g, " ").replace(/주식회사|\(주\)/g, " ")
    .replace(/\u321C/g, " ")   /* 원문자 주. 기본 키보드에 없어 코드로 적는다 */
    .replace(/[^0-9A-Za-z가-힣]+/g, "").toLowerCase();
}
const SGX = { rev: -1, m: null, situ: null };
function placeIndex() {
  if (SGX.rev === S.rev && SGX.m) return SGX.m;
  const m = new Map();
  for (const r of S.rows) {
    if (r.amt <= 0) continue;              /* 환불 줄은 배움의 재료에서 뺀다. 보통 얼마를 쓰는 곳인지가 흐려진다 */
    const k = normPlace(r.place);
    if (!k) continue;
    const o = m.get(k) || { key: k, name: r.place, rows: [], last: "" };
    o.rows.push(r); o.name = r.place; o.last = r.date; m.set(k, o);
  }
  SGX.rev = S.rev; SGX.m = m; SGX.situ = null;
  return m;
}
/** 이 장소에서 가장 자주 적은 대분류. 순위표의 아이콘과 색에 쓴다 */
function placeBig(place) {
  const o = placeIndex().get(normPlace(place)), m = new Map();
  if (!o) return "기타";
  if (o.big === undefined) { o.rows.forEach(r => m.set(r.big, (m.get(r.big) || 0) + 1)); o.big = (Array.from(m.entries()).sort((a, b) => b[1] - a[1])[0] || ["기타"])[0] || "기타"; }
  return o.big;
}
/** 치는 동안 내미는 장소들. 앞이 맞는 것, 최근에 간 것이 먼저 */
function placeHits(q, raw) {
  const today = todayISO(), out = [];
  placeIndex().forEach(o => {
    const at = o.key.indexOf(q);
    if (at < 0 || o.name === raw) return;
    const days = Math.max(0, dayDiff(o.last, today));
    if (at > 0 && days > 700) return;
    out.push({ n: o.name, s: (at === 0 ? 3 : 1) * Math.log(2 + o.rows.length) / (1 + days / 200) });
  });
  return out.sort((a, b) => b.s - a.s).slice(0, 5).map(x => x.n);
}

/** 그 장소에서 예전에 무엇으로 적었나. 최근 것에 무게를 더 준다 */
function suggestFor(place, amt) {
  const key = normPlace(place);
  if (!key || key.length < 2) return null;
  const idx = placeIndex();
  let hits = idx.has(key) ? idx.get(key).rows : [];
  if (!hits.length) {
    /* 똑같지 않으면 앞뒤로 품은 이름까지 찾아본다 */
    idx.forEach(o => { if (o.key.length >= 2 && (o.key.indexOf(key) === 0 || key.indexOf(o.key) === 0)) hits = hits.concat(o.rows); });
    hits.sort((a, b) => a.date < b.date ? -1 : 1);
  }
  if (!hits.length) return null;
  const today = todayISO(), weight = r => 1 / (1 + Math.max(0, dayDiff(r.date, today)) / 540);   /* 한 해 반이 지나면 무게가 반쯤 */
  const top = field => {
    const m = new Map();
    for (const r of hits) if (r[field]) m.set(r[field], (m.get(r[field]) || 0) + weight(r));
    if (!m.size) return null;
    const a = Array.from(m.entries()).sort((x, y) => y[1] - x[1]), sum = a.reduce((t, x) => t + x[1], 0);
    return { v: a[0][0], share: a[0][1] / sum, alts: a.slice(1, 4).map(x => x[0]) };
  };
  const amts = hits.map(r => r.amt).sort((a, b) => a - b), med = amts[Math.floor(amts.length / 2)], details = [];
  for (let i = hits.length - 1; i >= 0 && details.length < 4; i--) { const d = (hits[i].detail || "").trim(); if (d && !/\(\d+\/\d+/.test(d) && !details.includes(d)) details.push(d); }
  return {
    n: hits.length, last: hits[hits.length - 1], sub: top("sub"), pay: top("pay"), situ: top("situ"), share: top("share"),
    median: med, details, odd: !!amt && hits.length >= 3 && Math.abs(amt - med) / Math.max(1, med) > 1.5,
  };
}

/* ---------- 끼니 ----------
   밥집은 그날 결제한 시각이 먼저다. 카페와 간식과 편의점은 시각과 상관없이 [간식] 으로 적어 왔으므로 지난 버릇을 따른다 */
const MEAL_TIME = /^(식비|배달|술\/유흥)$/;
function situByTime(time) {
  const h = parseInt(String(time || ""), 10);
  if (!/^\d{1,2}:\d{2}/.test(time || "")) return "";
  return h >= 5 && h < 10 ? "아침" : h >= 10 && h < 16 ? "점심" : h >= 16 && h < 21 ? "저녁" : "야식";
}
function situOfSub(sub) {
  if (SGX.rev !== S.rev || !SGX.situ) {
    placeIndex(); SGX.situ = new Map();
    for (const r of S.rows) { if (!r.situ || r.amt <= 0) continue; const m = SGX.situ.get(r.sub) || new Map(); m.set(r.situ, (m.get(r.situ) || 0) + 1); SGX.situ.set(r.sub, m); }
  }
  const m = SGX.situ.get(sub);
  if (!m) return "";
  const a = Array.from(m.entries()).sort((x, y) => y[1] - x[1]), t = a.reduce((s, x) => s + x[1], 0);
  return a[0][1] / t >= 0.7 ? a[0][0] : "";
}
function mealGuess(F) {
  const ok = v => ((S.meta && S.meta.situs) || []).includes(v);
  if (MEAL_TIME.test(bigOf(F.sub))) {
    const v = situByTime(F.time);
    if (v && ok(v)) return { v, why: F.time + " 결제라 " + josa(v, "으로/로") + " 봤습니다" };
    const s = F.sg && F.sg.situ;
    return s && s.share >= 0.75 && F.sg.n >= 3 && ok(s.v) ? { v: s.v, why: "이곳은 주로 " + s.v + "이었습니다" } : null;
  }
  const s = situOfSub(F.sub);
  return s && ok(s) ? { v: s, why: "" } : null;
}
