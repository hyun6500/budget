/* ===== js/page-hall.js ===== */
/* page-hall.js - 기록실. 여행 / 주제 / 기록. */
FILEV.hall = CONFIG.APP_VERSION;

const HL = { seg: "trip" };

function renderHall() {
  const box = $("#p-hall");
  box.innerHTML = segHTML([["trip", "여행"], ["theme", "주제"], ["fame", "기록"]], HL.seg, "hl") + '<div id="hallBody"></div>';
  $$("[data-hl]", box).forEach(b => b.onclick = () => { HL.seg = b.dataset.hl; renderHall(); });
  (HL.seg === "fame" ? renderFame : HL.seg === "theme" ? renderTheme : renderTrips)();
}

function renderFame() {
  const box = $("#hallBody"), today = todayISO(), all = S.rows.filter(r => r.date <= today), outs = all.filter(isOut), first = all.length ? all[0].date : today, days = dayDiff(first, today) + 1;
  const places = byKey(outs, r => r.place.trim()), totIn = sumMine(all, isIn), totOut = sumMine(all, isOut);
  const hero = '<div class="card hero"><span class="eyebrow">' + first.replace(/-/g, ".") + '부터</span><div class="big num keep">' + won(days) + '<span class="won">일째</span></div><div class="sub"><span>기록 <b class="keep">' + won(all.length) + '</b>건</span><span>다녀간 곳 <b class="keep">' + won(places.length) + '</b></span><span>들어온 돈 <b class="num">' + won(totIn) + '</b></span><span>쓴 돈 <b class="num">' + won(totOut) + '</b></span><span>남은 몫 <b class="num">' + won(totIn - totOut) + "</b></span></div></div>";

  /* 끝난 달만 견준다 */
  const md = Array.from(dayMap().entries()).sort((a, b) => b[1] - a[1])[0], ms = Array.from(new Set(all.map(r => r.ym))).filter(m => m < ymOf(today)).map(monthStat);
  const worst = ms.slice().sort((a, b) => b.out - a.out)[0], best = ms.filter(s => s.inc >= 1000000).sort((a, b) => b.rate - a.rate)[0], least = ms.filter(s => s.n >= 20).sort((a, b) => a.out - b.out)[0];
  const wrote = new Set(all.map(r => r.date));
  let run = 0, top = 0, end = "";
  for (let d = first; d <= today; d = addDays(d, 1)) { run = wrote.has(d) ? run + 1 : 0; if (run > top) { top = run; end = d; } }
  const rec = [md && ["가장 많이 쓴 하루", md[0].replace(/-/g, ".") + " " + wdOf(md[0]) + "요일", won(md[1]), "day", md[0]], worst && ["가장 많이 쓴 달", ymLong(worst.ym), won(worst.out), "ym", worst.ym], least && ["가장 적게 쓴 달", ymLong(least.ym) + " (20건 넘게 적은 달 가운데)", won(least.out), "ym", least.ym], best && ["저축률이 가장 높던 달", ymLong(best.ym) + ", 들어온 돈 " + won(best.inc), Math.round(best.rate * 100) + "%", "ym", best.ym], top > 2 && ["하루도 안 빠지고 적은 날", spanLabel(addDays(end, 1 - top), end), top + "일", "", ""]].filter(Boolean);
  const recCard = cardHTML("기록", "끝난 달만", '<div class="rows">' + rec.map(([k, m, v, t, id]) => '<div class="row' + (t ? ' can" role="button" tabindex="0" data-rk="' + t + '" data-ri="' + id : "") + '"><div class="nm">' + k + '</div><div class="amt num">' + v + '</div><div class="meta"><span>' + esc(m) + "</span></div></div>").join("") + "</div>");

  const big = outs.slice().sort((a, b) => b.mine - a.mine).slice(0, 10);
  const topCard = cardHTML("가장 큰 지출 열 개", "내 몫 기준", '<div class="led" style="border-top:0">' + big.map(r => ledRow(r, { date: 1 })).join("") + "</div>");

  /* 단골. 날마다 타는 것과 매달 붓는 것은 간 곳이 아니다 */
  const reg = places.filter(p => p.key && !/지하철|버스|생활비|여행계|후불/.test(p.key)).sort((a, b) => b.n - a.n).slice(0, 12);
  const regCard = reg.length ? cardHTML("단골", "간 횟수 순", rankList(reg.map(p => ({ key: p.key, mine: p.n, n: p.n, sum: p.mine })), reg[0].n, { click: true, full: false, unit: "", val: it => won(it.n) + "번", icon: it => placeBig(it.key), color: it => colorOf(placeBig(it.key)), extra: it => "모두 " + won(it.sum) + "</span><span>건당 " + won(it.sum / it.n) })) : "";

  /* 숨은 절약. 할인 칸에 적힌 것이 정본이고, 그 칸이 없던 시절 것만 메모에서 줍는다 */
  const hard = all.filter(r => r.disc > 0), soft = all.filter(r => !r.disc && SAVE_RE.test(r.memo + " " + r.detail)), softSum = soft.reduce((a, r) => { const m = (r.memo + " " + r.detail).match(/([\d,]{3,})\s*원?/), v = m ? +m[1].replace(/,/g, "") : 0; return a + (v >= 100 && v <= 500000 ? v : 0); }, 0), hs = hard.reduce((a, r) => a + r.disc, 0);
  const dy = Array.from(hard.reduce((m, r) => m.set(r.ym, (m.get(r.ym) || 0) + r.disc), new Map()).entries()).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-12);
  const svCard = hard.length || soft.length ? cardHTML("아낀 돈", "", '<div class="rows"><div class="row"><div class="nm">할인 칸에 적힌 것</div><div class="amt num">' + won(hs) + '</div><div class="meta"><span>' + hard.length + '건, 정확한 값</span></div></div><div class="row"><div class="nm">메모에서 주운 것</div><div class="amt num">' + won(softSum) + '</div><div class="meta"><span>' + soft.length + "건, 어림값</span></div></div></div>" + (dy.length > 1 ? '<p class="sub2">달마다 깎인 금액</p>' + barsHTML(dy.map(([m, v], i) => ({ key: ymTick(m, i), t: ymLong(m), mine: v })), { h: 130, color: "var(--v-in)", signed: true, label: "달마다 깎인 금액" }) : "")) : "";

  box.innerHTML = '<div class="cols"><div class="wide">' + hero + "</div>" + recCard + topCard + regCard + svCard + "</div>";
  bindRows(box);
  $$("[data-ri]", box).forEach(b => b.onclick = () => { if (b.dataset.rk === "day") openDay(b.dataset.ri); else { pickMonth(b.dataset.ri, true); goTab("month"); } });
  $$("[data-k]", box).forEach(b => b.onclick = () => openSlice(b.dataset.k, outs.filter(r => r.place.trim() === b.dataset.k), "이 장소에서 적은 모든 줄"));
}
