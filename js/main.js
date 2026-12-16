/* ===== js/main.js ===== */
/* main.js - 켜기, 탭 옮기기, 달 고르기, 새로 읽기. 맨 마지막에 실린다 */
FILEV.main = CONFIG.APP_VERSION;

const RENDER = { month: renderMonth, ledger: renderLedger, spend: renderSpend, asset: renderAsset, hall: renderHall, add: renderAdd, search: renderSearch, check: renderCheck };
const TITLE = { month: "이번 달", ledger: "원장", spend: "소비", asset: "자산", hall: "기록실", add: "적기", search: "찾기", check: "장부 점검" };
const DIRTY = { month: 1, ledger: 1, spend: 1, asset: 1, hall: 1, add: 1, search: 1, check: 1 };
const NAV = { skip: false };

function paintPage(t) { RENDER[t](); DIRTY[t] = 0; vizMount($("#p-" + t)); fitTreemaps($("#p-" + t)); }
function goTab(t, viaPop) {
  const changed = S.tab !== t;
  S.tab = t;
  /* 기기의 뒤로가기가 앱 안에서 한 걸음 물러나게 한다 */
  if (!viaPop && changed) { try { history.pushState({ tab: t }, ""); } catch (e) { } }
  $$("#tabbar button").forEach(b => { const on = b.dataset.tab === t; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  Object.keys(RENDER).forEach(k => { $("#p-" + k).hidden = k !== t; });
  $("#findBtn").classList.toggle("on", t === "search");
  paintTitle();
  if (DIRTY[t] || t === "search") paintPage(t); else { vizMount($("#p-" + t)); fitTreemaps($("#p-" + t)); }
  window.scrollTo(0, 0);
}
/** 자료가 바뀌었다. 지금 화면만 다시 그리고 나머지는 갈 때 그린다. 보던 자리는 지킨다 */
function renderAll() {
  Object.keys(DIRTY).forEach(k => { DIRTY[k] = 1; });
  const y = window.scrollY;
  paintTitle();
  /* 찾기에서 글자를 치는 중이면 칸은 두고 결과만 다시 그린다. 통째로 그리면 자판이 내려간다 */
  if (S.tab === "search" && $("#srQ")) { paintSearch(); DIRTY.search = 0; } else paintPage(S.tab);
  window.scrollTo(0, y); stampCheck();
}

/* ---------- 달 고르기 ---------- */
const monthPickable = () => S.tab === "month" || S.tab === "ledger" || (S.tab === "spend" && SP.seg === "book");
function paintTitle() {
  const t = $("#topTitle");
  if (!S.ready) { t.textContent = "주현 장부"; return; }
  if (!monthPickable()) { t.textContent = TITLE[S.tab]; return; }
  t.innerHTML = '<button type="button" aria-label="달 고르기">' + S.ym.slice(0, 4) + "년 " + (+S.ym.slice(5, 7)) + "월" + icon("아래") + "</button>";
  t.firstChild.onclick = openMonthPick;
}
const paintTabs = paintTitle;

/** quiet 이 참이면 달만 바꾸고 그리지 않는다. 곧바로 다른 탭으로 갈 때 쓴다 */
function pickMonth(ym, quiet) {
  S.ym = ym;
  DIRTY.month = DIRTY.ledger = DIRTY.spend = 1;
  if (quiet) return;
  paintTitle(); paintPage(S.tab);
  ensureHolidays(+ym.slice(0, 4)).then(got => { if (got && monthPickable()) { DIRTY.month = DIRTY.ledger = 1; paintPage(S.tab); } });
}
function openMonthPick() {
  const cur = ymOf(todayISO()), ys = years().reverse(), st = new Map();
  if (!ys.includes(cur.slice(0, 4))) ys.unshift(cur.slice(0, 4));
  S.rows.forEach(r => { const o = st.get(r.ym) || { n: 0, out: 0 }; o.n++; if (isOut(r)) o.out += r.mine; st.set(r.ym, o); });
  const mx = Math.max(1, ...Array.from(st.values()).map(o => o.out));
  openModal(sheetHead("달 고르기", "막대 높이가 그 달에 쓴 돈입니다.") + '<div class="btnrow" style="margin:0"><button class="btn ghost sm" data-mp="' + shiftYM(S.ym, -1) + '">앞 달</button><button class="btn ghost sm" data-mp="' + shiftYM(S.ym, 1) + '">다음 달</button><button class="btn ghost sm" data-mp="' + cur + '">이번 달</button><button class="btn ghost sm" data-mp="' + shiftYM(S.ym, -12) + '">한 해 전</button></div><div class="mpwrap">' +
    ys.map(y => '<div class="mpy"><div class="yl">' + y + '</div><div class="mpg">' + Array.from({ length: 12 }, (_, i) => {
      const m = y + "-" + pad2(i + 1), o = st.get(m);
      return '<button class="mp' + (m === S.ym ? " on" : "") + (m === cur ? " now" : "") + (o || m === cur ? "" : " off") + '" data-mp="' + m + '"' + (o || m === cur ? "" : " disabled") + '><i style="height:' + (o ? Math.max(4, Math.round(o.out / mx * 34)) : 0) + 'px"></i><b>' + (i + 1) + "</b><em>" + (o ? wonS(o.out) : "") + "</em></button>";
    }).join("") + "</div></div>").join("") + '</div><div class="btnrow"><button class="btn ghost" id="mpNo">닫기</button></div>');
  const lim = lgLimits();
  $$("[data-mp]", $("#modalBody")).forEach(b => { if (b.dataset.mp < lim.min || b.dataset.mp > lim.max) b.disabled = true; b.onclick = () => { closeModal(true); pickMonth(b.dataset.mp); window.scrollTo(0, 0); }; });
  $("#mpNo").onclick = () => closeModal(true);
  const on = $(".mp.on", $("#modalBody")), w = $(".mpwrap"); if (on && w) w.scrollTop = on.closest(".mpy").offsetTop - w.offsetTop - 40;
}

/** 그 줄이 있는 달의 원장으로 가서 줄을 짚어 준다 */
function jumpToRow(no) {
  const r = rowByNo(no);
  if (!r) return toast("그 줄을 찾지 못했습니다");
  if (r.ym > ymOf(todayISO())) return openEdit(r);
  pickMonth(r.ym, true); goTab("ledger");
  setTimeout(() => {
    const n = $('#p-ledger .lrow[data-no="' + no + '"]');
    if (!n) return;
    n.scrollIntoView({ block: "center" }); n.classList.add("hit");
    clearTimeout(jumpToRow.t); jumpToRow.t = setTimeout(() => n.classList.remove("hit"), 4500);
  }, 60);
}

function stamp() {
  const n = Object.keys(FILEV).length, bad = Object.values(FILEV).some(v => v !== CONFIG.APP_VERSION), el = $("#stamp");
  let s = esc(CONFIG.APP_VERSION) + ", " + won(S.rows.length) + "줄";
  if (bad) s += '<br><span class="bad">옛 파일이 섞였습니다. 새로고침을 세게 해 주세요</span>';
  if (S.server && S.server !== CONFIG.SERVER_EXPECTED) s += '<br><span class="bad">서버가 ' + esc(S.server) + " 판입니다. Code.gs 를 [배포 관리 > 연필 > 새 버전 > 배포] 로 다시 배포해 주세요</span>";
  el.innerHTML = s; el.dataset.files = n;
}

/* ---------- 켜기 ---------- */
function seatMonth() { const cur = ymOf(todayISO()); if (!S.ym || S.ym > cur || !S.rows.some(r => r.ym === S.ym)) S.ym = S.rows.some(r => r.ym === cur) || !S.rows.length ? cur : S.rows[S.rows.length - 1].ym; }
async function boot() {
  let painted = false;
  const cached = cacheLoad();
  if (cached) { try { seatData(cached); seatMonth(); goTab(S.tab === "add" ? "add" : "month", true); stamp(); showStale(cached.at); painted = true; } catch (e) { painted = false; } }
  if (!painted) $("#p-month").innerHTML = '<div class="card bare"><div class="skel" style="width:34%"></div><div class="skel" style="height:44px;width:72%;margin:14px 0"></div><div class="skel" style="width:56%"></div></div>';
  try { await loadAll(); }
  catch (e) {
    if (e.kind === "locked") { cacheDrop(); hideStale(); S.rows = []; S.ready = false; S.readLock = true; goTab("month", true); showUnlock(); return; }
    if (painted) { failStale(e); return; }        /* 담아 둔 것으로 이미 그려 놓았으면 화면을 망치지 않는다 */
    showConnError(e); return;
  }
  seatMonth(); hideStale();
  if (painted) { if (!(S.tab === "add" && ADD.H)) renderAll(); } else goTab("month", true);
  stamp(); stampCheck();
  ensureHolidays(+S.ym.slice(0, 4)).then(got => { if (got) { DIRTY.month = DIRTY.ledger = 1; if (monthPickable() && $("#modal").hidden) paintPage(S.tab); } });
}
function staleBar(html, bad) {
  let el = $("#staleBar");
  if (!el) { el = document.createElement("div"); el.id = "staleBar"; $("#main").insertAdjacentElement("beforebegin", el); }
  el.className = bad ? "bad" : ""; el.innerHTML = '<span class="dot"></span><span>' + html + "</span>"; el.hidden = false;
  return el;
}
function showStale(at) { const m = Math.round((Date.now() - (at || 0)) / 60000); staleBar((m < 1 ? "방금" : m < 60 ? m + "분 전" : m < 2880 ? Math.round(m / 60) + "시간 전" : Math.round(m / 1440) + "일 전") + " 장부입니다. 새로 읽는 중"); }
function hideStale() { const el = $("#staleBar"); if (el) el.hidden = true; }
function failStale(e) {
  const el = staleBar("지난번 장부입니다. " + esc(String(e && e.message || "새로 읽지 못했습니다")), true);
  el.insertAdjacentHTML("beforeend", '<button type="button">다시 읽기</button>');
  el.querySelector("button").onclick = () => { staleBar("새로 읽는 중"); reload(); };
}
/** 시트를 처음부터 다시 읽는다 */
async function reload() {
  toast("새로 읽는 중", 8000);
  A.loaded = false; A.denied = false; A.data = null;
  try { await loadAll(true); hideStale(); renderAll(); stamp(); toast("새로 읽었습니다"); }
  catch (e) { if (S.rows.length) failStale(e); toast("못 읽었습니다: " + String(e && e.message || e), 4000); }
}

/** 처음부터 못 닿았을 때. 지금 쓰는 주소를 그대로 보여 주고 한 번에 열어 볼 수 있게 한다 */
function showConnError(e) {
  const url = CONFIG.APPS_SCRIPT_URL || "", lib = /\/macros\/library\//.test(url), exec = /\/exec$/.test(url);
  const tips = !url ? ["js/config.js 의 APPS_SCRIPT_URL 이 비어 있습니다. [배포 > 배포 관리] 의 <b>웹 앱</b> 칸에서 주소를 복사해 넣어 주세요."]
    : lib ? ["라이브러리 주소가 들어 있습니다. [배포 > 배포 관리] 오른쪽의 <b>웹 앱</b> 칸 주소여야 합니다."] : !exec ? ["웹 앱 주소는 <b>/exec</b> 로 끝납니다. 배포 ID 가 들어 있는지 보세요."]
      : ["아래 주소를 새 탭에서 열어 보세요. 글자가 보이면 서버는 살아 있습니다. 구글 로그인 화면이 뜨면 배포의 액세스 권한이 [모든 사용자] 가 아닙니다.", "[배포 > 배포 관리] 의 <b>활성</b> 배포 주소와 글자 하나까지 같은지 보세요.", "옛 파일이 남아 있을 수 있습니다. 새로고침을 세게 해 주세요."];
  $("#p-month").innerHTML = '<div class="card bare"><div class="shead"><h2>시트에 닿지 못했습니다</h2><p>' + esc(String(e && e.message || e)) + '</p></div><div class="ins">' + tips.map(t => '<div class="i">' + t + "</div>").join("") + '</div><p class="foot" style="word-break:break-all">' + (url ? esc(url) : "주소 없음") + '</p><div class="btnrow"><button class="btn" id="ceGo">다시 읽기</button>' + (url ? '<a class="btn ghost" style="display:flex;align-items:center;justify-content:center;text-decoration:none" target="_blank" rel="noopener" href="' + esc(url) + '">주소 열어 보기</a>' : "") + "</div></div>";
  $("#ceGo").onclick = boot;
}

/* ---------- 붙이기 ---------- */
$$("[data-ic]").forEach(b => b.insertAdjacentHTML("afterbegin", icon(b.dataset.ic)));
$$("#tabbar button").forEach(b => b.onclick = () => {
  const t = b.dataset.tab;
  /* 이미 그 탭이면 맨 위로. 이번 달 탭은 늘 이번 달로 돌아온다 */
  if (S.tab === t) { const cur = ymOf(todayISO()); if ((t === "month" || t === "ledger") && S.ready && S.ym !== cur) pickMonth(cur); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  if (S.ready) goTab(t);
});
$("#findBtn").onclick = () => { if (!S.ready) return; if (S.tab === "search") history.back(); else goTab("search"); };
$("#setBtn").onclick = () => openSettings();
$("#hushBtn").onclick = () => setHush(!document.body.classList.contains("hush"));
try { history.replaceState({ tab: "month" }, ""); } catch (e) { }
window.addEventListener("popstate", e => {
  if (NAV.skip) { NAV.skip = false; return; }
  const st = e.state || {};
  if (!$("#modal").hidden && !st.m) { closeModal(false, true); return; }     /* 창이 열려 있으면 창부터 닫는다 */
  if ((st.tab || "month") !== S.tab && S.ready) goTab(st.tab || "month", true);
});
$("#modal").onclick = e => { if (e.target.id === "modal" || e.target.className === "sheetwrap") closeModal(); };
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("#modal").hidden) return closeModal();
  if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute && e.target.getAttribute("role") === "button" && e.target.tagName !== "BUTTON" && !e.target.hasAttribute("data-open")) { e.preventDefault(); e.target.click(); }
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) paintLock(); });

/* 어느 화면이 그래프를 새로 끼워 넣든 여기서 그린다. 화면마다 부르지 않아도 된다 */
let vmT = 0;
new MutationObserver(() => { if (!vmT) vmT = requestAnimationFrame(() => { vmT = 0; vizMount(document); fitTreemaps(document); hushText(document.body); }); }).observe(document.body, { childList: true, subtree: true });

try { if (localStorage.getItem("jh_day") === "1") setDay(true); if (localStorage.getItem("jh_hush") === "1") setHush(true); } catch (e) { }
holLoad(); paintLock(); boot();
