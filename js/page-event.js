/* ===== js/page-event.js ===== */
/* page-event.js - 여행과 행사. 한 번의 일을 건ID 하나로 묶고, 묶인 일끼리 견준다.
   예전에는 이름으로 묶었다. 같은 곳에 같은 기간으로 두 번 가면 이름이 같아 하나로 합쳐졌다.
   이제 이름은 사람이 읽는 것이고, 가르는 것은 번호다. 이름이 똑같아도 다른 여행이다 */
FILEV.event = CONFIG.APP_VERSION;

const EV = { gap: 7, rel: "", open: 0, off: new Set(), mk: {}, cal: null, calBusy: false };

/* ---------- 캘린더 제목에서 지역과 동행 ----------
   "횡성 가족여행(금~일, 2박)" 처럼 적힌 것에서 횡성과 가족을 떼어 낸다 */
const TRIP_WORDS = /(여행기|여행|투어|나들이|출장|휴가|캠핑|워크샵|워크숍|엠티|MT)/gi;
/* 동행 말은 뒤에 들, 이랑, 랑, 와, 과, 하고 가 붙어 온다. 함께 떼지 않으면 "들이랑" 이 남는다 */
const COMPANION_RE = /(가족|부모님|엄마|아빠|동생|누나|형|친구|연인|여자친구|남자친구|혼자|회사|동료|지인)(들)?(이랑|랑|하고|와|과|이|가|은|는)?/g;
function tripRegion(title) {
  const t = String(title || "").replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, " ").replace(TRIP_WORDS, " ").replace(/[0-9]+박\s*[0-9]*일?/g, " ").replace(COMPANION_RE, " ").replace(/\s+/g, " ").trim();
  return t || String(title || "").replace(TRIP_WORDS, "").trim();
}
/** 이 줄들의 동행. 사람 이름이 있으면 이름을, 없으면 나눈 갈래를 쓴다 */
function tripWho(rows) {
  const names = Array.from(new Set([].concat.apply([], rows.map(r => splitNames(r.with))).map(canonName).filter(isPerson)));
  if (names.length) return names.slice(0, 3);
  const g = ["가족", "연인", "동생", "지인"].find(k => rows.some(r => r.share.indexOf(k) === 0));
  return g ? [g] : rows.some(r => r.theme === "데이트" || r.treat === "연인") ? [partnerOn(rows[0].date) || "연인"] : [];
}
const tripLabel = (who, area, from, to, kind) => [who.filter(n => n !== "혼자").slice(0, 2).map(callName).join(" ") || (who.includes("혼자") ? "혼자" : ""), area.trim(), kind === "행사" ? "" : from && to ? nightsLabel(Math.max(0, dayDiff(from, to))) : ""].filter(Boolean).join(" ");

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

/* ---------- 기록실의 여행 ---------- */
function renderTrips() {
  const box = $("#hallBody"), all = allEvents(), trips = all.filter(e => e.kind !== "행사"), fest = all.filter(e => e.kind === "행사"), rs = themeRows("여행"), left = looseTripRows();
  const spent = trips.filter(e => e.mine > 0), known = spent.filter(e => e.known), days = known.reduce((a, e) => a + e.nights + 1, 0), past = trips.filter(e => !e.from || e.from <= todayISO());
  const hero = '<div class="card hero"><span class="eyebrow">여행에 쓴 돈</span><div class="big num">' + won(sumMine(rs)) + '<span class="won">원</span></div><div class="sub"><span><b>' + past.length + "</b>번</span>" +
    (spent.length ? '<span>한 번에 <b class="num">' + won(spent.reduce((a, e) => a + e.mine, 0) / spent.length) + "</b></span>" : "") + (days ? '<span>하루에 <b class="num">' + won(known.reduce((a, e) => a + e.mine, 0) / days) + "</b></span>" : "") + "</div></div>";
  const todo = left.length ? '<div class="todo"><span class="ti">여행으로 적혔는데 어느 여행인지 모르는 줄이 <b>' + left.length + '건</b> 있습니다. 이어 두면 여행끼리 견줄 수 있습니다.</span><div class="aact"><button class="lnk" id="evGroup">골라 주기</button></div></div>' : "";

  const ys = byKey(rs, r => r.y).sort((a, b) => a.key < b.key ? -1 : 1), nOf = y => trips.filter(e => (e.from || "20" + e.id.slice(1, 3)).slice(0, 4) === y).length;
  const yearCard = ys.length > 1 ? cardHTML("해마다", "", barsHTML(ys.map(y => ({ key: y.key.slice(2), t: y.key + "년", mine: y.mine })), { h: 160, color: "var(--c1)", label: "해마다 여행에 쓴 돈", extra: i => "여행 " + nOf(ys[i].key) + "번" })) : "";

  const by = new Map();
  spent.forEach(e => { const o = by.get(e.rel) || { key: e.rel, n: 0, sum: 0, days: 0, dm: 0 }; o.n++; o.sum += e.mine; if (e.known) { o.days += e.nights + 1; o.dm += e.mine; } by.set(e.rel, o); });
  const rels = Array.from(by.values()).sort((a, b) => (a.key === "모름") - (b.key === "모름") || b.sum / b.n - a.sum / a.n);
  const relCard = rels.length > 1 ? cardHTML("누구와 갔을 때", "한 번 평균, 내 몫", rankList(rels.map(k => ({ key: k.key, mine: Math.round(k.sum / k.n), amt: 0, n: k.n })), Math.max(...rels.map(k => k.sum / k.n)), {
    noIcon: true, full: false, unit: "번", color: () => "var(--c1)", extra: it => { const k = by.get(it.key); return "모두 " + won(k.sum) + (k.days ? "</span><span>하루 " + won(k.dm / k.days) : ""); } })) : "";

  if (EV.rel && !by.has(EV.rel)) EV.rel = "";
  const list = trips.filter(e => !EV.rel || e.rel === EV.rel), mx = Math.max(1, ...list.map(e => e.mine));
  const row = e => '<div class="row can" role="button" tabindex="0" data-ev="' + esc(e.id) + '"><div class="nm">' + esc(e.name) + '</div><div class="amt num">' + (e.n ? won(e.mine) : "아직 없음") + '</div><div class="bar">' + dbar(e.mine, e.mine, mx, "var(--c1)") + '</div><div class="meta"><span>' + esc(spanLabel(e.from, e.to)) + "</span><span>" + esc(e.rel === "모름" ? "누구와인지 모름" : e.who.join(", ") || e.rel) + "</span><span>" + e.n + "건</span>" + (e.known && e.n ? "<span>하루 " + won(e.perDay) + "</span>" : "") + "</div></div>";
  const listCard = cardHTML("여행 하나씩", "최근 것부터", '<div class="chips">' + [["", "모두"]].concat(rels.map(r => [r.key, r.key])).map(([k, n]) => chipB("er", k, esc(n), EV.rel === k, k ? by.get(k).n : "")).join("") + '</div><div class="rows">' + list.map(row).join("") + '</div><button class="btn ghost sm morebtn" id="evNew">새 여행 만들기</button>');
  const festCard = fest.length ? cardHTML("행사", "", '<div class="rows">' + fest.map(row).join("") + "</div>") : "";

  box.innerHTML = '<div class="cols"><div class="wide">' + hero + todo + "</div>" + listCard + relCard + yearCard + festCard + "</div>";
  const on = (id, f) => { const n = $(id, box); if (n) n.onclick = f; };
  on("#evGroup", () => openGrouper()); on("#evNew", () => openEventEdit(""));
  $$("[data-er]", box).forEach(b => b.onclick = () => { EV.rel = b.dataset.er; const y = window.scrollY; renderTrips(); window.scrollTo(0, y); });
  $$("[data-ev]", box).forEach(b => b.onclick = () => openEventDetail(b.dataset.ev));
}

/* ---------- 여행 한 번 ---------- */
function openEventDetail(id) {
  const e = eventStat(id);
  if (!e) return toast("그 여행을 찾지 못했습니다");
  const outs = e.rows.filter(isOut), subs = byKey(outs, r => r.sub), before = e.known ? sumMine(outs, r => (r.use || r.date) < e.from) : 0, after = e.known ? sumMine(outs, r => (r.use || r.date) > e.to) : 0;
  const days = []; if (e.known) for (let d = e.from; d <= e.to && days.length < 31; d = addDays(d, 1)) days.push(d);
  const bars = e.known && outs.length ? (before ? [{ key: "미리", t: "떠나기 전에 낸 것", mine: before }] : []).concat(days.map(d => ({ key: (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), t: (+d.slice(5, 7)) + "월 " + (+d.slice(8, 10)) + "일 " + wdOf(d), mine: sumMine(outs, r => (r.use || r.date) === d) })), after ? [{ key: "뒤", t: "다녀온 뒤 정산", mine: after }] : []) : [];
  const others = allEvents().filter(x => x.id !== id && x.kind === e.kind && x.rel === e.rel && x.known && x.mine > 0), avg = others.length ? others.reduce((a, x) => a + x.perDay, 0) / others.length : 0;
  const twins = allEvents().filter(x => x.id !== id && x.name === e.name);
  openModal(sheetHead(esc(e.name), [spanLabel(e.from, e.to), e.known ? nightsLabel(e.nights) : "", e.area, e.who.join(", ")].filter(Boolean).map(esc).join(", ") + (e.memo ? "<br>" + esc(e.memo) : "")) +
    '<div class="card hero" style="padding:0 0 16px"><div class="big num" style="font-size:32px">' + won(e.mine) + '<span class="won">원</span></div><div class="sub"><span>' + e.n + "건</span>" + (e.amt > e.mine ? '<span>나누기 전 전액 <b class="num">' + won(e.amt) + "</b></span>" : "") + (e.known && e.n ? '<span>하루 <b class="num">' + won(e.perDay) + "</b></span>" : "") + "</div>" +
    (avg && e.known && e.n ? '<p class="vs1">다른 ' + esc(e.rel) + " 여행 " + others.length + "번은 하루 평균 " + won(avg) + "원이었습니다.</p>" : "") + "</div>" +
    (twins.length ? '<p class="foot" style="margin:-4px 0 12px">같은 이름의 여행이 ' + twins.length + "번 더 있습니다(" + twins.map(x => esc(spanLabel(x.from, x.to))).join(", ") + "). 번호가 달라 섞이지 않습니다.</p>" : "") +
    (e.loose ? '<div class="notice">이름만 적히고 [건 목록] 에는 없는 여행입니다. [고치기] 에서 기간을 적으면 목록에 올라갑니다.</div>' : "") +
    (bars.length > 1 ? barsHTML(bars, { h: 160, color: "var(--c1)", label: "날마다 쓴 돈" }) : "") +
    (subs.length ? '<div class="sec"><h2>무엇에</h2></div>' + rankList(subs.slice(0, 8), subs[0].mine, { color: it => colorOf(bigOf(it.key)), icon: it => bigOf(it.key) || "기타" }) : "") +
    (e.rows.length ? '<div class="sec"><h2>줄</h2><span class="hint">' + e.rows.length + "건</span></div>" + '<div class="led">' + e.rows.slice().sort((a, b) => (a.use || a.date) < (b.use || b.date) ? -1 : 1).map(r => ledRow(r, { date: 1 })).join("") + "</div>" : '<p class="empty">아직 묶인 줄이 없습니다. 이 기간에 적으면 저절로 이 여행을 골라 드립니다.</p>') +
    '<div class="btnrow"><button class="btn" id="evFix">고치기</button><button class="btn ghost" id="evNo">닫기</button></div>');
  bindRows($("#modalBody"));
  $("#evNo").onclick = () => closeModal(true);
  $("#evFix").onclick = () => openEventEdit(id);
}

/** 이름, 기간, 지역, 누구와를 고친다. 새로 만들 때도 쓴다 */
function openEventEdit(id) {
  if (needServer()) return;
  const e = id ? eventStat(id) : null, t = todayISO(), v = e ? { name: e.name, kind: e.kind, area: e.area || "", from: e.known || e.loose ? e.from : "", to: e.known || e.loose ? e.to : "", who: e.who.join(", "), memo: e.memo || "" } : { name: "", kind: "여행", area: "", from: t, to: t, who: "", memo: "" };
  const others = e && !e.loose ? allEvents().filter(x => x.id !== id && !x.loose) : [], inp = (k, label, val, more) => '<label class="fld"><span>' + label + '</span><input id="ee_' + k + '" value="' + esc(val) + '"' + (more || "") + "></label>";
  openModal(sheetHead(e ? "여행 고치기" : "새 여행", e ? esc(e.name) + ", 번호 " + esc(e.loose ? "없음" : id) + ". 이름을 바꾸면 묶인 줄의 이름도 함께 바뀝니다." : "기간을 적어 두면 그 날짜의 지출을 적을 때 저절로 이 여행을 골라 드립니다.") +
    '<div class="form"><div class="grid2">' + inp("area", "어디로", v.area, ' placeholder="평창"') + '<label class="fld"><span>갈래</span><select id="ee_kind">' + ["여행", "행사"].map(k => "<option" + (v.kind === k ? " selected" : "") + ">" + k + "</option>").join("") + "</select></label></div>" +
    '<div class="grid2">' + inp("from", "시작", v.from, ' type="date"') + inp("to", "끝", v.to, ' type="date"') + "</div>" + inp("who", "누구와", v.who, ' list="dl_who3" autocomplete="off" placeholder="여럿이면 쉼표로"') + '<datalist id="dl_who3">' + knownNames().map(n => '<option value="' + esc(n) + '"></option>').join("") + "</datalist>" +
    inp("name", "이름", v.name) + inp("memo", "메모", v.memo) + "</div>" +
    '<div class="btnrow"><button class="btn" id="eeGo">' + (e ? "고치기" : "만들기") + '</button><button class="btn ghost fit" id="eeNo">뒤로</button></div>' +
    (e && !e.loose ? '<div class="sec"><h2>다른 일</h2></div><div class="sets">' + (others.length ? '<div class="set"><b>다른 여행에 합치기</b><small><select id="eeInto" style="margin-top:6px"><option value=""></option>' + others.map(x => '<option value="' + esc(x.id) + '">' + esc(x.name) + " (" + esc(spanLabel(x.from, x.to)) + ")</option>").join("") + '</select></small><div class="r"><button class="btn ghost sm" id="eeMerge">합치기</button></div></div>' : "") +
      '<div class="set"><b>목록에서 지우기</b><small>' + (e.rows.length ? "묶인 " + e.rows.length + "줄은 그대로 남고 여행 표시만 떨어집니다" : "묶인 줄이 없습니다") + '</small><div class="r"><button class="btn ghost sm" id="eeDrop">지우기</button></div></div></div>' : ""));
  const g = k => $("#ee_" + k).value.trim(), auto = () => tripLabel(splitNames(g("who")), g("area"), g("from"), g("to"), g("kind"));
  const span = () => spanName({ kind: g("kind"), from: g("from"), to: g("to") });
  let last = v.name ? (v.name === auto() ? v.name : null) : "", was = span();
  ["area", "kind", "from", "to", "who"].forEach(k => { $("#ee_" + k).addEventListener(k === "area" || k === "who" ? "input" : "change", () => {
    if (k === "from" && (!g("to") || g("to") < g("from"))) $("#ee_to").value = g("from");
    const nm = $("#ee_name");
    if (last !== null && nm.value === last) { last = auto(); nm.value = last; } else nm.value = retail(nm.value, was, span());
    was = span();
  }); });
  $("#eeNo").onclick = () => e ? openEventDetail(id) : closeModal(true);
  const run = async (b, label, fn) => { if (!await ensureAuth()) return; const n = $(b), was = n.textContent; n.disabled = true; n.textContent = label; try { await fn(); } catch (x) { n.disabled = false; n.textContent = was; toast("실패: " + x.message, 4500); } };
  $("#eeGo").onclick = () => {
    const w = { name: g("name"), kind: g("kind"), area: g("area"), from: g("from"), to: g("to") || g("from"), who: g("who"), memo: g("memo") };
    if (!w.name) return toast("이름을 적어 주세요");
    if (w.from && w.to < w.from) return toast("끝나는 날이 시작보다 빠릅니다");
    run("#eeGo", "적는 중", async () => {
      if (e && e.loose) { const nos = e.rows.map(r => r.no), j = await post("tagEvent", { token: AUTH.token, nos, newEvent: w }); seatEvent(j.event); tagRows(nos, j.id, j.name); }
      else if (e) {
        /* 이름만 적히고 번호가 없는 줄이 있으면 먼저 번호를 붙인다. 이름을 바꾸면 길을 잃는다 */
        const bare = e.rows.filter(r => !r.eventId).map(r => r.no);
        if (bare.length) { await post("tagEvent", { token: AUTH.token, nos: bare, id }); tagRows(bare, id, e.name); }
        const j = await post("event", { token: AUTH.token, op: "edit", id, event: w }); seatEvent(j.event); tagRows(j.nos, id, j.event.name);
      }
      else { const j = await post("event", { token: AUTH.token, op: "make", event: w }); seatEvent(j.event); }
      afterEvent(e ? "고쳤습니다" : "만들었습니다");
    });
  };
  const mg = $("#eeMerge"), dr = $("#eeDrop");
  if (mg) mg.onclick = () => { const into = $("#eeInto").value; if (!into) return toast("합칠 여행을 고르세요"); run("#eeMerge", "합치는 중", async () => { const j = await post("event", { token: AUTH.token, op: "merge", id, into }); S.events = S.events.filter(x => x.id !== id); tagRows(j.nos, j.into.id, j.into.name); afterEvent(j.nos.length + "줄을 " + j.into.name + "에 합쳤습니다"); }); };
  if (dr) dr.onclick = () => run("#eeDrop", "지우는 중", async () => { const j = await post("event", { token: AUTH.token, op: "drop", id }); S.events = S.events.filter(x => x.id !== id); tagRows(j.nos, "", ""); afterEvent("지웠습니다. 줄 " + j.nos.length + "개는 그대로 있습니다"); });
}
function seatEvent(v) { if (v) S.events = S.events.filter(x => x.id !== v.id).concat(v); }
/** 줄에 붙은 번호와 이름을 앱에서도 고친다 */
function tagRows(nos, id, name) {
  const want = new Set((nos || []).map(Number));
  S.rows.concat(S.future).forEach(r => { if (want.has(r.no)) { r.eventId = id; r.event = name; } });
  patchRawField(Array.from(want), "건", name); patchRawField(Array.from(want), "건ID", id);
}
function afterEvent(msg) { cacheSave(); closeModal(true); renderAll(); toast(msg); }

/* ---------- 어느 여행인지 골라 주기 ---------- */
async function loadCalendar() {
  const rs = looseTripRows();
  if (!rs.length) return;
  EV.calBusy = true; openGrouper();
  try { const j = await postDevice("calendar", { from: rs[0].date, to: rs[rs.length - 1].date }); if (j) { EV.cal = j.events || []; toast("종일 일정 " + EV.cal.length + "개를 읽었습니다"); } }
  catch (e) { toast("캘린더를 못 읽었습니다: " + e.message, 4500); }
  EV.calBusy = false; openGrouper();
}
function openGrouper(openKey) {
  const cs = eventCandidates();
  if (!cs.length) { closeModal(true); return toast("어느 여행인지 모르는 줄이 없습니다"); }
  if (openKey) EV.open = openKey;
  if (!cs.some(c => c.key === EV.open)) EV.open = cs[0].key;
  const top = !$("#modal").hidden ? $("#modalBody").scrollTop : 0;
  openModal(sheetHead("어느 여행인가요", "여행으로 적혔는데 이어지지 않은 줄을 날짜로 묶어 두었습니다. 덩어리를 펴고 여행을 고르면 그 줄들이 이어집니다. 여행이 아니면 [장부 점검] 에서 [맞습니다] 로 넘기세요.") +
    '<div class="chips wrap" style="margin-bottom:8px">' + [3, 7, 14].map(g => chipB("gap", g, g + "일 간격", EV.gap === g)).join("") + chipB("cal", "1", EV.calBusy ? "읽는 중" : EV.cal ? "캘린더 다시 읽기" : "캘린더에서 이름 찾기", false, "", "soft") + "</div>" +
    cs.slice(0, 40).map(c => {
      const on = c.key === EV.open, cal = (EV.cal || []).filter(e => !(c.to < e.from || c.from > e.to)), near = allEvents().filter(e => e.known && Math.abs(dayDiff(c.from, e.from)) <= 120).sort((a, b) => Math.abs(dayDiff(c.from, a.from)) - Math.abs(dayDiff(c.from, b.from))).slice(0, 5);
      const mk = EV.mk[c.key];
      return '<details class="ck" data-gk="' + c.key + '"' + (on ? " open" : "") + "><summary><h2>" + esc(spanLabel(c.from, c.to)) + '</h2><b class="num">' + won(c.mine) + "</b><p>" + c.rows.length + "건, " + esc(c.places.slice(0, 3).join(", ")) + (c.places.length > 3 ? " 외" : "") + "</p></summary>" + (on ? '<div class="ckb">' +
        c.rows.map(r => '<label class="rfcheck"><input type="checkbox" data-gno="' + r.no + '"' + (EV.off.has(r.no) ? "" : " checked") + "><span>" + esc(r.place) + " " + won(r.amt) + "<b>" + r.date.slice(2).replace(/-/g, ".") + " " + esc(r.sub) + (r.detail ? ", " + esc(r.detail) : "") + "</b></span></label>").join("") +
        '<p class="sub2">어느 여행인가요?</p>' + chipsW(near.map(e => chipB("gto", e.id, esc(e.name), false, esc(spanLabel(e.from, e.to)))).join("") + cal.map((e, i) => chipB("gcal", i, esc(e.title), false, "캘린더")).join("") + chipB("gnew", "1", "새 여행", !!mk, "", "soft")) +
        (mk ? '<div class="trip form"><div class="grid2"><label class="fld"><span>시작</span><input type="date" data-g="from" value="' + esc(mk.from) + '"></label><label class="fld"><span>끝</span><input type="date" data-g="to" value="' + esc(mk.to) + '"></label></div><div class="grid2"><label class="fld"><span>어디로</span><input data-g="area" value="' + esc(mk.area) + '"></label><label class="fld"><span>누구와</span><input data-g="who" value="' + esc(mk.who) + '"></label></div><label class="fld"><span>이름</span><input data-g="name" value="' + esc(mk.name) + '"></label><button class="btn" id="gmGo">만들고 잇기</button></div>' : "") + "</div>" : "") + "</details>";
    }).join("") + '<div class="btnrow"><button class="btn ghost" id="gpNo">닫기</button></div>');
  const body = $("#modalBody"), cur = cs.find(c => c.key === EV.open); body.scrollTop = top;
  const nos = () => cur.rows.filter(r => !EV.off.has(r.no)).map(r => r.no);
  $("#gpNo").onclick = () => closeModal(true);
  $$("details.ck summary", body).forEach(s => s.onclick = e => { e.preventDefault(); EV.open = +s.parentNode.dataset.gk; openGrouper(); });
  $$("[data-gap]", body).forEach(b => b.onclick = () => { EV.gap = +b.dataset.gap; openGrouper(); });
  $$("[data-cal]", body).forEach(b => b.onclick = loadCalendar);
  $$("[data-gno]", body).forEach(b => b.onchange = () => { if (b.checked) EV.off.delete(+b.dataset.gno); else EV.off.add(+b.dataset.gno); });
  $$("[data-gto]", body).forEach(b => b.onclick = () => linkRows(nos(), { id: b.dataset.gto }));
  const make = (from, to, area) => { const who = tripWho(cur.rows); EV.mk[cur.key] = { from, to, area, who: who.join(", "), name: tripLabel(who, area, from, to) }; openGrouper(); };
  $$("[data-gnew]", body).forEach(b => b.onclick = () => { if (EV.mk[cur.key]) { delete EV.mk[cur.key]; openGrouper(); } else make(cur.from, cur.to, ""); });
  $$("[data-gcal]", body).forEach(b => b.onclick = () => { const e = EV.cal.filter(x => !(cur.to < x.from || cur.from > x.to))[+b.dataset.gcal]; make(e.from, e.to, tripRegion(e.title)); });
  $$("[data-g]", body).forEach(i => i.oninput = () => {
    const m = EV.mk[cur.key], k = i.dataset.g, auto = m.name === tripLabel(splitNames(m.who), m.area, m.from, m.to);
    m[k] = i.value; if (k !== "name" && auto) { m.name = tripLabel(splitNames(m.who), m.area, m.from, m.to); $('[data-g="name"]', body).value = m.name; }
  });
  const go = $("#gmGo"); if (go) go.onclick = () => { const m = EV.mk[cur.key]; if (!m.name.trim()) return toast("이름을 적어 주세요"); linkRows(nos(), { newEvent: Object.assign({ kind: "여행" }, m) }, () => { delete EV.mk[cur.key]; }); };
}
async function linkRows(nos, how, done) {
  if (!nos.length) return toast("줄을 하나도 고르지 않았습니다");
  if (needServer()) return;
  if (!await ensureAuth()) return;
  try {
    const j = await post("tagEvent", Object.assign({ token: AUTH.token, nos }, how));
    if (done) done();
    seatEvent(j.event); tagRows(nos, j.id, j.name); cacheSave(); Object.keys(DIRTY).forEach(k => { DIRTY[k] = 1; });
    toast(nos.length + "줄을 " + j.name + "에 이었습니다");
    if (eventCandidates().length) openGrouper(); else { closeModal(true); renderAll(); }
  } catch (e) { toast("실패: " + e.message, 4500); }
}
