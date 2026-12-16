/* ===== js/page-refund.js ===== */
/* page-refund.js - 환불과 지우기.
   환불은 원래 줄을 고치지 않는다. 돈이 돌아온 날에 음수 지출 줄을 새로 적는다.
   그래야 원본이 남고, 카드 명세서의 취소 전표와 한 장씩 짝이 맞는다 */
FILEV.refund = CONFIG.APP_VERSION;

/** 앱이 들고 있는 줄을 서버가 받는 모양으로. 한 칸이라도 빠지면 서버가 그 칸을 지운다 */
function rowPayload(r) {
  return {
    date: r.date, amt: r.amt, sub: r.sub, big: r.big, kind: r.kind, place: r.place, detail: r.detail, share: r.share, pay: r.pay, situ: r.situ, treat: r.treat, theme: r.theme,
    once: r.once, with: r.with, memo: r.memo, event: r.event || "", eventId: r.eventId || "", use: r.use || "", time: r.time || "", disc: r.disc || 0, discBy: r.discBy || "",
  };
}
const RF = { mode: "part", mark: true, rid: "" };

function openRefund(r) {
  RF.mode = "part"; RF.mark = true; RF.rid = newRid();
  const v = { date: todayISO(), back: "", pay: r.pay || "", ndate: todayISO(), nw: "", ndetail: r.detail || "" };
  const WHY = { part: "원래 결제는 살아 있고 일부만 돌려받은 경우입니다. 음수 줄 한 개가 생깁니다.", all: "전액을 돌려받고 끝난 경우입니다. 음수 줄 한 개가 생깁니다.",
    redo: "전액을 취소하고 다시 결제한 경우입니다. 취소 줄과 새 결제 줄 두 개가 생깁니다. 카드 명세서에 전표가 둘 찍히므로 차액 한 줄로 줄이지 않습니다." };
  const paint = () => {
    const lock = RF.mode !== "part", f = (id, label, html, need) => '<label class="fld" id="rfl_' + id + '"><span>' + label + (need ? "<em>꼭</em>" : "") + "</span>" + html + "</label>";
    openModal(sheetHead("환불 적기", esc(r.date) + " " + esc(r.place || r.sub) + " " + won(r.amt) + "원. 이 줄은 그대로 두고, 돌려받은 날에 새 줄을 적습니다.") +
      segHTML([["part", "일부"], ["all", "전액"], ["redo", "취소하고 다시 결제"]], RF.mode, "rf") + '<p class="foot" style="margin:-4px 0 16px">' + WHY[RF.mode] + '</p><div class="form"><div class="grid2">' +
      f("back", "돌려받은 금액", '<input id="rf_back" inputmode="numeric" placeholder="0" value="' + (lock ? Math.abs(r.amt) : v.back) + '"' + (lock ? " readonly" : "") + ">", 1) + f("date", "돌려받은 날", '<input type="date" id="rf_date" value="' + v.date + '">', 1) + "</div>" +
      f("pay", "어디로 돌려받았나", '<select id="rf_pay">' + optList(payList(), v.pay) + "</select>") +
      (RF.mode === "redo" ? '<div class="grid2">' + f("nw", "다시 결제한 금액", '<input id="rf_nw" inputmode="numeric" placeholder="0" value="' + v.nw + '">', 1) + f("ndate", "다시 결제한 날", '<input type="date" id="rf_ndate" value="' + v.ndate + '">', 1) + "</div>" + f("ndetail", "새 결제의 내용", '<input id="rf_ndetail" value="' + esc(v.ndetail) + '">') : "") +
      '<label class="rfcheck"><input type="checkbox" id="rf_mark"' + (RF.mark ? " checked" : "") + "><span>원래 줄 메모에 남기기<b>나중에 그 줄을 볼 때 돌려받은 것을 알 수 있습니다. 금액은 건드리지 않습니다</b></span></label>" +
      '<div id="rf_prev"></div></div><div class="btnrow"><button class="btn" id="rf_go">적기</button><button class="btn ghost fit" id="rf_no">닫기</button></div>');
    $$("[data-rf]", $("#modalBody")).forEach(b => b.onclick = () => { RF.mode = b.dataset.rf; RF.rid = newRid(); paint(); });
    ["back", "date", "pay", "nw", "ndate", "ndetail"].forEach(k => { const n = $("#rf_" + k); if (n) n.oninput = () => { if (!(k === "back" && lock)) v[k] = n.value; preview(); }; });
    $("#rf_mark").onchange = e => { RF.mark = e.target.checked; };
    $("#rf_no").onclick = () => closeModal(true);
    $("#rf_go").onclick = () => submitRefund(r);
    preview();
  };
  /* 무엇이 어떻게 바뀌는지 먼저 숫자로 보여 준다 */
  const preview = () => {
    const box = $("#rf_prev"), back = Math.abs(numOf($("#rf_back").value)), nw = RF.mode === "redo" ? Math.abs(numOf(v.nw)) : 0;
    if (!back) { box.innerHTML = ""; return; }
    const rate = r.share === "남이 낸 것" ? 0 : r.rate || 1, mv = {};
    mv[ymOf(v.date)] = -Math.round(back * rate);
    if (nw) mv[ymOf(v.ndate)] = (mv[ymOf(v.ndate)] || 0) + Math.round(nw * rate);
    const line = (k, d, x, c) => '<div class="row"><div class="nm">' + k + '</div><div class="amt num ' + (c || "") + '">' + won(x) + '</div><div class="meta"><span>' + esc(d) + "</span></div></div>";
    box.innerHTML = '<div class="rfprev"><div class="rows">' + line("원래 줄 (그대로)", r.date, r.amt) + line(RF.mode === "redo" ? "취소 줄" : "환불 줄", v.date, -back, "pos") + (nw ? line("새 결제 줄", v.ndate, nw) : "") + "</div>" +
      '<p class="foot">' + Object.keys(mv).sort().map(m => ymLong(m) + " 지출이 " + won(Math.abs(mv[m])) + "원 " + (mv[m] < 0 ? "줄어듭니다" : "늘어납니다")).join(", ") + ". 이 결제로 실제 부담한 돈은 <b>" + won((Math.abs(r.amt) - back + nw) * rate) + "원</b>이 됩니다." + (back > Math.abs(r.amt) ? ' <b class="neg">돌려받은 금액이 원래 금액보다 큽니다.</b>' : "") + "</p></div>";
  };
  paint();
}

async function submitRefund(r) {
  const g = id => { const n = $("#rf_" + id); return n ? n.value.trim() : ""; }, redo = RF.mode === "redo", back = Math.abs(numOf(g("back"))), nw = Math.abs(numOf(g("nw")));
  const miss = !back ? "back" : !g("date") ? "date" : redo && !nw ? "nw" : redo && !g("ndate") ? "ndate" : "";
  $$(".fld", $("#modalBody")).forEach(x => x.classList.remove("need"));
  if (miss) { $("#rfl_" + miss).classList.add("need"); return toast("붉은 칸을 채워 주세요"); }
  const vals = { date: g("date"), pay: g("pay"), ndate: g("ndate"), ndetail: g("ndetail") };
  if (!await ensureAuth()) return;
  const b = $("#rf_go"); b.disabled = true; b.textContent = "적는 중";
  const what = redo ? "전액 취소" : back >= Math.abs(r.amt) ? "전액 환불" : "부분 환불";
  const neg = refundRowFrom(r, { date: vals.date, amt: back, pay: vals.pay, label: what, detail: ((redo ? "전액 취소 no." : "환불 no.") + r.no + " " + r.detail).trim() });
  /* 표(rid)가 있어 중간에 끊겨 다시 눌러도 같은 줄이 두 번 들어가지 않는다 */
  const add = async (row, k) => { const j = await post("add", { token: AUTH.token, row, rid: RF.rid + k }, { tries: 3 }); if (!j.dup && j.head) patchAdd(j.head, j.values); return j.no; };
  try {
    const no1 = await add(neg, "a");
    const no2 = redo ? await add(Object.assign(rowPayload(r), { date: vals.ndate, amt: nw, pay: vals.pay || r.pay, detail: vals.ndetail, memo: "no." + r.no + " 취소 후 재결제", time: "", disc: 0, discBy: "" }), "b") : 0;
    if (RF.mark) {
      const tail = vals.date + " " + (redo ? "전액 취소 후 재결제" : what + (what === "부분 환불" ? " " + won(back) : "")) + " (no." + no1 + (no2 ? ", no." + no2 : "") + ")";
      const j = await post("update", { token: AUTH.token, no: r.no, row: Object.assign(rowPayload(r), { memo: (r.memo ? r.memo + " / " : "") + tail }) }, { tries: 3 });
      if (j.head) patchUpdate(j.head, j.values, r.no);
    }
    closeModal(true); Object.keys(DIRTY).forEach(k => { DIRTY[k] = 1; });
    jumpToRow(no1); toast(redo ? "취소와 재결제 두 줄을 적었습니다" : "환불 줄을 적었습니다");
  } catch (e) { b.disabled = false; b.textContent = "적기"; toast("실패: " + e.message + ". 다시 눌러도 두 번 들어가지 않습니다", 5000); }
}

/* ---------- 지우기 ----------
   지우기 전에 그 줄을 한 번 더 보여 준다. 환불로 적어야 할 것을 지워 없애지 않게 갈림길도 알려 준다 */
function openDelete(r) {
  openModal(sheetHead("이 줄을 지웁니다", "되돌릴 수 없습니다. 지운 번호(no " + r.no + ")는 다시 쓰이지 않습니다.") + '<div class="led">' + ledRow(r, { date: 1 }) + "</div>" +
    (r.amt > 0 ? '<p class="foot">잘못 적은 줄일 때만 지우세요. 실제로 돈이 나갔다가 돌아온 것이면 지우지 말고 <button class="lnk" id="dlRf">환불로 적기</button> 를 쓰세요. 지우면 카드 명세서와 어긋납니다.</p>' : "") +
    '<div class="btnrow"><button class="btn red" id="dlGo">지웁니다</button><button class="btn ghost" id="dlNo">그만두기</button></div>');
  $$(".lrow", $("#modalBody")).forEach(x => { x.style.pointerEvents = "none"; });
  const rf = $("#dlRf"); if (rf) rf.onclick = () => openRefund(r);
  $("#dlNo").onclick = () => closeModal(true);
  $("#dlGo").onclick = async () => {
    if (!await ensureAuth()) return;
    const b = $("#dlGo"); b.disabled = true; b.textContent = "지우는 중";
    try {
      await post("del", { token: AUTH.token, no: r.no });
      if (ADD.saved && ADD.saved.no === r.no) ADD.saved = null;
      patchDel(r.no); closeModal(true); renderAll(); toast("지웠습니다");
    } catch (e) { b.disabled = false; b.textContent = "지웁니다"; toast("실패: " + e.message, 4000); }
  };
}
