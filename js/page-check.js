/* ===== js/page-check.js ===== */
/* page-check.js - 장부 점검. 빈칸과 어긋난 줄을 모아 두고 한 번에 고친다.
   줄마다 답을 고른 다음 [고치기] 를 누르면 한꺼번에 들어간다. 고친 것은 시트 [리뉴얼 변경내역] 에 이전 값과 함께 남는다 */
FILEV.check = CONFIG.APP_VERSION;

const CP = { pick: new Map(), show: {}, open: "" };

function renderCheck() {
  const box = $("#p-check"), list = runChecks(), n = CP.pick.size;
  if (!list.length) { box.innerHTML = '<div class="empty">손볼 것이 없습니다.</div>'; return; }
  if (!list.some(x => x.c.id === CP.open)) CP.open = list[0].c.id;
  box.innerHTML = '<p class="foot" style="margin:0 0 14px">' + won(S.rows.length) + "줄을 훑어 찾은 것입니다. 짐작한 답에는 표시만 해 두었고, 고르신 것만 들어갑니다. 장소를 누르면 그 줄이 열립니다.</p>" +
    list.map(({ c, rs }) => {
      const cap = CP.show[c.id] || 12, hot = c.cells ? rs.filter(r => { const h = c.cells(r).find(x => x.hot); return h && !CP.pick.has(r.no); }) : [];
      return '<details class="ck" data-ck="' + c.id + '"' + (CP.open === c.id ? " open" : "") + '><summary><h2>' + esc(c.title) + '</h2><b class="num keep">' + rs.length + "</b><p>" + c.why + "</p></summary>" +
        '<div class="ckb">' + (hot.length > 1 ? '<button class="btn ghost sm" data-hot="' + c.id + '">짐작한 ' + hot.length + "건 모두 고르기</button>" : "") +
        rs.slice(0, cap).map(r => c.people ? ckPerson(c, r) : ckRow(c, r)).join("") +
        (rs.length > cap ? '<button class="btn ghost sm" data-more="' + c.id + '" style="margin-top:12px">' + (rs.length - cap) + "건 더 보기</button>" : "") +
        (c.more ? '<div><button class="lnk" data-cm="' + c.id + '">' + esc(c.more.text) + "</button></div>" : "") + "</div></details>";
    }).join("") + '<div class="ckbar"' + (n ? "" : " hidden") + '><button class="btn" id="ckGo">고른 ' + n + "건 고치기</button></div>";

  $$("details.ck", box).forEach(d => d.addEventListener("toggle", () => { if (d.open) { CP.open = d.dataset.ck; $$("details.ck", box).forEach(x => { if (x !== d) x.open = false; }); } }));
  box.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset, of = id => list.find(x => x.c.id === id);
    if (d.more) { CP.show[d.more] = (CP.show[d.more] || 12) + 30; renderCheck(); }
    else if (d.cm) of(d.cm).c.more.run();
    else if (d.hot) { of(d.hot).rs.forEach(r => { const h = of(d.hot).c.cells(r).find(x => x.hot); if (h && !CP.pick.has(r.no)) CP.pick.set(r.no, { set: h.set, t: h.t, id: d.hot }); }); renderCheck(); }
    else if (d.cell !== undefined) {
      const no = +d.no, c = of(d.ckid).c, r = of(d.ckid).rs.find(x => x.no === no), x = c.cells(r)[+d.cell], cur = CP.pick.get(no);
      if (cur && cur.t === x.t) CP.pick.delete(no); else CP.pick.set(no, { set: x.set, t: x.t, id: d.ckid });
      const row = b.closest(".ckr"); $$("[data-cell]", row).forEach(y => y.classList.toggle("on", CP.pick.has(no) && CP.pick.get(no).t === c.cells(r)[+y.dataset.cell].t));
      const bar = $(".ckbar", box); bar.hidden = !CP.pick.size; $("#ckGo").textContent = "고른 " + CP.pick.size + "건 고치기";
    }
    else if (d.ok) { CKSKIP.add(d.ok, d.no); CP.pick.delete(+d.no); renderCheck(); }
    else if (d.fix) { const r = rowByNo(+d.fix); if (r) openEdit(r); }
    else if (d.rm) { const r = rowByNo(+d.rm); if (r) openDelete(r); }
    else if (d.rel) saveRel(d.nm, d.rel);
    else if (d.hist) openNewPerson(d.nm, d.first, d.hist, ok => { if (ok) renderCheck(); });
    else if (b.id === "ckGo") saveChecks();
  };
}
function ckRow(c, r) {
  const cur = CP.pick.get(r.no);
  return '<div class="ckr"><button type="button" class="t" data-fix="' + r.no + '"><span>' + esc(r.place || "이름 없음") + '</span><span class="num amt">' + won(r.amt) + '</span></button><div class="m">' + r.date.slice(2).replace(/-/g, ".") + " " + esc(r.sub) + (r.detail ? ", " + esc(r.detail) : "") + (c.sub ? "<br>" + esc(c.sub(r)) : "") + "</div>" +
    chipsW(c.cells(r).map((x, i) => '<button type="button" class="chip' + (cur && cur.t === x.t ? " on" : "") + '" data-cell="' + i + '" data-ckid="' + c.id + '" data-no="' + r.no + '">' + esc(x.t) + (x.hot ? "<small>짐작</small>" : "") + "</button>").join("") +
      (c.del ? '<button type="button" class="chip soft" data-rm="' + r.no + '">이 줄 지우기</button>' : "") +
      '<button type="button" class="chip soft" data-ok="' + c.id + '" data-no="' + r.no + '">맞습니다</button>') + "</div>";
}
function ckPerson(c, x) {
  return '<div class="ckr"><div class="t"><span>' + esc(x.name) + '</span><span class="num">' + x.n + '번</span></div><div class="m">마지막 ' + x.last.slice(2).replace(/-/g, ".") + (x.r ? " " + esc(x.r.place) + (x.r.detail ? ", " + esc(x.r.detail) : "") : "") + (x.mine ? ", 쓴 돈 " + won(x.mine) + "원" : "") + "</div>" +
    chipsW((c.hist ? '<button type="button" class="chip" data-hist="' + c.hist + '" data-nm="' + esc(x.name) + '" data-first="' + x.first + '">이력에 더하기</button>'
      : RELS.filter(r => !/^(연인|소개팅|모임)$/.test(r)).map(r => '<button type="button" class="chip" data-rel="' + esc(r) + '" data-nm="' + esc(x.name) + '">' + esc(r) + "</button>").join("")) +
      '<button type="button" class="chip soft" data-ok="' + c.id + '" data-no="' + esc(x.no) + '">넘기기</button>') + "</div>";
}
async function saveRel(name, rel) {
  if (needServer() || !await ensureAuth()) return;
  try { const j = await post("who", { token: AUTH.token, who: { name, rel } }); S.persons = j.persons; cacheSave(); toast(josa(name, "은/는") + " " + josa(rel, "으로/로") + " 적어 두었습니다"); renderCheck(); stampCheck(); }
  catch (e) { toast("실패: " + e.message, 4000); }
}
async function saveChecks() {
  if (!CP.pick.size || needServer() || !await ensureAuth()) return;
  const b = $("#ckGo"); b.disabled = true; b.textContent = "고치는 중";
  const all = Array.from(CP.pick.entries());
  try {
    let n = 0;
    for (let i = 0; i < all.length; i += 200) {
      const part = all.slice(i, i + 200), j = await post("bulk", { token: AUTH.token, items: part.map(([no, x]) => ({ no, set: x.set })) }, { timeout: 90000 });
      patchMany(j.head, j.rows); n += j.rows.length; part.forEach(([no]) => CP.pick.delete(no));
    }
    Object.keys(DIRTY).forEach(k => { DIRTY[k] = 1; });
    renderCheck(); DIRTY.check = 0; stampCheck();
    toast(n + "건을 고쳤습니다");
  } catch (e) { b.disabled = false; b.textContent = "고른 " + CP.pick.size + "건 고치기"; toast("실패: " + e.message, 4000); }
}
/** 설정 단추의 붉은 점. 손볼 것이 있을 때만 */
function stampCheck() { const b = $("#setBtn"); if (b) { const d = b.querySelector(".dot"), n = checkCount(); if (n && !d) b.insertAdjacentHTML("beforeend", '<i class="dot"></i>'); else if (!n && d) d.remove(); } }
