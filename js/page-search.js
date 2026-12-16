/* ===== js/page-search.js ===== */
/* page-search.js - 찾기. 장부 전체를 말로 뒤지고, 찾은 줄을 한꺼번에 고친다 */
FILEV.search = CONFIG.APP_VERSION;

const SR = { q: "", span: "all", kind: "", sort: "date", n: 60, t: 0, bulk: false, sel: new Set(), set: {} };

/** 한 줄을 말뭉치로 편다. 여기 있는 것은 전부 찾을 수 있다 */
const srHay = r => [r.date, r.place, r.detail, r.memo, r.sub, r.big, r.with, eventName(r), r.treat, r.theme, r.situ, r.pay, r.discBy, r.share, "no." + r.no].join(" ").toLowerCase();

/** 띄어쓰기로 나눈 낱말이 모두 들어 있어야 걸린다. 앞에 빼기를 붙이면 그 말이 없는 줄만 */
function srFind() {
  const q = SR.q.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean), all = S.rows.concat(S.future);
  if (!words.length) return [];
  const only = q.match(/^(?:no\.?\s*|#)(\d+)$/);
  if (only) return all.filter(r => r.no === +only[1]);
  const t = todayISO(), from = SR.span === "y1" ? addDays(t, -365) : SR.span === "y3" ? addDays(t, -1096) : "";
  const out = all.filter(r => {
    if ((from && r.date < from) || (SR.kind && r.kind !== SR.kind)) return false;
    const h = srHay(r);
    return words.every(w => w.length > 1 && w[0] === "-" ? h.indexOf(w.slice(1)) < 0 : h.indexOf(w) >= 0 || (/^[\d,]{3,}$/.test(w) && String(Math.abs(r.amt)) === w.replace(/,/g, "")));
  });
  return SR.sort === "amt" ? out.sort((a, b) => Math.abs(b.mine) - Math.abs(a.mine)) : SR.sort === "old" ? out : out.reverse();
}

function srSummary(rs) {
  const out = rs.filter(isOut), inc = rs.filter(isIn), mov = rs.filter(isMov), mine = sumMine(out), ds = rs.map(r => r.date).sort(), ms = new Set(out.map(r => r.ym)).size;
  const ys = Array.from(new Set(out.map(r => r.y))).sort(), subs = byKey(out, r => r.sub).slice(0, 5), places = byKey(out, r => r.place.trim()).slice(0, 5);
  return '<div class="card hero"><span class="eyebrow">' + won(rs.length) + "줄, " + spanLabel(ds[0], ds[ds.length - 1]) + '</span><div class="big num" style="font-size:34px">' + won(mine) + '<span class="won">원</span></div><div class="sub">' +
    (out.length ? '<span>건당 <b class="num">' + won(mine / out.length) + "</b></span>" : "") + (ms > 1 ? '<span>나온 달마다 <b class="num">' + won(mine / ms) + "</b></span>" : "") + (inc.length ? '<span>들어온 돈 <b class="num">' + won(sumMine(inc)) + "</b></span>" : "") + (mov.length ? '<span>이체 <b class="num">' + won(sumMine(mov)) + "</b></span>" : "") + "</div></div>" +
    (ys.length > 1 || subs.length > 1 ? '<details class="ck"><summary><h2>나눠 보기</h2><b class="keep">펼치기</b></summary><div class="ckb">' + (ys.length > 1 ? barsHTML(ys.map(y => ({ key: y.slice(2), t: y + "년", mine: sumMine(out, r => r.y === y) })), { h: 140, label: "해마다" }) : "") +
      (subs.length > 1 ? '<p class="sub2">소분류</p>' + rankList(subs, subs[0].mine, { icon: it => bigOf(it.key) || "기타", color: it => colorOf(bigOf(it.key)) }) : "") + (places.length > 1 ? '<p class="sub2">장소</p>' + rankList(places, places[0].mine, { noIcon: true }) : "") + "</div></details>" : "");
}

function paintSearch() {
  const box = $("#srOut");
  if (!box) return;
  $("#srChips").innerHTML = '<div class="chips">' + [["all", "모든 해"], ["y3", "3년"], ["y1", "1년"]].map(([k, n]) => chipB("srs", k, n, SR.span === k)).join("") + [["지출", "지출"], ["수입", "수입"], ["이체", "이체"]].map(([k, n]) => chipB("srk", k, n, SR.kind === k)).join("") + "</div>";
  $$("[data-srs]").forEach(b => b.onclick = () => { SR.span = b.dataset.srs; paintSearch(); });
  $$("[data-srk]").forEach(b => b.onclick = () => { SR.kind = SR.kind === b.dataset.srk ? "" : b.dataset.srk; paintSearch(); });

  if (!SR.q.trim()) {
    box.innerHTML = '<p class="foot" style="margin:0 0 12px">장소, 내용, 메모, 분류, 사람, 여행, 결제수단을 한꺼번에 뒤집니다. 낱말을 여럿 넣으면 <b>모두 들어 있는 줄</b>만, 앞에 빼기를 붙이면 <b>그 말이 없는 줄</b>만 찾습니다. 금액은 숫자 그대로, 번호는 no.8377 처럼 넣으세요.</p><div class="chips wrap">' +
      ["영화 -혼자", "평창", "부모님 용돈", "서울사랑페이"].map(w => chipB("srq", w, esc(w))).join("") + "</div>";
    $$("[data-srq]", box).forEach(b => b.onclick = () => { SR.q = $("#srQ").value = b.dataset.srq; paintSearch(); });
    return;
  }
  const rs = srFind();
  if (!rs.length) { box.innerHTML = '<div class="empty">찾은 것이 없습니다. 낱말을 줄이거나 기간을 넓혀 보세요.</div>'; return; }
  SR.found = rs;
  const pickRow = r => '<label class="rfcheck"><input type="checkbox" data-sn="' + r.no + '"' + (SR.sel.has(r.no) ? " checked" : "") + "><span>" + esc(r.place) + " " + won(r.amt) + "<b>" + r.date.slice(2).replace(/-/g, ".") + " " + esc([r.sub, r.detail, r.with, eventName(r)].filter(Boolean).join(", ")) + "</b></span></label>";
  box.innerHTML = srSummary(rs) + '<section class="card"><div class="sec"><h2>줄</h2><button class="lnk" id="srBulk">' + (SR.bulk ? "그만 고르기" : "여러 줄 한꺼번에 고치기") + "</button></div><div class=\"chips\">" + [["date", "최근 것부터"], ["old", "옛것부터"], ["amt", "큰 것부터"]].map(([k, n]) => chipB("sro", k, n, SR.sort === k)).join("") + "</div>" +
    (SR.bulk ? '<div class="chips wrap" style="margin-bottom:8px">' + chipB("sall", "1", "찾은 " + won(rs.length) + "줄 모두", false) + chipB("sall", "0", "모두 빼기", false, "", "soft") + "</div>" + rs.slice(0, SR.n).map(pickRow).join("") : '<div class="led">' + rs.slice(0, SR.n).map(r => ledRow(r, { date: 1 })).join("") + "</div>") +
    (rs.length > SR.n ? '<button class="btn ghost sm morebtn" id="srMore">' + won(rs.length - SR.n) + "줄 더 보기</button>" : "") + "</section>" + (SR.bulk ? '<div class="ckbar"' + (SR.sel.size ? "" : " hidden") + '><button class="btn" id="srGo">고른 ' + won(SR.sel.size) + "줄 고치기</button></div>" : "");
  vizMount(box); bindRows(box);
  $$("details.ck", box).forEach(d => d.addEventListener("toggle", () => { d.querySelector("summary b").textContent = d.open ? "접기" : "펼치기"; vizMount(d); }));
  $$("[data-sro]", box).forEach(b => b.onclick = () => { const y = window.scrollY; SR.sort = b.dataset.sro; paintSearch(); window.scrollTo(0, y); });
  $("#srBulk").onclick = () => { SR.bulk = !SR.bulk; SR.sel.clear(); paintSearch(); };
  const m = $("#srMore"); if (m) m.onclick = () => { SR.n += 200; paintSearch(); };
  if (!SR.bulk) return;
  const cnt = () => { const g = $("#srGo"); g.parentNode.hidden = !SR.sel.size; g.textContent = "고른 " + won(SR.sel.size) + "줄 고치기"; };
  $$("[data-sn]", box).forEach(c => c.onchange = () => { if (c.checked) SR.sel.add(+c.dataset.sn); else SR.sel.delete(+c.dataset.sn); cnt(); });
  $$("[data-sall]", box).forEach(b => b.onclick = () => { if (b.dataset.sall === "1") rs.forEach(r => SR.sel.add(r.no)); else SR.sel.clear(); $$("[data-sn]", box).forEach(c => { c.checked = SR.sel.has(+c.dataset.sn); }); cnt(); });
  $("#srGo").onclick = () => { if (!needServer()) openBulk(Array.from(SR.sel)); };
}

/** 고른 줄에 같은 값을 넣는다. 고른 칸만 바뀌고 나머지는 그대로다 */
function openBulk(nos) {
  const subs = metaSubs().map(s => s.sub), M = S.meta || {}, evs = allEvents().filter(e => !e.loose), f = (k, label, html) => '<label class="fld"><span>' + label + "</span>" + html + "</label>";
  const sel = (k, list) => '<select data-bk="' + k + '"><option value="">그대로 둡니다</option>' + (k === "sub" ? "" : '<option value="-">비웁니다</option>') + list.map(x => Array.isArray(x) ? '<option value="' + esc(x[0]) + '">' + esc(x[1]) + "</option>" : "<option>" + esc(x) + "</option>").join("") + "</select>";
  openModal(sheetHead(won(nos.length) + "줄 고치기", "고른 칸만 바뀝니다. 바뀌기 전 값은 시트 [리뉴얼 변경내역] 에 남습니다.") + '<div class="form">' + f("sub", "분류", sel("sub", subs)) + '<div class="grid2">' + f("with", "누구와", '<input data-bk="with" list="dl_bk" autocomplete="off" placeholder="그대로 (-는 비움)"><datalist id="dl_bk"><option value="혼자"></option>' + knownNames().map(n => '<option value="' + esc(n) + '"></option>').join("") + "</datalist>") + f("treat", "대접 (누구에게)", sel("treat", M.treats || [])) + "</div>" +
    f("eventId", "여행", sel("eventId", evs.map(e => [e.id, e.name + " (" + spanLabel(e.from, e.to) + ")"]))) + '<div class="grid2">' + f("situ", "상황", sel("situ", M.situs || [])) + f("theme", "테마", sel("theme", M.themes || [])) + "</div>" + f("pay", "결제수단", sel("pay", payList())) + '</div><div class="btnrow"><button class="btn" id="bkGo">고치기</button><button class="btn ghost fit" id="bkNo">닫기</button></div>');
  $("#bkNo").onclick = () => closeModal(true);
  $("#bkGo").onclick = async () => {
    const set = {};
    $$("[data-bk]", $("#modalBody")).forEach(n => { const v = n.value.trim(), k = n.dataset.bk; if (!v) return; set[k] = v === "-" ? "" : v; if (k === "eventId") { const e = evs.find(x => x.id === v); set.event = e ? e.name : ""; } });
    if (!Object.keys(set).length) return toast("바꿀 칸을 하나는 골라 주세요");
    if (!await ensureAuth()) return;
    const b = $("#bkGo"); b.disabled = true; b.textContent = "고치는 중";
    try {
      let n = 0;
      for (let i = 0; i < nos.length; i += 300) { const j = await post("bulk", { token: AUTH.token, why: "앱 [찾기] 에서 한꺼번에", items: nos.slice(i, i + 300).map(no => ({ no, set })) }, { timeout: 120000 }); patchMany(j.head, j.rows); n += j.rows.length; }
      SR.bulk = false; SR.sel.clear(); closeModal(true); renderAll(); toast(won(n) + "줄을 고쳤습니다");
    } catch (e) { b.disabled = false; b.textContent = "고치기"; toast("실패: " + e.message, 4500); }
  };
}

function renderSearch() {
  const box = $("#p-search");
  box.innerHTML = '<input id="srQ" type="search" enterkeyhint="search" placeholder="장소, 사람, 여행, 금액" autocomplete="off" aria-label="찾을 말" value="' + esc(SR.q) + '" style="margin-bottom:12px"><div id="srChips"></div><div id="srOut"></div>';
  const i = $("#srQ");
  i.oninput = () => { SR.q = i.value; SR.n = 60; SR.sel.clear(); clearTimeout(SR.t); SR.t = setTimeout(paintSearch, 140); };
  paintSearch();
  if (!SR.q) setTimeout(() => { try { i.focus(); } catch (e) { } }, 40);
}
