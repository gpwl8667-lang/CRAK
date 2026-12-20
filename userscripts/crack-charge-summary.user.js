// ==UserScript==
// @name         크랙 충전 내역 합계
// @namespace    https://github.com/gpwl8667-lang/CRAK
// @version      1.0.1
// @description  크래커 구매내역을 모아서 이번 달·월별·누적 충전 크래커와 금액 합계를 보여줌
// @match        https://crack.wrtn.ai/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const KEY = 'crk_charge_records_v1';
  const BUDGET_KEY = 'crk_charge_budget_v1';
  const UPDATED_KEY = 'crk_charge_updated_v1';
  const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n) => String(n).padStart(2, '0');

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  // ---------- 화면 글자에서 구매내역 읽기 ----------
  function parse(text) {
    const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
    const now = new Date();
    let year = now.getFullYear();
    let lastM = null, lastD = null;
    let cur = null, pending = null;
    const out = [];
    const flush = () => { if (pending) { out.push(pending); pending = null; } };

    for (const line of lines) {
      let m;
      if ((m = line.match(/^(?:(\d{4})년\s*)?(\d{1,2})월\s*(\d{1,2})일$/))) {
        flush();
        const mon = +m[2], day = +m[3];
        if (m[1]) year = +m[1];
        else if (lastM === null) { if (mon > now.getMonth() + 1) year -= 1; }
        else if (mon > lastM || (mon === lastM && day > lastD)) year -= 1; // 목록은 최신순
        lastM = mon; lastD = day;
        cur = { y: year, m: mon, d: day };
        continue;
      }
      if (!cur) continue;
      if ((m = line.match(/^([\d,]+)\s*개$/))) {
        flush();
        pending = { y: cur.y, m: cur.m, d: cur.d, qty: +m[1].replace(/,/g, ''), won: 0, time: '' };
        continue;
      }
      if (!pending) continue;
      if (/^\d{1,2}:\d{2}$/.test(line)) { pending.time = line; continue; }
      if ((m = line.match(/^([\d,]+)\s*원$/))) { pending.won = +m[1].replace(/,/g, ''); continue; }
    }
    flush();
    // 돈 낸 건만 '충전'으로 침 (이용내역 탭을 잘못 읽어도 섞이지 않게)
    return out.filter((r) => r.won > 0);
  }

  function keyOf(r) { return `${r.y}-${pad(r.m)}-${pad(r.d)} ${r.time} ${r.qty} ${r.won}`; }

  // ---------- 목록 끝까지 불러오기 ----------
  function clickByText(txt) {
    const els = [...document.querySelectorAll('button, a, div, span, li')]
      .filter((el) => el.textContent.trim() === txt && !panel.contains(el));
    const el = els[els.length - 1];
    if (el) el.click();
    return !!el;
  }

  async function loadAll(status) {
    clickByText('구매내역'); await sleep(600);
    clickByText('전체'); await sleep(800);
    let lastLen = 0, same = 0;
    for (let i = 0; i < 80 && same < 3; i++) {
      window.scrollTo(0, document.documentElement.scrollHeight);
      document.querySelectorAll('body *').forEach((el) => {
        if (panel.contains(el) || el.scrollHeight <= el.clientHeight + 50) return;
        const oy = getComputedStyle(el).overflowY;
        if (oy === 'auto' || oy === 'scroll') el.scrollTop = el.scrollHeight;
      });
      [...document.querySelectorAll('button')]
        .filter((b) => /더\s*보기/.test(b.textContent) && !panel.contains(b))
        .forEach((b) => b.click());
      await sleep(900);
      const len = document.body.innerText.length;
      same = len === lastLen ? same + 1 : 0;
      lastLen = len;
      status(`내역 불러오는 중… ${i + 1}`);
    }
    window.scrollTo(0, 0);
  }

  async function collect() {
    if (!location.pathname.startsWith('/cracker/history')) {
      alert('크래커 내역 페이지(crack.wrtn.ai/cracker/history)에서 눌러 주세요.');
      return;
    }
    body.innerHTML = '<div style="padding:24px 0;text-align:center">내역 불러오는 중…</div>';
    await loadAll((t) => { body.firstChild && (body.firstChild.textContent = t); });

    panel.style.display = 'none';           // 패널 글자가 섞이지 않게 잠깐 숨김
    const found = parse(document.body.innerText);
    panel.style.display = 'flex';

    const recs = store.get(KEY, {});
    let added = 0;
    for (const r of found) { const k = keyOf(r); if (!recs[k]) added++; recs[k] = r; }
    store.set(KEY, recs);
    store.set(UPDATED_KEY, Date.now());
    render(`이번에 읽은 충전 ${found.length}건 (새로 추가 ${added}건)`);
  }

  // ---------- 화면 ----------
  const css = document.createElement('style');
  css.textContent = `
  #crk-chg-btn{position:fixed;right:14px;bottom:160px;z-index:999999;width:48px;height:48px;border-radius:50%;
    border:none;background:#ff4432;color:#fff;font-size:22px;box-shadow:0 4px 12px rgba(0,0,0,.4);display:none}
  #crk-chg-panel{position:fixed;inset:8% 4% auto 4%;max-height:84%;z-index:1000000;background:#1c1c1e;color:#eee;
    border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.6);display:none;flex-direction:column;font-size:14px;
    font-family:system-ui,sans-serif}
  #crk-chg-panel .hd{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid #333;font-weight:700;font-size:16px}
  #crk-chg-panel .bd{overflow:auto;padding:12px 16px}
  #crk-chg-panel .ft{display:flex;flex-wrap:wrap;gap:6px;padding:10px 16px;border-top:1px solid #333}
  #crk-chg-panel button.b{flex:1 1 auto;padding:8px 10px;border-radius:10px;border:1px solid #444;background:#2a2a2d;color:#eee;font-size:13px}
  #crk-chg-panel .big{font-size:22px;font-weight:800;color:#fff}
  #crk-chg-panel .sub{color:#999;font-size:12px}
  #crk-chg-panel .card{background:#262629;border-radius:12px;padding:12px;margin-bottom:10px}
  #crk-chg-panel table{width:100%;border-collapse:collapse;font-size:13px}
  #crk-chg-panel th,#crk-chg-panel td{padding:6px 4px;text-align:right;border-bottom:1px solid #303033}
  #crk-chg-panel th:first-child,#crk-chg-panel td:first-child{text-align:left}
  #crk-chg-panel .bar{height:8px;background:#333;border-radius:4px;overflow:hidden;margin-top:8px}
  #crk-chg-panel .bar i{display:block;height:100%;background:#ff4432}
  `;
  document.head.appendChild(css);

  const btn = document.createElement('button');
  btn.id = 'crk-chg-btn';
  btn.textContent = '💰';
  document.body.appendChild(btn);

  const panel = document.createElement('div');
  panel.id = 'crk-chg-panel';
  panel.innerHTML = `
    <div class="hd"><span>💰 충전 내역 합계</span><button class="b" data-a="close" style="flex:0 0 auto">닫기</button></div>
    <div class="bd"></div>
    <div class="ft">
      <button class="b" data-a="load">내역 불러오기</button>
      <button class="b" data-a="budget">월 예산</button>
      <button class="b" data-a="csv">CSV 복사</button>
      <button class="b" data-a="reset">기록 지우기</button>
    </div>`;
  document.body.appendChild(panel);
  const body = panel.querySelector('.bd');

  function render(msg) {
    const recs = Object.values(store.get(KEY, {}));
    const budget = store.get(BUDGET_KEY, 0);
    const now = new Date();
    const ym = (r) => `${r.y}-${pad(r.m)}`;
    const thisYM = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

    const byMonth = {};
    let tq = 0, tw = 0, yq = 0, yw = 0;
    for (const r of recs) {
      const k = ym(r);
      byMonth[k] = byMonth[k] || { n: 0, q: 0, w: 0 };
      byMonth[k].n++; byMonth[k].q += r.qty; byMonth[k].w += r.won;
      tq += r.qty; tw += r.won;
      if (r.y === now.getFullYear()) { yq += r.qty; yw += r.won; }
    }
    const cm = byMonth[thisYM] || { n: 0, q: 0, w: 0 };
    const months = Object.keys(byMonth).sort().reverse();
    const updated = store.get(UPDATED_KEY, 0);

    let budgetHtml = '';
    if (budget > 0) {
      const pct = Math.min(100, Math.round((cm.w / budget) * 100));
      budgetHtml = `<div class="sub" style="margin-top:8px">월 예산 ${fmt(budget)}원 중 ${Math.round((cm.w / budget) * 100)}% 사용
        ${cm.w > budget ? ` · <b style="color:#ff6b5e">${fmt(cm.w - budget)}원 초과</b>` : ` · ${fmt(budget - cm.w)}원 남음`}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>`;
    }

    body.innerHTML = `
      ${msg ? `<div class="sub" style="margin-bottom:8px">${msg}</div>` : ''}
      ${recs.length === 0 ? `<div class="card">아직 모은 기록이 없어요.<br>크래커 내역 페이지에서 <b>내역 불러오기</b>를 눌러 주세요.</div>` : `
      <div class="card">
        <div class="sub">이번 달 (${now.getMonth() + 1}월) 충전</div>
        <div class="big">${fmt(cm.w)}원</div>
        <div class="sub">${fmt(cm.q)}개 · ${cm.n}회</div>
        ${budgetHtml}
      </div>
      <div class="card">
        <div class="sub">${now.getFullYear()}년 합계</div>
        <div><b>${fmt(yw)}원</b> · ${fmt(yq)}개</div>
        <div class="sub" style="margin-top:6px">모은 기록 전체: ${fmt(tw)}원 · ${fmt(tq)}개 · ${recs.length}건</div>
      </div>
      <table>
        <tr><th>월</th><th>횟수</th><th>크래커</th><th>금액</th></tr>
        ${months.map((k) => `<tr><td>${k.replace('-', '.')}</td><td>${byMonth[k].n}</td><td>${fmt(byMonth[k].q)}</td><td>${fmt(byMonth[k].w)}원</td></tr>`).join('')}
      </table>`}
      <div class="sub" style="margin-top:10px">크랙은 최근 1년 내역만 보여줘요. 가끔 불러오면 1년 넘은 기록도 이 브라우저에 계속 쌓여요.
      ${updated ? `<br>마지막 불러오기: ${new Date(updated).toLocaleString('ko-KR')}` : ''}</div>`;
  }

  panel.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'close') panel.style.display = 'none';
    if (a === 'load') collect();
    if (a === 'budget') {
      const v = prompt('한 달 충전 예산(원). 0이면 끔', store.get(BUDGET_KEY, 0));
      if (v !== null) { store.set(BUDGET_KEY, Math.max(0, +String(v).replace(/[^\d]/g, '') || 0)); render(); }
    }
    if (a === 'csv') {
      const rows = Object.values(store.get(KEY, {}))
        .sort((x, y) => keyOf(y).localeCompare(keyOf(x)))
        .map((r) => `${r.y}-${pad(r.m)}-${pad(r.d)},${r.time},${r.qty},${r.won}`);
      const csv = '날짜,시간,크래커,금액\n' + rows.join('\n');
      try { await navigator.clipboard.writeText(csv); alert('CSV를 복사했어요.'); }
      catch { prompt('아래 내용을 복사하세요', csv); }
    }
    if (a === 'reset' && confirm('모은 충전 기록을 전부 지울까요?')) {
      store.set(KEY, {}); store.set(UPDATED_KEY, 0); render('기록을 지웠어요.');
    }
  });

  btn.addEventListener('click', () => {
    panel.style.display = 'flex';
    render();
  });

  // 크랙은 페이지 이동 없이 화면이 바뀌어서 주소를 계속 확인
  setInterval(() => {
    // 크랙이 화면을 다시 그리면서 버튼을 지우면 다시 붙임
    if (!document.head.contains(css)) document.head.appendChild(css);
    if (!document.body.contains(btn)) document.body.appendChild(btn);
    if (!document.body.contains(panel)) document.body.appendChild(panel);
    const on = location.pathname.startsWith('/cracker/history');
    btn.style.display = on ? 'block' : 'none';
    if (!on) panel.style.display = 'none';
  }, 1000);
})();
