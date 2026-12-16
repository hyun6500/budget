/* ===== js/alerts.js ===== */
/* alerts.js - 이번 달 화면의 [확인할 것].
   예전에는 줄이 어긋난 것까지 여기서 하나하나 알렸다. 지금 할 일과 언제 해도 되는 일이 섞여 아무것도 안 하게 된다.
   이제 여기에는 때를 놓치면 안 되는 것만 둔다. 언제 해도 되는 손질은 [장부 점검] 한 줄로 모았다 */
FILEV.alerts = CONFIG.APP_VERSION;

/* 숨긴 것. 영영 지우는 길은 두지 않는다
     넘기기 - 이 달 동안만 숨긴다. 다음 달이면 저절로 돌아온다
     끄기   - 그 갈래를 계속 숨긴다. [숨긴 것 되살리기] 로 언제든 되돌린다 */
const DISMISS = (() => {
  let m = {};
  try { m = JSON.parse(localStorage.getItem("jh_dismiss") || "{}"); } catch (e) { m = {}; }
  const save = () => { try { localStorage.setItem("jh_dismiss", JSON.stringify(m)); } catch (e) { } };
  return {
    skip: (k, ym) => { m["m:" + k + "@" + ym] = 1; save(); },
    mute: kind => { m["k:" + kind] = 1; save(); },
    off: (k, kind, ym) => !!(m["k:" + kind] || m["m:" + k + "@" + ym]),
    /* 지난 달에 넘긴 것은 세지 않는다. 이미 저절로 풀렸다 */
    count: ym => Object.keys(m).filter(x => x.slice(0, 2) === "k:" || x.slice(-8) === "@" + ym).length,
    reset: () => { m = {}; save(); },
  };
})();

function buildAlerts(ym) {
  const out = [], today = todayISO(), isCur = ym === ymOf(today);
  if (!isCur) return out;

  /* 꼭 있어야 할 칸이 빈 줄. 통계에서 통째로 빠지므로 맨 앞이다 */
  const holes = S.rows.filter(r => !r.sub || !r.place || !r.amt);
  if (holes.length) {
    const z = holes[holes.length - 1];
    out.push({ key: "holes:" + holes.length, kind: "holes", html: "분류나 장소나 금액이 빈 줄이 <b>" + holes.length + "건</b> 있습니다. 그만큼 통계에서 빠집니다. 마지막 것은 " + esc(z.date) + " " + esc(z.place || z.sub || "이름 없음") + "입니다.",
      act: { label: "채우기", go: () => openEdit(z) } });
  }
  /* 며칠째 안 적었다 */
  const last = S.rows.length ? S.rows[S.rows.length - 1].date : "", gap = last ? dayDiff(last, today) : 0;
  if (gap >= 4) out.push({ key: "gap:" + last, kind: "gap", html: "마지막 기록이 <b>" + (+last.slice(5, 7)) + "월 " + (+last.slice(8, 10)) + "일</b>입니다. " + gap + "일째 비어 있습니다.", act: { label: "적기", go: () => openAdd() } });

  /* 늘 나가던 것이 안 보인다 */
  recurring(ym).slice(0, 3).forEach(r => out.push({
    key: "rec:" + r.sub + ":" + r.place, kind: "rec",
    html: "<b>" + esc(r.place || r.sub) + "</b> 기록이 아직 없습니다. 지난 석 달은 " + r.day + "일 무렵 " + won(r.avg) + "원이었습니다.",
    act: { label: "이 내용으로 적기", go: () => openAdd(fillFrom(r.sample, { date: r.due > today ? today : r.due })) },
  }));

  /* 예적금 만기 */
  maturities().filter(m => m.days != null && m.days <= 45 && m.days >= -120).slice(0, 2).forEach(m => out.push({
    key: "mat:" + m.name + ":" + m.due, kind: "mat",
    html: "<b>" + esc(m.name) + " " + wonS(m.amt) + "</b>" + (m.days >= 0 ? "의 만기가 " + m.days + "일 남았습니다(" + esc(m.due) + ")." : "의 만기가 " + (-m.days) + "일 지났습니다(" + esc(m.due) + ")."),
    act: { label: "자산 보기", go: () => { AS.seg = "now"; goTab("asset"); } },
  }));

  /* 시세가 멈췄다. 시세는 자산 시트의 스크립트가 평일 저녁에 적는다 */
  if (assetNew()) {
    const p = priceAge();
    if (p.stale) out.push({ key: "price:" + p.date, kind: "price", html: "자산 시트의 시세가 <b>" + esc(p.text) + "</b> 에서 " + p.days + "일째 그대로입니다. 6.시세 스크립트의 시간 트리거를 확인해 주세요.",
      act: { label: "자산 보기", go: () => { AS.seg = "now"; goTab("asset"); } } });
  }

  /* 나머지 손질은 한 줄로 */
  const ck = runChecks(), n = ck.reduce((a, x) => a + x.rs.length, 0);
  if (n) out.push({ key: "check", kind: "check", html: "장부에서 손볼 것이 <b>" + won(n) + "건</b> 있습니다. " + ck.slice(0, 2).map(x => esc(x.c.title) + " " + x.rs.length).join(", ") + (ck.length > 2 ? " 등" : "") + ". 급하지 않습니다.",
    act: { label: "점검하기", go: () => goTab("check") } });

  return out.filter(a => !DISMISS.off(a.key, a.kind, ym));
}

/** 둘만 펴고 나머지는 접는다 */
function alertsHTML(list, open, ym) {
  const hid = DISMISS.count(ym);
  if (!list.length) return hid ? '<button class="lnk" id="alertBack" style="margin-bottom:10px">숨긴 것 ' + hid + "건 되살리기</button>" : "";
  const show = open ? list : list.slice(0, 2);
  return '<div class="todo">' + show.map((a, i) => '<span class="ti">' + a.html + '</span><div class="aact"><button class="lnk" data-ago="' + i + '">' + esc(a.act.label) + '</button>' +
    '<button class="lnk mute" data-askip="' + esc(a.key) + '">이 달은 넘기기</button><button class="lnk mute" data-amute="' + esc(a.kind) + '">이런 알림 끄기</button></div>').join("") +
    (list.length > 2 ? '<button class="lnk" id="alertMore">' + (open ? "접기" : "확인할 것 " + (list.length - 2) + "건 더 보기") + "</button>" : "") +
    (open && hid ? ' <button class="lnk mute" id="alertBack">숨긴 것 ' + hid + "건 되살리기</button>" : "") + "</div>";
}
