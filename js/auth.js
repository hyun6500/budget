/* ===== js/auth.js ===== */
/* auth.js - 쓰기 잠금과 창.
   비밀번호는 앱에 담지 않고 서버가 확인한다. 쓰기는 10분이 지나면 다시 잠긴다.
   비밀번호를 한 번 넣은 기기에는 서버가 표를 준다(DEV). 장부 읽기를 잠가 둔 경우 그 표가 있는 기기만 읽는다 */
FILEV.auth = CONFIG.APP_VERSION;

const AUTH = { token: "", until: 0 };
const authAlive = () => AUTH.token && Date.now() < AUTH.until;

function authTouch() { if (AUTH.token) AUTH.until = Date.now() + 10 * 60 * 1000; paintLock(); }
function authLock() {
  AUTH.token = ""; AUTH.until = 0;
  A.data = null; A.loaded = false; A.denied = false;   /* 자산은 잠기면 화면에서도 지운다 */
  paintLock();
  if (S.tab === "asset") renderAsset();
  toast("잠갔습니다");
}
/** 쓰기가 열려 있는 동안 설정 단추에 점을 찍어 둔다 */
function paintLock() {
  const b = $("#setBtn"); if (!b) return;
  b.classList.toggle("on", !!authAlive());
}

async function login(pw) {
  const j = await post("login", { pw });
  AUTH.token = j.token; devSave(j.key);
  if (typeof j.readLock === "boolean") S.readLock = j.readLock;
  authTouch();
  return j;
}
/** 쓰기 직전에 부른다. 통과하면 true */
async function ensureAuth(why) {
  if (authAlive()) { authTouch(); return true; }
  const pw = await askPw(why);
  if (pw == null) return false;
  try { await login(pw); return true; }
  catch (e) {
    /* 무슨 일이든 "비밀번호가 맞지 않습니다" 로 뭉개지 않는다. 서버가 한 말을 그대로 옮긴다 */
    toast(String(e && e.message ? e.message : e), 4000);
    return false;
  }
}

/** 개인 일정 읽기와 사진 판독은 비밀번호를 한 번 넣은 기기에서만 된다(서버 9).
    기기 표가 있으면 묻지 않고, 표가 낡았으면 한 번 묻고 다시 보낸다. 그만두면 null */
async function postDevice(action, payload) {
  const ask = () => ensureAuth("이 기기에서 비밀번호를 한 번 넣으면 180일 동안 다시 묻지 않습니다.");
  if (srvNew() && !DEV.key && !await ask()) return null;
  try { return await post(action, payload); }
  catch (e) { if (e.kind !== "locked") throw e; DEV.key = ""; AUTH.until = 0; return await ask() ? post(action, payload) : null; }
}

/** 비밀번호 묻기. 고치는 창 위에서 부를 수 있으므로, 열려 있던 창은 감춰 두었다가 되살린다 */
function askPw(why) {
  return new Promise(resolve => {
    const under = !$("#modal").hidden ? { nodes: Array.from($("#modalBody").childNodes), close: _onClose, top: $("#modalBody").scrollTop } : null;
    const back = v => {
      if (under) {
        const b = $("#modalBody"); b.textContent = ""; under.nodes.forEach(n => b.appendChild(n)); b.scrollTop = under.top; _onClose = under.close;
      } else closeModal(true);
      resolve(v);
    };
    const html = sheetHead("비밀번호", why || "한 번 넣으면 10분 동안 적고 고칠 수 있습니다.") +
      '<form class="form" id="pwForm"><input type="text" name="username" value="주현 장부" autocomplete="username" hidden>' +
      '<input id="pwIn" type="password" autocomplete="current-password" aria-label="비밀번호">' +
      '<div class="btnrow" style="margin:0"><button class="btn" type="submit">확인</button><button class="btn ghost fit" type="button" id="pwNo">취소</button></div></form>';
    if (under) { const b = $("#modalBody"); under.nodes.forEach(n => n.remove()); b.innerHTML = html; _onClose = () => resolve(null); }
    else openModal(html, () => resolve(null));
    $("#pwForm").onsubmit = e => { e.preventDefault(); back($("#pwIn").value.trim() || null); };
    $("#pwNo").onclick = () => back(null);
    setTimeout(() => { const n = $("#pwIn"); if (n) n.focus(); }, 60);
  });
}

/* ---------- 창 ---------- */
let _onClose = null;
function openModal(html, onClose) {
  _onClose = onClose || null;
  const had = !$("#modal").hidden;
  $("#modalBody").innerHTML = html;
  $("#modalBody").scrollTop = 0;
  $("#modal").hidden = false;
  document.body.style.overflow = "hidden";
  /* 기기의 뒤로가기로 창이 닫히게 한 걸음 쌓아 둔다. 이미 열려 있으면 겹쳐 쌓지 않는다 */
  if (!had) { try { history.pushState({ tab: S.tab, m: 1 }, ""); } catch (e) { } }
}
/** 창이 열려 있으면 속만 갈아 끼운다 */
function swapModal(html, onClose) { openModal(html, onClose); }
function closeModal(silent, viaPop) {
  if ($("#modal").hidden) return;
  $("#modal").hidden = true;
  if (typeof tipHide === "function") tipHide();
  document.body.style.overflow = "";
  const f = _onClose; _onClose = null;
  if (f && !silent) f();
  /* 화면에서 닫았으면 쌓아 둔 한 걸음도 함께 물린다 */
  if (!viaPop) {
    try { if (history.state && history.state.m) { NAV.skip = true; history.back(); } } catch (e) { }
  }
}
