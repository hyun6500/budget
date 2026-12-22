/* ===== js/event-edit.js ===== */
/* event-edit.js - 여행과 행사를 만들고, 고치고, 합치고, 줄을 묶는다. 캘린더에서 빠진 여행도 찾는다.
   제목은 어디로, 언제, 누구와에서 저절로 나온다(places.js). 손으로 고치면 손으로 지은 것을 지킨다 */
FILEV.eventedit = CONFIG.APP_VERSION;

/* ---------- 여행 고치기, 새로 만들기 ---------- */
/** 누구와 칩. 지난 여행에 자주 나온 사람과 모임. 지난 연인은 내밀지 않는다 */
function tripWhoChips() {
  const now = partnerOn(todayISO()), m = new Map(), out = ["혼자", "가족"];
  if (now) out.splice(1, 0, now);
  allEvents().forEach(e => e.who.forEach(n => { const b = bareName(n); m.set(b, (m.get(b) || 0) + (e.from > addDays(todayISO(), -730) ? 3 : 1)); }));
  Array.from(m.entries()).sort((a, b) => b[1] - a[1]).forEach(([n]) => { if (out.length < 9 && !out.includes(n) && !/^(연인|소개팅)$/.test(relOf(n))) out.push(n); });
  return out;
}

/** 여행 하나를 고치거나 새로 만든다. opt.draft 는 미리 채울 값, opt.into 는 합칠 곳 */
function openEventEdit(id, opt) {
  if (needServer()) return;
  const o = opt || {}, e = id ? eventStat(id) : null, t = todayISO();
  const v = e ? { name: e.name, kind: e.kind, area: e.area || "", from: e.known || e.loose ? e.from : "", to: e.known || e.loose ? e.to : "", who: e.who.join(", "), memo: e.memo || "" }
    : Object.assign({ name: "", kind: "여행", area: "", from: t, to: t, who: "", memo: "" }, o.draft || {});
  /* side 는 사전에 없는 곳일 때만 사람이 고른다. nights 는 밤 비행기를 탔을 때만 */
  const X = { side: e ? e.side : "", nights: e && e.known && e.nights !== e.days - 1 ? e.nights : null, auto: true, was: "" };
  const others = e && !e.loose ? allEvents().filter(x => x.id !== id && !x.loose && x.kind === e.kind) : [], inp = (k, label, val, more, em) => '<label class="fld"><span>' + label + (em ? "<em>" + em + "</em>" : "") + '</span><input id="ee_' + k + '" value="' + esc(val) + '"' + (more || "") + "></label>";
  openModal(sheetHead(e ? (e.kind === "행사" ? "행사 고치기" : "여행 고치기") : "새 여행", e ? "번호 " + esc(e.loose ? "없음" : id) + ". 제목을 바꾸면 묶인 " + e.rows.length + "줄도 함께 바뀝니다." : "기간을 적어 두면 그 날짜의 지출을 적을 때 저절로 이 여행을 골라 드립니다.") +
    '<div class="form">' + inp("area", "어디로", v.area, ' placeholder="홍천, 평창" autocomplete="off"') + '<div id="eeSide"></div>' +
    '<div class="grid2">' + inp("from", "시작", v.from, ' type="date"') + inp("to", "끝", v.to, ' type="date"') + '</div><div id="eeNight"></div>' +
    '<div>' + inp("who", "누구와", v.who, ' list="dl_who3" autocomplete="off" placeholder="가족, 또는 모임(사람, 사람)"') + '<datalist id="dl_who3">' + knownNames().map(n => '<option value="' + esc(n) + '"></option>').join("") + '</datalist><div id="eeWho" style="margin-top:9px"></div></div>' +
    inp("name", '<span id="eeNl">제목</span>', v.name, ' autocomplete="off"') + '<div id="eeAuto" style="margin-top:-8px"></div>' + inp("memo", "메모", v.memo, ' placeholder="제부도, 환갑 여행, 5회 모임 같은 것"') +
    '<label class="fld"><span>갈래</span><select id="ee_kind">' + ["여행", "행사"].map(k => "<option" + (v.kind === k ? " selected" : "") + ">" + k + "</option>").join("") + '</select></label><div class="qh" id="eeKind" style="margin:-6px 0 0"></div></div>' +
    '<div class="btnrow"><button class="btn" id="eeGo">' + (e ? "고치기" : "만들기") + '</button><button class="btn ghost fit" id="eeNo">' + (e || o.back ? "뒤로" : "닫기") + "</button></div>" +
    (e && !e.loose ? '<div class="sec" id="eeMore"><h2>다른 일</h2></div><div class="sets">' + (others.length ? '<div class="set"><b>' + (e.kind === "행사" ? "다른 행사" : "다른 여행") + '에 합치기</b><small><select id="eeInto" style="margin-top:6px"><option value=""></option>' + others.map(x => '<option value="' + esc(x.id) + '"' + (o.into === x.id ? " selected" : "") + ">" + esc(x.name) + " (" + esc(spanLabel(x.from, x.to)) + ")</option>").join("") + '</select>묶인 줄이 고른 쪽으로 옮겨 가고 이 여행은 목록에서 사라집니다</small><div class="r"><button class="btn ghost sm" id="eeMerge">합치기</button></div></div>' : "") +
      '<div class="set"><b>목록에서 지우기</b><small>' + (e.rows.length ? "묶인 " + e.rows.length + "줄은 그대로 남고 여행 표시만 떨어집니다" : "묶인 줄이 없습니다") + '</small><div class="r"><button class="btn ghost sm" id="eeDrop">지우기</button></div></div></div>' : ""));

  const g = k => $("#ee_" + k).value.trim(), val = () => ({ kind: g("kind"), area: g("area"), from: g("from"), to: g("to") || g("from"), who: splitNames(g("who")), side: X.side, nights: X.nights });
  const days = () => { const x = val(); return x.from && x.to && x.to >= x.from ? dayDiff(x.from, x.to) + 1 : 0; }, span = () => g("kind") === "행사" || !days() ? "" : spanWord(days(), X.nights === null ? days() - 1 : X.nights);
  const nm = $("#ee_name");
  X.auto = !v.name || v.name === tripTitle(val()); X.was = span();
  const paint = () => {
    const x = val(), fest = x.kind === "행사", known = sideOf(x.area), n = days();
    if (known) X.side = known;
    if (X.nights !== null && (n < 3 || X.nights >= n)) X.nights = null;
    if (X.auto && !fest) nm.value = tripTitle(val()); else nm.value = respan(nm.value, X.was, span());
    X.was = span();
    $("#eeSide").innerHTML = !fest && x.area && !known ? '<div class="qh" style="margin:-4px 0 8px">사전에 없는 곳입니다. 어느 쪽인가요?</div>' + chipsW(["국내", "해외"].map(k => chipB("sd", k, k, X.side === k)).join("")) : "";
    $("#eeNight").innerHTML = !fest && n >= 3 && (X.side === "해외" || X.nights !== null) ? chipsW(chipB("nt", "1", "비행기에서 하룻밤 (" + (n - 2) + "박" + n + "일)", X.nights !== null)) : "";
    const on = x.who.map(bareName);
    $("#eeWho").innerHTML = chipsW(tripWhoChips().map(w => chipB("ew", w, esc(callName(w)), on.includes(w))).join(""));
    $("#eeNl").textContent = fest ? "이름" : "제목";
    $("#eeAuto").innerHTML = fest ? "" : X.auto ? '<div class="qh" style="margin:0">어디로, 언제, 누구와에서 저절로 나옵니다. 고치면 고친 대로 둡니다</div>' : '<button type="button" class="lnk" id="eeRule">규칙대로 다시 짓기</button>';
    $("#eeKind").innerHTML = fest ? "이사나 결혼 준비처럼 여행이 아닌 일입니다. 기간을 비우면 늘 있는 일이 되어, [어디로] 에 적은 말이 장소나 내용에 있는 차비를 저절로 이쪽에 묶습니다. 여행 합계에는 들어가지 않습니다" : "";
    const r = $("#eeRule"); if (r) r.onclick = () => { X.auto = true; paint(); };
    $$("[data-sd]", $("#eeSide")).forEach(b => b.onclick = () => { X.side = b.dataset.sd; paint(); });
    $$("[data-nt]", $("#eeNight")).forEach(b => b.onclick = () => { X.nights = X.nights === null ? days() - 2 : null; paint(); });
    $$("[data-ew]", $("#eeWho")).forEach(b => b.onclick = () => {
      const w = b.dataset.ew, a = splitNames(g("who")), has = a.some(y => bareName(y) === w);
      $("#ee_who").value = (has ? a.filter(y => bareName(y) !== w) : w === "혼자" ? ["혼자"] : a.filter(y => y !== "혼자").concat(w)).join(", "); paint();
    });
  };
  ["area", "who"].forEach(k => $("#ee_" + k).addEventListener("input", paint));
  $("#ee_area").addEventListener("change", () => { const n = normArea(g("area")); if (n) $("#ee_area").value = n; paint(); });
  $("#ee_from").addEventListener("change", () => { if (g("from") && (!g("to") || g("to") < g("from"))) $("#ee_to").value = g("from"); paint(); });
  ["to", "kind"].forEach(k => $("#ee_" + k).addEventListener("change", paint));
  nm.addEventListener("input", () => { const was = X.auto; X.auto = !nm.value.trim() || nm.value.trim() === tripTitle(val()); if (was !== X.auto) paint(); });
  paint();
  if (o.into && $("#eeMore")) $("#eeMore").scrollIntoView({ block: "start" });

  $("#eeNo").onclick = () => o.back ? o.back() : e ? openEventDetail(id) : closeModal(true);
  const run = async (b, label, fn) => { if (!await ensureAuth()) return; const n = $(b), was = n.textContent; n.disabled = true; n.textContent = label; try { await fn(); } catch (x) { n.disabled = false; n.textContent = was; toast("실패: " + x.message, 4500); } };
  $("#eeGo").onclick = () => {
    const fest = g("kind") === "행사", area = normArea(g("area")) || g("area");
    if (!fest && X.auto) nm.value = tripTitle(val());
    const w = { name: g("name"), kind: g("kind"), area, from: g("from"), to: g("to") || g("from"), who: splitNames(g("who")).join(", "), memo: g("memo") };
    if (!fest && !w.area) return toast("어디로 가는지 적어 주세요");
    if (!w.name) return toast(fest ? "이름을 적어 주세요" : "제목을 적어 주세요");
    if (!fest && !w.from) return toast("시작하는 날을 적어 주세요");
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
      afterEvent(e ? "고쳤습니다" : "만들었습니다"); if (o.done) o.done();
    });
  };
  const mg = $("#eeMerge"), dr = $("#eeDrop");
  if (mg) mg.onclick = () => { const into = $("#eeInto").value; if (!into) return toast("합칠 여행을 고르세요"); run("#eeMerge", "합치는 중", async () => { const j = await post("event", { token: AUTH.token, op: "merge", id, into }); S.events = S.events.filter(x => x.id !== id); tagRows(j.nos, j.into.id, j.into.name); afterEvent(j.nos.length + "줄을 합쳤습니다"); openEventDetail(into); }); };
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
/** 여행에 나온 사람이나 모임이 어떤 사이인지 [사람] 탭에 적어 둔다 */
async function tellRel(name, rel, then) {
  if (needServer() || !await ensureAuth()) return;
  try { const j = await post("who", { token: AUTH.token, who: { name: bareName(name), rel } }); S.persons = j.persons; cacheSave(); Object.keys(DIRTY).forEach(k => { DIRTY[k] = 1; }); if (then) then(); toast(josa(callName(bareName(name)), "은/는") + " " + josa(rel, "으로/로") + " 적어 두었습니다"); }
  catch (x) { toast("실패: " + x.message, 4000); }
}

/* ---------- 캘린더 제목에서 지역과 동행 ----------
   "횡성 가족여행(금~일, 2박)" 처럼 적힌 것에서 횡성과 가족을 떼어 낸다 */
const TRIP_WORDS = /(여행기|여행|투어|나들이|출장|휴가|캠핑|캠프|워크샵|워크숍|엠티|MT|당일치기)/gi, TRIP_LIKE = /여행|투어|나들이|캠핑|캠프|엠티|당일치기|휴가지|펜션|리조트|글램핑/;
/* 동행 말은 뒤에 들, 이랑, 랑, 와, 과, 하고 가 붙어 온다. 함께 떼지 않으면 "들이랑" 이 남는다 */
const COMPANION_RE = /(가족|부모님|엄마|아빠|동생|누나|형|친구|연인|여자친구|남자친구|혼자|회사|동료|지인)(들)?(이랑|랑|하고|와|과|이|가|은|는)?/g;
function tripRegion(title) {
  const hit = areaIn(title);
  if (hit) return hit;
  const t = String(title || "").replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, " ").replace(TRIP_WORDS, " ").replace(/[0-9]+박\s*[0-9]*일?/g, " ").replace(COMPANION_RE, " ").replace(/\s+/g, " ").trim();
  return t || String(title || "").replace(TRIP_WORDS, "").trim();
}
/** 캘린더 제목에 적힌 동행. (w 누구), (w.누구) 나 가족, 엄마 같은 말 */
function tripWhoIn(title) {
  const t = String(title || ""), m = t.match(/\(?\bw[.\/ ]\s*([^)]+)\)?/i);
  if (m) return m[1].trim();
  const c = t.match(/(가족|부모님|엄마|아빠|동생|혼자)/);
  return c ? c[1] : "";
}
/** 이 줄들의 동행. 사람 이름이 있으면 이름을, 없으면 나눈 갈래를 쓴다 */
function tripWho(rows) {
  const names = Array.from(new Set([].concat.apply([], rows.map(r => splitNames(r.with))).map(canonName).filter(isPerson)));
  if (names.length) return names.slice(0, 3);
  const g = ["가족", "연인", "동생", "지인"].find(k => rows.some(r => r.share.indexOf(k) === 0));
  return g ? [g] : rows.some(r => r.theme === "데이트" || r.treat === "연인") ? [partnerOn(rows[0].date) || "연인"] : [];
}

/* ---------- 어느 여행인지 골라 주기 ---------- */
async function loadCalendar() {
  const rs = looseTripRows();
  if (!rs.length) return;
  EV.calBusy = true; openGrouper();
  try { const a = await readCal(rs[0].date, rs[rs.length - 1].date); if (a) { EV.cal = a; toast("종일 일정 " + a.length + "개를 읽었습니다"); } }
  catch (e) { toast("캘린더를 못 읽었습니다: " + e.message, 4500); }
  EV.calBusy = false; if (!$("#modal").hidden) openGrouper();
}
/** 기본 캘린더의 종일 일정. 서버가 한 번에 800개까지만 주므로 두 해씩 끊어 묻는다. 창을 닫거나 비밀번호를 안 넣으면 null */
async function readCal(from, to) {
  let out = [];
  for (let a = from; a <= to;) {
    const b = addDays(a, 730) < to ? addDays(a, 730) : to, j = await postDevice("calendar", { from: a, to: b });
    if (!j || $("#modal").hidden) return null;
    out = out.concat(j.events || []); a = addDays(b, 1);
  }
  return out;
}
function openGrouper(openKey) {
  const cs = eventCandidates();
  if (!cs.length) { closeModal(true); return toast("어느 여행인지 모르는 줄이 없습니다"); }
  if (openKey) EV.open = openKey;
  if (!cs.some(c => c.key === EV.open)) EV.open = cs[0].key;
  const top = !$("#modal").hidden ? $("#modalBody").scrollTop : 0, title = m => tripTitle({ area: m.area, from: m.from, to: m.to, who: splitNames(m.who) });
  openModal(sheetHead("어느 여행인가요", "여행으로 분류됐는데 이어지지 않은 줄을 날짜로 묶어 두었습니다. 덩어리를 펴고 여행을 고르면 그 줄들이 이어집니다. 놀이공원 표나 여권처럼 여행이 아니면 [여행이 아닙니다] 를 누르세요.") +
    '<div class="chips wrap" style="margin-bottom:8px">' + [3, 7, 14].map(g => chipB("gap", g, g + "일 간격", EV.gap === g)).join("") + chipB("cal", "1", EV.calBusy ? "읽는 중" : EV.cal ? "캘린더 다시 읽기" : "캘린더에서 이름 찾기", false, "", "soft") + "</div>" +
    cs.slice(0, 40).map(c => {
      const on = c.key === EV.open, cal = (EV.cal || []).filter(e => !(c.to < e.from || c.from > e.to)), near = allEvents().filter(e => e.known && Math.abs(dayDiff(c.from, e.from)) <= 120).sort((a, b) => Math.abs(dayDiff(c.from, a.from)) - Math.abs(dayDiff(c.from, b.from))).slice(0, 5).concat(standingEvents());
      const mk = EV.mk[c.key];
      return '<details class="ck" data-gk="' + c.key + '"' + (on ? " open" : "") + "><summary><h2>" + esc(spanLabel(c.from, c.to)) + '</h2><b class="num">' + won(c.mine) + "</b><p>" + c.rows.length + "건, " + esc(c.places.slice(0, 3).join(", ")) + (c.places.length > 3 ? " 외" : "") + "</p></summary>" + (on ? '<div class="ckb">' +
        c.rows.map(r => '<label class="rfcheck"><input type="checkbox" data-gno="' + r.no + '"' + (EV.off.has(r.no) ? "" : " checked") + "><span>" + esc(r.place) + " " + won(r.amt) + "<b>" + r.date.slice(2).replace(/-/g, ".") + " " + esc(r.sub) + (r.detail ? ", " + esc(r.detail) : "") + "</b></span></label>").join("") +
        '<p class="sub2">어느 여행인가요?</p>' + chipsW(near.map(e => chipB("gto", e.id, esc(e.short), false, esc([e.known ? spanLabel(e.from, e.to) : "늘 있는 일", whoShort(e.who)].filter(Boolean).join(", ")))).join("") + cal.map((e, i) => chipB("gcal", i, esc(e.title), false, "캘린더")).join("") + chipB("gnew", "1", "새 여행", !!mk, "", "soft") + chipB("gno2", "1", "여행이 아닙니다", false, "", "soft")) +
        (mk ? '<div class="trip form"><label class="fld"><span>어디로</span><input data-g="area" value="' + esc(mk.area) + '" placeholder="홍천, 평창"></label><div class="grid2"><label class="fld"><span>시작</span><input type="date" data-g="from" value="' + esc(mk.from) + '"></label><label class="fld"><span>끝</span><input type="date" data-g="to" value="' + esc(mk.to) + '"></label></div><label class="fld"><span>누구와</span><input data-g="who" value="' + esc(mk.who) + '"></label><label class="fld"><span>제목</span><input data-g="name" value="' + esc(mk.name) + '"></label><button class="btn" id="gmGo">만들고 잇기</button></div>' : "") + "</div>" : "") + "</details>";
    }).join("") + '<div class="btnrow"><button class="btn ghost" id="gpNo">닫기</button></div>');
  const body = $("#modalBody"), cur = cs.find(c => c.key === EV.open); body.scrollTop = top;
  const nos = () => cur.rows.filter(r => !EV.off.has(r.no)).map(r => r.no);
  $("#gpNo").onclick = () => { closeModal(true); renderAll(); };
  $$("details.ck summary", body).forEach(s => s.onclick = e => { e.preventDefault(); EV.open = +s.parentNode.dataset.gk; openGrouper(); });
  $$("[data-gap]", body).forEach(b => b.onclick = () => { EV.gap = +b.dataset.gap; openGrouper(); });
  $$("[data-cal]", body).forEach(b => b.onclick = loadCalendar);
  $$("[data-gno]", body).forEach(b => b.onchange = () => { if (b.checked) EV.off.delete(+b.dataset.gno); else EV.off.add(+b.dataset.gno); });
  $$("[data-gto]", body).forEach(b => b.onclick = () => linkRows(nos(), { id: b.dataset.gto }));
  $$("[data-gno2]", body).forEach(b => b.onclick = () => { const a = nos(); a.forEach(n => CKSKIP.add("trip", n)); S.rev++; toast(a.length + "줄을 여행이 아닌 것으로 넘겼습니다. 이 기기에만 남습니다"); openGrouper(); });
  const make = (from, to, area, who) => { const m = { from, to, area: normArea(area) || area, who: who || tripWho(cur.rows).join(", ") }; m.name = title(m); EV.mk[cur.key] = m; openGrouper(); };
  $$("[data-gnew]", body).forEach(b => b.onclick = () => { if (EV.mk[cur.key]) { delete EV.mk[cur.key]; openGrouper(); } else make(cur.from, cur.to, areaIn(cur.rows.map(r => r.place + " " + r.detail).join(" "))); });
  $$("[data-gcal]", body).forEach(b => b.onclick = () => { const e = EV.cal.filter(x => !(cur.to < x.from || cur.from > x.to))[+b.dataset.gcal]; make(e.from, e.to, tripRegion(e.title), tripWhoIn(e.title)); });
  $$("[data-g]", body).forEach(i => {
    const set = () => { const m = EV.mk[cur.key], k = i.dataset.g, auto = m.name === title(m); m[k] = i.value; if (k !== "name" && auto) { m.name = title(m); $('[data-g="name"]', body).value = m.name; } };
    i.oninput = set; i.onchange = () => { if (i.dataset.g === "area") i.value = normArea(i.value) || i.value; set(); };
  });
  const go = $("#gmGo"); if (go) go.onclick = () => { const m = EV.mk[cur.key]; if (!m.area.trim()) return toast("어디로 갔는지 적어 주세요"); if (!m.name.trim()) return toast("제목을 적어 주세요"); linkRows(nos(), { newEvent: Object.assign({ kind: "여행" }, m, { area: normArea(m.area) || m.area }) }, { done: () => { delete EV.mk[cur.key]; } }); };
}
/** 줄 여럿을 한 여행에 잇는다. opt.then 이 있으면 이은 뒤 그리로 간다 */
async function linkRows(nos, how, opt) {
  const o = opt || {};
  if (!nos.length) return toast("줄을 하나도 고르지 않았습니다");
  if (needServer()) return;
  if (!await ensureAuth()) return;
  try {
    const j = await post("tagEvent", Object.assign({ token: AUTH.token, nos }, how));
    if (o.done) o.done();
    seatEvent(j.event); tagRows(nos, j.id, j.name); cacheSave(); Object.keys(DIRTY).forEach(k => { DIRTY[k] = 1; });
    if (o.then) { renderAll(); o.then(); } else if (eventCandidates().length) openGrouper(); else { closeModal(true); renderAll(); }
    toast(nos.length + "줄을 이었습니다");
  } catch (e) { toast("실패: " + e.message, 4500); }
}

/* ---------- 캘린더에는 있는데 목록에 없는 여행 ----------
   서버가 읽는 것은 기본 캘린더의 종일 일정이다. 이틀이 넘거나 여행 같은 말이 든 것 가운데 어느 여행과도 겹치지 않는 것만 내민다 */
const CALSKIP = (() => {
  let m = {};
  try { m = JSON.parse(localStorage.getItem("jh_calskip") || "{}"); } catch (e) { }
  return { has: k => !!m[k], add: k => { m[k] = 1; try { localStorage.setItem("jh_calskip", JSON.stringify(m)); } catch (e) { } } };
})();
const CF = { from: "", list: null, busy: false };
function calMissing(evs) {
  const ts = allEvents().filter(e => e.known), seen = new Set();
  return evs.map(x => ({ t: x.title, from: x.from, to: x.to || x.from, area: areaIn(x.title + " " + (x.where || "")), key: x.from + x.title })).filter(x => {
    if (seen.has(x.key) || CALSKIP.has(x.key)) return false;
    seen.add(x.key);
    /* 하루짜리는 어디인지와 여행이라는 말이 다 있을 때만. 여행 이라는 말만 든 회의도 걸리기 때문이다. 집에 가는 날처럼 늘 있는 일은 뺀다 */
    const long = x.to > x.from, word = TRIP_LIKE.test(x.t);
    return (x.area ? long || word : long && word) && dayDiff(x.from, x.to) < 60 && !(standingIn(x.t) && !word) && !ts.some(e => e.from <= x.to && e.to >= x.from);
  }).sort((a, b) => a.from < b.from ? 1 : -1);
}
async function openCalFind(from) {
  if (from || !CF.from) CF.from = from || addDays(todayISO(), -730);
  const first = S.rows.length ? S.rows[0].date : todayISO(), all = CF.from <= first;
  const draw = () => {
    const list = CF.list ? calMissing(CF.list) : [];
    openModal(sheetHead("캘린더에서 빠진 여행 찾기", "캘린더에 종일로 적어 둔 여행 가운데 목록에 없는 것입니다. 더하면 어디로, 언제, 누구와를 채운 채로 열립니다.") +
      '<div class="chips wrap" style="margin-bottom:6px">' + chipB("cf", "2", "최근 두 해", !all) + chipB("cf", "0", "처음부터", all) + "</div>" +
      (CF.busy ? '<p class="empty">캘린더를 읽는 중입니다.</p>' : !CF.list ? '<p class="empty">읽지 못했습니다.</p>' : list.length ? list.map((x, i) => '<div class="ckr"><div class="t"><span>' + esc(x.t) + '</span></div><div class="m">' + esc(spanLabel(x.from, x.to)) + (x.area ? ", " + esc(x.area) : "") + "</div>" + chipsW(chipB("cfa", i, "여행으로 더하기", false) + chipB("cfn", i, "아닙니다", false, "", "soft")) + "</div>").join("")
        : '<p class="empty">종일 일정 ' + CF.list.length + "개를 보았고, 목록에 빠진 여행은 없습니다.</p>") + '<div class="btnrow"><button class="btn ghost" id="cfNo">닫기</button></div>');
    $("#cfNo").onclick = () => closeModal(true);
    $$("[data-cf]", $("#modalBody")).forEach(b => b.onclick = () => openCalFind(b.dataset.cf === "0" ? first : addDays(todayISO(), -730)));
    $$("[data-cfn]", $("#modalBody")).forEach(b => b.onclick = () => { CALSKIP.add(list[+b.dataset.cfn].key); draw(); });
    $$("[data-cfa]", $("#modalBody")).forEach(b => b.onclick = () => { const x = list[+b.dataset.cfa]; openEventEdit("", { draft: { area: x.area || tripRegion(x.t), from: x.from, to: x.to, who: tripWhoIn(x.t) }, back: draw, done: () => { if (calMissing(CF.list).length) draw(); } }); });
  };
  const run = CF.run = (CF.run || 0) + 1;
  CF.busy = true; CF.list = null; draw();
  try { const a = await readCal(CF.from, addDays(todayISO(), 365)); if (run !== CF.run) return; if (!a) return closeModal(true); CF.list = a; }
  catch (e) { if (run !== CF.run) return; toast("캘린더를 못 읽었습니다: " + e.message, 4500); }
  CF.busy = false; if (!$("#modal").hidden) draw();
}
