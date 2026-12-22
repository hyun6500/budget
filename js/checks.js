/* ===== js/checks.js ===== */
/* checks.js - 장부에서 손볼 것을 찾는다.
   여기는 찾기만 한다. 화면은 page-check.js 가 그리고, 고치는 일은 사람이 고른 뒤에만 한다.
   짐작은 짐작이라고 보이게 두고 저절로 채우지 않는다 */
FILEV.checks = CONFIG.APP_VERSION;

/* [맞습니다] 를 누른 줄. 이 기기에 남는다 */
const CKSKIP = (() => {
  let m = {};
  try { m = JSON.parse(localStorage.getItem("jh_ckskip") || "{}"); } catch (e) { }
  return { has: (id, k) => !!m[id + ":" + k], add: (id, k) => { m[id + ":" + k] = 1; try { localStorage.setItem("jh_ckskip", JSON.stringify(m)); } catch (e) { } CK.rev = -1; } };
})();
const CK = { rev: -1, list: [] };

/** 글 속에 그 이름이 있나. 한 글자 별명은 다른 낱말의 일부일 수 있어 홀로 서 있을 때만 친다 */
function saysName(t, a) {
  if (!a) return false;
  if (a.length > 1) return t.includes(a);
  return /[가-힣A-Za-z]/.test(a) && new RegExp("(^|[^가-힣])" + a + "(이|의|에게|한테|[^가-힣]|$)").test(t);
}
/** 글 속에서 누구에게 준 것인지 짐작한다. 이름과 별명은 시트 [사람] 탭에서 온다 */
function guessTo(r) {
  const t = [r.place, r.detail, r.memo, r.with].join(" ");
  if (/엄빠|엄마|아빠|부모님|어버이/.test(t)) return "부모님";
  if (/동생/.test(t)) return "동생";
  const p = (S.persons || []).find(x => REL_TREAT[x.rel] && [x.name].concat(x.alias || []).some(a => saysName(t, a)));
  if (p) return REL_TREAT[p.rel];
  if (/할머니|할아버지|외할/.test(t)) return "조부모";
  if (/조카|아기|돌잔치/.test(t)) return "조카/아이";
  if (/이모|고모|삼촌|사촌|숙모|외숙/.test(t)) return "친척";
  if (/팀장|과장|대리|회사|동료|리더/.test(t)) return "동료";
  if (r.with) { const x = REL_TREAT[relOf(r.with, r.date)]; if (x) return x; }
  return "";
}
/** 표 장수와 나눈 몫으로 누구와 봤는지 짐작한다 */
function guessWho(r) {
  const t = r.detail + " " + r.memo;
  if (/^동생/.test(r.share)) return "동생";
  if (/^가족/.test(r.share)) return "가족";
  if (/(^|[^0-9])1\s*(매|장|명|인)/.test(t)) return "혼자";
  return "";
}
const cellOf = (t, set, hot) => ({ t, set, hot: !!hot });

const CHECKS = [
  {
    id: "xfer", title: "이체로 적힌 밥값",
    why: "이체는 지출 합계에서 빠집니다. 계좌이체로 밥값을 냈다면 분류는 산 것의 분류이고, 계좌이체는 결제수단입니다.",
    rows: () => S.rows.filter(r => r.kind === "이체" && r.amt > 0 && r.situ && r.situ !== "집밥" && !/통장|저축|적금|계좌로|생활비/.test(r.place + " " + r.detail)),
    cells: r => {
      const s = suggestOther(r), out = s.map((x, i) => cellOf(x, { sub: x, pay: r.pay || "계좌이체" }, i === 0));
      return out.concat(["한식", "중식", "디저트", "카페"].filter(x => !s.includes(x)).slice(0, 4 - out.length).map(x => cellOf(x, { sub: x, pay: r.pay || "계좌이체" })));
    },
  },
  {
    id: "to", title: "누구에게 준 것인지 빈 선물과 용돈",
    why: "[누구에게 쓴 돈인지] 표에서 빠집니다.",
    rows: () => S.rows.filter(r => /^(용돈|선물|여행 선물|경조사)$/.test(r.sub) && !r.treat && r.amt > 0),
    cells: r => { const g = guessTo(r); return ["부모님", "동생", "연인", "지인", "동료", "친척", "조부모", "조카/아이"].map(x => cellOf(x, { treat: x }, x === g)); },
  },
  {
    id: "who", title: "누구와 봤는지 빈 영화와 공연",
    why: "빈칸은 혼자였는지 안 적은 것인지 알 수 없습니다.",
    rows: () => S.rows.filter(r => /^(영화|공연\/전시)$/.test(r.sub) && !r.with && r.amt > 0),
    cells: r => {
      const g = guessWho(r), p = partnerOn(r.date), list = ["혼자", "동생", "가족"];
      if (p) list.splice(1, 0, p);
      return list.map(x => cellOf(x, { with: x }, x === g));
    },
  },
  {
    id: "trip", title: "어느 여행인지 모르는 여행 지출",
    why: "여행으로 분류됐는데 [건 목록] 의 어느 여행과도 이어지지 않았습니다. 놀이공원 표나 여권처럼 여행이 아니면 [맞습니다] 로 넘기세요.",
    rows: () => S.rows.filter(r => (r.theme === "여행" || r.big === "여행") && !evKey(r) && isOut(r) && r.amt > 0),
    cells: r => allEvents().filter(e => e.known && Math.abs(dayDiff(r.use || r.date, e.from)) <= 60).slice(0, 4).map(e => cellOf(e.short + ", " + spanLabel(e.from, e.to), { event: e.name, eventId: e.id }, (r.use || r.date) >= e.from && (r.use || r.date) <= e.to)),
    more: { text: "여러 줄을 한 여행으로 묶기", run: () => openGrouper() },
  },
  {
    id: "name", title: "사람 이름이 아닌 동행",
    why: "메모로 적으신 말이 동행 칸에 들어 있습니다. 메모로 옮기면 사람 통계가 깨끗해집니다.",
    rows: () => S.rows.filter(r => r.with && !isApp(r.with) && splitNames(r.with).some(n => !isPerson(n)) && !pplIndex().dir.has(canonName(r.with))),
    cells: r => [cellOf("메모로 옮기기", { with: "", memo: (r.memo ? r.memo + " / " : "") + r.with }, true)],
    sub: r => "동행: " + r.with,
  },
  {
    id: "rel", title: "어떤 사이인지 모르는 이름", people: true,
    why: "최근 1년 반에 나온 이름입니다. 한 번 정해 두면 다음부터 묻지 않고, [사람] 탭에 남습니다.",
    rows: () => {
      const from = addDays(todayISO(), -540);
      return Array.from(pplIndex().seen.values()).filter(x => x.last >= from && isPerson(x.name) && !relOf(x.name, x.last)).map(x => ({ no: x.name, name: x.name, n: x.n, last: x.last, r: x.rows[x.rows.length - 1] }));
    },
  },
  {
    id: "love", title: "연애 이력에 없는 사람", people: true, hist: "love",
    why: "데이트로 적은 줄이 있는데 [연애 이력] 에 없어 그 시트의 집계에 잡히지 않습니다. 시작한 날을 적어 주시면 더합니다.",
    rows: () => histMissing("love"),
  },
  {
    id: "intro", title: "소개팅 이력에 없는 사람", people: true, hist: "intro",
    why: "소개팅으로 적은 줄이 있는데 [소개팅 이력] 에 없습니다.",
    rows: () => histMissing("intro"),
  },
  {
    id: "dup", title: "두 번 적은 듯한 줄",
    why: "같은 날 같은 곳에 같은 금액입니다. 정말 두 번 쓴 것이면 [맞습니다] 를 누르세요.",
    rows: () => {
      const from = addDays(todayISO(), -420), m = new Map(), out = [];
      for (const r of S.rows) {
        if (r.date < from || r.amt < 3000) continue;
        const k = r.date + "|" + r.amt + "|" + normPlace(r.place) + "|" + r.sub;
        const o = m.get(k);
        if (!o) { m.set(k, r); continue; }
        if (o.time && r.time && o.time !== r.time) continue;
        if (o.detail !== r.detail && o.detail && r.detail) continue;
        out.push(Object.assign({ twin: o.no }, r));
      }
      return out;
    },
    cells: () => [], del: true, sub: r => "no " + r.twin + " 과 같습니다",
  },
  {
    id: "flag", title: "검수 메모가 달린 줄", why: "시트의 검수 칸에 적어 둔 것입니다. 고치면 메모가 지워집니다.",
    rows: () => S.rows.filter(r => r.검수), cells: () => [cellOf("확인함", { check: "" }, false)], sub: r => r.검수,
  },
  {
    id: "hole", title: "꼭 있어야 할 칸이 빈 줄", why: "분류나 장소나 금액이 없으면 통계에서 빠집니다.",
    rows: () => S.rows.filter(r => !r.sub || !r.place || !r.amt), cells: () => [],
  },
];

/** 이체로 적힌 밥값이 실은 무엇이었을지 */
function suggestOther(r) {
  const o = placeIndex().get(normPlace(r.place)), out = [], t = r.place + " " + r.detail;
  /* 무엇을 먹었는지 적혀 있으면 그것이 먼저다. 장소의 지난 기록은 그다음 */
  if (/탕수육|짜장|짬뽕|중화|반점/.test(t)) out.push("중식");
  else if (/호떡|붕어빵|아이스크림|빙수|케이크/.test(t)) out.push("디저트");
  else if (/떡볶이|김밥|라면|순대/.test(t)) out.push("분식");
  else if (/커피|라떼|아메리카노/.test(t)) out.push("카페");
  if (o) o.rows.forEach(x => { if (x.kind === "지출" && !out.includes(x.sub)) out.push(x.sub); });
  return out.slice(0, 3);
}
function histMissing(kind) {
  const love = kind === "love", P = S.people || {}, out = [];
  if (!(P.intro || []).length) return out;
  pplIndex().seen.forEach(x => {
    const rs = x.rows.filter(r => love ? r.theme === "데이트" : r.theme === "소개팅");
    if (!rs.length || !isPerson(x.name)) return;
    if (love) {
      const ls = (P.love || []).filter(p => p.with === x.name || p.name === x.name);
      const left = rs.filter(r => !ls.some(p => p.start && r.date >= p.start && (!p.end || r.date <= p.end)));
      if (left.length < 3 || ls.length) return;
      out.push({ no: x.name, name: x.name, n: left.length, last: left[left.length - 1].date, first: left[0].date, mine: sumMine(left) });
    } else if (![].concat(P.intro || [], P.love || []).some(p => p.with === x.name || p.name === x.name))
      out.push({ no: x.name, name: x.name, n: rs.length, last: rs[rs.length - 1].date, first: rs[0].date, mine: sumMine(rs) });
  });
  return out;
}

/** 걸린 것이 있는 점검만. 자료가 바뀌기 전까지는 한 번만 센다 */
function runChecks() {
  if (CK.rev === S.rev) return CK.list;
  CK.list = CHECKS.map(c => {
    let rs = [];
    try { rs = c.rows().filter(r => !CKSKIP.has(c.id, r.no)); } catch (e) { rs = []; }
    return { c, rs: rs.slice().sort((a, b) => (b.date || b.last || "") < (a.date || a.last || "") ? -1 : 1) };
  }).filter(x => x.rs.length);
  CK.rev = S.rev;
  return CK.list;
}
const checkCount = () => runChecks().reduce((a, x) => a + x.rs.length, 0);
