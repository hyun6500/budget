/* ===== js/page-book.js ===== */
/* page-book.js - 예전 월별 탭의 생김새 그대로. 날짜는 그날 첫 줄에만, 수입과 지출이 다른 칸에. 전액을 보고 싶을 때 쓴다 */
FILEV.book = CONFIG.APP_VERSION;

function renderBook() {
  const ym = S.ym, rs = monthRows(ym), box = $("#spendBody"), st = monthStat(ym);
  let lastDate = "";
  const body = rs.map(r => {
    const isNew = r.date !== lastDate, inK = isIn(r); lastDate = r.date;
    return '<tr data-no="' + r.no + '"><td class="dt">' + (isNew ? r.date.slice(5).replace("-", "/") + " " + wdOf(r.date) : "") + '</td><td class="money in">' + (inK ? won(r.amt) : "") + '</td><td class="money ' + (isRefund(r) ? "rf" : isMov(r) ? "mov" : "") + '">' + (inK ? "" : won(r.amt)) + '</td><td class="pl">' + esc(r.place) + (isRefund(r) ? ' <span class="rfchip">환불</span>' : "") + '</td><td class="de">' + esc(r.detail) + '</td><td class="catchip">' + esc(r.sub) + '</td><td class="de">' +
      [r.rate < 1 ? r.share : "", r.situ, r.treat, r.theme, r.with, eventShort(r), r.once === "Y" ? "일시성" : "", r.pay].filter(Boolean).map(esc).join(", ") + "</td></tr>";
  }).join("");
  box.innerHTML = monthNav() + cardHTML(ym.slice(0, 4) + "년 " + (+ym.slice(5, 7)) + "월", rs.length + "줄, 전액 기준", rs.length ? '<div class="scrollx"><table class="book"><thead><tr><th>날짜</th><th>수입</th><th>지출</th><th>장소</th><th>세부내역</th><th>소분류</th><th>표시</th></tr></thead><tbody>' + body + "</tbody></table></div>" : '<div class="empty">이 달 기록이 없습니다.</div>', "bare") +
    cardHTML("이 달 통계", "내 몫 기준", '<div class="rows">' + [["들어온 돈", st.inc], ["쓴 돈", st.out]].concat(st.refund > 0 ? [["돌려받음 (쓴 돈에서 이미 빠짐)", st.refund]] : []).concat([["이체와 저축", st.mov]]).map(([k, v]) => '<div class="row"><div class="nm">' + k + '</div><div class="amt num">' + won(v) + "</div></div>").join("") + '<div class="row tot"><div class="nm">남은 돈</div><div class="amt num' + (st.left < 0 ? " neg" : "") + '">' + won(st.left) + "</div></div></div>");
  bindMonthNav(box);
  $$("tbody tr[data-no]", box).forEach(tr => tr.onclick = () => { const r = rowByNo(+tr.dataset.no); if (r) openEdit(r); });
}
