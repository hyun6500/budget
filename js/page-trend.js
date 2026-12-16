/* ===== js/page-trend.js ===== */
/* page-trend.js - 추이. 최근 열두 달이나 한 해를 골라 본다. 모든 막대와 줄은 눌러서 그 값을 만든 기록까지 내려갈 수 있다 */
FILEV.trend = CONFIG.APP_VERSION;

const TR = { mode: "12", rank: "big", all: false };   /* mode: "12" 최근 열두 달, "24" 두 해, 또는 연도 */
const RANKS = [["big", "대분류"], ["sub", "소분류"], ["place", "장소"], ["with", "누구와"], ["pay", "결제수단"]];

function renderTrend() {
  const box = $("#spendBody"), cur = ymOf(todayISO()), ys = years().filter(y => y <= yOf(todayISO())).reverse();
  if (!["12", "24"].includes(TR.mode) && !ys.includes(TR.mode)) TR.mode = "12";
  const roll = +TR.mode < 100, months = (roll ? Array.from({ length: +TR.mode }, (_, i) => shiftYM(cur, -(+TR.mode - 1 - i))) : Array.from({ length: 12 }, (_, i) => TR.mode + "-" + pad2(i + 1))).filter(m => m <= cur);
  const st = months.map(monthStat), used = st.filter(s => s.n), done = used.filter(s => s.ym < cur), avg = done.length ? done.reduce((a, s) => a + s.out, 0) / done.length : 0;
  const tot = used.reduce((a, s) => a + s.out, 0), inc = used.reduce((a, s) => a + s.inc, 0), inM = new Set(months), rs = S.rows.filter(r => isOut(r) && inM.has(r.ym));
  const name = TR.mode === "12" ? "최근 열두 달" : TR.mode === "24" ? "최근 두 해" : TR.mode + "년";

  const chips = '<div class="chips">' + [["12", "열두 달"], ["24", "두 해"]].concat(ys.map(y => [y, y])).map(([k, n]) => chipB("m", k, n, TR.mode === k)).join("") + "</div>";
  const hero = '<div class="card hero"><span class="eyebrow">' + name + ' 쓴 돈</span><div class="big num">' + won(tot) + '<span class="won">원</span></div><div class="sub"><span>달 평균 <b class="num">' + won(avg) + '</b></span><span>들어온 돈 <b class="num">' + won(inc) + '</b></span><span>남은 돈 <b class="num' + (inc - tot < 0 ? " neg" : "") + '">' + won(inc - tot) + "</b></span>" + (inc ? "<span>저축률 <b>" + Math.round((inc - tot) / inc * 100) + "%</b></span>" : "") + "</div></div>";

  const toMonth = i => ({ text: "원장 보기", run: () => { pickMonth(months[i], true); goTab("ledger"); } });
  const bars = cardHTML("달마다 쓴 돈", "", barsHTML(st.map((s, i) => ({ key: ymTick(s.ym, i), t: ymLong(s.ym), mine: s.n ? s.out : null })), {
    h: 200, label: "달마다 쓴 돈", refs: avg ? [{ y: Math.round(avg), name: "평균" }] : [], link: toMonth,
    extra: i => { const p = i ? st[i - 1].out : monthStat(shiftYM(months[0], -1)).out, d = pct(st[i].out, p); return (months[i] === cur ? "아직 끝나지 않은 달" : d == null ? "" : "앞 달보다 " + (d > 0 ? "+" : "") + Math.round(d * 100) + "%") + ", " + st[i].n + "건"; } }) +
    '<p class="foot">평균은 끝난 달 ' + done.length + "개로 냈습니다.</p>");

  const flow = cardHTML("들어오고 나간 돈", "", viz({
    type: "line", h: 200, label: "들어오고 나간 돈", x: st.map((s, i) => ({ k: ymTick(s.ym, i), t: ymLong(s.ym) })), link: toMonth,
    series: [{ name: "들어온 돈", color: "var(--v-in)", dot: true, v: st.map(s => s.n ? s.inc : null) }, { name: "쓴 돈", color: "var(--v-out)", dot: true, v: st.map(s => s.n ? s.out : null) }, { name: "남은 돈", color: "var(--ink2)", dash: true, v: st.map(s => s.n ? s.left : null) }],
  }));

  const by = new Map();
  rs.forEach(r => { const k = r.ym + "|" + bundleOf(r.big); by.set(k, (by.get(k) || 0) + r.mine); });
  const stack = cardHTML("무엇에 쓴 돈인가", "", stackHTML(months, BUNDLES.filter(b => months.some(m => by.get(m + "|" + b.id))).map(b => ({ name: b.id, color: bundleColor(b.id), v: months.map(m => by.get(m + "|" + b.id) || 0) })), { h: 210, label: "달마다 무엇에 썼나", link: toMonth }));

  /* 순위. 하나의 목록을 여러 눈으로 본다 */
  const keyOf = { big: r => r.big || "기타", sub: r => r.sub, place: r => r.place.trim(), with: null, pay: r => r.pay || "안 적음" };
  let list, pick;
  if (TR.rank === "with") {
    const m = new Map();
    rs.forEach(r => splitNames(r.with).map(canonName).filter(isPerson).forEach(n => { const o = m.get(n) || { key: n, n: 0, mine: 0, amt: 0 }; o.n++; o.mine += r.mine; o.amt += r.amt; m.set(n, o); }));
    list = Array.from(m.values()).sort((a, b) => b.mine - a.mine); pick = k => rs.filter(r => splitNames(r.with).map(canonName).includes(k));
  } else { list = byKey(rs, keyOf[TR.rank]); pick = k => rs.filter(r => keyOf[TR.rank](r) === k); }
  const ic = { big: it => it.key, sub: it => bigOf(it.key) || "기타", place: it => placeBig(it.key), with: () => "사람", pay: () => "" }[TR.rank], n = TR.all ? 60 : 10;
  const rank = cardHTML("순위", "누르면 줄이 나옵니다", '<div class="chips">' + RANKS.map(([k, t]) => chipB("rk", k, t, TR.rank === k)).join("") + "</div>" +
    rankList(list.slice(0, n), list[0] && list[0].mine, { click: true, icon: ic, color: it => TR.rank === "with" ? "var(--c5)" : TR.rank === "pay" ? "var(--c1)" : colorOf(ic(it)), extra: it => "달 평균 " + won(it.mine / Math.max(1, used.length)) + "</span><span>건당 " + won(it.mine / it.n) }) +
    (list.length > 10 ? '<button class="btn ghost sm morebtn" id="rkAll">' + (TR.all ? "접기" : Math.min(60, list.length) + "개까지 보기") + "</button>" : "") +
    (TR.rank === "with" ? '<p class="foot">동행을 적은 줄만 셉니다. 여럿이면 사람마다 한 번씩 셉니다.</p>' : ""));

  box.innerHTML = chips + '<div class="cols"><div class="wide">' + hero + "</div>" + bars + stack + flow + rank + "</div>";
  $$("[data-m]", box).forEach(c => c.onclick = () => { TR.mode = c.dataset.m; renderTrend(); });
  $$("[data-rk]", box).forEach(c => c.onclick = () => { const y = window.scrollY; TR.rank = c.dataset.rk; TR.all = false; renderTrend(); window.scrollTo(0, y); });
  $$("[data-k]", box).forEach(b => b.onclick = () => openSlice(b.dataset.k, pick(b.dataset.k), name));
  const a = $("#rkAll", box); if (a) a.onclick = () => { const y = window.scrollY; TR.all = !TR.all; renderTrend(); window.scrollTo(0, y); };
}
