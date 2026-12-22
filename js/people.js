/* ===== js/people.js ===== */
/* people.js - 이름이 어떤 사이인지 안다.
   가계부 줄에는 이름만 적는다. 사이는 사람마다 한 번만 정해 두는 것이라 줄마다 적을 까닭이 없다.
   보는 차례는 이렇다. [사람] 탭 > 연애 이력의 기간(시작 전은 소개팅) > 이 사람으로 적은 가장 가까운 줄 > 소개팅 이력 */
FILEV.people = CONFIG.APP_VERSION;

/* 고를 수 있는 사이. 앞의 것이 더 자주 쓰인다 */
const RELS = ["지인", "동료", "소개팅", "연인", "가족", "부모님", "동생", "친척", "조부모", "조카/아이", "모임"];
/* 그 사이에게 쓴 돈을 [대접] 칸의 어느 값으로 적나. 분류표 대접 목록에 있는 값만 쓴다 */
const REL_TREAT = { "연인": "연인", "부모님": "부모님", "동생": "동생", "친척": "친척", "조부모": "조부모",
  "조카/아이": "조카/아이", "지인": "지인", "동료": "동료", "모임": "지인" };
/* 사람 이름이 아니라 사이 자체인 말. 누구에게 썼는지만 남기면 되는 것들 */
const REL_WORDS = ["혼자", "부모님", "동생", "가족", "연인", "지인", "동료", "친척", "조부모", "조카/아이"];

/** 쉼표로 나눈 이름들. 괄호 속에서는 자르지 않는다. 모임(사람, 사람) 을 잘라 모임 이름과 사람이 깨진 채 나오고 있었다 */
function splitNames(s) {
  const t = String(s || ""), cut = /[,;\/&]/, out = [];
  let cur = "", dep = 0;
  for (const ch of t) {
    if (ch === "(") dep++; else if (ch === ")") dep = Math.max(0, dep - 1);
    if (!dep && cut.test(ch)) { out.push(cur); cur = ""; } else cur += ch;
  }
  return (dep ? t.split(cut) : out.concat(cur)).map(x => x.trim()).filter(Boolean);   /* 괄호가 안 닫혔으면 예전처럼 자른다 */
}
/** 모임(사람, 사람) 에서 모임만. 사이와 별명은 모임 이름으로 찾는다 */
const WITH_MEM = /^([^()]+)\(([^()]*)\)$/;
const bareName = n => { const t = String(n || "").trim(), m = t.match(WITH_MEM); return m ? m[1].trim() : t; };
/** 괄호에 적은 그 모임의 사람들 */
const membersOf = n => { const m = String(n || "").trim().match(WITH_MEM); return m ? splitNames(m[2]) : []; };
/** 이력에 온 이름으로 적힌 사람은 성을 떼고 부른다. 세 글자라고 다 떼면 모임 이름의 첫 글자가 잘린다 */
const callName = n => /^[가-힣]{3}$/.test(n) && (loveOf(n).length || inIntro(n)) ? n.slice(1) : n;

const PPL = { rev: -1, alias: null, dir: null, seen: null, apps: null };
function pplIndex() {
  if (PPL.rev === S.rev && PPL.alias) return PPL;
  PPL.alias = new Map(); PPL.dir = new Map();
  (S.persons || []).forEach(p => {
    PPL.dir.set(p.name, p); PPL.alias.set(p.name, p.name);
    (p.alias || []).forEach(a => PPL.alias.set(a, p.name));
  });
  /* 소개팅 앱의 이름. 동행 칸에 사람 대신 앱 이름을 적어 둔 줄이 있다. 이력 시트의 루트가 [앱] 인 주선자가 그것이다 */
  PPL.apps = new Set(((S.people || {}).intro || []).concat((S.people || {}).love || []).filter(x => x.route === "앱" && x.maker).map(x => x.maker));
  /* 이름마다 언제 몇 번, 어떤 자리에서 나왔나 */
  PPL.seen = new Map();
  for (const r of S.rows) {
    if (!r.with) continue;
    for (const raw of splitNames(r.with)) {
      const n = PPL.alias.get(raw) || PPL.alias.get(bareName(raw)) || bareName(raw);
      const o = PPL.seen.get(n) || { name: n, n: 0, last: "", first: r.date, rows: [] };
      o.n++; o.last = r.date; o.rows.push(r); PPL.seen.set(n, o);
    }
  }
  PPL.rev = S.rev;
  return PPL;
}
/** 별명을 본 이름으로. 짝은 시트 [사람] 탭의 [다른 이름] 에 있다 */
function canonName(n) { const t = String(n || "").trim(), A = pplIndex().alias, b = bareName(t); return A.get(t) || A.get(b) || b; }
/** 사람이 아니라 모임인가. 시트 [사람] 탭의 관계가 [모임] 이거나, 괄호에 사람들을 적어 둔 이름 */
const isGroup = (n, date) => relOf(n, date) === "모임" || membersOf(n).length > 0;

/** 이력 시트의 줄. 다시 만난 사람은 [연애 이력] 에 여러 줄이 있다 */
const loveOf = n => ((S.people || {}).love || []).filter(x => x.with === n || x.name === n);
const inIntro = n => ((S.people || {}).intro || []).some(x => x.with === n || x.name === n);

/** 그날 기준으로 어떤 사이인가. 모르면 빈 글 */
function relOf(name, date) {
  const n = canonName(name), P = pplIndex(), d = date || todayISO();
  if (!n) return "";
  if (REL_WORDS.includes(n)) return n;
  const dir = P.dir.get(n);
  if (dir && dir.rel) return dir.rel;
  const love = loveOf(n), from = love.map(x => x.start).filter(Boolean).sort()[0];
  if (love.some(x => x.start && d >= x.start && (!x.end || d <= x.end))) return "연인";
  /* 시작한 날을 알면 그 전은 소개팅이다. 가장 가까운 줄로 어림하면 시작 전날이 첫날의 데이트를 따라간다 */
  if (from && d < from && inIntro(n)) return "소개팅";
  const seen = P.seen.get(n);
  if (seen) {
    /* 이 날짜와 가장 가까운 줄이 무엇으로 적혀 있었나 */
    let best = null, gap = 1e9;
    for (const r of seen.rows) {
      const rel = r.theme === "소개팅" ? "소개팅" : (r.theme === "데이트" || r.treat === "연인") ? "연인"
        : r.treat || (/^지인/.test(r.share) ? "지인" : "");
      if (!rel) continue;
      const g = Math.abs(dayDiff(r.date, d));
      if (g < gap) { gap = g; best = rel; }
    }
    if (best) return best;
  }
  if (love.length) return "연인";
  if (inIntro(n)) return "소개팅";
  return "";
}

/** 요즘 만나는 사람. 데이트로 적은 줄이 60일 안에 있으면 그 이름.
    [연애 이력] 에 끝난 날이 적혀 있으면 그 뒤로는 내밀지 않는다 */
function partnerOn(date) {
  const d = date || todayISO();
  for (let i = S.rows.length - 1; i >= 0; i--) {
    const r = S.rows[i];
    if (r.date > d) continue;
    if (dayDiff(r.date, d) > 60) break;
    if (!r.with || !(r.theme === "데이트" || r.treat === "연인")) continue;
    const n = canonName(splitNames(r.with)[0]), love = loveOf(n);
    if (love.length && love.every(x => x.end && d > x.end)) continue;
    return n;
  }
  return "";
}

/* 동행 칸에 들어 있지만 사람이 아닌 말. 메모로 적을 것을 잘못 적은 것이다 */
const NOT_PERSON = /^(Event|소개|소개팅)$|[0-9]|원고|고료|인터뷰|\s수정$|남는 거|생일|집들이|확인할/;
const isApp = n => pplIndex().apps.has(n);
const isPerson = n => !!n && !NOT_PERSON.test(n) && !isApp(n);

/** 이름 칩. 그 자리에 자주 나오고 최근에 나온 사람이 앞에 온다.
    혼자는 늘 맨 앞이다. 빈칸은 혼자인지 안 적은 것인지 알 수 없어서 따로 고르게 했다 */
function whoChips(opt) {
  const o = opt || {}, d = o.date || todayISO(), P = pplIndex(), out = [], used = new Set();
  const add = n => { if (n && !used.has(n)) { used.add(n); out.push({ name: n, rel: relOf(n, d) }); } };
  const now = partnerOn(d);
  if (!o.to) add("혼자");
  add(now);
  const score = x => {
    const days = Math.max(0, dayDiff(x.last, d));
    if (days > 420) return 0;
    const same = o.big ? x.rows.filter(r => r.big === o.big).length : 0;
    return (1 + Math.min(6, x.rows.filter(r => dayDiff(r.date, d) <= 200).length) + same * 0.5) / (1 + days / 45);
  };
  const list = Array.from(P.seen.values()).filter(x => isPerson(x.name) && !REL_WORDS.includes(x.name))
    .map(x => ({ x, s: score(x), rel: relOf(x.name, d) }))
    /* 지난 연인은 내밀지 않는다. 소개팅 상대는 지금 만나는 사람이 있거나 90일이 지났으면 내밀지 않는다.
       이름을 직접 적으면 언제든 쓸 수 있다 */
    .filter(y => y.s > 0 && !(y.rel === "연인" && y.x.name !== now) && !(y.rel === "소개팅" && (now || dayDiff(y.x.last, d) > 90)))
    .sort((a, b) => b.s - a.s);
  if (o.to) ["부모님", "동생"].forEach(add);
  list.slice(0, o.to ? 3 : 4).forEach(y => add(y.x.name));
  (o.to ? ["지인", "동료", "친척", "조부모", "조카/아이"] : ["동생", "가족", "부모님"]).forEach(add);
  return out;
}

/** 자동 완성에 쓸 이름들. 최근에 나온 차례 */
function knownNames() {
  const P = pplIndex(), s = new Set();
  Array.from(P.seen.values()).filter(x => isPerson(x.name)).sort((a, b) => a.last < b.last ? 1 : -1).forEach(x => s.add(x.name));
  (S.persons || []).forEach(p => s.add(p.name));
  ((S.people || {}).love || []).concat((S.people || {}).intro || []).forEach(x => { if (x.with || x.name) s.add(x.with || x.name); });
  return Array.from(s);
}

/** 이력 시트의 한 사람. 누구의 소개로 언제 처음 만났는지 보여 줄 때 쓴다 */
function findPerson(name) {
  const n = canonName(name);
  if (!n) return null;
  const P = S.people || { intro: [], love: [] };
  const hit = (P.love || []).find(x => x.with === n || x.name === n);
  if (hit) return Object.assign({ kind: "연애" }, hit);
  const h2 = (P.intro || []).find(x => x.with === n || x.name === n);
  return h2 ? Object.assign({ kind: "소개팅" }, h2) : null;
}
/** 이력에 이미 있는 주선자, 직업, 지역 */
function knownOf(key, lists) {
  const P = S.people || { intro: [], love: [] }, s = new Set();
  (lists || ["intro", "love"]).forEach(k => (P[k] || []).forEach(x => { if (x[key]) s.add(x[key]); }));
  return Array.from(s).sort();
}
const knownMakers = () => knownOf("maker");
const knownJobs = () => knownOf("job");
const knownAreas = () => knownOf("area", ["intro"]);
const INTRO_ROUTES = ["앱", "지인 소개", "SNS", "모임", "직접", "기타"];
/* 이력 시트의 [구분] 칸에 들어가는 값. 서버의 PERSON_SRC 와 같아야 한다 */
const PERSON_SRC = "가계부 앱";

/* ---------- 이력에 사람 더하기 ----------
   소개팅 상대의 주선자와 루트는 가계부 줄이 아니라 이력 시트에 사람마다 한 번 적는다 */
function openNewPerson(name, date, sheet, done) {
  const love = sheet === "love", sn = love ? "연애 이력" : "소개팅 이력";
  const inp = (id, label, html, need) => '<label class="fld" id="npl_' + id + '"><span>' + label + (need ? "<em>꼭</em>" : "") + "</span>" + html + "</label>";
  const list = (id, arr) => '<datalist id="dl_' + id + '">' + arr.map(n => '<option value="' + esc(n) + '"></option>').join("") + "</datalist>";
  openModal(sheetHead(sn + "에 더하기", esc(josa(name, "은/는")) + " [" + sn + "] 에 아직 없습니다. 사람마다 한 번만 적어 두면 쓴 돈이 저절로 모입니다. 모르는 칸은 모름 이라고 적으세요.") +
    '<div class="form">' +
    inp("name", "이름", '<input id="np_name" value="' + esc(name) + '">', 1) +
    '<div class="grid2">' +
    inp("born", "년생", '<input id="np_born" inputmode="numeric" placeholder="1995">', 1) +
    inp("route", love ? "만남 루트" : "소개 루트", '<select id="np_route"><option value=""></option>' +
      INTRO_ROUTES.map(x => "<option>" + esc(x) + "</option>").join("") + "</select>", 1) + "</div>" +
    inp("maker", "주선자", '<input id="np_maker" list="dl_maker" autocomplete="off" placeholder="지인 이름이나 앱 이름">' + list("maker", knownMakers()), 1) +
    inp("job", "직업", '<input id="np_job" list="dl_job" autocomplete="off">' + list("job", knownJobs()), 1) +
    (love ? "" : inp("area", "지역", '<input id="np_area" list="dl_area" autocomplete="off" placeholder="몰라도 됩니다">' + list("area", knownAreas()))) +
    inp("date", love ? "연애 시작일" : "첫 만남", '<input id="np_date" type="date" value="' + esc(date || todayISO()) + '">') + "</div>" +
    '<div class="btnrow"><button class="btn" id="npSave">이력에 더하기</button><button class="btn ghost fit" id="npNo">닫기</button></div>');
  $("#npNo").onclick = () => { closeModal(true); if (done) done(false); };
  $("#npSave").onclick = async () => {
    const g = id => { const n = $("#np_" + id); return n ? n.value.trim() : ""; };
    $$(".fld", $("#modalBody")).forEach(x => x.classList.remove("need"));
    const bad = [["name", "이름"], ["born", "년생"], ["route", "루트"], ["maker", "주선자"], ["job", "직업"]].find(x => !g(x[0]));
    if (bad) { $("#npl_" + bad[0]).classList.add("need"); return toast(josa(bad[1], "을/를") + " 채워 주세요. 모르면 모름 이라고 적으세요"); }
    const v = { sheet: love ? "love" : "intro", name: g("name"), born: g("born"), route: g("route"), maker: g("maker"), job: g("job"), area: g("area"), date: g("date") };
    if (!await ensureAuth()) return;
    try {
      const send = force => post("person", Object.assign({ token: AUTH.token, force: !!force }, v));
      let j = await send(false);
      /* 같은 이름이 이미 있으면 덮지 않고 물어본다. 동명이인이 실제로 있고, 합치면 쓴 돈이 섞인다 */
      if (j.already) {
        const who = (j.same || []).map(x => [x.maker, x.first].filter(Boolean).join(" ")).join(" / ");
        if (!confirm(v.name + " 이름이 이력에 이미 있습니다.\n" + (who ? "먼저 적힌 것: " + who + "\n\n" : "\n") +
          "동명이인이면 [확인] 으로 새 줄을 더하고, 같은 사람이면 [취소] 를 누르세요.")) { closeModal(true); if (done) done(false); return; }
        j = await send(true);
      }
      (love ? S.people.love : S.people.intro).push(Object.assign({ with: v.name, first: v.date, n: 1, mine: 0, cnt: 0, start: love ? v.date : "" }, v, j.person || {}));
      cacheSave(); closeModal(true); toast(sn + "에 더했습니다");
      if (done) done(true);
    } catch (e) { toast("실패: " + e.message); }
  };
}
