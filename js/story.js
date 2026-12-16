/* ===== js/story.js ===== */
/* story.js - 월말 결산 카드. canvas 에 직접 그려 png 로 내려받는다. 장부 한 장의 생김새 그대로다 */
FILEV.story = CONFIG.APP_VERSION;

function storyLines(ym) {
  const st = monthStat(ym), prev = monthStat(shiftYM(ym, -1)), outs = monthRows(ym).filter(isOut), top = outs.slice().sort((a, b) => b.mine - a.mine)[0], d = prev.out ? (st.out - prev.out) / prev.out : null;
  return {
    title: ym.slice(0, 4) + "년 " + (+ym.slice(5, 7)) + "월", out: st.out, inc: st.inc, left: st.left, rate: st.inc ? Math.round(st.left / st.inc * 100) : null, n: st.n, live: ym === ymOf(todayISO()),
    delta: d == null ? "" : "지난달보다 " + Math.abs(Math.round(d * 100)) + "% " + (d > 0 ? "더 썼습니다" : "덜 썼습니다"),
    refund: st.refund > 0 ? "돌려받은 돈 " + won(st.refund) + "원이 이미 빠져 있습니다" : "", bigs: byKey(outs, r => r.big || "기타").slice(0, 5), top: top ? (top.place || top.sub) + " " + won(top.mine) + "원" : "",
  };
}

function openStory(ym) {
  const s = storyLines(ym);
  openModal(sheetHead(esc(s.title) + " 결산 카드", "그림으로 받아 남겨 둘 수 있습니다." + (s.live ? " 아직 끝나지 않은 달입니다." : "")) + '<canvas id="stCv" width="1080" height="1920" style="width:100%;max-width:340px;display:block;margin:0 auto;border-radius:10px;border:1px solid var(--rule)"></canvas><div class="btnrow"><button class="btn" id="stDl">그림으로 받기</button><button class="btn ghost fit" id="stNo">닫기</button></div>');
  const cv = $("#stCv"), go = () => drawStory(cv, s);
  go(); if (document.fonts && document.fonts.load) Promise.all(['700 60px "Gowun Batang"', '700 60px "Pretendard Variable"'].map(f => document.fonts.load(f, "월원0"))).then(go, go);
  $("#stNo").onclick = () => closeModal(true);
  $("#stDl").onclick = () => { try { const a = document.createElement("a"); a.download = "결산_" + ym + ".png"; a.href = cv.toDataURL("image/png"); a.click(); } catch (e) { toast("이 브라우저에서는 저장이 막혀 있습니다"); } };
}

function drawStory(cv, s) {
  const g = cv && cv.getContext("2d");
  if (!g) return;
  /* 화면과 같은 색을 쓴다. canvas 는 CSS 변수를 모르므로 지금 값을 읽어 온다 */
  const cs = getComputedStyle(document.body), c = k => cs.getPropertyValue(k).trim() || "#888888", W = 1080, H = 1920, L = 88, R = W - 88, A = R - 330;
  const pick = v => { const m = /var\((--[\w-]+)\)/.exec(v); return m ? c(m[1]) : v; };
  const F = (px, w) => (w || 500) + " " + px + 'px "Pretendard Variable", Pretendard, sans-serif', T = px => "700 " + px + 'px "Gowun Batang", Batang, serif';
  const t = (x, y, str, font, color, right) => { g.font = font; g.fillStyle = color; g.textAlign = right ? "right" : "left"; g.fillText(str, x, y); };
  const line = (y, color, w) => { g.strokeStyle = color; g.lineWidth = w || 2; g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); };
  g.fillStyle = c("--bg"); g.fillRect(0, 0, W, H);
  t(L, 190, s.title, T(76), c("--ink")); t(L, 250, "주현 장부 결산", F(32), c("--ink3"));
  t(L, 400, "쓴 돈", F(34, 600), c("--ink2")); t(L, 520, won(s.out), F(124, 700), c("--ink"));
  g.font = F(124, 700); const bw = g.measureText(won(s.out)).width; t(L + bw + 16, 520, "원", F(46), c("--ink3"));
  line(552, c("--rule2"), 3); line(561, c("--rule2"), 3);
  t(L, 626, s.delta, F(34), c("--ink2")); if (s.refund) t(L, 672, s.refund, F(28), c("--ink3"));

  /* 장부의 괘선. 왼쪽이 이름, 붉은 두 줄 오른쪽이 금액 */
  let y = 770; const top = y - 56;
  line(top, c("--rule2"), 3);
  const row = (k, v, color) => { t(L, y, k, F(36, 600), c("--ink2")); t(R, y, v, F(42, 700), color || c("--ink"), true); line(y + 28, c("--rule")); y += 84; };
  row("들어온 돈", won(s.inc), c("--ok")); row("남은 돈", won(s.left), s.left < 0 ? c("--alert") : c("--ink"));
  if (s.rate != null) row("저축률", s.rate + "%");
  row("적은 줄", won(s.n));
  g.strokeStyle = c("--rulered"); g.lineWidth = 2.5; [A, A + 8].forEach(x => { g.beginPath(); g.moveTo(x, top); g.lineTo(x, y - 56); g.stroke(); });

  y += 46; t(L, y, "어디에 썼나", T(44), c("--ink")); y += 66;
  /* 음수 폭을 그대로 주면 막대가 뒤집힌다. 절댓값으로 그리고 색만 갈라 준다 */
  const mx = Math.max(1, ...s.bigs.map(b => Math.abs(b.mine)));
  s.bigs.forEach(b => {
    const neg = b.mine < 0;
    t(L, y, b.key + (neg ? " (환불)" : ""), F(36, 600), c("--ink")); t(R, y, won(b.mine), F(36, 700), c("--ink"), true);
    g.fillStyle = c("--rule"); g.fillRect(L, y + 22, R - L, 12); g.fillStyle = neg ? c("--ok") : pick(colorOf(b.key)); g.fillRect(L, y + 22, (R - L) * Math.abs(b.mine) / mx, 12);
    y += 100;
  });
  if (s.top) { y += 20; t(L, y, "가장 큰 한 건", F(32), c("--ink3")); y += 52; let str = s.top; g.font = F(40, 700); while (g.measureText(str).width > R - L && str.length > 8) str = str.slice(0, -2); t(L, y, str, F(40, 700), c("--ink")); }
  t(L, H - 88, "금액은 모두 내 몫 기준" + (s.live ? ", " + todayISO().slice(2).replace(/-/g, ".") + "까지" : ""), F(28), c("--ink3"));
}
