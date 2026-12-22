/* ===== js/form.js ===== */
/* form.js - 한 줄을 적는 폼. 새로 적기와 고치기가 함께 쓴다.

   예전 폼은 시트의 칸을 그대로 늘어놓은 것이었다. 전기세를 적을 때도 동행과 테마가 열려 있었고,
   영화를 적을 때는 누구와 봤는지를 묻지 않았다. 이제 사람에게는 물음으로 묻고, 어느 칸에 무엇을 적을지는 앱이 정한다.

   차례는 늘 같다.
     1) 얼마를 언제     금액, 날짜, 시각
     2) 어디서 무엇을   장소, 내용, 분류
     3) 분류가 정한 물음 누구와 / 누구에게 / 끼니 / 어느 여행 / 쓰는 날 (시트 [입력 규칙] 이 정한다)
     4) 돈은 어떻게      내가, 내가 샀음, 나눔, 얻어먹음. 결제수단
     5) 더 적기          할인, 메모, 어떤 자리, 일시성. 눌러야 펴진다

   동행, 테마, 대접, 누구 몫, 상황, 건 은 답에서 나온다. 무엇이 적힐지는 저장 단추 위에 미리 보인다 */
FILEV.form = CONFIG.APP_VERSION;

/* ---------- 목록 도우미 ---------- */
const metaSubs = () => (S.meta && S.meta.subs) || [];
const subInfo = sub => metaSubs().find(s => s.sub === sub) || null;
function bigOf(sub) { const m = subInfo(sub); return m ? m.big : ""; }
function optList(arr, sel) {
  return '<option value=""></option>' + (arr || []).map(v => '<option value="' + esc(v) + '"' + (v === sel ? " selected" : "") + ">" + esc(v) + "</option>").join("");
}
/** 결제수단. 요즘 쓴 차례로. 분류표에 지역화폐가 없어도 고를 수 있게 하나를 보탠다 */
function payList() {
  const a = ((S.meta || {}).pays || []).slice();
  if (!a.some(isLocalPay)) a.push(LOCAL_PAY);
  const n = new Map(), from = S.rows.length - 260;
  S.rows.forEach((r, i) => { if (i >= from && r.pay) n.set(r.pay, (n.get(r.pay) || 0) + 1); });
  return a.sort((x, y) => (n.get(y) || 0) - (n.get(x) || 0));
}

/* ---------- 폼의 상태 ---------- */
function blankForm(v) {
  return Object.assign({
    kind: "지출", date: todayISO(), time: "", amt: 0, place: "", detail: "", sub: "",
    who: [], to: null, situ: "", situBy: "", trip: undefined, tripBy: "", use: "",
    how: "mine", n: 2, grp: "", pay: "", disc: 0, discBy: "", noDisc: false,
    once: "", memo: "", theme: null, rel: {}, askRel: "", open: {}, touch: {}, orig: null, sg: null,
  }, v || {});
}
/** 시트의 한 줄을 폼의 답으로 되돌린다 */
function formFromRow(r) {
  const a = askOf(r.sub), names = splitNames(r.with), sh = shareOf(r.share), m = subInfo(r.sub);
  const F = blankForm({
    kind: r.kind || (m ? m.kind : "지출"), date: r.date, time: r.time || "", amt: r.amt, place: r.place, detail: r.detail, sub: r.sub,
    situ: r.situ || "", use: r.use || "", pay: r.pay || "", disc: r.disc || 0, discBy: r.discBy || "", once: r.once || "", memo: r.memo || "", orig: r,
  });
  if (a.to) F.to = r.treat || r.with ? { rel: r.treat || relOf(r.with, r.date), name: names[0] || "" } : null;
  else F.who = names;
  const k = evKey(r);
  if (k) F.trip = { id: k };
  F.how = r.share === "남이 낸 것" ? "free" : sh && sh.people > 1 ? "split"
    : r.treat && !a.to && r.treat !== "연인" ? "treat" : "mine";
  if (F.how === "split") { F.n = sh.people; F.grp = sh.group; }
  /* 앱이 짐작할 값과 적힌 값이 다르면 적힌 값이 맞다. 손으로 정한 것으로 보고 지킨다 */
  if (formTheme(F) !== r.theme) { F.theme = r.theme; F.kept = true; }
  F.treat0 = formTreat(F) !== r.treat ? r.treat : null;
  ["disc", "memo", "once"].forEach(x => { if (F[x]) F.open[x] = true; });
  if (r.use && !a.use) F.open.use = true;
  if (names.length && !a.who && !a.to) F.open.who = true;
  return F;
}

/* ---------- 답에서 칸을 뽑는다 ---------- */
const relIn = (F, n) => F.rel[n] || relOf(n, F.date);
/** 여러 사람이면 장부에서 더 뜻이 큰 사이 하나 */
function mainRel(F) {
  const a = askOf(F.sub);
  if (a.to) return F.to ? F.to.rel : "";
  const rels = F.who.map(n => relIn(F, n));
  return ["연인", "소개팅", "부모님", "조부모", "친척", "조카/아이", "가족", "동생", "동료", "지인", "모임"].find(k => rels.includes(k)) || rels.find(x => x && x !== "혼자") || "";
}
const withSomeone = F => F.who.some(n => n !== "혼자");
function tripOf(F) { return F.trip && F.trip.id ? eventIndex().get(F.trip.id) : null; }
const isTrip = F => !!(F.trip && (F.trip.make ? F.trip.make.kind !== "행사" : F.trip.id && (tripOf(F) || { def: {} }).def.kind !== "행사"));

function formTheme(F) {
  if (F.theme !== null) return F.theme;
  if (isTrip(F)) return "여행";
  const r = mainRel(F);
  return r === "소개팅" ? "소개팅" : r === "연인" ? "데이트" : "";
}
function formTreat(F) {
  const r = mainRel(F);
  if (askOf(F.sub).to) return REL_TREAT[r] || "";
  if (r === "소개팅" || F.how === "free") return "";
  if (r === "연인") return "연인";
  return F.how === "treat" ? REL_TREAT[r] || "지인" : "";
}
/** 나눈 사람의 갈래. 누구와 갔는지에서 나오고, 모르면 고르게 한다 */
function splitGroup(F) {
  if (F.grp) return F.grp;
  const r = mainRel(F);
  return r === "연인" ? "연인" : r === "동생" ? "동생" : /^(가족|부모님|조부모|친척|조카\/아이)$/.test(r) ? "가족" : withSomeone(F) ? "지인" : "동생";
}
function formShare(F) {
  if (F.how === "free") return "남이 낸 것";
  if (F.how !== "split") return "내 몫 전부";
  return shareName(splitGroup(F), F.n) || (F.n === 3 ? "셋이서" : "");
}
function formMine(F) {
  const s = shareOf(formShare(F)), rate = s ? s.rate : F.how === "split" ? 1 / F.n : 1;
  return Math.round((F.amt - Math.max(0, Math.min(F.amt, F.disc || 0))) * (F.how === "free" ? 0 : rate));
}
/** 서버로 보낼 한 줄 */
function formRow(F) {
  const a = askOf(F.sub), m = subInfo(F.sub), o = F.orig, t = F.touch;
  const ev = F.trip && F.trip.id ? tripOf(F) : null;
  const v = {
    date: F.date, time: F.time, amt: F.amt, sub: F.sub, big: m ? m.big : "", kind: m ? m.kind : F.kind,
    place: F.place.trim(), detail: F.detail.trim(), pay: F.pay, situ: F.situ, once: F.once, memo: F.memo.trim(), use: F.use && F.use !== F.date ? F.use : "",
    disc: F.disc || 0, discBy: F.disc ? F.discBy.trim() : "",
    share: o && !t.how && !t.people ? o.share : formShare(F),
    /* 고칠 때 손대지 않은 물음의 칸은 짐작으로 바꾸지 않는다 */
    with: o && !t.people ? o.with : a.to ? (F.to && !REL_WORDS.includes(F.to.name) ? F.to.name : "") : F.who.join(", "),
    theme: o && !t.people && !t.trip && !t.theme ? o.theme : formTheme(F),
    treat: o && !t.people && (F.treat0 !== null || (!t.how && !t.sub)) ? o.treat : formTreat(F),
    event: ev ? ev.def.name : "", eventId: ev && !ev.loose ? F.trip.id : "",
  };
  if (F.trip && F.trip.make) {
    const k = F.trip.make;
    if (srvNew()) v.newEvent = { name: k.name.trim(), kind: k.kind, area: normArea(k.area), from: k.from, to: k.to || k.from, who: F.who.join(", ") };
    else v.event = k.name.trim();
  }
  const nw = Object.keys(F.rel).filter(n => F.rel[n] && (F.who.includes(n) || (F.to && F.to.name === n)) && F.rel[n] !== "소개팅" && F.rel[n] !== "연인");
  if (nw.length) v.newWho = nw.map(n => ({ name: n, rel: F.rel[n] }));
  return v;
}

/* ---------- 무엇이 남았나 ---------- */
function formMissing(F) {
  const a = askOf(F.sub), out = [], add = (q, msg) => out.push({ q, msg }), soft = !!F.orig || F.amt < 0;
  if (!F.amt) add("amt", "금액");
  if (!F.date) add("amt", "날짜");
  if (!F.place.trim()) add("place", F.kind === "수입" ? "어디에서" : "어디서");
  /* 옛 줄 가운데 내용 없이 적힌 것이 133줄 있다. 다른 칸을 고치러 왔을 때 길을 막지 않는다 */
  if (!F.detail.trim() && !(F.orig && !F.orig.detail)) add("detail", "무엇을");
  if (!F.sub) add("sub", "분류");
  else {
    if (a.who === 2 && !F.who.length && !soft) add("who", "누구와");
    if (a.to === 2 && !F.to && !soft) add("to", "누구에게");
    if (a.trip === 2 && F.trip === undefined && !soft) add("trip", "어느 여행");
  }
  if (F.askRel) add(a.to ? "to" : "who", callName(F.askRel) + " 어떤 사이");
  if (F.trip && F.trip.make) {
    const k = F.trip.make;
    if (k.kind !== "행사" && !k.area.trim()) add("trip", "어디로 가는지"); else if (!k.name.trim()) add("trip", k.kind === "행사" ? "행사 이름" : "여행 제목");
  }
  if (F.how === "split" && !formShare(F)) add("money", "나눈 사람");
  if (F.amt > 0 && F.disc > F.amt) add("disc", "할인이 금액보다 큼");
  if (F.disc && !F.discBy.trim()) add("disc", "무엇으로 할인");
  if (isLocalPay(F.pay) && F.amt > 0 && !F.disc && !F.noDisc) add("disc", "지역화폐 할인");
  return out;
}

/* ==========================================================================
   그리기
   ========================================================================== */
const FQ = (q, label, tag, body, hint) => '<div class="q" data-q="' + q + '"><div class="ql">' + label + (tag ? "<em" + (tag === "꼭" ? ' class="must"' : "") + ">" + tag + "</em>" : "") + "</div>" +
  '<div class="qbox">' + body + "</div>" + (hint ? '<div class="qh">' + hint + "</div>" : "") + "</div>";
const chipB = (attr, val, label, on, small, cls) => '<button type="button" class="chip' + (on ? " on" : "") + (cls ? " " + cls : "") + '" data-' + attr + '="' + esc(val) + '" aria-pressed="' + !!on + '">' +
  label + (small ? "<small>" + small + "</small>" : "") + "</button>";
const chipsW = s => '<div class="chips wrap">' + s + "</div>";

function formHTML(btn) {
  return '<div class="qf"><div data-p="kind"></div>' +
    '<div class="q" data-q="amt"><div class="amtbox"><input data-f="amt" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="금액"><span>원</span></div><div data-p="when"></div></div>' +
    '<div data-p="quick"></div>' +
    '<div class="q" data-q="place"><div class="ql" data-p="placeL"></div><div class="qbox"><input data-f="place" autocomplete="off" enterkeyhint="next" aria-label="장소"></div><div class="sugg" data-p="placeS"></div></div>' +
    '<div class="q" data-q="detail"><div class="ql" data-p="detailL"></div><div class="qbox"><input data-f="detail" autocomplete="off" aria-label="내용"></div><div class="sugg" data-p="detailS"></div></div>' +
    '<div data-p="sub"></div><div data-p="asks"></div><div data-p="money"></div><div data-p="extra"></div><div data-p="more"></div>' +
    '</div><div class="savebar"><div class="fsum" data-p="sum"></div>' + btn + "</div>";
}

const PAINT = {
  kind(F) {
    return '<div class="kinds" role="tablist">' + ["지출", "수입", "이체"].map(k => '<button type="button" role="tab" aria-selected="' + (F.kind === k) + '" class="' + (F.kind === k ? "on" : "") + '" data-kind="' + k + '">' + k + "</button>").join("") + "</div>";
  },
  when(F) {
    const t = todayISO(), y = addDays(t, -1), hol = holidayOf(F.date);
    return '<div class="when">' + chipB("day", t, "오늘", F.date === t) + chipB("day", y, "어제", F.date === y) +
      '<span class="wd">' + (F.date ? +F.date.slice(5, 7) + "월 " + +F.date.slice(8, 10) + "일 " + wdOf(F.date) + "요일" + (hol ? ", " + esc(hol) : "") + (F.date > t ? ", 아직 오지 않은 날" : "") : "날짜를 골라 주세요") + "</span></div>" +
      '<div class="when two"><input type="date" data-f="date" aria-label="날짜" value="' + esc(F.date) + '"><input type="time" data-f="time" aria-label="결제 시각" value="' + esc(F.time) + '"></div>' +
      (F.amt < 0 ? '<div class="qh"><b>돌려받은 ' + won(-F.amt) + "원</b>으로 잡혀 그만큼 지출에서 빠집니다</div>" : "");
  },
  quick(F) {
    if (F.orig || F.amt || F.place || F.sub) return "";
    const q = quickRows(F.kind);
    return q.length ? FQ("quick", "자주 적는 것", "누르면 채워집니다", chipsW(q.map(r => chipB("quick", r.no, esc(r.place), false, won(r.amt))).join(""))) : "";
  },
  placeL: F => F.kind === "수입" ? "어디에서 들어왔나요?" : F.kind === "이체" ? "어디로 옮겼나요?" : "어디서 썼나요?",
  placeS(F) {
    if (F.placeHits && F.placeHits.length) return chipsW(F.placeHits.map(p => chipB("place", p, esc(p))).join(""));
    const g = F.sg;
    if (!g) return "";
    return '<div class="qh">여기서 ' + g.n + "번 썼습니다. 보통 <b>" + won(g.median) + "원</b>" + (g.odd && F.amt > 0 ? ". 이번 금액은 평소와 많이 다릅니다" : "") + "</div>";
  },
  detailL: F => F.kind === "수입" ? "무슨 돈인가요?" : F.kind === "이체" ? "무엇을 위한 돈인가요?" : "무엇을 샀나요?",
  detailS(F) {
    if (F.detail || !F.sg || !F.sg.details.length) return "";
    return chipsW(F.sg.details.map(d => chipB("detail", d, esc(d.length > 22 ? d.slice(0, 22) + ".." : d))).join(""));
  },
  sub(F) {
    const m = subInfo(F.sub);
    let body = "";
    if (m && !F.open.cat) body = '<button type="button" class="catnow" data-cat="1" style="--c:' + colorOf(m.big) + '">' + iconChip(m.big) + "<span><b>" + esc(m.sub) + "</b><small>" + esc(m.big) + "</small></span><span class=\"chg2\">바꾸기</span></button>";
    else {
      const sg = subGuess(F);
      body = (sg.length ? chipsW(sg.map(s => chipB("sub", s, esc(s), F.sub === s)).join("") + chipB("cat", "1", F.open.cat ? "접기" : "전체 보기", false, "", "soft")) : "") +
        (F.open.cat || !sg.length ? PAINT.cats(F) : "");
    }
    return FQ("sub", "어떤 분류인가요?", "", body);
  },
  cats(F) {
    const bigs = [];
    metaSubs().forEach(s => { if (s.kind === F.kind && !bigs.includes(s.big)) bigs.push(s.big); });
    const big = bigs.length === 1 ? bigs[0] : F.catBig;
    return (bigs.length > 1 ? '<div class="catgrid">' + bigs.map(b => '<button type="button" class="' + (b === big ? "on" : "") + '" data-big="' + esc(b) + '">' + iconChip(b) + esc(b) + "</button>").join("") + "</div>" : "") +
      (big ? '<div class="catsubs">' + chipsW(metaSubs().filter(s => s.big === big).map(s => chipB("sub", s.sub, esc(s.sub), s.sub === F.sub)).join("")) + "</div>" : "");
  },
  asks(F) {
    if (!F.sub) return "";
    const a = askOf(F.sub);
    return (a.to ? PAINT.to(F, a) : a.who || F.open.who ? PAINT.who(F, a) : "") + (a.meal || F.situ ? PAINT.meal(F, a) : "") +
      (a.use || F.open.use ? PAINT.use(F, a) : "") + (tripShown(F, a) ? PAINT.trip(F, a) : "");
  },
  relAsk(F) {
    return F.askRel ? '<div class="trip"><div class="qh" style="margin:0 0 8px"><b>' + esc(josa(F.askRel, "은/는")) + "</b> 처음 적는 이름입니다. 어떤 사이인가요? 한 번만 물어봅니다</div>" +
      chipsW(RELS.map(r => chipB("rel", r, r)).join("")) + "</div>" : "";
  },
  who(F, a) {
    const list = whoChips({ date: F.date, big: bigOf(F.sub) }), shown = new Set(list.map(x => x.name));
    const ex = F.who.filter(n => !shown.has(n)).map(n => ({ name: n, rel: relIn(F, n) }));
    const p = withSomeone(F) && /^(소개팅|연인)$/.test(mainRel(F)) ? F.who.find(n => n !== "혼자") : "";
    return FQ("who", (a.askWho || "누구와 함께였나요") + "?", a.who === 2 ? "꼭" : "안 적어도 됩니다",
      chipsW(ex.concat(list).map(x => chipB("who", x.name, esc(x.name), F.who.includes(x.name), x.rel && x.rel !== x.name && x.name !== "혼자" ? esc(x.rel) : "")).join("") +
        chipB("whonew", "1", "다른 사람", F.open.name, "", "soft")) +
      (F.open.name ? '<input data-f="whonew" list="dl_who" autocomplete="off" placeholder="이름을 적고 엔터" style="margin-top:9px"><datalist id="dl_who">' + knownNames().map(n => '<option value="' + esc(n) + '"></option>').join("") + "</datalist>" : "") + PAINT.relAsk(F),
      p && !findPerson(p) ? "<b>" + esc(p) + "</b> 이름이 이력 시트에 없습니다. 적은 뒤 [장부 점검] 에서 더할 수 있습니다" : "");
  },
  to(F, a) {
    const list = whoChips({ date: F.date, to: true }), cur = F.to ? F.to.name || F.to.rel : "";
    if (cur && !list.some(x => x.name === cur)) list.unshift({ name: cur, rel: F.to.rel });
    return FQ("to", (a.askWho || "누구에게 썼나요") + "?", a.to === 2 ? "꼭" : "안 적어도 됩니다",
      chipsW(list.map(x => chipB("to", x.name, esc(x.name), cur === x.name, x.rel && x.rel !== x.name ? esc(x.rel) : "")).join("") + chipB("whonew", "1", "다른 사람", F.open.name, "", "soft")) +
      (F.open.name ? '<input data-f="whonew" list="dl_who" autocomplete="off" placeholder="이름을 적고 엔터" style="margin-top:9px"><datalist id="dl_who">' + knownNames().map(n => '<option value="' + esc(n) + '"></option>').join("") + "</datalist>" : "") + PAINT.relAsk(F));
  },
  meal(F) {
    const list = ((S.meta || {}).situs || ["아침", "점심", "저녁", "야식", "간식", "집밥"]).slice();
    if (F.situ && !list.includes(F.situ)) list.push(F.situ);
    return FQ("meal", "어느 끼니였나요?", "안 적어도 됩니다", chipsW(list.map(x => chipB("situ", x, esc(x), F.situ === x)).join("")), F.situBy);
  },
  use(F, a) {
    const other = F.use && F.use !== F.date;
    return FQ("use", (a.askUse || "언제 쓰나요") + "?", "안 적어도 됩니다",
      '<div class="when" style="margin:0">' + chipB("usesame", "1", "결제한 날", !other) + '<input type="date" data-f="use" aria-label="쓰는 날" value="' + esc(other ? F.use : "") + '"></div>',
      other ? +F.use.slice(5, 7) + "월 " + +F.use.slice(8, 10) + "일 " + wdOf(F.use) + "요일에 씁니다. 이번 달 화면의 [다가오는 것] 에 뜹니다" : "");
  },
  trip(F, a) {
    const d = F.use || F.date, on = eventsOn(d), near = allEvents().filter(e => e.known && !on.includes(e) && Math.abs(dayDiff(d, e.from)) <= 75)
      .sort((x, y) => Math.abs(dayDiff(d, x.from)) - Math.abs(dayDiff(d, y.from))).slice(0, 4);
    const list = on.concat(near, a.trip ? standingEvents() : []), cur = F.trip && F.trip.id;
    if (cur && !list.some(e => e.id === cur)) { const e = eventStat(cur); if (e) list.unshift(e); }
    const mk = F.trip && F.trip.make;
    const same = mk && mk.name.trim() ? allEvents().filter(e => e.name === mk.name.trim()) : [];
    return FQ("trip", a.trip === 2 ? "어느 여행인가요?" : "여행이나 행사에 딸린 지출인가요?", a.trip === 2 ? "꼭" : "안 적어도 됩니다",
      chipsW(list.map(e => chipB("trip", e.id, esc(e.short), cur === e.id, esc([e.known ? spanLabel(e.from, e.to) : "늘 있는 일", whoShort(e.who)].filter(Boolean).join(", ")))).join("") +
        chipB("trip", "new", "새로 만들기", !!mk, "", "soft") + chipB("trip", "none", "묶지 않음", F.trip && F.trip.none)) +
      (mk ? '<div class="trip form"><div class="grid2"><label class="fld"><span>어디로</span><input data-f="mkarea" value="' + esc(mk.area) + '" placeholder="홍천, 평창"></label>' +
        '<label class="fld"><span>갈래</span><select data-f="mkkind">' + ["여행", "행사"].map(k => "<option" + (mk.kind === k ? " selected" : "") + ">" + k + "</option>").join("") + "</select></label></div>" +
        '<div class="grid2"><label class="fld"><span>시작</span><input type="date" data-f="mkfrom" value="' + esc(mk.from) + '"></label><label class="fld"><span>끝</span><input type="date" data-f="mkto" value="' + esc(mk.to) + '"></label></div>' +
        '<label class="fld"><span>' + (mk.kind === "행사" ? "이름" : "제목") + '</span><input data-f="mkname" value="' + esc(mk.name) + '"></label>' + (mk.kind === "행사" ? "" : '<div class="qh" style="margin:-6px 0 0">어디로, 언제, 누구와에서 저절로 나옵니다. 고쳐도 됩니다</div>') +
        '<div class="qh" data-p="mksame" style="margin:0">' + mkSame(same) + "</div></div>" : ""),
      F.tripBy || (F.trip === undefined && on.length > 1 ? "이 날짜를 품는 일이 " + on.length + "개입니다. 하나를 골라 주세요" : ""));
  },
  money(F) {
    const a = askOf(F.sub), some = withSomeone(F) && !a.to, out = F.kind === "지출";
    /* 수입 708줄 가운데 699줄, 이체 182줄 가운데 180줄이 결제수단 없이 적혀 왔다. 묻지 않고 [더 적기] 로 뺐다 */
    if (!out && !F.pay && !F.open.money) return "";
    const how = !out || a.to ? "" : chipsW((some ? [["mine", "내 것만 냈어요"], ["treat", "내가 샀어요"], ["split", "나눠 냈어요"], ["free", "얻어먹었어요"]]
      : [["mine", "내가 다 냈어요"], ["split", "나눠 냈어요"], ["free", "남이 냈어요"]]).map(([k, n]) => chipB("how", k, n, F.how === k || (!some && k === "mine" && F.how === "treat"))).join(""));
    let sp = "";
    if (out && F.how === "split") {
      const g = splitGroup(F), gs = Array.from(new Set(((S.meta || {}).shares || []).filter(x => x.people > 1).map(x => x.group)));
      sp = '<div class="trip">' + chipsW([2, 3, 4, 5].map(n => chipB("n", n, n + "명", F.n === n)).join("")) +
        '<div style="height:9px"></div>' + chipsW(gs.map(x => chipB("grp", x, x === "기타" ? "그 밖" : esc(josa(x, "과/와")), g === x)).join("")) +
        '<div class="qh">금액은 전액 그대로 적습니다. 내 몫은 <b>' + won(formMine(F)) + "원</b>" + (formShare(F) ? " (" + esc(formShare(F)) + ")" : ". 분류표에 이 조합이 없습니다") + "</div></div>";
    }
    const pays = payList(), top = F.open.pay ? pays : pays.slice(0, 6);
    if (F.pay && !top.includes(F.pay)) top.unshift(F.pay);
    return FQ("money", out ? "돈은 어떻게 냈나요?" : F.kind === "수입" ? "어디로 들어왔나요?" : "무엇으로 보냈나요?", "", how + sp +
      (how ? '<div style="height:12px"></div>' : "") + chipsW(top.map(p => chipB("pay", p, esc(p), F.pay === p)).join("") + (F.open.pay || pays.length <= top.length ? "" : chipB("payall", "1", "더 보기", false, "", "soft"))));
  },
  extra(F) {
    const local = isLocalPay(F.pay) && F.amt > 0;
    let h = "";
    if (F.open.disc || F.disc || local) {
      const real = Math.max(0, F.amt - F.disc), rate = F.amt > 0 && F.disc ? Math.round(F.disc / F.amt * 1000) / 10 : "";
      h += FQ("disc", "얼마나 깎였나요?", local ? "지역화폐는 늘 싸게 삽니다" : "",
        (local ? '<div style="margin-bottom:9px">' + chipsW(localRates().map(p => chipB("rate", p, p + "%", F.disc && Math.abs(F.disc - Math.round(F.amt * p / 100)) < 1)).join("") + chipB("nodisc", "1", "이번엔 할인 없음", F.noDisc)) + "</div>" : "") +
        '<div class="grid2"><label class="fld"><span>할인 금액</span><input data-f="disc" inputmode="numeric" placeholder="0" value="' + (F.disc || "") + '"></label>' +
        '<label class="fld"><span>할인율 %</span><input data-f="rate" inputmode="decimal" placeholder="7" value="' + rate + '"></label></div>' +
        '<label class="fld" style="margin-top:12px"><span>무엇으로</span><input data-f="discBy" list="dl_disc" autocomplete="off" value="' + esc(F.discBy) + '"><datalist id="dl_disc">' + knownDiscBy().map(n => '<option value="' + esc(n) + '"></option>').join("") + "</datalist></label>",
        '<span data-p="real">' + realLine(F, real) + "</span>");
    }
    if (F.open.theme || F.theme) {
      const th = ((S.meta || {}).themes || []).filter(x => !/^(여행|소개팅|데이트)$/.test(x) || x === F.theme);
      h += FQ("theme", "어떤 자리였나요?", "", chipsW(th.map(x => chipB("theme", x, esc(x), F.theme === x)).join("")));
    }
    if (F.open.once || F.once) h += FQ("once", "한 번으로 끝나는 큰 지출인가요?", "", chipsW(chipB("once", "Y", "네, 추이에서 따로 봅니다", F.once === "Y") + chipB("once", "", "아니요", F.once !== "Y")));
    if (F.open.memo || F.memo) h += FQ("memo", "메모", "", '<input data-f="memo" autocomplete="off" value="' + esc(F.memo) + '" aria-label="메모">');
    return h;
  },
  more(F) {
    const a = askOf(F.sub), out = F.kind === "지출", c = [];
    if (F.sub && out && !a.who && !a.to && !F.open.who) c.push(["who", "누구와"]);
    if (F.sub && out && !tripShown(F, a)) c.push(["trip", "여행에 묶기"]);
    if (F.sub && out && !a.use && !F.open.use && srvNew()) c.push(["use", "쓰는 날"]);
    if (out && !F.open.disc && !F.disc && !isLocalPay(F.pay)) c.push(["disc", "할인"]);
    if (out && F.sub && !F.open.theme && !F.theme) c.push(["theme", "어떤 자리"]);
    if (out && !F.open.once && !F.once && F.amt >= 300000) c.push(["once", "일시성"]);
    if (!out && !F.pay && !F.open.money) c.push(["money", F.kind === "수입" ? "어디로 들어왔는지" : "무엇으로 보냈는지"]);
    if (!F.open.memo && !F.memo) c.push(["memo", "메모"]);
    return c.length ? '<div class="more">' + c.map(([k, n]) => chipB("open", k, "+ " + n, false, "", "soft")).join("") + "</div>" : "";
  },
  sum(F) {
    const miss = formMissing(F), v = F.sub ? formRow(F) : null;
    if (miss.length) return '<span class="miss">남은 것</span> ' + miss.map(m => esc(m.msg)).join(", ");
    const tag = [v.situ, v.theme && "테마 " + v.theme, v.treat && "대접 " + v.treat, (v.newEvent || {}).name || v.event].filter(Boolean).map(esc).join(", ");
    return "<b>" + esc(v.place) + " " + won(v.amt) + "원</b>" + (formMine(F) !== v.amt ? (F.how === "split" || F.how === "free" ? ", 내 몫 <b>" : ", 실제로 <b>") + won(formMine(F)) + "원</b>" : "") + "<br>" + esc(v.sub) + (v.with ? ", " + esc(v.with) : "") + (tag ? ", " + tag : "");
  },
};
/** 지역화폐 할인율. 최근에 쓴 것이 앞에 온다 */
function localRates() {
  const a = [];
  for (let i = S.rows.length - 1; i >= 0 && a.length < 3; i--) { const r = S.rows[i]; if (r.disc > 0 && isLocalPay(r.pay)) { const p = Math.round(r.disc / r.amt * 1000) / 10; if (p <= 30 && !a.includes(p) && p === Math.round(p)) a.push(p); } }
  [5, 7, 10, 15].forEach(p => { if (a.length < 4 && !a.includes(p)) a.push(p); });
  return a;
}
function realLine(F, real) {
  return F.disc ? "영수증 " + won(F.amt) + "원에서 " + won(F.disc) + "원을 빼고 <b>실제로 " + won(real) + "원</b>이 나갔습니다. 통계에는 이 값이 들어갑니다" : "금액 칸은 깎기 전 영수증 금액입니다";
}
function mkSame(same) {
  return same.length ? "같은 이름이 이미 " + same.length + "번 있습니다(" + same.slice(0, 2).map(e => esc(spanLabel(e.from, e.to))).join(", ") + "). 번호가 따로 붙어 섞이지 않습니다. 같은 여행이면 위에서 그것을 고르세요" : "";
}
/** 여행 물음을 내보일까. 꼭 물어야 하는 분류이거나, 이 날짜를 품는 여행이 있거나, 이미 골랐거나, 직접 폈을 때 */
function tripShown(F, a) {
  if (F.kind !== "지출") return !!(F.trip && (F.trip.id || F.trip.make));
  return a.trip === 2 || F.open.trip || !!(F.trip && (F.trip.id || F.trip.make)) || (a.trip > 0 && eventsOn(F.use || F.date).length > 0);
}

/* ---------- 짐작하기 ---------- */
/** 자주 적는 것. 최근 75일에 두 번 넘게 적은 장소 */
function quickRows(kind) {
  const from = addDays(todayISO(), -75), m = new Map();
  for (let i = S.rows.length - 1; i >= 0 && S.rows[i].date >= from; i--) {
    const r = S.rows[i], k = r.sub + "|" + r.place;
    if (!r.place || r.amt <= 0 || r.kind !== kind || eventKind(r)) continue;
    const o = m.get(k) || { r, n: 0 };
    o.n++; m.set(k, o);
  }
  return Array.from(m.values()).filter(o => o.n >= 2).sort((a, b) => b.n - a.n).slice(0, 5).map(o => o.r);
}
/** 분류 후보. 이 장소의 지난 기록이 먼저, 없으면 요즘 많이 쓴 것 */
function subGuess(F) {
  const out = [], add = s => { const m = subInfo(s); if (m && m.kind === F.kind && !out.includes(s)) out.push(s); };
  if (F.sg && F.sg.sub) { add(F.sg.sub.v); F.sg.sub.alts.forEach(add); }
  if (F.candSub) add(F.candSub);
  const from = addDays(todayISO(), -120), m = new Map();
  for (let i = S.rows.length - 1; i >= 0 && S.rows[i].date >= from; i--) { const r = S.rows[i]; if (r.kind === F.kind) m.set(r.sub, (m.get(r.sub) || 0) + 1); }
  Array.from(m.entries()).sort((a, b) => b[1] - a[1]).forEach(x => { if (out.length < 6) add(x[0]); });
  return out.slice(0, 6);
}
/** 기간을 이르는 말. 당일, 1박2일 */
const spanName = x => { const n = x.kind !== "행사" && x.from && x.to ? Math.max(0, dayDiff(x.from, x.to)) : -1; return n < 0 ? "" : spanWord(n + 1, x.nights === undefined || x.nights === null ? n : x.nights); };
/** 폼에서 만드는 여행의 제목. 누구와는 폼의 답에서 온다 */
const tripName = (F, mk) => tripTitle(Object.assign({}, mk, { who: F.who }));
/** 집에 다녀온 차비처럼 늘 있는 일. 그 일의 지역에 적어 둔 말이 장소나 내용에 있으면 그것이다.
    타는 것만 본다. 그 지역에서 묵은 숙소까지 집에 다녀온 것으로 보면 안 된다 */
function standingFor(F) {
  const t = F.place + " " + F.detail;
  if (!(bigOf(F.sub) === "교통" || /^(항공|이동수단|여행예약)$/.test(F.sub)) || !t.trim()) return null;
  return standingIn(t);
}
/** 세부내역에 적은 (12/30) 을 쓰는 날로 읽는다. 결제한 날부터 반년 안쪽일 때만. 지난 날짜를 적은 것을 내년으로 읽지 않는다 */
function useFromDetail(F) {
  const m = F.detail.match(/\(\s*(\d{1,2})\s*\/\s*(\d{1,2})/);
  if (!m || +m[1] > 12 || +m[2] > 31 || !+m[1] || !+m[2]) return "";
  const md = "-" + pad2(m[1]) + "-" + pad2(m[2]), y = +F.date.slice(0, 4);
  return [y + md, (y + 1) + md].find(t => t >= F.date && dayDiff(F.date, t) <= 183) || "";
}
/** 답이 바뀔 때마다 저절로 정해지는 것들. 사람이 손댄 것은 건드리지 않는다 */
function formInfer(F) {
  const a = askOf(F.sub), t = F.touch;
  if (F.orig) return;
  if (!t.situ) {
    const g = a.meal ? mealGuess(F) : null;
    F.situ = g ? g.v : ""; F.situBy = g ? g.why : "";
  }
  if (!t.use) F.use = a.use ? useFromDetail(F) : "";
  if (!t.trip) {
    const on = F.kind === "지출" && a.trip ? eventsOn(F.use || F.date) : [];
    const st = !on.length && F.kind === "지출" && a.trip ? standingFor(F) : null;
    if (on.length === 1) { F.trip = { id: on[0].id }; F.tripBy = "날짜로 짚었습니다. 아니면 [묶지 않음] 을 누르세요"; }
    else if (st) { F.trip = { id: st.id }; F.tripBy = "적으신 지역으로 짚었습니다. 여행이면 위에서 고르거나 새로 만드세요"; }
    else { F.trip = undefined; F.tripBy = ""; }
  }
  /* 여행을 골랐는데 누구와인지 비어 있으면 그 여행의 사람을 넣는다 */
  if (!t.people && a.who && F.trip && F.trip.id) { const e = eventStat(F.trip.id); F.who = e && e.who.length ? e.who.map(canonName) : []; }
  else if (!t.people && !t.trip && F.autoWho) F.who = [];
  F.autoWho = !t.people && F.who.length > 0;
  if (!t.how) {
    const r = mainRel(F), h = F.sg && F.sg.share && F.sg.share.share >= 0.6 ? shareOf(F.sg.share.v) : null;
    if (r === "가족" && isTrip(F)) { F.how = "split"; F.n = 4; F.grp = ""; }
    else if (h && h.people > 1 && !withSomeone(F)) { F.how = "split"; F.n = h.people; F.grp = h.group; }
    else { F.how = /^(연인|소개팅)$/.test(r) ? "treat" : "mine"; F.grp = ""; }
  }
}

/* ==========================================================================
   움직임
   ========================================================================== */
const fmtAmt = v => v ? (v < 0 ? "-" : "") + Math.abs(v).toLocaleString("ko-KR") : "";

/** 폼을 root 에 앉힌다. 돌려주는 값이 폼의 손잡이다 */
function mountForm(root, F, opt) {
  const o = opt || {}, $f = k => root.querySelector('[data-f="' + k + '"]');
  const H = { F, root };
  const paint = (...ks) => ks.forEach(k => { const b = root.querySelector('[data-p="' + k + '"]'); if (b) b.innerHTML = PAINT[k](H.F); });
  const light = () => { paint("sum"); if (o.onchange) o.onchange(H.F); };
  H.paint = () => {
    formInfer(H.F);
    const mk = H.F.trip && H.F.trip.make;
    if (mk && mk.auto) mk.name = tripName(H.F, mk);
    paint("kind", "when", "quick", "placeL", "placeS", "detailL", "detailS", "sub", "asks", "money", "extra", "more", "sum");
    if (o.onchange) o.onchange(H.F);
  };
  H.sync = () => { $f("amt").value = fmtAmt(H.F.amt); $f("place").value = H.F.place; $f("detail").value = H.F.detail; };
  H.set = G => { H.F = G; if (G.place && !G.sg) G.sg = suggestFor(G.place, G.amt); H.sync(); H.paint(); };
  H.need = q => {
    $$(".q", root).forEach(x => x.classList.toggle("need", x.dataset.q === q));
    const n = root.querySelector('.q[data-q="' + q + '"]');
    if (n) { n.scrollIntoView({ block: "center", behavior: "smooth" }); const i = n.querySelector("input"); if (i && q !== "who" && q !== "trip" && q !== "to") i.focus({ preventScroll: true }); }
  };
  /** 다 채웠는지 보고 서버로 보낼 줄을 돌려준다. 모자라면 그 물음으로 데려간다 */
  H.take = () => {
    commitName();
    const miss = formMissing(H.F);
    if (miss.length) { H.need(miss[0].q); toast("남은 것: " + miss.map(m => m.msg).join(", ")); return null; }
    return formRow(H.F);
  };

  /* 장소를 정하면 지난 기록으로 분류와 결제수단을 채운다 */
  const settlePlace = () => {
    const G = H.F;
    G.placeHits = null;
    G.sg = suggestFor(G.place, G.amt);
    if (G.sg && !G.orig) {
      if (!G.touch.sub && G.sg.sub) {
        /* 지출, 수입, 이체를 손으로 골랐으면 그 안에서만 고른다. 골라 둔 것을 지난 기록이 뒤집지 않게 */
        const s = G.touch.kind ? [G.sg.sub.v].concat(G.sg.sub.alts).find(x => (subInfo(x) || {}).kind === G.kind) : G.sg.sub.share >= 0.4 ? G.sg.sub.v : "";
        if (s && subInfo(s)) { G.sub = s; G.kind = subInfo(s).kind; }
      }
      if (!G.touch.pay && !G.pay && G.sg.pay && G.sg.pay.share >= 0.5) G.pay = G.sg.pay.v;
    }
    H.paint();
  };
  const commitName = () => {
    const n = $f("whonew"), G = H.F;
    if (!n || !n.value.trim()) return;
    const a = askOf(G.sub);
    splitNames(n.value).map(canonName).forEach(x => {
      const rel = relOf(x, G.date);
      if (a.to) G.to = { rel, name: x }; else { G.who = G.who.filter(y => y !== "혼자" && y !== x).concat(x); }
      if (!rel) G.askRel = x;
    });
    n.value = ""; G.open.name = false; G.touch.people = 1; H.paint();
  };

  root.addEventListener("click", e => {
    const b = e.target.closest("button"), G = H.F;
    if (!b || !root.contains(b)) return;
    const d = b.dataset, t = G.touch;
    if (d.kind !== undefined) { G.kind = d.kind; t.kind = 1; if (G.sub && (subInfo(G.sub) || {}).kind !== d.kind) { G.sub = ""; G.catBig = ""; } }
    else if (d.day !== undefined) G.date = d.day;
    else if (d.quick !== undefined) { const r = S.rows.find(x => x.no === +d.quick); if (r) return H.set(fillFrom(r, { date: G.date })); }
    else if (d.place !== undefined) { G.place = d.place; $f("place").value = d.place; return settlePlace(); }
    else if (d.detail !== undefined) { G.detail = d.detail; $f("detail").value = d.detail; }
    else if (d.cat !== undefined) { G.open.cat = !G.open.cat; if (G.open.cat && !G.catBig) G.catBig = bigOf(G.sub); }
    else if (d.big !== undefined) G.catBig = G.catBig === d.big ? "" : d.big;
    else if (d.sub !== undefined) {
      G.sub = d.sub; t.sub = 1; G.open.cat = false;
      /* 누구와 를 묻던 분류에서 누구에게 를 묻는 분류로 바꿔도 적어 둔 사람을 잃지 않는다 */
      const a = askOf(d.sub);
      if (a.to && !G.to && withSomeone(G)) { const n = G.who.find(x => x !== "혼자"); G.to = { rel: relIn(G, n), name: n }; }
      else if (!a.to && G.to && !G.who.length) { G.who = [G.to.name || G.to.rel]; if (!t.how) G.how = "treat"; }
    }
    else if (d.who !== undefined) {
      const n = d.who; t.people = 1; G.autoWho = false;
      if (G.kept && !G.theme) { G.theme = null; G.kept = false; }
      G.who = G.who.includes(n) ? G.who.filter(x => x !== n) : n === "혼자" ? ["혼자"] : G.who.filter(x => x !== "혼자").concat(n);
      if (G.askRel && !G.who.includes(G.askRel)) G.askRel = "";
    }
    else if (d.to !== undefined) { const n = d.to; t.people = 1; G.askRel = ""; G.to = G.to && (G.to.name || G.to.rel) === n ? null : REL_WORDS.includes(n) ? { rel: n, name: "" } : { rel: relIn(G, n), name: n }; }
    else if (d.whonew !== undefined) { G.open.name = !G.open.name; H.paint(); const n = $f("whonew"); if (n) n.focus(); return; }
    else if (d.rel !== undefined) { G.rel[G.askRel] = d.rel; if (G.to && G.to.name === G.askRel) G.to.rel = d.rel; G.askRel = ""; t.people = 1; }
    else if (d.situ !== undefined) { G.situ = G.situ === d.situ ? "" : d.situ; G.situBy = ""; t.situ = 1; }
    else if (d.usesame !== undefined) { G.use = ""; t.use = 1; }
    else if (d.trip !== undefined) {
      t.trip = 1; G.tripBy = "";
      if (G.kept) { G.theme = null; G.kept = false; }
      if (d.trip === "none") G.trip = { none: true };
      else if (d.trip === "new") G.trip = { make: { kind: "여행", area: "", from: G.use || G.date, to: G.use || G.date, name: "", auto: true } };
      else G.trip = G.trip && G.trip.id === d.trip ? undefined : { id: d.trip };
    }
    else if (d.how !== undefined) { G.how = d.how; t.how = 1; }
    else if (d.n !== undefined) { G.n = +d.n; t.how = 1; }
    else if (d.grp !== undefined) { G.grp = d.grp; t.how = 1; }
    else if (d.pay !== undefined) { G.pay = G.pay === d.pay ? "" : d.pay; t.pay = 1; }
    else if (d.payall !== undefined) G.open.pay = true;
    else if (d.rate !== undefined) { G.disc = Math.round(G.amt * +d.rate / 100); G.noDisc = false; if (!G.discBy) G.discBy = isLocalPay(G.pay) ? LOCAL_PAY : ""; }
    else if (d.nodisc !== undefined) { G.noDisc = !G.noDisc; G.disc = 0; }
    else if (d.theme !== undefined) { G.theme = G.theme === d.theme ? null : d.theme; t.theme = 1; }
    else if (d.once !== undefined) G.once = d.once;
    else if (d.open !== undefined) { G.open[d.open] = true; H.paint(); const n = root.querySelector('.q[data-q="' + d.open + '"] input'); if (n && d.open !== "use") n.focus(); return; }
    else return;
    H.paint();
  });

  /* 새 여행의 칸 하나를 고쳤다 */
  const setMk = (k, v) => {
    const x = H.F.trip.make, was = spanName(x);
    x[k.slice(2)] = v;
    if (k === "mkname") x.auto = !v.trim();
    if (k === "mkfrom" && (!x.to || x.to < v)) { x.to = v; $f("mkto").value = v; }
    if (k !== "mkname") { x.name = x.auto ? tripName(H.F, x) : respan(x.name, was, spanName(x)); $f("mkname").value = x.name; }
    const b = root.querySelector('[data-p="mksame"]'); if (b) b.innerHTML = mkSame(allEvents().filter(z => z.name === x.name.trim()));
    light();
  };
  root.addEventListener("input", e => {
    const k = e.target.dataset.f, G = H.F, v = e.target.value;
    if (!k) return;
    if (k === "amt") {
      const neg = /^\s*-/.test(v), n = numOf(v.replace(/[^0-9]/g, ""));
      const tail = v.length - e.target.selectionEnd;
      G.amt = neg ? -n : n; e.target.value = n ? fmtAmt(G.amt) : neg ? "-" : "";
      const p = Math.max(0, e.target.value.length - tail); try { e.target.setSelectionRange(p, p); } catch (x) { }
      paint("quick", "more"); light();
    }
    else if (k === "place") {
      G.place = v; const q = normPlace(v);
      G.placeHits = q.length >= 1 ? placeHits(q, v.trim()) : null;
      paint("quick", "placeS"); light();
    }
    else if (k === "detail") { G.detail = v; light(); }
    else if (k === "memo") { G.memo = v; light(); }
    else if (k === "disc" || k === "rate") {
      G.noDisc = false;
      if (k === "disc") { G.disc = Math.abs(numOf(v)); const r = $f("rate"); if (r) r.value = G.amt > 0 && G.disc ? Math.round(G.disc / G.amt * 1000) / 10 : ""; }
      else { G.disc = Math.round(Math.max(0, G.amt) * Math.min(100, Math.max(0, parseFloat(v) || 0)) / 100); const r = $f("disc"); if (r) r.value = G.disc || ""; }
      const b = root.querySelector('[data-p="real"]'); if (b) b.innerHTML = realLine(G, Math.max(0, G.amt - G.disc));
      light();
    }
    else if (k === "discBy") { G.discBy = v; light(); }
    else if (k.slice(0, 2) === "mk") setMk(k, v);
  });
  root.addEventListener("change", e => {
    const k = e.target.dataset.f, G = H.F, v = e.target.value;
    if (k === "date") { G.date = v; H.paint(); }
    else if (k === "time") { G.time = v; H.paint(); }
    else if (k === "use") { G.use = v; G.touch.use = 1; H.paint(); }
    else if (k === "detail") H.paint();
    /* 평창 이라고만 적어도 강원도 평창 으로 맞춘다 */
    else if (k === "mkarea" && G.trip && G.trip.make) { const n = normArea(v); if (n && n !== v) { e.target.value = n; setMk(k, n); } }
    else if (k === "amt") { if (G.place) G.sg = suggestFor(G.place, G.amt); H.paint(); }
    else if (k === "whonew") commitName();
    /* 날짜와 갈래는 change 만 보내는 브라우저가 있다 */
    else if (k && k.slice(0, 2) === "mk" && G.trip && G.trip.make && G.trip.make[k.slice(2)] !== v) setMk(k, v);
    else if (k === "place") setTimeout(() => { if (H.F.placeHits !== null || !H.F.sg) settlePlace(); }, 160);   /* 바로 밑의 후보를 누르는 중일 수 있다 */
  });
  root.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.isComposing) return;
    const k = e.target.dataset && e.target.dataset.f;
    if (k === "whonew") { e.preventDefault(); commitName(); }
    else if (k === "amt") { e.preventDefault(); $f("place").focus(); }
    else if (k === "place") { e.preventDefault(); settlePlace(); $f("detail").focus(); }
  });
  if (F.place && !F.sg) F.sg = suggestFor(F.place, F.amt);
  H.sync(); H.paint();
  return H;
}

/** 지난 줄을 베껴 새 폼을 만든다. no 와 할인과 시각은 베끼지 않는다. 그건 그때만의 일이다 */
function fillFrom(r, opt) {
  const F = formFromRow(r), o = opt || {};
  F.orig = null; F.touch = { sub: 1, people: F.who.length || F.to ? 1 : 0, how: 1, situ: r.situ && !MEAL_TIME.test(bigOf(r.sub)) ? 1 : 0, pay: F.pay ? 1 : 0 };
  F.disc = 0; F.discBy = ""; F.time = ""; F.use = ""; F.trip = undefined; F.date = o.date || todayISO(); F.once = "";
  F.open = { memo: !!F.memo };
  if (F.how === "treat" && !withSomeone(F)) F.how = "mine";
  if (F.kept && /^(|여행|데이트|소개팅)$/.test(F.theme)) F.theme = null;
  F.kept = false; F.treat0 = null;
  return F;
}
