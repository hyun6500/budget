/* ===== js/page-month.js ===== */
/* page-month.js - 이번 달 한 장.
   차례는 묻는 차례다. 얼마 썼나 > 평소보다 빠른가 > 지금 할 일이 있나 > 어디에 썼나 > 언제 썼나 > 앞으로 무엇이 오나 */
FILEV.month = CONFIG.APP_VERSION;

const MO = { alertsOpen: false, catAll: false };

/** 달 안에서 날마다 쌓인 지출. 늘 31칸이고, 짧은 달은 마지막 값이 이어진다 */
function cumOut(ym) {
  const a = new Array(31).fill(0);
  monthRows(ym).forEach(r => { if (isOut(r)) a[+r.date.slice(8, 10) - 1] += r.mine; });
  let t = 0;
  return a.map(v => (t += v));
}
/** 이맘때와 월말을 견준다.
    월말 어림은 [지금까지 쓴 돈 / 지난 날 비율] 로 하지 않는다. 월세나 큰 지출이 달 앞쪽에 있으면 터무니없이 커진다.
    지난 열두 달이 이 날 뒤로 얼마를 더 썼는지 그 중간값을 더한다.
    2023-01 ~ 2026-11 로 되짚어 보면 16일에 어림했을 때 평균 오차가 예전 25%, 이 방식 18% 다 */
function paceData(ym) {
  const today = todayISO(), cur = ym === ymOf(today), last = daysIn(ym), dn = cur ? +today.slice(8, 10) : last;
  const now = cumOut(ym), prev = cumOut(shiftYM(ym, -1));
  const past = Array.from({ length: 12 }, (_, i) => shiftYM(ym, -1 - i)).filter(m => monthRows(m).length).map(cumOut);
  const usual = Array.from({ length: 31 }, (_, i) => past.length ? median(past.map(c => c[i])) : null);
  const rest = past.map(c => c[30] - c[dn - 1]).sort((a, b) => a - b), q = p => rest[Math.max(0, Math.min(rest.length - 1, Math.round((rest.length - 1) * p)))];
  return { cur, last, dn, now, prev, usual, n: past.length, out: now[dn - 1], rest: rest.length ? median(rest) : 0, lo: rest.length ? q(.25) : 0, hi: rest.length ? q(.75) : 0 };
}

/** 다가오는 것. 미리 결제해 둔 표와 예약, 아직 안 온 여행, 이 달에 더 나갈 고정 지출 */
function upcoming() {
  const today = todayISO(), out = [], used = new Set();
  allEvents().filter(e => e.known && e.to >= today).forEach(e => {
    e.rows.forEach(r => used.add(r.no));
    out.push({ d: e.from, t: e.name, id: e.id, s: spanLabel(e.from, e.to) + (e.n ? ", 지금까지 " + won(e.mine) + "원 (" + e.n + "건)" : ", 아직 쓴 것이 없습니다") });
  });
  S.rows.concat(S.future).forEach(r => {
    const d = r.use || r.date;
    if (d < today || used.has(r.no) || (r.date === d && d === today) || !isOut(r) || r.amt <= 0) return;
    out.push({ d, t: r.place || r.sub, no: r.no, s: [r.sub, r.detail, r.with].filter(Boolean).join(", ") });
  });
  return out.sort((a, b) => a.d < b.d ? -1 : 1);
}

/** 급여가 보통 들어오는 날. 이 달에 이미 들어왔거나 지난 석 달에 없었으면 0 */
function payday(ym) {
  const pay = m => monthRows(m).filter(r => r.sub === "급여");
  if (pay(ym).length) return 0;
  const ds = [1, 2, 3].map(k => pay(shiftYM(ym, -k)).map(r => +r.date.slice(8, 10)).pop()).filter(Boolean);
  return ds.length >= 2 ? Math.round(median(ds)) : 0;
}

function renderMonth() {
  const ym = S.ym, box = $("#p-month"), rs = monthRows(ym), outs = rs.filter(isOut), st = monthStat(ym), P = paceData(ym), mo = +ym.slice(5, 7), pm = +shiftYM(ym, -1).slice(5, 7);
  const AL = buildAlerts(ym), pd = P.cur ? payday(ym) : 0;

  /* 읽기가 열려 있다는 알림. 잠그거나 나중에를 누르면 사라진다 */
  let lockAsk = "";
  if (S.server && !srvNew()) lockAsk = '<div class="notice"><b>서버가 아직 옛 판(' + esc(S.server) + ')입니다.</b> 보고 적는 것은 그대로 되고, 쓰는 날과 같은 이름 여행 가르기와 한꺼번에 고치기는 서버를 새로 배포하면 켜집니다.<div class="aact"><button class="lnk" id="nsGo">배포하는 법</button></div></div>';
  try { if (!lockAsk) lockAsk = S.readLock === false && localStorage.getItem("jh_lockask") !== "1" ? '<div class="notice"><b>이 장부는 지금 비밀번호 없이도 열립니다.</b> 잠그면 비밀번호를 한 번 넣은 기기에서만 열리고, 그 기기에는 180일 동안 다시 묻지 않습니다.<div class="aact"><button class="lnk" id="lkGo">지금 잠그기</button><button class="lnk mute" id="lkNo">나중에 (설정에서 할 수 있습니다)</button></div></div>' : ""; } catch (e) { }

  /* 얼마 썼나 */
  const dPrev = st.out - P.prev[P.cur ? P.dn - 1 : 30], base = P.prev[P.cur ? P.dn - 1 : 30];
  const hero = '<div class="card hero"><span class="eyebrow">' + (P.cur ? "이번 달 지금까지 쓴 돈" : mo + "월에 쓴 돈") + '</span><div class="big num">' + won(st.out) + '<span class="won">원</span></div>' +
    (base ? '<p class="vs1">' + pm + "월" + (P.cur ? " " + P.dn + "일까지" : "") + "보다 <b class=\"num " + (dPrev > 0 ? "neg" : "pos") + '">' + won(Math.abs(dPrev)) + "원</b> " + (dPrev > 0 ? "더" : "덜") + " 썼습니다" + "</p>" : "") +
    '<div class="sub"><span>들어온 돈 <b class="num">' + won(st.inc) + '</b></span><span>남은 돈 <b class="num' + (st.left < 0 && !pd ? " neg" : "") + '">' + won(st.left) + "</b></span>" + (pd ? "<span>급여는 보통 " + pd + "일에 들어옵니다</span>" : "") +
    (st.mov ? '<span>이체와 저축 <b class="num">' + won(st.mov) + "</b></span>" : "") + (st.refund > 0 ? '<span>돌려받음 <b class="num">' + won(st.refund) + "</b></span>" : "") +
    (st.outFull > st.out ? '<span>나누기 전 전액 <b class="num">' + won(st.outFull) + "</b></span>" : "") + "</div></div>";

  /* 평소보다 빠른가 */
  const days = Array.from({ length: P.last }, (_, i) => i), est = st.out + P.rest;
  const pace = P.n ? cardHTML(P.cur ? "평소보다 빠른가" : "어떻게 쌓였나", "날마다 더한 값", viz({
    type: "line", label: "날마다 쌓인 지출", h: 176, x: days.map(i => ({ k: String(i + 1), t: mo + "월 " + (i + 1) + "일까지" })), pick: P.dn - 1,
    series: [{ name: mo + "월", color: "var(--v-out)", v: days.map(i => i < P.dn ? P.now[i] : null) }, { name: "보통 달", color: "var(--ink2)", dash: true, thin: true, v: days.map(i => P.usual[i]) },
      { name: pm + "월", color: "var(--c0)", thin: true, v: days.map(i => P.prev[i]) }],
    link: i => i < P.dn ? { text: "그날 보기", run: () => openDay(ym + "-" + pad2(i + 1)) } : null,
  }) + (P.cur && P.dn < P.last && P.n >= 6 ? '<p class="foot">이대로면 월말에 <b class="num">' + manS(est) + '원</b>쯤 됩니다. 지난 열두 달은 ' + P.dn + "일 뒤로 보통 " + manS(P.rest) + "원을 더 썼고, 절반은 " + manS(P.lo) + " ~ " + manS(P.hi) + "원 사이였습니다.</p>" : "") +
    '<p class="foot" style="margin-top:6px">보통 달은 지난 열두 달의 중간값입니다.</p>') : "";

  /* 어디에 썼나. 평소 이맘때는 지난 여섯 달 같은 날까지의 평균 */
  const six = Array.from({ length: 6 }, (_, i) => shiftYM(ym, -1 - i)).filter(m => monthRows(m).length), usualBig = {};
  six.forEach(m => monthRows(m).forEach(r => { if (isOut(r) && (!P.cur || +r.date.slice(8, 10) <= P.dn)) { const b = r.big || "기타"; usualBig[b] = (usualBig[b] || 0) + r.mine / six.length; } }));
  const bigs = byKey(outs, r => r.big || "기타"), show = MO.catAll ? bigs : bigs.slice(0, 7), bund = BUNDLES.map(b => ({ name: b.id, color: bundleColor(b.id), v: Math.max(0, sumMine(outs, r => bundleOf(r.big) === b.id)) })).filter(b => b.v);
  const where = cardHTML("어디에 썼나", "누르면 줄이 나옵니다", bigs.length ? splitBar(bund.sort((a, b) => b.v - a.v)) +
    rankList(show, bigs[0].mine, { click: true, color: it => colorOf(it.key), extra: it => {
      const u = usualBig[it.key] || 0, d = it.mine - u;
      return u < 1000 ? "평소 이맘때 없던 지출" : "평소 " + (P.cur ? "이맘때 " : "") + won(u) + ' <b class="delta num ' + (d > 0 ? "up" : "down") + '">' + (d > 0 ? "+" : "-") + won(Math.abs(d)) + "</b>";
    } }) + (bigs.length > 7 ? '<button class="btn ghost sm morebtn" id="moCat">' + (MO.catAll ? "접기" : "나머지 " + (bigs.length - 7) + "개 보기") + "</button>" : "") : '<div class="empty">이 달 지출이 아직 없습니다.</div>');

  /* 앞으로 무엇이 오나 */
  const up = P.cur ? upcoming() : [], fix = P.cur ? recurring(ym, 0, true).filter(r => !r.late) : [];
  const next = up.length || fix.length ? cardHTML("다가오는 것", "", '<div class="rows">' + up.slice(0, 8).map(u => {
    const n = dayDiff(todayISO(), u.d);
    return '<div class="row can' + (u.id ? " jny" : "") + '" role="button" tabindex="0"' + (u.id ? ' data-ev="' + esc(u.id) + '"' : ' data-up="' + u.no + '"') + '><div class="nm">' + (u.id ? titleHTML(u.t) : esc(u.t)) + '</div><div class="amt keep">' + (n > 0 ? n + "일 뒤" : n === 0 ? "오늘" : "진행 중") + '</div><div class="meta"><span>' + (+u.d.slice(5, 7)) + "월 " + (+u.d.slice(8, 10)) + "일 " + wdOf(u.d) + "</span><span>" + esc(u.s) + "</span></div></div>";
  }).join("") + (fix.length ? '<div class="row"><div class="nm">이 달에 더 나갈 고정 지출 ' + fix.length + '건</div><div class="amt num">' + won(fix.reduce((a, r) => a + r.avg, 0)) + '</div><div class="meta"><span>' + fix.slice(0, 6).map(r => esc(r.place) + " " + r.day + "일").join(", ") + (fix.length > 6 ? " 등" : "") + "</span></div></div>" : "") + "</div>") : "";

  const cal = cardHTML("날마다", "누르면 그날이 열립니다", calendar(ym, rs));
  const top = outs.filter(plusOnly).sort((a, b) => b.mine - a.mine).slice(0, 5);
  const big = top.length ? cardHTML("큰 지출", "내 몫 기준", '<div class="led" style="border-top:0">' + top.map(r => ledRow(r, { date: 1 })).join("") + "</div>") : "";
  const ins = INSIGHT.build(ym);
  const read = ins.length ? cardHTML("읽어 보면", "", '<div class="ins">' + ins.map(i => '<div class="i"><span class="k ' + i.kind + '">' + esc(i.tag) + "</span>" + i.html + "</div>").join("") + "</div>") : "";
  const asset = A.data && assetTotal() ? cardHTML("지금 가진 것", esc(assetAsOf()) + " 기준", '<div class="rows"><div class="row"><div class="nm">모은 돈 (원금)</div><div class="amt num">' + won(assetTotal()) + '</div></div><div class="row"><div class="nm">투자 손익을 반영하면</div><div class="amt num">' + won(assetValued()) + '</div><div class="meta"><span class="' + (assetGap() >= 0 ? "pos" : "neg") + '">' + (assetGap() >= 0 ? "+" : "-") + won(Math.abs(assetGap())) + "</span></div></div></div>") : "";

  box.innerHTML = lockAsk + '<div class="cols"><div class="wide">' + hero + "</div>" + alertsHTML(AL, MO.alertsOpen, ym) + pace + where + next + cal + big + read + asset +
    '<section class="card tight"><button class="btn ghost" id="storyBtn">' + mo + "월 결산 카드 만들기</button></section></div>";

  const list = MO.alertsOpen ? AL : AL.slice(0, 2);
  $$("[data-ago]", box).forEach(b => b.onclick = () => list[+b.dataset.ago].act.go());
  $$("[data-askip]", box).forEach(b => b.onclick = () => { DISMISS.skip(b.dataset.askip, ym); renderMonth(); });
  $$("[data-amute]", box).forEach(b => b.onclick = () => { DISMISS.mute(b.dataset.amute); toast("이런 알림을 껐습니다. [숨긴 것 되살리기] 로 되돌립니다"); renderMonth(); });
  const on = (id, f) => { const n = $(id, box); if (n) n.onclick = f; };
  on("#alertMore", () => { MO.alertsOpen = !MO.alertsOpen; renderMonth(); });
  on("#alertBack", () => { DISMISS.reset(); toast("숨긴 것을 모두 되살렸습니다"); renderMonth(); });
  on("#moCat", () => { MO.catAll = !MO.catAll; renderMonth(); });
  on("#nsGo", () => needServer());
  on("#lkGo", () => toggleReadLock(true));
  on("#lkNo", () => { try { localStorage.setItem("jh_lockask", "1"); } catch (e) { } renderMonth(); });
  on("#storyBtn", () => openStory(S.ym));
  $$("[data-k]", box).forEach(b => b.onclick = () => openSlice(b.dataset.k, outs.filter(r => (r.big || "기타") === b.dataset.k), mo + "월 " + esc(b.dataset.k)));
  $$("[data-day]", box).forEach(b => b.onclick = () => openDay(b.dataset.day));
  $$("[data-ev]", box).forEach(b => b.onclick = () => openEventDetail(b.dataset.ev));
  $$("[data-up]", box).forEach(b => b.onclick = () => { const r = rowByNo(+b.dataset.up); if (r) openEdit(r); });
  bindRows(box);
}
