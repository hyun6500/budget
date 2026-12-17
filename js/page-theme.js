/* ===== js/page-theme.js ===== */
/* page-theme.js - 업종을 가로지르는 주제. 부모님, 용돈, 연인, 소개팅, 동생, 일시성, 환불.
   여행은 따로 한 탭을 가졌다(page-event.js) */
FILEV.theme = CONFIG.APP_VERSION;

const TH = { id: "부모님", span: "all", sort: "idx", desc: true, all: false, cym: "" };
const THEME_TABS = THEMES.filter(t => t.id !== "여행");

function renderTheme() {
  const box = $("#hallBody"), t = THEME_TABS.find(x => x.id === TH.id) || THEME_TABS[0];
  TH.id = t.id;
  const cur = ymOf(todayISO()), from = TH.span === "y" ? cur.slice(0, 4) + "-01" : TH.span === "12" ? shiftYM(cur, -11) : "", rs = themeRows(t.id).filter(r => !from || r.ym >= from);
  const chips = '<div class="chips">' + THEME_TABS.map(x => chipB("t", x.id, x.name, t.id === x.id)).join("") + "</div>", spans = '<div class="chips">' + [["all", "모든 해"], ["y", "올해"], ["12", "열두 달"]].map(([k, n]) => chipB("s", k, n, TH.span === k)).join("") + "</div>";
  const mine = sumMine(rs), full = sumAmt(rs), dd = Array.from(new Set(rs.map(r => r.date))), gapD = t.id === "부모님" && dd.length > 2 ? Math.round(dayDiff(dd[0], dd[dd.length - 1]) / (dd.length - 1)) : 0;
  const hero = '<div class="card hero"><span class="eyebrow">' + esc(t.name) + '</span><div class="big num">' + won(mine) + '<span class="won">원</span></div><div class="sub"><span><b>' + won(rs.length) + "</b>건</span>" + (full !== mine ? '<span>나누기 전 전액 <b class="num">' + won(full) + "</b></span>" : "") + (rs.length ? "<span>" + ymLong(rs[0].ym) + "부터</span>" : "") + (gapD ? "<span><b>" + gapD + "</b>일에 한 번</span>" : "") + '</div><p class="foot">' + esc(t.desc) + ".</p></div>";
  const ys = byKey(rs, r => r.y).sort((a, b) => a.key < b.key ? -1 : 1), color = { "연인": "var(--c5)", "소개팅": "var(--c5)", "환불": "var(--v-in)" }[t.id] || "var(--v-out)";
  const people = byKey([].concat.apply([], rs.map(r => splitNames(r.with).map(canonName).filter(isPerson).map(n => Object.assign({}, r, { _n: n })))), r => r._n).slice(0, 12), subs = byKey(rs, r => r.sub), top = rs.slice().sort((a, b) => Math.abs(b.mine) - Math.abs(a.mine)).slice(0, 8);
  const body = !rs.length ? '<div class="empty">이 주제로 잡힌 기록이 없습니다.</div>' :
    (t.id === "소개팅" || t.id === "연인" ? romanceHTML(t.id) : "") + (t.id === "용돈" || t.id === "부모님" ? givingHTML(rs) : "") +
    (ys.length > 1 ? cardHTML("해마다", "", barsHTML(ys.map(y => ({ key: y.key.slice(2), t: y.key + "년", mine: y.mine })), { h: 160, color, label: t.name + " 해마다", extra: i => ys[i].n + "건", signed: t.id === "환불" })) : "") +
    (subs.length > 1 ? cardHTML("무엇에", "", rankList(subs.slice(0, 10), subs[0].mine, { click: true, icon: it => bigOf(it.key) || "기타", color: it => colorOf(bigOf(it.key)), extra: it => "건당 " + won(it.mine / it.n) })) : "") +
    (people.length > 1 && t.id !== "소개팅" ? cardHTML("누구와", "", rankList(people, people[0].mine, { icon: () => "사람", color: () => "var(--c5)" })) : "") +
    cardHTML("큰 기록", "", '<div class="led" style="border-top:0">' + top.map(r => ledRow(r, { date: 1 })).join("") + "</div>");
  box.innerHTML = chips + spans + '<div class="cols"><div class="wide">' + hero + "</div>" + body + "</div>";

  $$("[data-t]", box).forEach(c => c.onclick = () => { TH.id = c.dataset.t; TH.all = false; renderTheme(); });
  $$("[data-s]", box).forEach(c => c.onclick = () => { TH.span = c.dataset.s; renderTheme(); });
  $$("[data-k]", box).forEach(b => b.onclick = () => openSlice(b.dataset.k, rs.filter(r => r.sub === b.dataset.k), t.name));
  $$("[data-to]", box).forEach(b => b.onclick = () => openSlice(b.dataset.to, rs.filter(r => r.treat === b.dataset.to), t.name));
  bindRows(box); bindRomance(box);
}

/* ---------- 누구에게 얼마나 ---------- */
function givingHTML(rs) {
  const who = byKey(rs, r => r.treat), none = rs.filter(r => !r.treat).length;
  if (who.length < 2) return "";
  const gap = k => { const ds = Array.from(new Set(rs.filter(r => r.treat === k).map(r => r.date))).sort(); return ds.length < 2 ? "" : "</span><span>" + Math.round(dayDiff(ds[0], ds[ds.length - 1]) / (ds.length - 1)) + "일에 한 번"; };
  const mx = who[0].mine;
  return cardHTML("누구에게", "얼마나, 얼마 만에", '<div class="rows">' + who.map(w => '<div class="row can" role="button" tabindex="0" data-to="' + esc(w.key) + '"><div class="nm">' + esc(w.key) + '</div><div class="amt num">' + won(w.mine) + '</div><div class="bar">' + dbar(w.mine, w.amt, mx, "var(--c5)") + '</div><div class="meta"><span>' + w.n + "건</span><span>건당 " + won(w.mine / w.n) + gap(w.key) + "</span><span>" + byKey(rs.filter(r => r.treat === w.key), r => r.sub).slice(0, 2).map(x => esc(x.key)).join(", ") + "</span></div></div>").join("") + "</div>" +
    (none ? '<p class="foot">누구에게 준 것인지 안 적힌 줄이 ' + none + '건 있어 이 표에서 빠졌습니다. <button class="lnk" data-gock="to">채우기</button></p>' : ""));
}

/* ---------- 소개팅 달력 ----------
   표로는 누구에게 얼마인지 보이지만 언제 어떤 리듬으로 만났는지가 안 보인다 */
function introMeets() {
  const apps = new Set(((S.people || {}).intro || []).filter(x => x.kind === "앱 과금").map(x => x.with || x.name));   /* 앱 과금 줄의 동행은 사람이 아니라 앱 이름이다 */
  return S.rows.filter(r => r.theme === "소개팅" && r.with && !apps.has(r.with)).map(r => ({ date: r.date, name: canonName(splitNames(r.with)[0]), mine: r.mine, place: r.place, no: r.no }));
}
function introCalHTML() {
  const ms = introMeets();
  if (!ms.length) return "";
  const mons = Array.from(new Set(ms.map(m => ymOf(m.date)))).sort();
  if (!mons.includes(TH.cym)) TH.cym = mons[mons.length - 1];
  const ym = TH.cym, at = mons.indexOf(ym), by = new Map();
  ms.filter(m => ymOf(m.date) === ym).forEach(m => { const d = +m.date.slice(8, 10); by.set(d, (by.get(d) || []).concat(m)); });
  let cells = new Array(new Date(ym + "-01T00:00:00").getDay()).fill("<div></div>").join("");
  for (let d = 1; d <= daysIn(ym); d++) {
    const list = by.get(d) || [], wd = new Date(ym + "-" + pad2(d) + "T00:00:00").getDay();
    cells += '<div class="icd' + (list.length ? " has" : "") + (wd === 0 ? " sun" : wd === 6 ? " sat" : "") + '"' + (list.length ? ' role="button" tabindex="0" data-icd="' + ym + "-" + pad2(d) + '"' : "") + '><span class="n">' + d + "</span>" +
      Array.from(new Set(list.map(x => x.name))).map(n => { const p = findPerson(n); return '<span class="who">' + esc(n) + (p && p.born ? "<i>" + esc(String(p.born).slice(-2)) + "</i>" : "") + "</span>"; }).join("") + "</div>";
  }
  const list = Array.from(by.keys()).sort((a, b) => a - b).map(d => Array.from(new Set(by.get(d).map(x => x.name))).map(n => {
    const p = findPerson(n) || {}, own = by.get(d).filter(x => x.name === n), date = ym + "-" + pad2(d);
    return '<div class="row can" role="button" tabindex="0" data-icd="' + date + '"><div class="nm">' + esc(n) + '</div><div class="amt num">' + won(sumMine(own)) + '</div><div class="meta"><span>' + (+date.slice(5, 7)) + "월 " + d + "일 " + wdOf(date) + "</span>" + [p.born && p.born + "년생", p.area, p.job, [p.route, p.maker].filter(Boolean).join(" "), own[0].place].filter(Boolean).map(b => "<span>" + esc(b) + "</span>").join("") + "</div></div>";
  }).join("")).join("");
  const seen = new Set(), cnt = [0, 0, 0, 0, 0, 0, 0];
  ms.forEach(m => { const k = m.date + m.name; if (!seen.has(k)) { seen.add(k); cnt[new Date(m.date + "T00:00:00").getDay()]++; } });
  return cardHTML("언제 만났나", seen.size + "번, " + mons.length + "달", '<div class="icnav"><button class="icobtn" data-icm="' + (mons[at - 1] || "") + '"' + (at > 0 ? "" : " disabled") + ' aria-label="앞 달">' + icon("왼쪽") + "</button><b>" + ymLong(ym) + '</b><button class="icobtn" data-icm="' + (mons[at + 1] || "") + '"' + (at < mons.length - 1 ? "" : " disabled") + ' aria-label="다음 달">' + icon("오른쪽") + '</button></div><div class="icg">' + WD.map(w => '<div class="h">' + w + "</div>").join("") + cells + '</div><div class="rows" style="margin-top:8px">' + list + '</div><p class="sub2">무슨 요일에 만났나</p>' +
    barsHTML([1, 2, 3, 4, 5, 6, 0].map(i => ({ key: WD[i], t: WD[i] + "요일", mine: cnt[i] })), { h: 130, color: "var(--c5)", fmt: v => v + "번", short: v => String(v), label: "요일마다 만난 횟수" }));
}

/* ---------- 소개팅과 연애 이력 ----------
   가계부에는 없고 이력 시트에만 있는 것(소개 루트, 주선자, 연애로 이어졌나)을 끌어와 이름으로 잇는다 */
const PCOLS = [{ k: "idx", t: "no", n: 1 }, { k: "name", t: "이름" }, { k: "route", t: "루트" }, { k: "maker", t: "주선자" }, { k: "first", t: "첫 만남" }, { k: "met", t: "만남", n: 1 }, { k: "mine", t: "쓴 돈", n: 1 }, { k: "per", t: "건당", n: 1 }];
function romanceHTML(which) {
  const P = S.people || {}, intro = which === "소개팅", raw = (intro ? P.intro : P.love) || [], apps = raw.filter(x => x.kind === "앱 과금"), list = raw.filter(x => x.kind !== "앱 과금");
  if (!list.length) return "";
  const spent = nm => { const x = pplIndex().seen.get(canonName(nm)), rs = x ? x.rows.filter(isOut) : []; return { mine: sumMine(rs), n: rs.length }; };
  /* 시트가 세어 준 값을 그대로 쓴다. 집계 기간을 일부러 비운 줄(첫날부터 연애, 이름이 같은 다른 줄)은 0 이 맞다.
     그것을 이름으로 다시 세면 연애에 쓴 돈이 소개팅에도 들어간다. 방금 앱에서 더해 시트 값이 아직 없는 사람만 이름으로 센다 */
  const rows = list.map(x => { const nm = x.with || x.name, s = x.from === undefined ? spent(nm) : { mine: x.mine || 0, n: x.cnt || 0 }; return { idx: x.idx || 0, name: nm, route: x.route, maker: (x.maker || "").trim(), first: intro ? x.first || x.start : x.start || x.first, met: x.n, mine: s.mine, cnt: s.n || 0, per: s.n ? Math.round(s.mine / s.n) : 0, love: (x.next || "").indexOf("연애") >= 0, days: x.days }; });
  /* 소개팅은 이름이 같아도 다른 사람일 수 있어 줄마다 센다. 연애는 다시 만난 사람이 두 줄이라 이름으로 센다 */
  const heads = a => intro ? a.length : new Set(a.map(r => r.name)).size, all = heads(rows);
  const tot = rows.reduce((a, r) => a + r.mine, 0), paid = heads(rows.filter(r => r.mine > 0)), love = rows.filter(r => r.love).length;
  const head = cardHTML(which + " 이력", "이력 시트에서", '<div class="kpis">' + [["만난 사람", all + "명", all < rows.length ? "연애는 " + rows.length + "번" : ""], intro ? ["연애로 이어짐", love + "명", Math.round(love / rows.length * 100) + "%"] : null, ["쓴 돈", won(tot), paid + "명에게"], ["한 사람에게", won(tot / Math.max(1, paid)), "돈을 쓴 사람만"]].filter(Boolean).map(([l, v, s]) => '<div class="kpi"><span class="l">' + l + '</span><span class="v num">' + v + "</span>" + (s ? '<span class="s">' + s + "</span>" : "") + "</div>").join("") + "</div>");

  const group = key => { const m = new Map(); rows.forEach(r => { const k = r[key]; if (!k) return; const o = m.get(k) || { key: k, n: 0, love: 0, sum: 0, rs: [] }; o.rs.push(r); o.sum += r.mine; if (r.love) o.love++; m.set(k, o); }); return Array.from(m.values()).map(o => { o.n = heads(o.rs); return Object.assign(o, { mine: o.n }); }).sort((a, b) => b.n - a.n); };
  const gl = (title, hint, a, n) => a.length ? cardHTML(title, hint, rankList(a.slice(0, n), a[0].n, { noIcon: true, full: false, unit: "", val: it => it.n + "명", color: () => "var(--c5)", extra: it => Math.round(it.n / all * 100) + "%" + (intro && it.love ? "</span><span>연애로 " + it.love + "명" : "") + (it.sum ? "</span><span>쓴 돈 " + won(it.sum) : "") })) : "";
  const at = apps.reduce((a, x) => a + (x.mine || x.spent || 0), 0), via = rows.filter(r => r.route === "앱").length;
  const appCard = apps.length ? cardHTML("앱에 쓴 돈", "사람에게 쓴 돈과 따로", rankList(apps.map(x => ({ key: x.name, mine: x.mine || x.spent || 0, n: x.cnt || 0 })).sort((a, b) => b.mine - a.mine), 0, { noIcon: true, full: false, unit: "번 결제", color: () => "var(--c1)" }) + '<div class="rows"><div class="row tot"><div class="nm">합계</div><div class="amt num">' + won(at) + "</div></div></div>" + (via ? '<p class="foot">앱으로 만난 사람이 ' + via + "명이라 한 사람을 만나는 데 앱 값이 " + won(at / via) + "원 들었습니다.</p>" : "")) : "";
  const yr = new Map(); rows.forEach(r => { const y = (r.first || "").slice(0, 4); if (y) yr.set(y, (yr.get(y) || []).concat(r)); });
  const ys = Array.from(yr.entries()).map(([y, a]) => [y, heads(a)]).sort((a, b) => a[0] < b[0] ? -1 : 1), cnt = { fmt: v => v + "명", short: v => String(v), color: "var(--c5)", h: 140 };
  const yearCard = ys.length > 1 ? cardHTML("해마다 몇 명", intro ? "첫 만남 기준" : "시작한 해 기준", barsHTML(ys.map(([y, n]) => ({ key: y.slice(2), t: y + "년", mine: n })), Object.assign({ label: "해마다 만난 사람" }, cnt))) : "";
  const bk = [["1번", r => r.met <= 1], ["2번", r => r.met === 2], ["3번", r => r.met === 3], ["4~5번", r => r.met >= 4 && r.met <= 5], ["6번 넘게", r => r.met >= 6]], wn = rows.filter(r => r.met > 0);
  const metCard = intro && wn.length ? cardHTML("몇 번 만났나", wn.length + "명", barsHTML(bk.map(([k, f]) => ({ key: k, mine: wn.filter(f).length })), Object.assign({ label: "만난 횟수" }, cnt))) : "";
  return head + (intro ? introCalHTML() : "") + appCard + gl("어떻게 만났나", "사람 수", group("route"), 8) + gl("누가 이어 줬나", "주선자와 앱", group("maker"), 12) + yearCard + metCard + peopleTable(rows, intro);
}
function peopleTable(rows, intro) {
  const unit = intro ? "명" : "줄", cols = PCOLS.map(c => intro ? c : c.k === "met" ? { k: "days", t: "교제일", n: 1 } : c.k === "first" ? { k: "first", t: "연애 시작" } : c), key = cols.some(c => c.k === TH.sort) ? TH.sort : "idx";
  const list = rows.slice().sort((a, b) => {
    const x = a[key], y = b[key], ex = x === "" || x == null, ey = y === "" || y == null;
    if (ex !== ey) return ex ? 1 : -1;                /* 빈칸은 방향과 상관없이 늘 아래로 */
    const d = (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "ko")) || a.idx - b.idx;
    return TH.desc ? -d : d;
  }), show = TH.all ? list : list.slice(0, 15);
  return '<section class="card wide"><div class="sec"><h2>사람별</h2><span class="hint">' + rows.length + unit + '. 머리글을 누르면 그 차례로</span></div><div class="tscroll" style="max-height:none"><table class="tbl ptbl"><thead><tr>' + cols.map(c => '<th class="sortable' + (c.n ? " n" : "") + (c.k === key ? " on" : "") + '" data-pc="' + c.k + '">' + c.t + (c.k === key ? "<i>" + (TH.desc ? "큰 것부터" : "작은 것부터") + "</i>" : "") + "</th>").join("") + "</tr></thead><tbody>" +
    show.map(r => "<tr>" + cols.map(c => c.k === "name" ? '<td class="nm">' + esc(r.name) + (r.love ? ' <span class="rfchip">연애</span>' : "") + "</td>" : c.n ? '<td class="n">' + (r[c.k] ? won(r[c.k]) : "") + "</td>" : "<td>" + esc(r[c.k] || "") + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>" +
    (rows.length > 15 ? '<button class="btn ghost sm morebtn" id="pMore">' + (TH.all ? "접기" : rows.length + unit + " 모두 보기") + "</button>" : "") +
    '<p class="foot">쓴 돈은 [입력] 시트의 동행 칸과 이름이 같아야 잡힙니다. 첫 만남이나 연애 시작일을 고쳤다면 집계 기간을 다시 잡아 주세요. 연애로 이어진 사람은 시작 전날까지만 소개팅으로 셉니다. ' +
    /* 서버 9 는 시작 전날을 하루 더 앞으로 잡는다. 누르면 맞던 칸이 틀어지므로 10 부터 연다 */
    (parseInt(S.server, 10) >= 10 ? '<button class="lnk" id="histSync">집계 기간 다시 잡기</button>' : "다시 잡기는 서버를 10 판으로 배포하면 열립니다.") + "</p></section>";
}
function bindRomance(box) {
  $$("[data-pc]", box).forEach(h => h.onclick = () => { const k = h.dataset.pc, y = window.scrollY; if (TH.sort === k) TH.desc = !TH.desc; else { TH.sort = k; TH.desc = /^(mine|per|met|days|idx|first)$/.test(k); } renderTheme(); window.scrollTo(0, y); });
  $$("[data-icm]", box).forEach(b => b.onclick = () => { if (b.disabled) return; const y = window.scrollY; TH.cym = b.dataset.icm; renderTheme(); window.scrollTo(0, y); });
  $$("[data-icd]", box).forEach(b => b.onclick = () => openDay(b.dataset.icd));
  $$("[data-gock]", box).forEach(b => b.onclick = () => { CP.open = b.dataset.gock; goTab("check"); });
  const pm = $("#pMore", box), hs = $("#histSync", box);
  if (pm) pm.onclick = () => { const y = window.scrollY; TH.all = !TH.all; renderTheme(); window.scrollTo(0, y); };
  if (hs) hs.onclick = async () => {
    if (!await ensureAuth()) return;
    hs.disabled = true; hs.textContent = "다시 잡는 중";
    try { const j = await post("histSync", { token: AUTH.token }); toast((j.sync && j.sync.msg) || "다시 잡았습니다", 5000); await loadAll(true); renderAll(); }
    catch (e) { hs.disabled = false; hs.textContent = "집계 기간 다시 잡기"; toast("실패: " + e.message, 4000); }
  };
}
