/* ===== js/places.js ===== */
/* places.js - 여행지의 이름을 안다. 적은 말에서 도와 시, 나라와 도시를 알아내고 그것으로 여행 제목을 짓는다.

   제목의 차례는 늘 같다.   [국내 또는 해외] 지역 기간 (w.동행)
     [국내] 강원도 홍천, 평창 3박4일 (w.가족)

   지역은 도와 시까지만 적는다. 곰배령이나 제부도처럼 이름난 곳은 시로 바꾸고 원래 말은 괄호에 남긴다.
   괄호 속은 제목에 나오지 않고 여행을 열었을 때만 보인다: 경기도 화성(제부도) */
FILEV.places = CONFIG.APP_VERSION;

/* ---------- 지역 사전 ---------- */
const DO_CITIES = {
  "강원도": "춘천 원주 강릉 동해 태백 속초 삼척 홍천 횡성 영월 평창 정선 철원 화천 양구 인제 고성 양양",
  "경기도": "수원 성남 의정부 안양 부천 광명 평택 동두천 안산 고양 과천 구리 남양주 오산 시흥 군포 의왕 하남 용인 파주 이천 안성 김포 화성 광주 양주 포천 여주 연천 가평 양평",
  "충청북도": "청주 충주 제천 보은 옥천 영동 증평 진천 괴산 음성 단양",
  "충청남도": "천안 공주 보령 아산 서산 논산 계룡 당진 금산 부여 서천 청양 홍성 예산 태안",
  "전라북도": "전주 군산 익산 정읍 남원 김제 완주 진안 무주 장수 임실 순창 고창 부안",
  "전라남도": "목포 여수 순천 나주 광양 담양 곡성 구례 고흥 보성 화순 장흥 강진 해남 영암 무안 함평 영광 장성 완도 진도 신안",
  "경상북도": "포항 경주 김천 안동 구미 영주 영천 상주 문경 경산 의성 청송 영양 영덕 청도 고령 성주 칠곡 예천 봉화 울진 울릉도",
  "경상남도": "창원 진주 통영 사천 김해 밀양 거제 양산 의령 함안 창녕 고성 남해 하동 산청 함양 거창 합천",
  "제주도": "서귀포",
  "서울": "", "부산": "기장", "대구": "군위", "인천": "강화 옹진", "광주": "", "대전": "", "울산": "울주", "세종": "",
};
/* 도를 부르는 다른 말 */
const DO_ALIAS = {
  "강원": "강원도", "강원특별자치도": "강원도", "경기": "경기도", "충북": "충청북도", "충남": "충청남도", "전북": "전라북도", "전북특별자치도": "전라북도", "전남": "전라남도",
  "경북": "경상북도", "경남": "경상남도", "제주": "제주도", "제주시": "제주도", "제주특별자치도": "제주도", "세종시": "세종", "울릉": "경상북도 울릉도", "전국일주": "전국", "국내": "",
};
/* 시 이름보다 먼저 떠오르는 곳들. 왼쪽을 적으면 오른쪽으로 바꾸고 왼쪽 말은 괄호에 남긴다 */
const SPOTS = {
  "강원도 인제": "곰배령 원대리 내린천", "강원도 속초": "설악산 대포항 아바이마을", "강원도 강릉": "정동진 주문진 경포대 안목", "강원도 평창": "오대산 대관령 봉평 월정사 휘닉스평창 용평", "강원도 정선": "민둥산 하이원 강원랜드",
  "강원도 춘천": "남이섬 소양강 강촌", "강원도 홍천": "비발디파크 선마을", "강원도 원주": "치악산 뮤지엄산", "경기도 안산": "대부도", "경기도 화성": "제부도", "경기도 광주": "화담숲 남한산성 곤지암",
  "경기도 양평": "두물머리 용문산", "경기도 포천": "지장산 산정호수", "경기도 여주": "루덴시아 신륵사", "경기도 가평": "화악산 자라섬 아침고요수목원", "경기도 파주": "임진각 헤이리", "인천 옹진": "영흥도 백령도 덕적도", "인천 강화": "석모도 강화도 마니산", "인천": "영종도 월미도 송도",
  "충청남도 태안": "안면도 만리포", "충청남도 보령": "대천", "전라남도 여수": "향일암", "경상남도 남해": "보리암 다랭이마을 독일마을", "경상남도 창원": "진해 마산", "경상남도 거제": "외도 매미성", "경상남도 산청": "지리산", "경상남도 하동": "화개장터 쌍계사",
  "부산": "해운대 광안리", "제주도": "한라산 우도 성산 애월 중문",
};
const ABROAD = {
  "일본": "도쿄 오사카 교토 나라 고베 후쿠오카 유후인 벳부 삿포로 오타루 하코다테 나고야 나가노 마쓰모토 가루이자와 오키나와 가고시마 구마모토 나가사키 히로시마 가마쿠라 하코네 요코하마 시즈오카 다카마쓰 마쓰야마 미야자키 대마도 닛코 가나자와 다카야마 센다이",
  "베트남": "다낭 호이안 하노이 호치민 호찌민 나트랑 냐짱 달랏 푸꾸옥 사파 하롱베이 후에 무이네", "태국": "방콕 치앙마이 푸켓 파타야 끄라비 코사무이 빠이", "대만": "타이베이 타이페이 가오슝 타이중 타이난 지우펀 화롄",
  "중국": "베이징 북경 상하이 상해 칭다오 시안 광저우 선전 항저우 장가계 하얼빈 청두 연길 백두산", "필리핀": "세부 보라카이 보홀 마닐라 팔라완 클락", "인도네시아": "발리 자카르타 롬복 족자카르타",
  "말레이시아": "코타키나발루 쿠알라룸푸르 랑카위 페낭", "라오스": "비엔티안 루앙프라방 방비엥", "캄보디아": "시엠립 프놈펜 앙코르와트", "몽골": "울란바토르 테를지", "인도": "델리 뭄바이 자이푸르 바라나시", "네팔": "카트만두 포카라",
  "미국": "뉴욕 로스앤젤레스 LA 샌프란시스코 라스베이거스 시애틀 보스턴 시카고 워싱턴 하와이 호놀룰루 올랜도 마이애미 포틀랜드 괌 사이판", "캐나다": "밴쿠버 토론토 몬트리올 밴프 퀘벡", "멕시코": "칸쿤 멕시코시티",
  "영국": "런던 에든버러 맨체스터 옥스퍼드", "프랑스": "파리 니스 리옹 마르세유 스트라스부르", "독일": "베를린 뮌헨 프랑크푸르트 함부르크 드레스덴", "스위스": "취리히 인터라켄 루체른 제네바 체르마트 바젤",
  "이탈리아": "로마 피렌체 베네치아 베니스 밀라노 나폴리 소렌토 아말피 카프리 피사 포지타노 살레르노 시에나 시칠리아", "스페인": "바르셀로나 마드리드 세비야 그라나다 발렌시아 말라가 톨레도", "포르투갈": "리스본 포르투", "오스트리아": "비엔나 잘츠부르크 할슈타트 인스브루크",
  "체코": "프라하 체스키크룸로프", "헝가리": "부다페스트", "크로아티아": "두브로브니크 자그레브 스플리트", "네덜란드": "암스테르담 로테르담", "벨기에": "브뤼셀 브뤼헤", "그리스": "아테네 산토리니", "튀르키예": "이스탄불 카파도키아 안탈리아", "핀란드": "헬싱키 로바니에미",
  "덴마크": "코펜하겐", "스웨덴": "스톡홀름", "노르웨이": "오슬로 베르겐", "아이슬란드": "레이캬비크", "폴란드": "바르샤바 크라쿠프", "이집트": "카이로 룩소르", "모로코": "마라케시 카사블랑카", "아랍에미리트": "두바이 아부다비",
  "호주": "시드니 멜버른 브리즈번 골드코스트 케언스 퍼스", "뉴질랜드": "오클랜드 퀸스타운 크라이스트처치 로토루아 웰링턴", "홍콩": "", "마카오": "", "싱가포르": "", "미얀마": "", "스리랑카": "", "몰디브": "", "부탄": "", "우즈베키스탄": "", "카자흐스탄": "", "조지아": "", "러시아": "블라디보스토크 모스크바",
  "아일랜드": "더블린", "쿠바": "아바나", "페루": "쿠스코 마추픽추 리마", "브라질": "", "아르헨티나": "", "칠레": "", "볼리비아": "우유니", "케냐": "", "탄자니아": "", "남아프리카공화국": "케이프타운", "피지": "", "팔라우": "", "요르단": "", "이스라엘": "", "카타르": "", "뉴칼레도니아": "", "루마니아": "", "슬로베니아": "", "슬로바키아": "", "에스토니아": "", "룩셈부르크": "",
};
const ABROAD_ALIAS = { "터키": "튀르키예", "타이완": "대만", "이태리": "이탈리아", "오스트레일리아": "호주", "체코공화국": "체코", "싱가폴": "싱가포르", "해외": "" };

const PLC = (() => {
  const city = new Map(), spot = new Map(), top = new Map(), put = (m, k, v) => m.set(k, (m.get(k) || []).concat(v));
  const each = (o, f) => Object.keys(o).forEach(k => o[k].split(" ").filter(Boolean).forEach(x => f(x, k)));
  Object.keys(DO_CITIES).forEach(k => top.set(k, { top: k, city: "", out: false })); top.set("전국", { top: "전국", city: "", out: false });
  Object.keys(ABROAD).forEach(k => top.set(k, { top: k, city: "", out: true }));
  each(DO_CITIES, (x, k) => put(city, x, { top: k, city: x, out: false })); each(ABROAD, (x, k) => put(city, x, { top: k, city: x, out: true }));
  each(SPOTS, (x, k) => { const [t, c] = k.split(" "); spot.set(x, { top: t, city: c || "", out: false, note: x }); });
  return { city, spot, top };
})();

/* ---------- 적은 말 읽기 ---------- */
/** 괄호 속의 쉼표에서는 자르지 않는다 */
function areaWords(s) {
  const out = []; let cur = "", dep = 0;
  for (const ch of String(s || "").replace(/\s+\(/g, "(")) {
    if (ch === "(") dep++; else if (ch === ")") dep = Math.max(0, dep - 1);
    if (!dep && /[\s,;\/&]/.test(ch)) { if (cur) out.push(cur); cur = ""; } else cur += ch;
  }
  return cur ? out.concat(cur) : out;
}
/** 낱말 하나가 가리킬 수 있는 곳. 고성은 강원도에도 경상남도에도 있어 여럿일 수 있다 */
function placeCands(w) {
  const a = DO_ALIAS[w] !== undefined ? DO_ALIAS[w] : ABROAD_ALIAS[w] !== undefined ? ABROAD_ALIAS[w] : null;
  if (a === "") return [];
  if (a && a.includes(" ")) { const [t, c] = a.split(" "); return [{ top: t, city: c, out: false }]; }
  if (a) return [PLC.top.get(a)];
  const t = PLC.top.get(w), c = PLC.city.get(w) || [];
  if (t || c.length) return (t ? [t] : []).concat(c);
  if (PLC.spot.has(w)) return [PLC.spot.get(w)];
  /* 홍천군, 강릉시, 서울특별시 */
  const x = w.replace(/(특별시|광역시|특별자치시|시|군)$/, "");
  return x !== w && x.length > 1 ? placeCands(x) : null;
}
/** 지역 칸에 적은 말을 [{top, city, out, note}] 로 편다. 모르는 말은 앞에 적은 도나 나라의 도시로 본다 */
function readArea(text) {
  const ws = areaWords(text).map(w => { const i = w.indexOf("("), nm = i > 0 ? w.slice(0, i) : w; return { nm, note: i > 0 ? w.slice(i + 1).replace(/\)$/, "").trim() : "", c: placeCands(nm) }; }).filter(x => !x.c || x.c.length);
  const tops = new Set(); ws.forEach(x => { if (x.c && x.c.length === 1) tops.add(x.c[0].top); });
  let cur = null;
  return ws.map(x => {
    let p;
    if (x.c) p = (cur && x.c.find(y => y.city && y.top === cur.top)) || (x.c.length > 1 && x.c.find(y => tops.has(y.top))) || x.c[0];
    else p = cur && cur.top && cur.top !== "전국" ? { top: cur.top, city: x.nm, out: cur.out } : { top: "", city: x.nm, out: false };
    if (p.top) cur = p;
    return { top: p.top, city: p.city, out: p.out, note: x.note || p.note || "" };
  });
}
/** 같은 도를 한 번만 적게 묶는다. 강원도 홍천, 강원도 평창 은 강원도 홍천, 평창 */
function areaGroups(text) {
  const g = [];
  readArea(text).forEach(p => {
    let o = p.top && g.find(x => x.top === p.top);
    if (!o) g.push(o = { top: p.top, out: p.out, note: "", c: [] });
    if (!p.city) { if (p.note) o.note = [o.note, p.note].filter(Boolean).join(", "); return; }
    const had = o.c.find(x => x.city === p.city);
    if (!had) o.c.push({ city: p.city, note: p.note }); else if (p.note && had.note !== p.note) had.note = [had.note, p.note].filter(Boolean).join(", ");
  });
  return g;
}
/** 지역 칸에 넣을 글. 평창 을 적으면 강원도 평창 이 된다 */
function normArea(text) {
  const nt = n => n ? "(" + n + ")" : "";
  return areaGroups(text).map(g => [g.top && g.top + nt(g.note), g.c.map(x => x.city + nt(x.note)).join(", ")].filter(Boolean).join(" ")).join(", ");
}
/** 다녀온 시도와 나라를 한 번씩. 전국(통영, 강릉) 처럼 괄호에 적은 곳도 하나씩 센다 */
function areaTops(places) {
  const out = [];
  places.forEach(p => (p.top === "전국" && p.note ? readArea(p.note) : [p]).forEach(x => { if (x.top && !out.some(y => y.top === x.top)) out.push({ top: x.top, out: x.out }); }));
  return out;
}
/** 국내인가 해외인가. 아는 곳이 하나도 없으면 빈 글 */
function sideOf(text) {
  const a = readArea(text);
  return a.some(p => p.out) ? "해외" : a.some(p => p.top) ? "국내" : "";
}
const sideIn = name => (String(name || "").match(/^\[(국내|해외)\]/) || [])[1] || "";

/** 글 속에서 아는 곳만 골라낸다. 캘린더 제목에서 지역을 짚을 때 쓴다 */
function areaIn(text) {
  const hit = String(text || "").split(/[^가-힣A-Za-z]+/).map(w => w.replace(/(에서|까지|으로|로|행|편)$/, "")).filter(w => w.length > 1 && (placeCands(w) || []).length);
  return hit.length ? normArea(hit.join(", ")) : "";
}

/* ---------- 제목 짓기 ---------- */
/** 제목에 넣을 지역. 괄호는 떼고, 넷이 넘으면 앞의 셋만 */
function areaTitle(text) {
  let left = 4; const g = areaGroups(text), n = g.reduce((a, x) => a + Math.max(1, x.c.length), 0);
  if (n > 4) left = 3;
  const out = [];
  g.forEach(x => {
    if (left <= 0) return;
    const c = x.c.slice(0, left); left -= Math.max(1, c.length);
    out.push([x.top, c.map(y => y.city).join(", ")].filter(Boolean).join(" "));
  });
  return out.join(", ") + (n > 4 ? " 외 " + (n - 3) + "곳" : "");
}
/** 원장의 꼬리표처럼 좁은 자리에 넣을 지역. 도는 빼고 시만. 홍천, 평창 */
function areaShort(text) {
  const a = [].concat.apply([], areaGroups(text).map(g => g.c.length ? g.c.map(x => x.city) : [g.top.replace(/^제주도$/, "제주")]));
  return a.length > 3 ? a.slice(0, 2).join(", ") + " 외 " + (a.length - 2) : a.join(", ");
}
/** 기간. 밤 비행기를 타면 4박6일처럼 밤이 하루 적다 */
const spanWord = (days, nights) => days <= 1 ? "당일" : nights > 0 ? nights + "박" + days + "일" : "무박" + days + "일";
/** 제목에 넣을 동행. 이력의 이름은 성을 떼고, 모임은 이름만. 넷부터는 둘만 적고 몇 명이 더 있는지 */
function whoShort(names) {
  const a = (names || []).map(n => callName(bareName(n))).filter(Boolean), b = a.filter(n => n !== "혼자");
  if (!b.length) return a.length ? "혼자" : "";
  return b.length > 3 ? b.slice(0, 2).join(", ") + " 외 " + (b.length - 2) + "명" : b.join(", ");
}
const whoTag = names => { const w = whoShort(names); return !w ? "" : w === "혼자" ? "(혼자)" : "(w." + w + ")"; };

/** 여행 제목. 행사는 사람이 짓는다. 어디로 가 비어 있으면 아직 지을 수 없다 */
function tripTitle(t) {
  const where = areaTitle(t.area);
  if (t.kind === "행사" || !where) return "";
  const side = sideOf(t.area) || t.side || "", days = t.from && t.to ? Math.max(0, dayDiff(t.from, t.to)) + 1 : 0;
  return [side && "[" + side + "]", where, days ? spanWord(days, t.nights === undefined || t.nights === null ? days - 1 : t.nights) : "", whoTag(t.who)].filter(Boolean).join(" ");
}
/** 제목 속의 기간만 새 기간으로 바꾼다. 손으로 지은 제목이어도 기간은 날짜를 따라가야 한다 */
function respan(name, was, now) {
  if (!was || !now || was === now) return name;
  const loose = w => w.replace(/(\d+박)(\d+일)/, "$1 ?$2");
  return String(name || "").replace(new RegExp(loose(was).replace(/[()]/g, "\\$&")), now);
}
/** 제목에 적힌 밤의 수. 4박6일 이면 4. 날수가 기간과 맞지 않으면 모른 척한다 */
function nightsIn(name, days) {
  const s = String(name || ""), m = s.match(/(\d+)\s*박\s*(\d+)\s*일/), z = s.match(/무박\s*(\d+)\s*일/);
  if (m && +m[2] === days && +m[1] < days) return +m[1];
  return z && +z[1] === days ? 0 : null;
}
