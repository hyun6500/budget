/* ===== js/settings.js ===== */
/* settings.js - 설정 창. 화면, 가리기, 잠금, 새로 읽기, 점검으로 가는 문. */
FILEV.settings = CONFIG.APP_VERSION;

function dayMode() { return document.body.classList.contains("day"); }
function setDay(on) {
  document.body.classList.toggle("day", on);
  try { localStorage.setItem("jh_day", on ? "1" : "0"); } catch (e) { }
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = on ? "#F4F7FB" : "#121A2C";
}
/* ---------- 글 속의 금액 가리기 ----------
   자리마다 표시를 붙여 가리면 화면을 새로 만들 때마다 하나씩 빠진다. 원장의 금액이 실제로 그대로 보이고 있었다.
   켜져 있는 동안에는 글을 훑어 금액처럼 생긴 것(12,300 이나 61만)을 모두 감싼다. 9,368줄 같은 개수는 둔다 */
const MONEY = /(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?(?:억|만))원?(?!\s*(?:줄|건|번|명|개|곳|통))/g;
const HUSHED = ".hv,.big,.amt,.money,.num:not(.keep),.keep,.v,.lrow .a,.fsum b,.tbl td.n,svg,select,option,textarea,script";
function hushText(root) {
  if (!document.body.classList.contains("hush")) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hit = [];
  while (w.nextNode()) { const n = w.currentNode; MONEY.lastIndex = 0; if (MONEY.test(n.nodeValue) && n.parentElement && !n.parentElement.closest(HUSHED)) hit.push(n); }
  hit.forEach(n => {
    const t = n.nodeValue, f = document.createDocumentFragment(); let at = 0;
    t.replace(MONEY, (m, i) => { f.append(t.slice(at, i), el("span", "hv", esc(m))); at = i + m.length; return m; });
    f.append(t.slice(at)); n.replaceWith(f);
  });
}
function setHush(on) {
  document.body.classList.toggle("hush", on);
  hushText(document.body);
  try { localStorage.setItem("jh_hush", on ? "1" : "0"); } catch (e) { }
  const b = $("#hushBtn"); if (b) { b.innerHTML = icon(on ? "눈감음" : "눈"); b.classList.toggle("on", on); b.setAttribute("aria-label", on ? "금액 보이기" : "금액 가리기"); }
}

/* ---------- 서버가 옛 판일 때 ----------
   앱(GitHub)과 서버(Apps Script)는 따로 올라간다. 서버를 새로 배포하기 전까지 안 되는 일은 여기로 데려온다 */
function needServer() {
  if (srvNew()) return false;
  openModal(sheetHead("서버를 새 판으로 배포해 주세요", "앱은 " + esc(CONFIG.APP_VERSION) + " 인데 서버는 아직 " + esc(S.server || "옛") + " 판입니다. 보고 적고 고치는 것은 지금도 됩니다. 쓰는 날, 이름이 같은 여행 가르기, 한꺼번에 고치기, 사람 사이 기억하기, 읽기 잠금은 새 판에서 켜집니다.") +
    '<div class="ins">' + ["가계부 시트에서 <b>확장 프로그램 > Apps Script</b> 를 엽니다.", "<b>Code.gs</b> 의 내용을 모두 지우고 새 Code.gs 를 붙여 넣은 뒤 저장합니다.", "오른쪽 위 <b>배포 > 배포 관리 > 연필 > 버전: 새 버전 > 배포</b> 를 누릅니다. [새 배포] 는 주소가 바뀌므로 누르지 않습니다.", "앱으로 돌아와 <b>설정 > 새로 읽기</b> 를 누릅니다. 맨 아래 판 번호가 " + esc(CONFIG.SERVER_EXPECTED) + " 이면 끝입니다."].map((t, i) => '<div class="i"><span class="k">' + (i + 1) + "</span>" + t + "</div>").join("") +
    '</div><div class="btnrow"><button class="btn ghost" id="nsNo">닫기</button></div>');
  $("#nsNo").onclick = () => closeModal(true);
  return true;
}

function openSettings() {
  const n = checkCount(), at = S.raw && S.raw.at ? new Date(S.raw.at) : null, when = at ? pad2(at.getHours()) + ":" + pad2(at.getMinutes()) : "";
  const row = (b, s, r) => '<div class="set"><b>' + b + "</b><small>" + s + '</small><div class="r">' + r + "</div></div>", btn = (id, t) => '<button class="btn ghost sm" id="' + id + '">' + t + "</button>";
  openModal(sheetHead("설정") + '<div class="sets">' +
    row("장부 점검", n ? "빈칸이나 어긋난 줄이 " + won(n) + "건 있습니다" : "손볼 것이 없습니다", btn("stCheck", "열기")) +
    row("화면", "", '<div class="chips wrap">' + chipB("day", "0", "밤", !dayMode()) + chipB("day", "1", "낮", dayMode()) + "</div>") +
    row("새로 읽기", when ? when + " 에 읽은 장부입니다. 시트에서 줄을 지웠거나 정렬했다면 눌러 주세요" : "시트를 처음부터 다시 읽습니다", btn("stLoad", "읽기")) +
    row("쓰기 잠금", authAlive() ? "열려 있습니다. 10분 동안 쓰지 않으면 저절로 잠깁니다" : "잠겨 있습니다. 적거나 고칠 때 비밀번호를 묻습니다", btn("stAuth", authAlive() ? "지금 잠그기" : "열기")) +
    (S.readLock === null ? "" : row("읽기 잠금", S.readLock ? "켜져 있습니다. 비밀번호를 넣은 기기만 이 장부를 볼 수 있습니다(기기마다 180일)" : "꺼져 있습니다. <b class=\"neg\">비밀번호 없이도</b> 이 장부와 사람 이력이 열립니다", btn("stLock", S.readLock ? "끄기" : "켜기"))) +
    row("카드 캐시백", "따로 만든 앱입니다", '<a class="btn ghost sm" style="display:inline-flex;align-items:center;text-decoration:none" target="_blank" rel="noopener" href="' + esc(CONFIG.CARD_APP_URL) + '">열기</a>') +
    '</div><p class="foot">' + esc(CONFIG.APP_VERSION) + ", 서버 " + esc(S.server || "모름") + '</p><div class="btnrow"><button class="btn ghost" id="stNo">닫기</button></div>');
  $("#stNo").onclick = () => closeModal(true);
  $("#stCheck").onclick = () => { closeModal(true); goTab("check"); };
  $$("[data-day]", $("#modalBody")).forEach(b => b.onclick = () => { setDay(b.dataset.day === "1"); openSettings(); });
  $("#stLoad").onclick = () => { closeModal(true); reload(); };
  $("#stAuth").onclick = async () => { if (authAlive()) { closeModal(true); authLock(); } else if (await ensureAuth()) { closeModal(true); toast("열었습니다. 10분 뒤 다시 잠깁니다"); } };
  const lk = $("#stLock"); if (lk) lk.onclick = () => toggleReadLock(!S.readLock);
}
async function toggleReadLock(on) {
  if (!await ensureAuth(on ? "읽기를 잠급니다. 다음부터 새 기기에서는 이 비밀번호를 한 번 넣어야 장부가 열립니다." : "읽기 잠금을 끕니다.")) return;
  try {
    const j = await post("lock", { token: AUTH.token, on });
    devSave(j.key); S.readLock = j.readLock; cacheSave(); closeModal(true); renderAll();
    toast(j.readLock ? "읽기를 잠갔습니다. 이 기기는 등록되었습니다" : "읽기 잠금을 껐습니다", 3500);
  } catch (e) { toast("실패: " + e.message, 4000); }
}

/** 장부가 잠겨 있고 이 기기에 표가 없을 때 보이는 첫 화면 */
function showUnlock() {
  $("#p-month").innerHTML = '<div class="card bare"><div class="shead"><h2>잠긴 장부입니다</h2><p>이 기기에서 비밀번호를 한 번 넣으면 180일 동안 다시 묻지 않습니다.</p></div>' +
    '<form class="form" id="ulForm" style="max-width:360px"><input type="text" name="username" value="주현 장부" autocomplete="username" hidden><input id="ulPw" type="password" autocomplete="current-password" aria-label="비밀번호"><button class="btn" type="submit">열기</button></form></div>';
  $("#ulForm").onsubmit = async e => {
    e.preventDefault();
    const b = $("#ulForm .btn"); b.disabled = true; b.textContent = "여는 중";
    try { await login($("#ulPw").value.trim()); $("#toast").hidden = true; boot(); } catch (x) { toast(x.message, 4000); b.disabled = false; b.textContent = "열기"; }
  };
}
