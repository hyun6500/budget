/* ===== js/page-spend.js ===== */
/* page-spend.js - 소비. 추이 / 버릇 / 옛 양식 셋을 한 탭에 담았다. */
FILEV.spend = CONFIG.APP_VERSION;

const SP = { seg: "trend" };

function renderSpend() {
  const box = $("#p-spend");
  if (!["trend", "ana", "book"].includes(SP.seg)) SP.seg = "trend";
  box.innerHTML = segHTML([["trend", "추이"], ["ana", "버릇"], ["book", "옛 양식"]], SP.seg, "sp") + '<div id="spendBody"></div>';
  $$("[data-sp]", box).forEach(b => b.onclick = () => { SP.seg = b.dataset.sp; renderSpend(); paintTitle(); });
  (SP.seg === "trend" ? renderTrend : SP.seg === "book" ? renderBook : renderAnalysis)();
}

const HABIT_CUT = 300000;   /* 요일과 달의 버릇을 볼 때 한 건이 이보다 크면 뺀다. 여행 예약 하나가 그 요일을 통째로 들어 올린다 */

function renderAnalysis() {
  const box = $("#spendBody"), today = todayISO(), ys = years().filter(y => y <= yOf(today)), outs = S.rows.filter(isOut);

  const cnt = new Map(); outs.forEach(r => cnt.set(r.date, (cnt.get(r.date) || 0) + 1));
  const grass = cardHTML("날마다", "최근 한 해", heatHTML(dayMap(), 371, cnt));

  /* 해마다. 올해는 아직 끝나지 않았으므로 달 평균을 함께 본다 */
  const yst = ys.map(yearStat);
  const yearCard = cardHTML("해마다", "내 몫 기준", barsHTML(yst.map(s => ({ key: s.y.slice(2), t: s.y + "년", mine: s.out })), {
    h: 170, label: "해마다 쓴 돈", extra: i => "달 평균 " + won(yst[i].out / Math.max(1, yst[i].months)) + "원, 들어온 돈 " + won(yst[i].inc) + "원", table: false }) +
    '<div class="tscroll" style="margin-top:12px;max-height:none"><table class="tbl yt"><thead><tr><th>해</th><th class="n">쓴 돈</th><th class="n wideonly">달 평균</th><th class="n">들어온 돈</th><th class="n">남은 돈</th><th class="n wideonly">저축률</th></tr></thead><tbody>' +
    yst.slice().reverse().map(s => "<tr><td>" + s.y + (s.months < 12 ? " (" + s.months + "달)" : "") + '</td><td class="n">' + won(s.out) + '</td><td class="n wideonly">' + won(s.out / Math.max(1, s.months)) + '</td><td class="n">' + won(s.inc) + '</td><td class="n' + (s.left < 0 ? " neg" : "") + '">' + won(s.left) + (s.inc ? '<small class="nar">' + Math.round(s.left / s.inc * 100) + "% 남김</small>" : "") + '</td><td class="n wideonly">' + (s.inc ? Math.round(s.left / s.inc * 100) + "%" : "") + "</td></tr>").join("") + "</tbody></table></div>");

  /* 요일과 달. 최근 한 해 */
  const from = addDays(today, -364), yr = outs.filter(r => r.date >= from && r.mine < HABIT_CUT && r.mine > 0), wdSum = Array(7).fill(0), wdDay = Array(7).fill(0);
  for (let d = from; d <= today; d = addDays(d, 1)) wdDay[new Date(d + "T00:00:00").getDay()]++;
  yr.forEach(r => { wdSum[new Date(r.date + "T00:00:00").getDay()] += r.mine; });
  const order = [1, 2, 3, 4, 5, 6, 0];
  const wdCard = cardHTML("요일마다", "최근 한 해 하루 평균", barsHTML(order.map(i => ({ key: WD[i], t: WD[i] + "요일", mine: Math.round(wdSum[i] / Math.max(1, wdDay[i])) })), { h: 150, label: "요일마다 하루 평균", pick: order.indexOf(wdSum.map((v, i) => v / Math.max(1, wdDay[i])).reduce((a, v, i, l) => v > l[a] ? i : a, 0)) }) +
    '<p class="foot">한 건이 ' + wonS(HABIT_CUT) + "원 넘는 것은 뺐습니다. 여행 예약 하나가 그 요일을 통째로 들어 올리기 때문입니다.</p>");
  const full = outs.filter(r => r.ym < ymOf(today)), mp = monthProfile(full);
  const moCard = cardHTML("달마다", "모든 해의 평균", barsHTML(mp.map(m => ({ key: m.key.replace("월", ""), t: m.key, mine: m.mine })), { h: 150, label: "달마다 평균", extra: i => mp[i].n + "해 평균", pick: +today.slice(5, 7) - 1 }));

  /* 개인 물가지수 */
  const cpi = cpiItems(3, 3).slice(0, 5), cols = [2, 1, 7, 3, 4].map(c => "var(--c" + c + ")"), yAll = Array.from(new Set([].concat.apply([], cpi.map(c => c.series.map(s => s.y))))).sort();
  const cpiCard = cpi.length ? cardHTML("내 물가", "되풀이해 간 곳의 건당 평균, 첫 해를 100으로", viz({
    type: "line", h: 180, zero: false, join: true, label: "내 물가", x: yAll.map(y => ({ k: y.slice(2), t: y + "년" })), fmt: v => String(v), short: v => String(Math.round(v)),
    series: cpi.map((it, i) => ({ name: it.place, color: cols[i], dot: true, v: yAll.map(y => { const s = it.series.find(z => z.y === y); return s ? Math.round(s.v / it.series[0].v * 100) : null; }) })),
  }) + '<div class="rows" style="margin-top:10px">' + cpi.map(it => {
    const a = it.series[0], z = it.series[it.series.length - 1];
    return '<div class="row can" role="button" tabindex="0" data-pl="' + esc(it.place) + '"><div class="nm">' + esc(it.place) + '</div><div class="amt num">' + (it.change >= 0 ? "+" : "") + Math.round(it.change * 100) + '%</div><div class="meta"><span>' + a.y + "년 " + won(a.v) + "원</span><span>" + z.y + "년 " + won(z.v) + "원</span><span>" + it.n + "건</span></div></div>";
  }).join("") + '</div><p class="foot">같은 곳에서 사는 것이 해마다 달라지면 값도 흔들리니 참고로만 보세요.</p>') : "";

  /* 고정 지출 */
  const fx = fixedCosts(), fxSum = fx.reduce((a, f) => a + f.avg, 0);
  const fxCard = cardHTML("매달 나가는 것", "최근 여덟 달 중 여섯 달 이상", fx.length ? '<p class="foot" style="margin:0 0 8px">달마다 <b class="num">' + won(fxSum) + "원</b>이 이 " + fx.length + "곳으로 나갑니다.</p>" +
    rankList(fx.slice(0, 15).map(f => ({ key: f.place, mine: Math.round(f.avg), amt: Math.round(f.avg), n: f.n, sub: f.sub, months: f.months })), Math.round(fx[0].avg), { click: true, unit: "", icon: it => bigOf(it.sub) || "기타", color: it => colorOf(bigOf(it.sub)), extra: it => esc(it.sub) + ", " + it.months + "달" }) : '<div class="empty">아직 잡히는 것이 없습니다.</div>');

  box.innerHTML = '<div class="cols">' + grass + wdCard + yearCard + moCard + fxCard + cpiCard + "</div>";
  const byPlace = p => openSlice(p, S.rows.filter(r => r.place.trim() === p && !isIn(r)), "이 장소에서 적은 모든 줄");
  $$("[data-k]", box).forEach(b => b.onclick = () => byPlace(b.dataset.k));
  $$("[data-pl]", box).forEach(b => b.onclick = () => byPlace(b.dataset.pl));
}
