/* ===== js/page-ledger.js ===== */
/* page-ledger.js - 원장. 그 달의 모든 날을 하루도 빠짐없이 세로로 세운다.
   왼쪽이 적요, 오른쪽이 금액이다. 가운데 붉은 두 줄이 첫 줄부터 합계까지 이어진다 */
FILEV.ledger = CONFIG.APP_VERSION;

const LG = { dense: false, hideEmpty: false };
try { const j = JSON.parse(localStorage.getItem("jh_lg") || "{}"); LG.dense = !!j.d; LG.hideEmpty = !!j.h; } catch (e) { }

/* ---------- 적요 아래의 작은 글씨 ----------
   이미 다른 데 보이는 말은 되풀이하지 않는다. 동생과 반반인 줄에 동행 동생을 또 적으면 소리만 커진다 */
function tagsOf(r) {
  const c = [], ev = eventShort(r), shared = r.rate < 1 && r.share !== "내 몫 전부", rel0 = (r.share || "").replace(/(와|과) .*| .*/, "");
  if (r.situ) c.push(esc(r.situ));
  const names = splitNames(r.with).filter(n => !(shared && canonName(n) === rel0));
  if (names.length) c.push(esc(names.join(", ")));
  if (r.theme && !(r.theme === "여행" && ev)) c.push(esc(r.theme));
  if (r.treat && r.theme !== "데이트" && r.treat !== "연인" && !names.includes(r.treat)) c.push(esc(r.treat) + (askOf(r.sub).to ? "께" : " 대접"));
  if (ev) c.push('<span class="ev">' + esc(ev) + "</span>");
  if (r.use && r.use !== r.date) c.push('<span class="us">' + (+r.use.slice(5, 7)) + "/" + (+r.use.slice(8, 10)) + " 씀</span>");
  return c;
}
/** 원장의 한 줄. 원장과 그날 창과 찾기와 건 상세가 같은 모양을 쓴다 */
function ledRow(r, opt) {
  const o = opt || {}, inK = isIn(r), rf = isRefund(r), side = [];
  if (r.rate < 1) side.push(r.share === "남이 낸 것" ? "남이 냄 " + won(r.amt) : esc(r.share) + " " + won(r.amt));
  else if (r.amt !== r.mine && !r.disc) side.push("전액 " + won(r.amt));
  if (r.disc) side.push("할인 " + won(r.disc));
  return '<button type="button" class="lrow' + (r.검수 ? " need" : "") + '" data-no="' + r.no + '"><span class="w"><span class="pl">' + (o.date ? '<span class="hm" style="margin:0 7px 0 0">' + r.date.slice(2).replace(/-/g, ".") + "</span>" : "") +
    esc(r.place || r.sub || "이름 없음") + (rf ? ' <span class="rfchip">환불</span>' : "") + (r.time && !o.date ? '<span class="hm">' + esc(r.time) + "</span>" : "") + "</span>" +
    (r.detail ? '<span class="de">' + esc(r.detail) + "</span>" : "") +
    '<span class="tg"><span class="sb" style="--c:' + colorOf(r.big) + '"><i></i>' + esc(r.sub || "분류 없음") + "</span>" + tagsOf(r).map(t => "<span>" + t + "</span>").join("") + "</span></span>" +
    '<span class="a' + (inK ? " in" : isMov(r) ? " mov" : rf ? " rf" : "") + '"><b>' + (inK ? "+" : "") + won(r.mine) + "</b>" + side.map(x => "<small>" + x + "</small>").join("") + "</span></button>";
}
/** 짧게 누르면 고치기, 꾹 누르면 차림표 */
function bindRows(box) {
  $$(".lrow[data-no]", box).forEach(el => {
    const no = +el.dataset.no; let timer = 0, long = false;
    const stop = () => { clearTimeout(timer); };
    const start = () => { long = false; timer = setTimeout(() => { long = true; openRowMenu(no); }, 480); };
    el.addEventListener("touchstart", start, { passive: true }); ["touchend", "touchmove", "touchcancel"].forEach(k => el.addEventListener(k, stop, { passive: true }));
    el.addEventListener("mousedown", start); ["mouseup", "mouseleave"].forEach(k => el.addEventListener(k, stop));
    el.oncontextmenu = e => e.preventDefault();
    el.onclick = () => { if (long) { long = false; return; } const r = rowByNo(no); if (r) openEdit(r); };
  });
}

/** 넘길 수 있는 달의 끝. 기록이 있는 첫 달부터 이번 달까지 */
function lgLimits() {
  const cur = ymOf(todayISO());
  return { min: S.rows.length ? S.rows[0].ym : cur, max: cur };
}
function lgShift(k) {
  const t = shiftYM(S.ym, k), lim = lgLimits();
  if (t < lim.min) return toast("더 앞선 기록이 없습니다");
  if (t > lim.max) return toast("아직 오지 않은 달입니다");
  pickMonth(t);
}
/** 좌우로 밀어 달 넘기기. 그래프나 칩 위에서 시작한 것은 그쪽에 맡긴다 */
function bindLedgerSwipe(box) {
  if (box.dataset.sw) return;
  box.dataset.sw = "1";
  let x0 = 0, y0 = 0, t0 = 0, skip = false;
  box.addEventListener("touchstart", e => {
    const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
    skip = e.touches.length > 1 || !!(e.target.closest && e.target.closest(".viz,.chips,.tscroll"));
  }, { passive: true });
  box.addEventListener("touchend", e => {
    if (skip) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Date.now() - t0 < 700 && Math.abs(dx) > 70 && Math.abs(dy) < 45) lgShift(dx < 0 ? 1 : -1);
  }, { passive: true });
}
document.addEventListener("keydown", e => {
  if (S.tab !== "ledger" || !$("#modal").hidden) return;
  if (/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || "") || (e.target.closest && e.target.closest(".viz"))) return;
  if (e.key === "ArrowLeft") lgShift(-1);
  else if (e.key === "ArrowRight") lgShift(1);
});

function monthNav() {
  const lim = lgLimits(), ym = S.ym;
  return '<div class="mnav"><button class="icobtn" data-mv="-1" aria-label="앞 달"' + (ym <= lim.min ? " disabled" : "") + ">" + icon("왼쪽") + '</button><button class="mnow" data-mpick="1">' + (+ym.slice(5, 7)) + '월</button><button class="icobtn" data-mv="1" aria-label="다음 달"' + (ym >= lim.max ? " disabled" : "") + ">" + icon("오른쪽") + "</button></div>";
}
function bindMonthNav(box) {
  $$("[data-mv]", box).forEach(b => b.onclick = () => lgShift(+b.dataset.mv));
  $$("[data-mpick]", box).forEach(b => b.onclick = () => openMonthPick());
}

function renderLedger() {
  const ym = S.ym, box = $("#p-ledger"), rs = monthRows(ym), st = monthStat(ym), lastDay = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate(), today = todayISO(), byDay = new Map();
  for (const r of rs) { const d = +r.date.slice(8, 10); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(r); }
  const dayOut = d => (byDay.get(d) || []).reduce((a, r) => a + (isOut(r) ? r.mine : 0), 0);

  const strip = '<div class="ledhead"><div class="lh"><span>쓴 돈</span><b class="num">' + won(st.out) + '</b></div><div class="lh"><span>들어온 돈</span><b class="num pos">' + won(st.inc) + '</b></div><div class="lh"><span>남은 돈</span><b class="num' + (st.left < 0 && !(ym === ymOf(today) && payday(ym)) ? " neg" : "") + '">' + won(st.left) + "</b></div></div>";
  const opts = '<div class="ledopt"><button class="chip' + (LG.hideEmpty ? " on" : "") + '" id="lgEmpty">빈 날 접기</button><button class="chip' + (LG.dense ? " on" : "") + '" id="lgDense">짧게 보기</button><span class="ledcount num keep">' + rs.length + "건</span></div>";

  let body = "";
  for (let d = 1; d <= lastDay; d++) {
    const date = ym + "-" + pad2(d), wd = new Date(date + "T00:00:00").getDay(), list = byDay.get(d) || [], hol = holidayOf(date);
    if (!list.length && (LG.hideEmpty || date > today)) continue;
    const t = dayOut(d), cls = ((hol || wd === 0) ? " sun" : wd === 6 ? " sat" : "") + (date === today ? " today" : "");
    body += '<button type="button" class="lday' + cls + (list.length ? "" : " none") + '" data-add="' + date + '" aria-label="' + (+ym.slice(5, 7)) + "월 " + d + '일에 적기"><span class="w">' + d + "일 " + WD[wd] + (hol ? "<small>" + esc(hol) + "</small>" : "") + '</span><span class="a">' + (t ? '<span class="hv">' + won(t) + "</span>" : "") + "</span></button>" + list.map(r => ledRow(r)).join("");
  }
  const fut = S.future.filter(r => r.ym === ym);
  const table = '<div class="led' + (LG.dense ? " dense" : "") + '">' + (body || '<div class="empty">이 달에는 아직 적은 것이 없습니다.</div>') + (fut.length ? fut.map(r => ledRow(r, { date: 1 })).join("") : "") +
    '<div class="lsum"><span class="w">쓴 돈 합계' + (st.mov ? "<small>이체 " + won(st.mov) + " 별도</small>" : st.refund > 0 ? "<small>돌려받음 " + won(st.refund) + " 빠짐</small>" : "") + '</span><span class="a"><span class="num">' + won(st.out) + "</span></span></div></div>" +
    '<p class="foot">금액은 할인과 분담을 빼고 <b>실제로 나간 내 몫</b>입니다. 날짜 줄을 누르면 그 날짜로 새로 적고, 기록을 꾹 누르면 베끼기, 환불, 순서 바꾸기가 나옵니다.</p>';

  const days = Array.from({ length: lastDay }, (_, i) => i + 1).filter(d => ym + "-" + pad2(d) <= today || dayOut(d));
  const flow = days.length > 1 ? cardHTML("날마다 쓴 돈", "쓴 날 " + days.filter(d => dayOut(d)).length + "일", barsHTML(days.map(d => ({ key: String(d), t: d + "일 " + WD[new Date(ym + "-" + pad2(d) + "T00:00:00").getDay()], mine: dayOut(d) })), {
    h: 150, label: "날마다 쓴 돈", link: i => dayOut(days[i]) ? { text: "그날 보기", run: () => openDay(ym + "-" + pad2(days[i])) } : null })) : "";

  box.innerHTML = monthNav() + strip + opts + table + '<div style="height:26px"></div>' + flow;
  bindMonthNav(box); bindLedgerSwipe(box); bindRows(box);
  const save = () => { try { localStorage.setItem("jh_lg", JSON.stringify({ d: LG.dense, h: LG.hideEmpty })); } catch (e) { } renderLedger(); };
  $("#lgEmpty").onclick = () => { LG.hideEmpty = !LG.hideEmpty; save(); };
  $("#lgDense").onclick = () => { LG.dense = !LG.dense; save(); };
  $$(".lday[data-add]", box).forEach(b => b.onclick = () => openAdd({ date: b.dataset.add }));
}

/** 하루를 창으로 연다. 달력과 잔디와 날마다 막대에서 부른다 */
function openDay(date) {
  const rs = S.rows.concat(S.future).filter(r => r.date === date), us = S.rows.concat(S.future).filter(r => r.use === date && r.date !== date), t = sumMine(rs, isOut);
  openModal(sheetHead((+date.slice(5, 7)) + "월 " + (+date.slice(8, 10)) + "일 " + wdOf(date) + "요일", holidayOf(date) ? esc(holidayOf(date)) : "") +
    (rs.length ? '<div class="led">' + rs.map(r => ledRow(r)).join("") + '<div class="lsum" style="position:static;background:none"><span class="w">쓴 돈</span><span class="a"><span class="num">' + won(t) + "</span></span></div></div>" : '<p class="empty">이 날 적은 것이 없습니다.</p>') +
    (us.length ? '<div class="sec"><h2>이 날 쓰는 것</h2><span class="hint">미리 결제함</span></div><div class="led">' + us.map(r => ledRow(r, { date: 1 })).join("") + "</div>" : "") +
    '<div class="btnrow"><button class="btn" id="dyAdd">이 날짜로 적기</button><button class="btn ghost fit" id="dyNo">닫기</button></div>');
  bindRows($("#modalBody"));
  $("#dyAdd").onclick = () => { closeModal(true); openAdd({ date }); };
  $("#dyNo").onclick = () => closeModal(true);
}

/** 묶음 하나를 창으로 연다. 대분류, 소분류, 장소 어디서든 누르면 그 값을 만든 줄들이 나온다 */
function openSlice(title, rs, desc, cap) {
  const list = rs.slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.seq - a.seq), subs = byKey(rs, r => r.sub), n = cap || 40;
  const ms = Array.from(new Set(rs.map(r => r.ym))).sort(), span = ms.length > 2 ? (() => { const a = []; for (let m = ms[0]; m <= ms[ms.length - 1]; m = shiftYM(m, 1)) a.push(m); return a.slice(-24); })() : [];
  openModal(sheetHead(esc(title), desc || "") + '<div class="card hero" style="padding:0 0 14px"><div class="big num" style="font-size:32px">' + won(sumMine(rs)) + '<span class="won">원</span></div><div class="sub"><span><b>' + rs.length + "</b>건</span><span>건당 <b class=\"num\">" + won(sumMine(rs) / Math.max(1, rs.length)) + "</b></span>" +
    (span.length ? '<span>달 평균 <b class="num">' + won(sumMine(rs) / ms.length) + "</b></span>" : "") + "</div></div>" +
    (span.length ? barsHTML(span.map((m, i) => ({ key: ymTick(m, i), t: ymLong(m), mine: sumMine(rs, r => r.ym === m) })), { h: 150, label: title + " 달마다" }) : "") +
    (subs.length > 1 ? rankList(subs.slice(0, 8), subs[0].mine, { color: it => colorOf(bigOf(it.key) || "기타"), icon: it => bigOf(it.key) || "기타" }) : "") +
    '<div class="sec"><h2>줄</h2><span class="hint">최근 것부터</span></div><div class="led">' + list.slice(0, n).map(r => ledRow(r, { date: 1 })).join("") + "</div>" +
    (list.length > n ? '<button class="btn ghost sm morebtn" id="slMore">' + (list.length - n) + "건 더 보기</button>" : "") + '<div class="btnrow"><button class="btn ghost" id="slNo">닫기</button></div>');
  bindRows($("#modalBody"));
  $("#slNo").onclick = () => closeModal(true);
  const m = $("#slMore"); if (m) m.onclick = () => { const y = $("#modalBody").scrollTop; openSlice(title, rs, desc, n + 120); $("#modalBody").scrollTop = y; };
}

/* ---------- 꾹 누르면 뜨는 차림표 ---------- */
function openRowMenu(no) {
  const r = rowByNo(no);
  if (!r) return;
  const same = S.rows.filter(x => x.date === r.date).length, next = nextDateFor(r), seen = S.rows.filter(x => x.sub === r.sub && x.place === r.place).length;
  const it = (id, name, desc, off) => '<button type="button" class="set" id="' + id + '"' + (off ? " disabled" : "") + "><b>" + name + "</b><small>" + desc + "</small></button>";
  openModal(sheetHead(esc(r.place || r.sub || "이름 없음"), esc(r.date) + ", " + won(r.mine) + "원" + (r.amt !== r.mine ? " (전액 " + won(r.amt) + ")" : "")) + '<div class="sets">' +
    it("rmEdit", "고치기", "") + it("rmCopy", "이 내용으로 새로 적기", seen > 1 ? seen + "번 적은 내용입니다. 날짜는 " + next + " 로 내밀겠습니다" : "날짜만 바꿔 그대로 베낍니다") +
    (r.amt > 0 ? it("rmRefund", "환불 적기", "돌려받은 돈을 새 줄로 적습니다. 이 줄은 그대로 둡니다") : "") +
    (same > 1 ? it("rmMove", "순서 바꾸기", "이 날 안에서 위아래로 옮깁니다") : "") + it("rmDel", "지우기", "잘못 적은 줄일 때만 씁니다") +
    '</div><div class="btnrow"><button class="btn ghost" id="rmNo">닫기</button></div>');
  $("#rmEdit").onclick = () => openEdit(r);
  $("#rmCopy").onclick = () => { closeModal(true); copyToAdd(r, next); };
  $("#rmDel").onclick = () => openDelete(r);
  $("#rmNo").onclick = () => closeModal(true);
  const rf = $("#rmRefund"), mv = $("#rmMove");
  if (rf) rf.onclick = () => openRefund(r);
  if (mv) mv.onclick = () => openMove(no);
}

/** 같은 날 안에서 차례를 바꾼다.
    화면에서는 곧바로 바뀌고, [저장] 을 눌러야 시트에 간다.
    줄을 눌러 고를 수 있으므로 꾹 누른 것 말고 다른 줄도 옮길 수 있다. */
function openMove(no) {
  const r = S.rows.find(x => x.no === +no);
  if (!r) return;
  const base = S.rows.filter(x => x.date === r.date);
  if (base.length < 2) return toast("그날 기록이 하나뿐입니다");

  const MV = { list: base.slice(), pick: +no, date: r.date };
  const orig = base.map(x => x.no).join(",");

  const paint = () => {
    const at = MV.list.findIndex(x => x.no === MV.pick);
    const dirty = MV.list.map(x => x.no).join(",") !== orig;
    return sheetHead("순서 바꾸기", esc(MV.date) + " 안에서만 옮깁니다. 옮길 줄을 눌러 고른 뒤 위아래로 움직이세요.") +
      '<div class="rows">' + MV.list.map((x, k) =>
        '<div class="row mvrow' + (x.no === MV.pick ? " mv" : "") + '" data-mv="' + x.no + '">' +
        '<div class="nm">' + (k + 1) + ". " + esc(x.place || x.sub) + "</div>" +
        '<div class="amt">' + won(x.amt) + "</div>" +
        '<div class="meta"><span>' + esc(x.sub || "") + "</span>" +
        (x.time ? "<span>" + esc(x.time) + "</span>" : "") + "</div></div>").join("") + "</div>" +
      '<div class="btnrow">' +
      '<button class="btn ghost" id="mvUp"' + (at <= 0 ? " disabled" : "") + ">위로</button>" +
      '<button class="btn ghost" id="mvDn"' + (at >= MV.list.length - 1 ? " disabled" : "") + ">아래로</button>" +
      "</div>" +
      '<div class="btnrow" style="margin-top:8px">' +
      '<button class="btn" id="mvSave"' + (dirty ? "" : " disabled") + ">" +
      (dirty ? "이대로 저장" : "바뀐 것이 없습니다") + "</button>" +
      '<button class="btn ghost fit" id="mvNo">' + (dirty ? "버리기" : "닫기") + "</button></div>";
  };

  const bind = () => {
    $$("[data-mv]", $("#modalBody")).forEach(el => el.onclick = () => {
      MV.pick = +el.dataset.mv; redraw();
    });
    const at = MV.list.findIndex(x => x.no === MV.pick);
    const swap = d => {
      const j = at + d;
      if (j < 0 || j >= MV.list.length) return;
      const t = MV.list[at]; MV.list[at] = MV.list[j]; MV.list[j] = t;
      redraw();
    };
    const u = $("#mvUp"), dn = $("#mvDn");
    if (u && !u.disabled) u.onclick = () => swap(-1);
    if (dn && !dn.disabled) dn.onclick = () => swap(1);
    $("#mvNo").onclick = () => closeModal(true);
    const sv = $("#mvSave");
    if (sv && !sv.disabled) sv.onclick = async () => {
      if (!await ensureAuth()) return;
      sv.disabled = true; sv.textContent = "저장 중";
      try {
        await post("reorder", { token: AUTH.token, date: MV.date, order: MV.list.map(x => x.no) });
        /* 화면에 이미 보이는 차례 그대로 앱에도 앉힌다 */
        const seqs = base.map(x => x.seq).slice().sort((a, b) => a - b);
        MV.list.forEach((x, k) => { const row = S.rows.find(y => y.no === x.no); if (row) row.seq = seqs[k]; });
        S.rows.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq);
        patchRawOrder(MV.list.map(x => x.no));
        cacheSave();
        closeModal(true);
        DIRTY.month = DIRTY.ledger = DIRTY.spend = DIRTY.hall = 1;
        renderLedger();
        toast("차례를 저장했습니다");
      } catch (e) {
        sv.disabled = false; sv.textContent = "이대로 저장";
        toast("실패: " + e.message);
      }
    };
  };

  const redraw = () => { $("#modalBody").innerHTML = paint(); bind(); };
  openModal(paint());
  bind();
}
