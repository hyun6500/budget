/* ===== js/page-add.js ===== */
/* page-add.js - 적기. 폼은 form.js 가 그리고, 여기는 가져오기(메일, 사진, 글)와 저장과 차례로 넣기를 맡는다. */
FILEV.add = CONFIG.APP_VERSION;

const ADD = { H: null, get: "", shots: [], cands: [], queue: [], qTotal: 0, mailIds: [], cur: null, rid: "", ridSig: "", text: "", saved: null };

/* ---------- 두 번 넣기 막기 ----------
   저장 요청마다 표(rid)를 붙인다. 서버는 같은 표로 두 번 오면 쓰지 않고 앞의 결과를 돌려준다.
   그래서 응답이 늦거나 끊겨도 같은 표로 다시 보내는 것은 안전하다 */
function newRid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }

function renderAdd() {
  const box = $("#p-add"), keep = ADD.H ? ADD.H.F : blankForm();
  box.innerHTML =
    '<div id="qBar"></div><div id="savedBar"></div>' +
    '<div class="getbar">' + [["mail", "메일", "메일에서"], ["shot", "사진", "사진으로"], ["text", "글", "글 붙여넣기"]]
      .map(([k, ic, n]) => '<button type="button" data-get="' + k + '" class="' + (ADD.get === k ? "on" : "") + '">' + icon(ic) + n + "</button>").join("") + "</div>" +
    '<div id="getBox"></div><div id="cands"></div>' +
    '<div id="addForm">' + formHTML('<button class="btn" id="saveBtn">적기</button>') + "</div>" + guideHTML();
  ADD.H = mountForm($("#addForm"), keep);
  $$("[data-get]", box).forEach(b => b.onclick = () => { ADD.get = ADD.get === b.dataset.get ? "" : b.dataset.get; $$("[data-get]", box).forEach(x => x.classList.toggle("on", x.dataset.get === ADD.get)); paintGet(); });
  $("#saveBtn").onclick = submitAdd;
  paintGet(); paintCands(); paintQueue(); paintSaved();
  document.onpaste = e => { if (S.tab === "add" && e.clipboardData && e.clipboardData.files.length) { ADD.get = "shot"; addShots(e.clipboardData.files); } };
}

/** 다른 화면에서 값을 들고 적기로 온다 */
function openAdd(v) {
  ADD.H = null; DIRTY.add = 1;
  goTab("add");
  if (v) ADD.H.set(v instanceof Object && "touch" in v ? v : blankForm(v));
}

/* ---------- 가져오기 ---------- */
function paintGet() {
  const box = $("#getBox");
  if (!box) return;
  if (!ADD.get) { box.innerHTML = ""; return; }
  if (ADD.get === "mail") {
    const ps = S.mailPresets && S.mailPresets.length ? S.mailPresets : [{ key: "all", name: "모두", hint: "" }];
    box.innerHTML = '<div class="getbox"><div class="chips">' + ps.map(p => chipB("mp", p.key, esc(p.name))).join("") + '</div><p class="foot" style="margin:0">최근 90일의 영수증 메일을 읽어 후보를 만듭니다. 확인한 것만 장부에 들어갑니다.</p></div>';
    $$("[data-mp]", box).forEach(b => b.onclick = () => pullMail(b.dataset.mp, b));
  } else if (ADD.get === "shot") {
    box.innerHTML = '<div class="getbox"><div class="drop" id="drop">카드 알림이나 영수증 화면을 고르세요<div class="thumbs" id="thumbs"></div></div>' +
      '<input type="file" id="pick" accept="image/*" multiple hidden><div class="btnrow"><button class="btn" id="readBtn">읽어 오기</button></div></div>';
    const drop = $("#drop"), pick = $("#pick");
    drop.onclick = () => pick.click();
    pick.onchange = e => addShots(e.target.files);
    ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("hot"); }));
    ["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove("hot"); }));
    drop.addEventListener("drop", e => addShots(e.dataTransfer.files));
    $("#readBtn").onclick = () => doRead(""); paintShots();
  } else {
    box.innerHTML = '<div class="getbox"><textarea id="pasteBox" aria-label="붙여 넣은 글" placeholder="신한카드(1234) 12,000원 일시불 08/12 14:20 스타벅스 상암DMC"></textarea>' +
      '<div class="btnrow" style="margin-top:12px"><button class="btn" id="readBtn">읽어 오기</button></div></div>';
    $("#pasteBox").value = ADD.text; $("#pasteBox").oninput = e => { ADD.text = e.target.value; };
    $("#readBtn").onclick = () => doRead(ADD.text.trim());
  }
}
async function pullMail(preset, b) {
  if (!await ensureAuth()) return;
  const label = b.textContent;
  b.disabled = true; b.textContent = "읽는 중";
  try {
    const j = await post("mail", { token: AUTH.token, days: 90, preset: preset || "all" });
    ADD.mailIds = j.ids || [];
    const items = (j.items || []).filter(x => x.amt);
    if (!items.length) toast(j.n ? "메일 " + j.n + "통을 읽었지만 결제 건을 찾지 못했습니다" : "새 영수증 메일이 없습니다");
    else { ADD.cands = items; paintCands(); toast("메일 " + j.n + "통에서 " + items.length + "건을 찾았습니다"); }
  } catch (e) { toast("실패: " + e.message, 4000); }
  b.disabled = false; b.textContent = label;
}
/** 다 넣은 뒤 그 메일에 이름표를 붙여 다시 안 걸리게 한다 */
async function markMailDone() {
  if (!ADD.mailIds.length) return;
  try { await post("mailDone", { token: AUTH.token, ids: ADD.mailIds }); ADD.mailIds = []; } catch (e) { }
}
async function addShots(files) {
  for (const f of Array.from(files || [])) {
    if (!f.type.startsWith("image/")) continue;
    if (ADD.shots.length >= 4) { toast("한 번에 넉 장까지 읽습니다"); break; }
    ADD.shots.push(await shrink(f, 1300));
  }
  if (!$("#thumbs")) paintGet(); else paintShots();
}
function paintShots() {
  const box = $("#thumbs");
  if (!box) return;
  box.innerHTML = ADD.shots.map((b, i) => '<div class="th"><img alt="올린 그림 ' + (i + 1) + '" src="data:image/jpeg;base64,' + b + '"><button type="button" class="x" data-s="' + i + '">지움</button></div>').join("");
  $$("[data-s]", box).forEach(b => b.onclick = e => { e.stopPropagation(); ADD.shots.splice(+b.dataset.s, 1); paintShots(); });
}
function shrink(file, max) {
  return new Promise(res => {
    const img = new Image(), fr = new FileReader();
    fr.onload = () => {
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", .82).split(",")[1]);
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function doRead(text) {
  if (!text && !ADD.shots.length) return toast(ADD.get === "shot" ? "사진을 먼저 고르세요" : "글을 먼저 붙여 넣으세요");
  const b = $("#readBtn"); b.disabled = true; b.textContent = "읽는 중";
  try {
    const j = await postDevice("parse", { text, shots: ADD.get === "shot" ? ADD.shots : [], today: todayISO() });
    if (j) {
      ADD.cands = j.items || []; paintCands();
      if (!ADD.cands.length) toast("결제 건을 찾지 못했습니다. 아래에 직접 적어 주세요");
    }
  } catch (e) { toast("읽지 못했습니다: " + e.message, 4000); }
  b.disabled = false; b.textContent = "읽어 오기";
}

/* ---------- 찾은 것 ---------- */
/** 이미 같은 것이 있나. 날짜와 금액이 같으면 의심한다 */
function dupOf(v) { return S.rows.filter(r => r.date === v.date && Math.abs(r.amt - v.amt) < 1); }

function paintCands() {
  const box = $("#cands");
  if (!box) return;
  if (!ADD.cands.length) { box.innerHTML = ""; return; }
  /* 같은 날이면 이른 시각이 먼저 오게. 시트에서도 그 차례로 쌓인다 */
  ADD.cands.sort((x, y) => { const a = (x.date || "") + " " + (x.time || "99:99"), b = (y.date || "") + " " + (y.time || "99:99"); return a < b ? -1 : a > b ? 1 : 0; });
  const left = ADD.cands.filter(c => !c.done).length;
  box.innerHTML = cardHTML("찾은 것 " + ADD.cands.length + "건", left < ADD.cands.length ? "넣은 것 " + (ADD.cands.length - left) + "건, 남은 것 " + left + "건" : "", (left > 1 ? '<button class="btn" id="qAll">남은 ' + left + "건 차례로 넣기</button>" : "") +
    ADD.cands.map((c, i) => {
      const dup = c.done ? [] : dupOf(c);
      return '<div class="cand' + (c.done ? " off" : "") + '"><div class="t"><b>' + esc(c.place || "장소 모름") + "</b>" + (c.done ? '<span class="cflag done">' + (c.had ? "이미 있음" : "넣었음") + "</span>" : dup.length ? '<span class="cflag dup">이미 있는 듯</span>' : "") + '<span class="amt num">' + won(c.amt) + "원</span></div>" +
        '<div class="m">' + [c.date, c.time, c.pay, c.sub, c.detail, c.src].filter(Boolean).map(esc).join(", ") + (dup.length ? "<br>같은 날 같은 금액: " + esc(dup.slice(0, 2).map(r => r.place || r.sub).join(", ")) : "") +
        (c.why ? "<br>" + esc(c.why) + (c.subWas ? " (판독은 " + esc(c.subWas) + " 라고 했습니다)" : "") : "") + "</div>" +
        '<div class="act">' + (c.done ? "" : '<button class="btn sm" data-i="' + i + '">이 내용으로 채우기</button>') + '<button class="btn sm ghost" data-x="' + i + '">빼기</button></div></div>';
    }).join("") + '<button class="lnk" id="candClear">목록 비우기</button>', "tight");
  const qa = $("#qAll", box);
  if (qa) qa.onclick = () => { ADD.queue = ADD.cands.filter(c => !c.done); ADD.qTotal = ADD.queue.length; nextInQueue(); };
  $$("[data-i]", box).forEach(b => b.onclick = () => { ADD.queue = []; ADD.qTotal = 0; paintQueue(); fillFromCand(ADD.cands[+b.dataset.i]); });
  $$("[data-x]", box).forEach(b => b.onclick = () => { const c = ADD.cands.splice(+b.dataset.x, 1)[0]; ADD.queue = ADD.queue.filter(q => q !== c); if (!ADD.queue.length) ADD.qTotal = 0; paintCands(); paintQueue(); });
  $("#candClear", box).onclick = () => { clearAddSession(); toast("목록을 비웠습니다"); };
}
/** 후보 하나를 폼에 올린다. 판독이 준 분류는 짐작일 뿐이라 지난 기록이 있으면 그쪽이 먼저다 */
function fillFromCand(c) {
  ADD.cur = c; ADD.rid = "";
  const ok = s => s && subInfo(s), F = blankForm({ date: c.date || todayISO(), time: c.time || "", amt: c.amt || 0, place: c.place || "", detail: c.detail || "", disc: c.disc || 0, discBy: c.discBy || "", candSub: ok(c.sub) ? c.sub : "" });
  F.sg = suggestFor(F.place, F.amt);
  if (F.sg && F.sg.sub && F.sg.sub.share >= 0.4 && ok(F.sg.sub.v)) F.sub = F.sg.sub.v; else if (ok(c.sub)) F.sub = c.sub;
  if (F.sub) F.kind = subInfo(F.sub).kind;
  const pays = (S.meta || {}).pays || [];
  F.pay = pays.includes(c.pay) ? c.pay : F.sg && F.sg.pay && F.sg.pay.share >= 0.5 ? F.sg.pay.v : "";
  ADD.H.set(F);
  $("#addForm").scrollIntoView({ block: "start", behavior: "smooth" });
}
function paintQueue() {
  const box = $("#qBar");
  if (!box) return;
  if (!ADD.qTotal) { box.innerHTML = ""; return; }
  box.innerHTML = '<div class="qbar"><b>' + (ADD.qTotal - ADD.queue.length) + " / " + ADD.qTotal + '</b><span>차례로 넣는 중입니다. 적으면 다음 것이 올라옵니다</span><button class="lnk" id="qSkip">건너뛰기</button><button class="lnk" id="qStop">그만</button></div>';
  $("#qStop").onclick = () => { ADD.queue = []; ADD.qTotal = 0; paintQueue(); };
  $("#qSkip").onclick = () => { if (!nextInQueue()) { ADD.H.set(blankForm()); } };
}
function nextInQueue() {
  if (!ADD.queue.length) { ADD.qTotal = 0; paintQueue(); return false; }
  fillFromCand(ADD.queue.shift()); paintQueue();
  return true;
}
function clearAddSession() {
  Object.assign(ADD, { cands: [], queue: [], qTotal: 0, shots: [], mailIds: [], cur: null, rid: "", text: "", get: "" });
  paintCands(); paintQueue(); paintGet(); $$("[data-get]").forEach(x => x.classList.remove("on"));
}

/* ---------- 저장 ---------- */
/** 서버가 만들어 준 새 여행과 새 사람을 앱에도 앉힌다 */
function takeExtras(j) {
  if (j.event) S.events = S.events.filter(e => e.id !== j.event.id).concat(j.event);
  if (j.persons) S.persons = j.persons;
  if (j.event || j.persons) cacheSave();
}
/** 같은 것이 있을 때 무엇을 할지 묻는다 */
function askDup(v, hits) {
  return new Promise(resolve => {
    openModal(sheetHead("이미 있는 것 같습니다", esc(v.date) + "에 " + won(v.amt) + "원짜리 기록이 " + hits.length + "건 있습니다.") +
      '<div class="rows">' + hits.map(r => '<div class="row hasic">' + iconChip(r.big) + '<div class="nm">' + esc(r.place || r.sub) + '</div><div class="amt">' + won(r.amt) + '</div><div class="meta"><span>' + esc(r.sub) + "</span>" + (r.time ? "<span>" + esc(r.time) + "</span>" : "") + (r.detail ? "<span>" + esc(r.detail) + "</span>" : "") + "</div></div>").join("") + "</div>" +
      '<div class="form" style="margin-top:18px"><button class="btn" id="duAdd">다른 결제입니다. 새로 적기</button>' + (hits.length === 1 ? '<button class="btn ghost" id="duOver">위의 줄에 지금 내용 더하기</button>' : "") + '<button class="btn ghost" id="duSkip">적지 않기</button></div>' +
      (hits.length === 1 ? '<p class="foot">지금 내용을 더해도 이미 적힌 메모, 동행, 분류는 지워지지 않습니다.</p>' : ""), () => resolve({ act: "back" }));
    const done = x => { closeModal(true); resolve(x); }, o = $("#duOver");
    if (o) o.onclick = () => done({ act: "over", no: hits[0].no });
    $("#duAdd").onclick = () => done({ act: "add" });
    $("#duSkip").onclick = () => done({ act: "skip" });
  });
}
/** 이미 있는 줄에 지금 적은 것을 얹는다. 비워 둔 칸과 앱이 짐작한 칸은 원래 값을 지킨다.
    통째로 바꾸면 그 줄에만 있던 메모와 동행이 사라진다 */
function overRow(r, v, t) {
  const o = rowPayload(r), put = k => { const n = v[k]; if (n !== undefined && n !== "" && n !== 0) o[k] = n; };
  ["time", "place", "detail", "memo", "disc", "discBy", "use", "once"].forEach(put);
  if (t.sub || !o.sub) ["sub", "big", "kind"].forEach(put);
  [["pay", t.pay], ["situ", t.situ], ["share", t.how], ["with", t.people], ["treat", t.people || t.how], ["theme", t.people || t.trip || t.theme]].forEach(([k, hand]) => { if (hand || !o[k]) put(k); });
  if (t.trip || !(o.event || o.eventId)) { o.event = v.event; o.eventId = v.eventId; if (v.newEvent) o.newEvent = v.newEvent; }
  if (v.newWho) o.newWho = v.newWho;
  return o;
}
async function submitAdd() {
  const v = ADD.H.take();
  if (!v || !await ensureAuth()) return;
  /* 같은 내용일 때만 같은 표를 쓴다. 내용이 바뀌었으면 다른 기록이므로 새 표 */
  const sig = JSON.stringify(v);
  if (!ADD.rid || ADD.ridSig !== sig) { ADD.rid = newRid(); ADD.ridSig = sig; }
  const hits = dupOf(v), mode = hits.length ? await askDup(v, hits) : { act: "add" };
  if (mode.act === "back") return;          /* 물음만 닫은 것이다. 적던 것은 그대로 둔다 */
  if (mode.act === "skip") {
    /* 이미 장부에 있다고 하신 것이므로 남은 것으로 세지 않는다 */
    if (ADD.cur) { ADD.cur.done = true; ADD.cur.had = true; ADD.cur = null; paintCands(); }
    if (nextInQueue()) return toast("적지 않았습니다. 다음 건입니다");
    if (ADD.cands.length && ADD.cands.every(c => c.done)) { markMailDone(); clearAddSession(); }
    ADD.H.set(blankForm({ date: v.date })); window.scrollTo({ top: 0 });
    return toast("적지 않았습니다");
  }
  const b = $("#saveBtn");
  b.disabled = true; b.textContent = "적는 중";
  try {
    /* 표가 붙어 있어 스쳐 가는 실패는 다시 보내도 두 번 들어가지 않는다 */
    const over = mode.act === "over", j = over ? await post("update", { token: AUTH.token, no: mode.no, row: overRow(hits[0], v, ADD.H.F.touch) }, { tries: 3 })
      : await post("add", { token: AUTH.token, row: v, rid: ADD.rid }, { tries: 3 });
    ADD.rid = "";
    takeExtras(j);
    if (j.head && j.values) { if (over) patchUpdate(j.head, j.values, mode.no); else patchAdd(j.head, j.values); } else await loadAll();
    S.ym = ymOf(v.date) <= ymOf(todayISO()) ? ymOf(v.date) : S.ym;
    /* 폼에 올려 두었던 후보에 표시를 남긴다. 날짜나 금액을 고쳤어도 그 후보다 */
    const hit = ADD.cur && ADD.cands.includes(ADD.cur) ? ADD.cur : ADD.cands.find(c => !c.done && c.date === v.date && Math.abs((c.amt || 0) - v.amt) < 1);
    if (hit) hit.done = true;
    ADD.cur = null; ADD.saved = { no: over ? mode.no : j.no, v, over };
    Object.keys(DIRTY).forEach(k => { if (k !== "add") DIRTY[k] = 1; });
    const more = nextInQueue(), left = ADD.cands.filter(c => !c.done).length;
    if (more) { paintCands(); paintSaved(); }
    else if (left) { ADD.H.set(blankForm({ date: v.date })); paintCands(); paintSaved(); window.scrollTo({ top: 0 }); }
    else {
      markMailDone(); clearAddSession();
      ADD.H = null; DIRTY.add = 1;
      /* 적은 줄을 원장에서 바로 보여 준다. 아직 오지 않은 달이면 화면에 없으니 여기 머문다 */
      if (ymOf(v.date) <= ymOf(todayISO())) jumpToRow(ADD.saved.no); else renderAdd();
    }
    toast(over ? "고쳤습니다" : more ? "적었습니다. 다음 건입니다" : left ? "적었습니다. " + left + "건 남았습니다" : "적었습니다");
  } catch (e) {
    /* 쓰기가 끝까지 대답을 못 받았으면 들어갔는지 모른다. 표는 그대로 두므로 다시 눌러도 두 번 들어가지 않는다 */
    const unsure = e && /timeout|net|html|cut|empty|parse/.test(e.kind || "");
    toast(unsure ? "들어갔는지 확인하지 못했습니다. 다시 눌러도 두 번 들어가지 않습니다" : "실패: " + e.message, 5000);
  }
  const b2 = $("#saveBtn");
  if (b2) { b2.disabled = false; b2.textContent = "적기"; }
}
/** 방금 넣은 것. 토스트는 금방 사라져 저장이 됐는지 놓치기 쉽다 */
function paintSaved() {
  const box = $("#savedBar"), s = ADD.saved;
  if (!box) return;
  if (!s) { box.innerHTML = ""; return; }
  box.innerHTML = '<div class="savedbar"><b>' + (s.over ? "고쳤음" : "적었음") + "</b> " + esc(s.v.date.slice(5).replace("-", "/")) + " " + esc(s.v.place) + " " + won(s.v.amt) + '원<div class="aact"><button class="lnk" id="svFix">고치기</button>' + (s.over ? "" : '<button class="lnk" id="svUndo">지우기</button>') + "</div></div>";
  $("#svFix").onclick = () => { const r = rowByNo(s.no); if (r) openEdit(r); };
  const u = $("#svUndo"); if (u) u.onclick = () => { const r = rowByNo(s.no); if (r) openDelete(r); };
}
const rowByNo = no => S.rows.find(x => x.no === +no) || S.future.find(x => x.no === +no);

/* ---------- 지난 줄로 새로 적기 ----------
   수도세처럼 격월로 같은 내용을 적는 것이 많다. 날짜만 바꿔 다시 적게 한다 */
function copyToAdd(r, date) {
  openAdd(fillFrom(r, { date: date || nextDateFor(r) }));
  toast("지난 줄을 베꼈습니다. 날짜와 금액을 확인하세요");
}
/** 같은 곳에서 되풀이해 적은 간격을 보고 다음 날짜를 짚는다 */
function nextDateFor(r) {
  const key = (r.sub || "") + "|" + (r.place || "").trim(), ds = S.rows.filter(x => (x.sub || "") + "|" + (x.place || "").trim() === key).map(x => x.date).sort();
  if (ds.length < 2) return todayISO();
  const gaps = ds.slice(1).map((d, i) => dayDiff(ds[i], d)).sort((a, b) => a - b), med = gaps[Math.floor(gaps.length / 2)];
  if (!med || med < 20 || med > 400) return todayISO();     /* 되풀이로 보기 어려우면 오늘 */
  const next = addDays(ds[ds.length - 1], med);
  return next > addDays(todayISO(), 21) ? todayISO() : next;
}

/* ---------- 고치기 ---------- */
function openEdit(r) {
  openModal(sheetHead("고치기", esc(r.date) + " " + esc(r.place || r.sub) + ", no " + r.no + (r.검수 ? '<br><b class="neg">' + esc(r.검수) + "</b>" : "")) +
    '<div id="edForm">' + formHTML('<div class="btnrow" style="margin:0"><button class="btn" id="edSave">고치기</button><button class="btn ghost fit" id="edMore">다른 일</button></div>') + "</div>");
  const H = mountForm($("#edForm"), formFromRow(r));
  $("#edSave").onclick = async () => {
    const v = H.take();
    if (!v) return;
    if (H.F.touch.trip && r.eventId && !srvNew()) return toast("번호가 붙은 줄의 여행은 서버를 새 판으로 배포한 뒤에 바꿀 수 있습니다", 4500);
    if (!await ensureAuth()) return;
    const b = $("#edSave"); b.disabled = true; b.textContent = "고치는 중";
    try {
      const j = await post("update", { token: AUTH.token, no: r.no, row: v });
      takeExtras(j);
      if (j.head && j.values) patchUpdate(j.head, j.values, r.no); else await loadAll();
      closeModal(true); toast("고쳤습니다"); paintTabs(); renderAll();
    } catch (e) { b.disabled = false; b.textContent = "고치기"; toast("실패: " + e.message, 4000); }
  };
  $("#edMore").onclick = () => openRowMenu(r.no);
}
