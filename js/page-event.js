/* ===== js/page-event.js ===== */
/* page-event.js - 기록실 > 여행. 여행 모두를 견주고, 여행 한 번을 연다.
   한 번의 일을 건ID 하나로 묶는다. 이름은 사람이 읽는 것이고 가르는 것은 번호다. 이름이 똑같아도 다른 여행이다.
   만들기, 고치기, 묶기, 캘린더에서 찾기는 event-edit.js 에 있다 */
FILEV.event = CONFIG.APP_VERSION;

const EV = { gap: 7, side: "", rel: "", reg: "", bare: false, n: 12, open: 0, off: new Set(), mk: {}, cal: null, calBusy: false, inside: "" };

/* ---------- 아직 어느 여행인지 모르는 줄 ----------
   날짜 간격으로 잘라 덩어리를 만든다. 예약은 여행보다 몇 달 앞서고 두 여행이 붙기도 하므로 어디까지나 후보다 */
function looseTripRows() {
  const x = runChecks().find(c => c.c.id === "trip");
  return (x ? x.rs : []).slice().sort((a, b) => a.date < b.date ? -1 : 1);
}
function eventCandidates() {
  const out = [];
  let cur = [];
  looseTripRows().forEach(r => { if (cur.length && dayDiff(cur[cur.length - 1].date, r.date) > EV.gap) { out.push(cur); cur = []; } cur.push(r); });
  if (cur.length) out.push(cur);
  return out.map(c => ({ rows: c, key: c[0].no, from: c[0].date, to: c[c.length - 1].date, mine: sumMine(c), places: Array.from(new Set(c.map(r => r.place).filter(Boolean))) })).reverse();
}

/* ---------- 여행끼리 ---------- */
/** 기간이 겹치는 다른 여행. 같은 여행을 둘로 만든 것일 때가 많다. 끝난 날 바로 다음 여행을 떠난 것은 겹친 것이 아니다 */
function tripTwins(e) {
  if (!e.known || e.kind === "행사") return [];
  return allEvents().filter(x => x.id !== e.id && x.known && x.kind !== "행사" && x.from <= e.to && x.to >= e.from &&
    (dayDiff(x.from > e.from ? x.from : e.from, x.to < e.to ? x.to : e.to) > 0 || x.days === 1 || e.days === 1));
}
/** 같은 곳인지 가리는 말. 제주도와 광역시는 통째로 한 곳, 나머지는 시마다 */
const placeKeys = e => [].concat.apply([], e.places.map(p => p.c.length && (p.out || (DO_CITIES[p.top] || "").split(" ").length > 2) ? p.c.map(x => ({ k: p.top + " " + x.city, t: x.city })) : p.top ? [{ k: p.top, t: p.top }] : []));
/** 이 여행 동안 적었는데 묶이지 않은 줄. 무엇이 여행에 딸릴 만한지는 시트 [입력 규칙] 의 여행 칸이 정한다.
    집에 있는 동생이 낸 살림은 가족 여행이 아니면 뺀다 */
function looseInside(e) {
  if (!e.known || e.kind === "행사") return [];
  const fam = /^(가족|동생)$/.test(e.rel);
  return S.rows.concat(S.future).filter(r => { const d = r.use || r.date; return d >= e.from && d <= e.to && isOut(r) && r.amt > 0 && !evKey(r) && askOf(r.sub).trip > 0 && (fam || !/^동생/.test(r.share)) && !CKSKIP.has("in", r.no); });
}
/** 여행에서 돈이 간 데를 넷으로. 옛 줄은 분류가 거의 [여행예약] 이라 적힌 말도 함께 본다 */
const TRIP_PARTS = [["묵기", "var(--c7)"], ["타기", "var(--c1)"], ["먹기", "var(--c2)"], ["그 밖", "var(--c0)"]];
function tripPart(r) {
  const t = r.place + " " + r.detail;
  if (r.sub === "숙박") return "묵기";
  if (/^(식비|카페\/간식|배달|술\/유흥|편의점\/마트)$/.test(r.big) || /^(식당|음료\/디저트)$/.test(r.sub)) return "먹기";
  if (r.big === "교통" || /^(항공|이동수단)$/.test(r.sub)) return "타기";
  if (/숙소|호텔|호스텔|펜션|게하|게스트하우스|리조트|\d박 (숙소|비용)/.test(t)) return "묵기";
  return /비행기|항공|KTX|기차|열차|지하철|버스|택시|주유|톨비|렌트|리무진|모노레일|유람선| 배$/.test(t) ? "타기" : "그 밖";
}

/** 제목을 세 토막으로. 앞의 [국내] 와 끝의 (w.누구) 는 흐리게 */
function titleHTML(name) {
  const m = String(name || "").match(/^(\[(?:국내|해외)\])?\s*(.*?)(\s*\((?:w\.[^()]*|혼자)\))?$/);
  return (m[1] ? '<i class="sd">' + esc(m[1]) + "</i> " : "") + esc(m[2]) + (m[3] ? ' <i class="sd">' + esc(m[3].trim()) + "</i>" : "");
}
/** 누구와. 모임은 괄호 속 사람까지 */
const whoLong = names => names.map(n => membersOf(n).length ? bareName(n) + " (" + membersOf(n).join(", ") + ")" : callName(n)).join(", ");
const tripPast = e => !e.from || e.from <= todayISO();

/* ---------- 어디로 다녔나 ----------
   시도 열일곱을 실제 자리에 가깝게 늘어놓는다. 지도를 그리지 않아도 어디에 자주 갔고 어디가 비었는지 보인다 */
const TILES = ["인천", "서울", "경기도", "강원도", "충청남도", "세종", "충청북도", "경상북도", "전라북도", "대전", "대구", "울산", "전라남도", "광주", "경상남도", "부산", "", "제주도"];
const doShort = t => t.replace(/^(.).([남북])도$/, "$1$2").replace(/^(강원|경기|제주)도$/, "$1");
const visitStep = n => n >= 8 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1;
function regionCard(trips) {
  const by = new Map();
  trips.forEach(e => e.tops.forEach(p => { const o = by.get(p.top) || { n: 0, out: p.out }; o.n++; by.set(p.top, o); }));
  if (!by.size) return "";
  const cell = t => {
    if (!t) return "<span></span>";
    const o = by.get(t);
    return o ? '<button type="button" class="rg v' + visitStep(o.n) + (EV.reg === t ? " on" : "") + '" data-rg="' + t + '" aria-pressed="' + (EV.reg === t) + '" aria-label="' + t + " " + o.n + '번"><b>' + doShort(t) + '</b><span>' + o.n + "</span></button>" : '<div class="rg"><b>' + doShort(t) + "</b><span>0</span></div>";
  };
  /* 서울은 사는 곳이라 안 간 곳으로 세지 않는다 */
  const sixteen = TILES.filter(t => t && t !== "서울"), been = sixteen.filter(t => by.has(t)).length, rest = Array.from(by.entries()).filter(([t]) => !TILES.includes(t)).sort((a, b) => b[1].n - a[1].n), none = sixteen.filter(t => !by.has(t));
  return cardHTML("어디로 다녔나", "숫자는 간 횟수", '<div class="rgs">' + TILES.map(cell).join("") + "</div>" +
    '<div class="rgl"><i class="v1"></i>1번<i class="v2"></i>2, 3번<i class="v3"></i>4~7번<i class="v4"></i>8번부터</div>' +
    (rest.length ? '<div class="chips wrap" style="margin-top:12px">' + rest.map(([t, o]) => chipB("rg", t, esc(t), EV.reg === t, o.n + "번")).join("") + "</div>" : "") +
    '<p class="foot">서울을 뺀 열여섯 시도 가운데 ' + been + "곳에 다녀왔습니다." + (none.length && none.length < 9 ? " 아직 안 간 곳은 " + none.map(doShort).join(", ") + " 입니다." : "") + " 두 곳을 들른 여행은 양쪽에 셉니다. 누르면 그곳 여행만 나옵니다.</p>");
}

/* ---------- 여행 모두 ---------- */
function tripRow(e, mx) {
  const past = tripPast(e), st = e.kind === "행사" && !e.known;
  return '<div class="row can jny" role="button" tabindex="0" data-ev="' + esc(e.id) + '"><div class="nm">' + titleHTML(e.name) + '</div><div class="amt num' + (e.n ? "" : " keep off") + '">' + (e.n ? won(e.mine) : past ? "기록 없음" : "아직 없음") + "</div>" +
    (e.n ? '<div class="bar">' + dbar(e.mine, e.mine, mx, "var(--c1)") + "</div>" : "") +
    '<div class="meta"><span>' + esc(st ? "늘 있는 일" : spanLabel(e.from, e.to)) + "</span>" + (e.n ? "<span>" + e.n + "건</span>" : "") + (e.known && e.n && e.days > 1 ? "<span>하루 " + won(e.perDay) + "</span>" : "") +
    (e.who.some(n => membersOf(n).length) || e.kind === "행사" && e.who.length ? "<span>" + esc(whoLong(e.who)) + "</span>" : "") + (e.memo ? '<span class="mm">' + esc(e.memo) + "</span>" : "") + "</div></div>";
}
function renderTrips() {
  const box = $("#hallBody"), all = allEvents(), trips = all.filter(e => e.kind !== "행사"), fest = all.filter(e => e.kind === "행사"), left = looseTripRows();
  const past = trips.filter(tripPast), spent = trips.filter(e => e.mine > 0), known = spent.filter(e => e.known), sum = (a, f) => a.reduce((t, e) => t + f(e), 0), total = sum(spent, e => e.mine), days = sum(known, e => e.days);
  const of = s => past.filter(e => e.side === s).length, bare = past.filter(e => !e.n), twin = trips.find(e => tripTwins(e).length);
  const hero = '<div class="card hero"><span class="eyebrow">여행에 쓴 돈</span><div class="big num">' + won(total) + '<span class="won">원</span></div><div class="sub"><span><b>' + past.length + "</b>번</span>" + (of("해외") ? "<span>국내 <b>" + of("국내") + "</b>, 해외 <b>" + of("해외") + "</b></span>" : "") +
    (spent.length ? '<span>한 번에 <b class="num">' + won(total / spent.length) + "</b></span>" : "") + (days ? '<span>하루에 <b class="num">' + won(sum(known, e => e.mine) / days) + "</b></span>" : "") + "</div></div>";
  const note = (t, id, b) => '<div class="todo"><span class="ti">' + t + '</span><div class="aact"><button class="lnk" id="' + id + '">' + b + "</button></div></div>";
  const todo = (left.length ? note("여행으로 분류됐는데 어느 여행인지 모르는 줄이 <b>" + left.length + "건</b>(" + won(sumMine(left)) + "원) 있습니다. 위 합계에는 들어 있지 않습니다.", "evGroup", "골라 주기") : "") +
    (bare.length ? note("쓴 돈이 하나도 안 적힌 여행이 <b>" + bare.length + "번</b> 있습니다.", "evBare", EV.bare ? "모두 보기" : "그것만 보기") : "") +
    (twin ? note("기간이 겹치는 여행이 있습니다. <b>" + esc(twin.short) + "</b>, " + esc(spanLabel(twin.from, twin.to)) + ". 같은 여행이면 합칠 수 있습니다.", "evTwin", "살펴보기") : "");

  const yOf = e => (e.from || "20" + e.id.slice(1, 3)).slice(0, 4), ys = Array.from(new Set(trips.map(yOf))).sort(), inY = y => trips.filter(e => yOf(e) === y);
  const yearCard = ys.length > 1 ? cardHTML("해마다", "떠난 해 기준", barsHTML(ys.map(y => ({ key: y.slice(2), t: y + "년", mine: sum(inY(y), e => e.mine) })), { h: 160, color: "var(--c1)", label: "해마다 여행에 쓴 돈", extra: i => "여행 " + inY(ys[i]).length + "번" })) : "";

  const by = new Map();
  trips.forEach(e => { const o = by.get(e.rel) || { key: e.rel, all: 0, n: 0, sum: 0, days: 0, dm: 0 }; o.all++; if (e.mine > 0) { o.n++; o.sum += e.mine; if (e.known) { o.days += e.days; o.dm += e.mine; } } by.set(e.rel, o); });
  const rels = Array.from(by.values()).sort((a, b) => (a.key === "모름") - (b.key === "모름") || b.all - a.all), paid = rels.filter(k => k.n).sort((a, b) => b.sum / b.n - a.sum / a.n);
  const relCard = paid.length > 1 ? cardHTML("누구와 갔을 때", "한 번 평균, 내 몫", rankList(paid.map(k => ({ key: k.key, mine: Math.round(k.sum / k.n), amt: 0, n: k.n })), Math.max(...paid.map(k => k.sum / k.n)), {
    noIcon: true, full: false, unit: "번", color: () => "var(--c1)", extra: it => { const k = by.get(it.key); return "모두 " + won(k.sum) + (k.days ? "</span><span>하루 " + won(k.dm / k.days) : ""); } })) : "";

  if (EV.rel && !by.has(EV.rel)) EV.rel = "";
  if (EV.reg && !trips.some(e => e.tops.some(p => p.top === EV.reg))) EV.reg = "";
  if (EV.bare && !bare.length) EV.bare = false;
  const list = trips.filter(e => (!EV.side || e.side === EV.side) && (!EV.rel || e.rel === EV.rel) && (!EV.reg || e.tops.some(p => p.top === EV.reg)) && (!EV.bare || (!e.n && tripPast(e)))), mx = Math.max(1, ...list.map(e => e.mine)), cut = list.slice(0, EV.n);
  const picked = EV.side || EV.rel || EV.reg || EV.bare, cnt = s => trips.filter(e => e.side === s).length;
  let y0 = "";
  const rows = cut.map(e => { const y = yOf(e), a = list.filter(x => yOf(x) === y), h = y === y0 ? "" : '<div class="yh"><b>' + y + "년</b><span>" + a.length + "번</span>" + (sum(a, x => x.mine) ? '<span class="num">' + won(sum(a, x => x.mine)) + "</span>" : "") + "</div>"; y0 = y; return h + tripRow(e, mx); }).join("");
  const listCard = '<section class="card" id="evList"><div class="sec"><h2>여행 하나씩</h2><span class="hint">' + (picked ? list.length + "번 골라 보는 중" : "최근 것부터") + '</span></div><div class="chips">' + chipB("es", "", "모두", !picked, trips.length) + (cnt("해외") ? ["국내", "해외"].map(k => chipB("es", k, k, EV.side === k, cnt(k))).join("") : "") +
    rels.map(r => chipB("er", r.key, esc(r.key), EV.rel === r.key, r.all)).join("") + "</div>" + (EV.reg ? '<div class="chips wrap" style="margin:-4px 0 10px">' + chipB("rg", EV.reg, esc(EV.reg) + "만 보는 중", true, "풀기") + "</div>" : "") +
    (rows ? '<div class="rows">' + rows + "</div>" : '<div class="empty">고른 조건에 맞는 여행이 없습니다.</div>') + (list.length > cut.length ? '<button class="btn ghost sm morebtn" id="evMore">옛 여행 ' + (list.length - cut.length) + "번 더 보기</button>" : "") +
    '<div class="btnrow"><button class="btn ghost sm" id="evNew" style="flex:1">새 여행 만들기</button><button class="btn ghost sm" id="evCal" style="flex:1">캘린더에서 찾기</button></div></section>';
  const festCard = fest.length ? cardHTML("행사와 늘 있는 일", "여행 합계에 안 들어갑니다", '<div class="rows">' + fest.map(e => tripRow(e, Math.max(1, ...fest.map(x => x.mine)))).join("") + "</div>") : "";

  box.innerHTML = '<div class="cols"><div class="wide">' + hero + todo + "</div>" + regionCard(past) + listCard + relCard + yearCard + festCard + "</div>";
  /* 고른 칩이 오른쪽 밖에 있으면 보이는 데로 민다 */
  const lit = $("#evList .chips .chip.on", box); if (lit && lit.offsetLeft + lit.offsetWidth > lit.parentNode.clientWidth) lit.parentNode.scrollLeft = lit.offsetLeft - 60;
  const on = (id, f) => { const n = $(id, box); if (n) n.onclick = f; }, again = () => { const y = window.scrollY; renderTrips(); window.scrollTo(0, y); }, toList = () => { renderTrips(); const n = $("#evList"); if (n) window.scrollTo(0, n.getBoundingClientRect().top + window.scrollY - 60); };
  on("#evGroup", () => openGrouper()); on("#evNew", () => openEventEdit("")); on("#evCal", () => openCalFind());
  on("#evBare", () => { EV.bare = !EV.bare; EV.side = EV.rel = EV.reg = ""; EV.n = 12; toList(); }); on("#evTwin", () => openEventDetail(twin.id)); on("#evMore", () => { EV.n += 40; again(); });
  $$("[data-es]", box).forEach(b => b.onclick = () => { const k = b.dataset.es; if (!k) EV.side = EV.rel = EV.reg = "", EV.bare = false; else EV.side = EV.side === k ? "" : k; again(); });
  $$("[data-er]", box).forEach(b => b.onclick = () => { EV.rel = EV.rel === b.dataset.er ? "" : b.dataset.er; again(); });
  $$("[data-rg]", box).forEach(b => b.onclick = () => { const was = EV.reg; EV.reg = EV.reg === b.dataset.rg ? "" : b.dataset.rg; if (was || !EV.reg) again(); else toList(); });
  $$("[data-ev]", box).forEach(b => b.onclick = () => openEventDetail(b.dataset.ev));
}

/* ---------- 여행 한 번 ---------- */
/** more 가 참이면 줄을 끝까지 편다 */
function openEventDetail(id, more) {
  const e = eventStat(id);
  if (!e) return toast("그 여행을 찾지 못했습니다");
  const outs = e.rows.filter(isOut), subs = byKey(outs, r => r.sub), before = e.known ? sumMine(outs, r => (r.use || r.date) < e.from) : 0, after = e.known ? sumMine(outs, r => (r.use || r.date) > e.to) : 0, fest = e.kind === "행사";
  const ds = []; if (e.known) for (let d = e.from; d <= e.to && ds.length < 31; d = addDays(d, 1)) ds.push(d);
  /* 늘 있는 일은 기간이 없다. 날마다 대신 해마다 본다 */
  const st = fest && !e.known && !e.loose, ys = st ? byKey(outs, r => (r.use || r.date).slice(0, 4)).sort((a, b) => a.key < b.key ? -1 : 1) : [];
  const bars = e.known && outs.length ? (before ? [{ key: "미리", t: "떠나기 전에 낸 것", mine: before }] : []).concat(ds.map(d => ({ key: (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), t: (+d.slice(5, 7)) + "월 " + (+d.slice(8, 10)) + "일 " + wdOf(d), mine: sumMine(outs, r => (r.use || r.date) === d) })), after ? [{ key: "뒤", t: "다녀온 뒤 정산", mine: after }] : []) : [];
  const others = allEvents().filter(x => x.id !== id && x.kind === e.kind && x.rel === e.rel && x.side === e.side && x.known && x.mine > 0), avg = others.length ? others.reduce((a, x) => a + x.mine, 0) / others.reduce((a, x) => a + x.days, 0) : 0;
  const twins = tripTwins(e), inside = looseInside(e), ask = fest ? "" : e.who.find(n => n !== "혼자" && !relOf(n, e.from) && !membersOf(n).length) || "";
  const parts = TRIP_PARTS.map(([k, c]) => ({ name: k, color: c, v: sumMine(outs, r => tripPart(r) === k) })).filter(p => p.v > 0), psum = parts.reduce((a, p) => a + p.v, 0);
  /* 연인과 간 여행을 열었을 때 다른 연인과 간 여행은 내밀지 않는다 */
  const others2 = allEvents().filter(x => x.id !== id && x.kind !== "행사" && !(e.rel === "연인" && x.rel === "연인" && x.who.join() !== e.who.join()));
  const keys = fest ? [] : placeKeys(e), seen = keys.map(p => ({ t: p.t, l: others2.filter(x => placeKeys(x).some(y => y.k === p.k)) })).filter(x => x.l.length), same = Array.from(new Set([].concat.apply([], seen.map(x => x.l)))).sort((a, b) => a.from < b.from ? 1 : -1);
  const rows = e.rows.slice().sort((a, b) => ((a.use || a.date) < (b.use || b.date) ? -1 : 1) * (st ? -1 : 1)), cap = more || rows.length <= 45 ? rows.length : 30;
  const line = [e.known ? spanLabel(e.from, e.to) : fest ? "늘 있는 일" : spanLabel(e.from, e.to), /\(/.test(e.area || "") || fest ? e.area : "", e.who.some(n => membersOf(n).length) || fest ? whoLong(e.who) : ""].filter(Boolean).map(esc).join(", ");
  openModal(sheetHead(titleHTML(e.name), line + (e.memo ? "<br>" + esc(e.memo) : "")) +
    '<div class="card hero" style="padding:0 0 16px"><div class="big num" style="font-size:32px">' + won(e.mine) + '<span class="won">원</span></div><div class="sub"><span>' + e.n + "건</span>" + (e.amt > e.mine ? '<span>나누기 전 전액 <b class="num">' + won(e.amt) + "</b></span>" : "") + (e.known && e.n && e.days > 1 ? '<span>하루 <b class="num">' + won(e.perDay) + "</b></span>" : "") + "</div>" +
    (avg && e.known && e.n && !fest ? '<p class="vs1">다른 ' + (e.side === "해외" ? "해외 " : "") + esc(e.rel) + " 여행 " + others.length + "번은 하루에 " + won(avg) + "원이었습니다.</p>" : "") + "</div>" +
    (twins.length ? '<div class="notice">같은 때에 적힌 여행이 또 있습니다. <b>' + esc(twins[0].name) + "</b>, " + esc(spanLabel(twins[0].from, twins[0].to)) + '. 같은 여행이면 하나로 합치세요.<div class="aact"><button class="lnk" data-ev="' + esc(twins[0].id) + '">그 여행 보기</button><button class="lnk" id="evMg">합치기</button></div></div>' : "") +
    (!fest && !e.loose && !e.who.length ? '<div class="notice">누구와 갔는지 비어 있습니다.<div class="aact"><button class="lnk" id="evWho">적기</button></div></div>' : "") +
    (e.loose ? '<div class="notice">이름만 적히고 [건 목록] 에는 없는 여행입니다. [고치기] 에서 기간을 적으면 목록에 올라갑니다.</div>' : "") +
    (ask ? '<div class="trip" style="margin:0 0 18px"><div class="qh" style="margin:0 0 8px"><b>' + esc(josa(callName(ask), "은/는")) + "</b> 어떤 사이인가요? 한 번 정해 두면 누구와 간 여행인지 갈라서 견줍니다</div>" + chipsW(["모임"].concat(RELS.filter(r => !/^(모임|소개팅|연인)$/.test(r))).map(r => chipB("tell", r, r)).join("")) + "</div>" : "") +
    (bars.length > 1 ? barsHTML(bars, { h: 160, color: "var(--c1)", label: "날마다 쓴 돈" }) : "") +
    (ys.length > 1 ? barsHTML(ys.map(y => ({ key: y.key.slice(2), t: y.key + "년", mine: y.mine })), { h: 160, color: "var(--c1)", label: "해마다 쓴 돈", extra: i => ys[i].n + "건" }) : "") +
    (subs.length ? '<div class="sec"><h2>무엇에</h2></div>' + (outs.length >= 4 && parts.length > 1 ? splitBar(parts) + '<div class="plg">' + parts.map(p => '<span><i style="background:' + p.color + '"></i>' + p.name + " <b>" + Math.round(p.v / psum * 100) + "%</b></span>").join("") + "</div>" : "") +
      rankList(subs.slice(0, 8), subs[0].mine, { color: it => colorOf(bigOf(it.key)), icon: it => bigOf(it.key) || "기타" }) : "") +
    (e.rows.length ? '<div class="sec"><h2>줄</h2><span class="hint">' + e.rows.length + "건</span></div>" + '<div class="led intrip">' + rows.slice(0, cap).map(r => ledRow(r, { date: 1 })).join("") + "</div>" + (rows.length > cap ? '<button class="btn ghost sm morebtn" id="evRows">' + (rows.length - cap) + "건 더 보기</button>" : "") : '<p class="empty">아직 묶인 줄이 없습니다. ' + (tripPast(e) ? "아래에서 이 여행에 바로 적을 수 있습니다." : "이 기간에 적으면 저절로 이 여행을 골라 드립니다.") + "</p>") +
    (inside.length ? '<details class="ck" style="margin-top:20px"' + (e.n && EV.inside !== id ? "" : " open") + '><summary><h2>이 기간에 적은 다른 줄</h2><b class="num keep">' + inside.length + "</b><p>여행 동안 적었는데 묶이지 않은 것입니다. 이 여행에 쓴 것이면 골라서 묶으세요.</p></summary><div class=\"ckb\">" +
      inside.map(r => '<label class="rfcheck"><input type="checkbox" data-in="' + r.no + '"><span>' + esc(r.place) + " " + won(r.amt) + "<b>" + (r.use || r.date).slice(2).replace(/-/g, ".") + " " + esc([r.sub, r.detail, r.with].filter(Boolean).join(", ")) + "</b></span></label>").join("") + '<div class="btnrow" style="margin-top:12px"><button class="btn ghost sm" id="evIn">고른 줄 묶기</button><button class="btn ghost sm" id="evInNo">모두 아닙니다</button></div></div></details>' : "") +
    (same.length ? '<div class="sec"><h2>같은 곳에 간 여행</h2><span class="hint">' + seen.map(x => esc(x.t) + " " + (x.l.length + 1) + "번").join(", ") + '</span></div><div class="rows">' + same.slice(0, 6).map(x => tripRow(x, Math.max(1, ...same.map(y => y.mine), e.mine))).join("") + "</div>" : "") +
    (e.why ? '<p class="foot">근거: ' + esc(e.why) + "</p>" : "") +
    '<div class="btnrow"><button class="btn" id="evAdd">' + (fest ? "여기에" : "이 여행에") + ' 적기</button><button class="btn ghost fit" id="evFix">고치기</button><button class="btn ghost fit" id="evNo">닫기</button></div>');
  const body = $("#modalBody"), on = (k, f) => { const n = $(k, body); if (n) n.onclick = f; };
  bindRows(body);
  on("#evRows", () => { const y = $("#modalBody").scrollTop; openEventDetail(id, true); $("#modalBody").scrollTop = y; });
  on("#evNo", () => closeModal(true)); on("#evFix", () => openEventEdit(id)); on("#evWho", () => openEventEdit(id)); on("#evMg", () => openEventEdit(id, { into: twins[0].id }));
  on("#evAdd", () => {
    const t = todayISO(), F = blankForm({ date: e.known && t >= e.from && t <= e.to ? t : e.known && e.from < t ? e.from : t, trip: { id } }); F.touch.trip = 1;
    if (e.known && e.from > F.date) { F.use = e.from; F.touch.use = 1; F.open.use = true; }
    closeModal(true); openAdd(F);
  });
  on("#evIn", () => { EV.inside = id; linkRows($$("[data-in]", body).filter(x => x.checked).map(x => +x.dataset.in), { id }, { then: () => openEventDetail(id) }); });
  on("#evInNo", () => { inside.forEach(r => CKSKIP.add("in", r.no)); openEventDetail(id); });
  $$("[data-ev]", body).forEach(b => b.onclick = () => openEventDetail(b.dataset.ev));
  $$("[data-tell]", body).forEach(b => b.onclick = () => tellRel(ask, b.dataset.tell, () => openEventDetail(id)));
}
