// ==UserScript==
// @name         크랙 페르소나 추천
// @namespace    hyeji.crack.persona
// @version      2.8.0
// @description  크랙 캐릭터·스토리 정보를 읽어 Gemini로 어울리는 유저 페르소나를 추천해 줌
// @match        https://crack.wrtn.ai/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_setClipboard
// @grant        GM_registerMenuCommand
// @connect      generativelanguage.googleapis.com
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/gpwl8667-lang/CRAK/main/userscripts/crack-persona.user.js
// @downloadURL  https://raw.githubusercontent.com/gpwl8667-lang/CRAK/main/userscripts/crack-persona.user.js
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (document.getElementById('crp-host')) return;

  function showErr(msg) {
    try {
      const d = document.createElement('div');
      d.textContent = '🎭 페르소나 확프 오류: ' + msg;
      d.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;background:#b00020;color:#fff;padding:10px;border-radius:10px;font:14px sans-serif;';
      d.addEventListener('click', () => d.remove());
      (document.body || document.documentElement).appendChild(d);
    } catch (e) { /* ignore */ }
  }
  let api = null;
  try {
    GM_registerMenuCommand('🎭 페르소나 추천 열기', () => { if (api) api.open(); else showErr('아직 준비가 안 됐어요. 새로고침해 주세요.'); });
  } catch (e) { /* 메뉴 미지원 */ }

  try {

  const DEF = { apiKey: '', model: 'gemini-3.8-flash', count: 3, descLen: 500, profLen: 500, want: '', priceIn: '', priceOut: '', krw: 1350, usage: '{}', details: '[]', fabX: -1, fabY: -1, fabHidden: false,
    fixed: '[유지:本性·가치관·말투固定/감정·태도=사건·관계따라변화(계기有時이전태도서연속)/목적·욕망따라先행동·상황주도/반응반복禁]' };
  // 예전 기본값을 쓰던 사람은 새 기본값(500자·압축 문구)으로 옮김
  try {
    if (GM_getValue('descLen', 500) === 900) GM_setValue('descLen', 500);
    if (GM_getValue('fixed', '') === '캐릭터는 원래 설정의 본성·가치관·말투를 지키되, 감정과 태도는 사건과 관계에 따라 스스로 변해간다. 변화는 계기가 있을 때 이전 태도에서 이어지게 일어난다. 캐릭터는 자기 목적과 욕망에 따라 먼저 행동하고 상황을 움직이며, 같은 반응을 반복하지 않는다.') GM_setValue('fixed', '[유지:本性·가치관·말투固定/감정·태도=사건·관계따라변화(계기有時이전태도서연속)/목적·욕망따라先행동·상황주도/반응반복禁]');
  } catch (e) { /* ignore */ }
  const get = (k) => GM_getValue(k, DEF[k]);
  const set = (k, v) => GM_setValue(k, v);

  const host = document.createElement('div');
  host.id = 'crp-host';
  document.documentElement.appendChild(host);
  const root = host.attachShadow({ mode: 'open' });

  root.innerHTML = `
<style>
  :host { all: initial; }
  * { box-sizing: border-box; font-family: -apple-system, "Pretendard", "Noto Sans KR", sans-serif; }
  #fab {
    position: fixed; right: 6px; top: 40%; z-index: 2147483646;
    width: 34px; height: 34px; border-radius: 50%; border: 1px solid #555; padding: 0;
    background: #2a2a2e; color: #fff; font-size: 16px; opacity: .45;
    touch-action: none; user-select: none; -webkit-user-select: none;
  }
  #fab, #fab.drag { display: none !important; }
  #fab[hidden] { display: none; }
  #ov {
    position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.55);
    display: flex; align-items: flex-end; justify-content: center;
  }
  #ov[hidden] { display: none; }
  #panel {
    width: 100%; max-width: 640px; max-height: 92vh; overflow-y: auto;
    background: #1e1e21; color: #eee; border-radius: 18px 18px 0 0; padding: 16px 16px 28px;
    font-size: 15px; line-height: 1.5;
  }
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  header b { font-size: 18px; }
  header button { background: none; border: none; color: #ccc; font-size: 20px; padding: 4px 8px; }
  label { display: block; margin: 10px 0 4px; color: #bbb; font-size: 13px; }
  textarea, input {
    width: 100%; background: #2a2a2e; color: #eee; border: 1px solid #444; border-radius: 10px;
    padding: 10px; font-size: 15px;
  }
  textarea { resize: vertical; }
  .row { display: flex; gap: 10px; }
  .row label { flex: 1; }
  button.primary, #save {
    width: 100%; margin-top: 12px; padding: 13px; border: none; border-radius: 12px;
    background: #f2f2f2; color: #111; font-size: 16px; font-weight: 700;
  }
  button.primary:disabled { opacity: .5; }
  .mini {
    background: #333; color: #ddd; border: 1px solid #555; border-radius: 8px;
    padding: 3px 8px; font-size: 12px; margin-left: 6px;
  }
  #settings { background: #26262a; border-radius: 12px; padding: 4px 12px 12px; margin-bottom: 6px; }
  #settings[hidden] { display: none; }
  #status { margin-top: 10px; color: #aaa; font-size: 13px; white-space: pre-wrap; }
  #status.err { color: #ff8a80; }
  .card { background: #2a2a2e; border: 1px solid #3c3c42; border-radius: 14px; padding: 12px; margin-top: 12px; }
  .card h3 { margin: 0 0 4px; font-size: 17px; }
  .card .concept { color: #f3c77a; font-size: 14px; margin-bottom: 8px; }
  .card .k { color: #999; font-size: 12px; margin-top: 8px; }
  .card .v { white-space: pre-wrap; }
  .card .desc { background: #1e1e21; border-radius: 10px; padding: 10px; white-space: pre-wrap; margin-top: 4px; }
  .btns { display: flex; gap: 8px; margin-top: 10px; }
  .tabs { display: flex; gap: 6px; }
  .tab { background: #2a2a2e !important; color: #aaa !important; border: 1px solid #444 !important; border-radius: 10px; padding: 6px 10px !important; font-size: 15px !important; }
  .tab.on { background: #f2f2f2 !important; color: #111 !important; }
  .modes { display: flex; flex-wrap: wrap; gap: 6px; }
  .modes button { padding: 8px 10px; border-radius: 10px; border: 1px solid #555; background: #2a2a2e; color: #ddd; font-size: 13px; }
  .modes button.on { background: #f3c77a; color: #111; border-color: #f3c77a; }
  #hout { margin-top: 12px; }
  .rev { margin-top: 10px; }
  .rev textarea { font-size: 14px; }
  .btns button { flex: 1; padding: 10px; border-radius: 10px; border: 1px solid #555; background: #333; color: #eee; font-size: 14px; }
</style>
<button id="fab" title="페르소나 추천">🎭</button>
<div id="ov" hidden>
  <div id="panel">
    <header><span class="tabs"><button id="t-per" class="tab on">🎭 페르소나</button><button id="t-help" class="tab">☕ 상담</button><button id="t-next" class="tab">✍️ 추천</button></span><span><button id="gear" title="설정">⚙</button><button id="close" title="닫기">✕</button></span></header>
    <section id="settings" hidden>
      <label>Gemini API Key</label>
      <input id="key" type="password" placeholder="AIza..." autocomplete="off">
      <label>모델</label>
      <input id="model" placeholder="gemini-3.8-flash">
      <div class="row">
        <label>추천 개수<input id="count" type="number" min="1" max="6"></label>
        <label>유노용 글자 수 (무료 500)<input id="len" type="number" min="200" max="2000"></label>
      </div>
      <div class="row">
        <label>대화 프로필 글자 수<input id="plen" type="number" min="100" max="2000"></label>
      </div>
      <div class="row">
        <label>입력 단가 $/1M (비우면 자동)<input id="pin" placeholder="자동"></label>
        <label>출력 단가 $/1M<input id="pout" placeholder="자동"></label>
      </div>
      <div class="row"><label>환율 ₩/$<input id="krw" type="number" placeholder="1350"></label></div>
      <label>사용량 (이 확프에서 쓴 것만, 예상치)</label>
      <div id="usage" class="desc" style="white-space:pre-wrap;font-size:13px"></div>
      <button id="ureset" class="mini" style="margin-top:6px">사용량 기록 지우기</button>
      <label>유노 고정 문구 (유노용 맨 끝에 항상 붙음, 비우면 안 붙음)</label>
      <textarea id="fixed" rows="4"></textarea>
      <button id="save">설정 저장</button>
    </section>
    <div id="srcbox"><label>캐릭터·스토리 정보 <button id="grab" class="mini">화면에서 다시 가져오기</button> <span style="white-space:nowrap"><input id="withc" type="checkbox" style="width:auto;vertical-align:middle"> 댓글 포함</span></label>
    <textarea id="src" rows="7" placeholder="캐릭터 소개 화면에서 열면 자동으로 채워져요. 원하는 부분만 길게 눌러 선택한 뒤 열어도 돼요."></textarea>
    </div>
    <div id="p-per">
    <label>내 페르소나 초안 (키워드로 대충)</label>
    <textarea id="want" rows="3" placeholder="예: 긴 흑발에 금안, 작고 말랑한 체구, 사랑스러운 성격, 25살. 할 말 다 함, 겁 없음"></textarea>
    <button id="go" class="primary">디테일 살리기</button>
    <div id="out"></div>
    </div>
    <div id="p-help" hidden>
      <label>뭐가 문제야?</label>
      <div class="modes" id="modes"></div>
      <label id="hin-l">붙여넣기</label>
      <textarea id="hin" rows="7"></textarea>
 <div class="row"><label>목표 글자 수 (유노 무료칸 500)<input id="hlen" type="number" min="100" max="2000" value="500"></label></div>
      <label>추가 요청 (선택)</label>
      <textarea id="hq" rows="2" placeholder="예: 1000자 안으로, 관계 설정은 꼭 남겨줘"></textarea>
      <button id="hgo" class="primary">물어보기</button>
      <div id="hout"></div>
    </div>
    <div id="p-next" hidden>
      <label>읽어온 최근 대화 <button id="nreload" class="mini">다시 가져오기</button></label>
      <textarea id="nchat" rows="6" placeholder="채팅방 화면에서 최근 대화를 자동으로 가져와요. 맨 아래까지 스크롤한 뒤 다시 가져오기를 눌러요."></textarea>
      <div class="row">
        <label>내 캐릭터 이름<input id="nme" placeholder="예: 리리"></label>
      </div>
      <label>원하는 느낌 (선택)</label>
      <textarea id="nwant" rows="2" placeholder="예: 도발적으로, 상대를 시험해보고 싶음 / 분위기 반전"></textarea>
      <div class="btns">
        <button id="ngo1">💬 내 대사·행동 추천</button>
        <button id="ngo2">🧭 전개 방향 추천</button>
      </div>
      <div id="nout"></div>
    </div>
    <div id="status"></div>
  </div>
</div>`;

  const $ = (id) => root.getElementById(id);
  const ov = $('ov'), src = $('src'), want = $('want'), status = $('status'), out = $('out'), go = $('go');

  function setStatus(msg, isErr) {
    status.textContent = msg || '';
    status.className = isErr ? 'err' : '';
  }

  function cleanText(t) {
    return (t || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }
  function pageTitle() {
    return (document.title || '').replace(/\s*[|\-–·]\s*크랙.*$/, '').trim();
  }
  function stripComments(t) {
    if (get('withComments')) return t;
    const lines = t.split('\n');
    for (let i = 5; i < lines.length; i++) {
      if (/^\s*(댓글|코멘트)(\s*[\d,.]+[KkMm만천]?)?\s*$/.test(lines[i])) {
        const body = lines.slice(0, i).join('\n').trim();
        if (body.length >= 200) return body;
      }
    }
    return t;
  }
  function isDetail() { return /^\/detail/.test(location.pathname); }

  // 작품 소개 화면에 들어오면 설명을 기억해 둠 (최근 30개)
  function saveDetail() {
    if (!isDetail()) return;
    const main = document.querySelector('main') || document.body;
    const text = cleanText(main.innerText).slice(0, 15000);
    if (text.length < 50) return;
    const title = pageTitle() || text.split('\n')[0].slice(0, 60);
    let list = [];
    try { list = JSON.parse(get('details') || '[]'); } catch (e) { list = []; }
    list = list.filter((d) => d.url !== location.pathname && d.title !== title);
    list.unshift({ url: location.pathname, title, text, t: Date.now() });
    set('details', JSON.stringify(list.slice(0, 30)));
  }
  function findSavedDetail() {
    let list = [];
    try { list = JSON.parse(get('details') || '[]'); } catch (e) { return null; }
    if (!list.length) return null;
    const hay = (pageTitle() + '\n' + cleanText((document.querySelector('main') || document.body).innerText).slice(0, 600));
    const key = (t) => (t || '').replace(/\s+/g, '').slice(0, 12);
    const flat = hay.replace(/\s+/g, '');
    return list.find((d) => key(d.title) && flat.includes(key(d.title))) || null;
  }

  function grabPage() {
    const sel = String(window.getSelection ? window.getSelection() : '').trim();
    if (sel.length > 20) return { text: sel.slice(0, 15000), note: '선택한 부분을 가져왔어요.' };
    if (isDetail()) {
      saveDetail();
      const main = document.querySelector('main') || document.body;
      return { text: stripComments(cleanText(main.innerText)).slice(0, 15000), note: '작품 소개 화면에서 가져왔어요.' };
    }
    const d = findSavedDetail();
    if (d) return { text: stripComments(d.text), note: `저장해 둔 소개 설명을 불러왔어요: ${d.title}` };
    const main = document.querySelector('main') || document.body;
    return {
      text: cleanText(main.innerText).slice(0, 15000),
      note: '이 작품의 소개 설명이 아직 저장 안 됐어요. 작품 소개 화면을 한 번 열었다 오면 그 설명을 쓰게 돼요.',
    };
  }

  function loadSettings() {
    $('key').value = get('apiKey');
    $('model').value = get('model');
    $('count').value = get('count');
    $('len').value = get('descLen');
    $('fixed').value = get('fixed');
    $('plen').value = get('profLen');
    $('pin').value = get('priceIn') || '';
    $('pout').value = get('priceOut') || '';
    $('krw').value = get('krw') || 1350;
    $('usage').textContent = usageSummary() + `\n현재 단가: 입력 $${curPrice()[0]} / 출력 $${curPrice()[1]} (100만 토큰당)`;
  }

  const fab = $('fab');
  function placeFab() {
    const x = get('fabX'), y = get('fabY');
    if (x >= 0 && y >= 0) {
      const mx = window.innerWidth - 40, my = window.innerHeight - 40;
      fab.style.left = Math.min(x, mx) + 'px';
      fab.style.top = Math.min(y, my) + 'px';
      fab.style.right = 'auto';
    }
    fab.hidden = !!get('fabHidden');
  }
  placeFab();
  window.addEventListener('resize', placeFab);

  let drag = null;
  fab.addEventListener('pointerdown', (e) => {
    const r = fab.getBoundingClientRect();
    drag = { sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false };
    fab.setPointerCapture(e.pointerId);
  });
  fab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true;
    fab.classList.add('drag');
    const x = Math.max(0, Math.min(window.innerWidth - 36, drag.ox + dx));
    const y = Math.max(0, Math.min(window.innerHeight - 36, drag.oy + dy));
    fab.style.left = x + 'px'; fab.style.top = y + 'px'; fab.style.right = 'auto';
  });
  fab.addEventListener('pointerup', () => {
    if (!drag) return;
    fab.classList.remove('drag');
    if (drag.moved) {
      const r = fab.getBoundingClientRect();
      set('fabX', Math.round(r.left)); set('fabY', Math.round(r.top));
    } else {
      openPanel();
    }
    drag = null;
  });

  api = {
    open: () => openPanel(),
    toggleFab: () => { set('fabHidden', !get('fabHidden')); placeFab(); },
    resetFab: () => { set('fabX', -1); set('fabY', -1); fab.style.cssText = ''; set('fabHidden', false); placeFab(); },
  };

  function openPanel() {
    loadSettings();
    if (!src.value.trim() || src.dataset.page !== location.pathname) { const g = grabPage(); src.value = g.text; src.dataset.page = location.pathname; setStatus(g.note); }
    want.value = get('want');
    if (!get('apiKey')) {
      $('settings').hidden = false;
      setStatus('먼저 ⚙ 설정에 Gemini API 키를 넣고 저장해 주세요.');
    }
    ov.hidden = false;
  }

  // ---- 제목 줄 아이콘 옆 → 없으면 입력창 버튼 옆 → 없으면 떠다니는 버튼 ----
  const ZONES = {
    top: (r) => r.top >= 40 && r.top <= 260 && (r.left + r.width / 2) > window.innerWidth * 0.5,
    bottom: (r) => r.top >= window.innerHeight * 0.6 && (r.left + r.width / 2) < window.innerWidth * 0.6,
  };
  function iconCands(zone) {
    const seen = new Set();
    const out = [];
    document.querySelectorAll('button, a, [role="button"], svg, img').forEach((n) => {
      let e = n;
      const tag = n.tagName.toLowerCase();
      if (tag === 'svg' || tag === 'img') e = n.closest('button, a, [role="button"]') || n.parentElement;
      if (!e || seen.has(e) || e.closest('#crp-host') || e.classList.contains('crp-btn')) return;
      const r = e.getBoundingClientRect();
      if (r.width < 18 || r.width > 64 || r.height < 18 || r.height > 64) return;
      if (!ZONES[zone](r)) return;
      seen.add(e);
      out.push(e);
    });
    return out;
  }
  function nearInput(el) {
    let n = el;
    for (let i = 0; i < 8 && n; i++, n = n.parentElement) {
      if (n.querySelector && n.querySelector('textarea, [contenteditable="true"], input[type="text"]')) return true;
    }
    return false;
  }
  function findRow(zone) {
    const byParent = new Map();
    iconCands(zone).forEach((e) => {
      const par = e.parentElement;
      if (par) byParent.set(par, (byParent.get(par) || []).concat(e));
    });
    let best = null;
    byParent.forEach((list, par) => {
      if (list.length < 2) return;
      const inp = zone === 'bottom' ? nearInput(par) : true;
      if (best && best.inp && !inp) return;
      const top = Math.min(...list.map((x) => x.getBoundingClientRect().top));
      const better = zone === 'top' ? (!best || top > best.top) : (!best || top > best.top);
      if ((best && !best.inp && inp) || better) best = { par, list, top, inp };
    });
    return best;
  }
  function makeBtn(ref, zone) {
    const b = document.createElement('button');
    b.className = 'crp-btn';
    b.id = 'crp-top';
    b.type = 'button';
    b.title = '페르소나 추천';
    b.textContent = '🎭';
    const r = ref.getBoundingClientRect();
    const size = Math.round(Math.max(26, Math.min(44, r.height)));
    const ring = zone === 'bottom' ? 'border:1px solid #555;border-radius:50%;' : '';
    b.style.cssText = `all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;font-size:${Math.round(size * 0.5)}px;cursor:pointer;flex:none;${ring}`;
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openPanel(); });
    return b;
  }
  function tryZone(zone) {
    const row = findRow(zone);
    if (!row) return false;
    const sorted = row.list.slice().sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    const btn = makeBtn(sorted[0], zone);
    if (zone === 'top') row.par.insertBefore(btn, sorted[0]);
    else sorted[sorted.length - 1].after(btn);
    const r = btn.getBoundingClientRect();
    let ok = r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight &&
      r.left >= 0 && r.right <= window.innerWidth && getComputedStyle(btn).visibility !== 'hidden';
    if (ok) {
      // 다른 요소에 가려지거나 잘려 있으면 실패로 봄
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      ok = !!hit && (hit === btn || btn.contains(hit));
    }
    if (!ok) { btn.remove(); return false; }
    return true;
  }
  const failed = { top: false, bottom: false };
  function ensureTopBtn() {
    saveDetail();
    const docked = document.getElementById('crp-top') || tryZone('bottom');
    fab.hidden = docked ? true : !!get('fabHidden');
  }
  let tmr = null;
  new MutationObserver(() => {
    if (tmr) return;
    tmr = setTimeout(() => { tmr = null; ensureTopBtn(); }, 400);
  }).observe(document.body, { childList: true, subtree: true });
  setTimeout(ensureTopBtn, 800);
  $('close').addEventListener('click', () => { ov.hidden = true; });
  ov.addEventListener('click', (e) => { if (e.target === ov) ov.hidden = true; });
  $('gear').addEventListener('click', () => { loadSettings(); $('settings').hidden = !$('settings').hidden; });
  $('withc').checked = !!get('withComments');
  $('withc').addEventListener('change', () => { set('withComments', $('withc').checked); const g = grabPage(); src.value = g.text; setStatus($('withc').checked ? '댓글까지 포함해서 다시 가져왔어요.' : '댓글을 빼고 다시 가져왔어요.'); });
  $('grab').addEventListener('click', () => { const g = grabPage(); src.value = g.text; setStatus(g.note); });

  $('ureset').addEventListener('click', () => { set('usage', '{}'); $('usage').textContent = usageSummary(); });
  $('save').addEventListener('click', () => {
    set('apiKey', $('key').value.trim());
    set('model', $('model').value.trim() || DEF.model);
    set('count', Math.min(6, Math.max(1, parseInt($('count').value, 10) || DEF.count)));
    set('descLen', Math.min(2000, Math.max(200, parseInt($('len').value, 10) || DEF.descLen)));
    set('fixed', $('fixed').value.trim());
    set('priceIn', $('pin').value.trim());
    set('priceOut', $('pout').value.trim());
    set('krw', parseFloat($('krw').value) || 1350);
    set('profLen', Math.min(2000, Math.max(100, parseInt($('plen').value, 10) || DEF.profLen)));
    $('settings').hidden = true;
    setStatus('설정을 저장했어요.');
  });

  function noteBudget(len) {
    const fx = get('fixed') || '';
    return Math.max(300, len - (fx ? fx.length + 2 : 0));
  }

  function withFixed(note) {
    const fx = get('fixed') || '';
    if (!fx || note.includes(fx)) return note;
    return (note ? note.trim() + '\n\n' : '') + fx;
  }

  function formatRules(len) {
    len = noteBudget(len);
    const lo = Math.max(100, len - 150);
    const pl = get('profLen');
    return [
      '- detail은 상세 설정집. 아래 항목을 줄바꿈으로 나눠 구체적으로 쓸 것: 본명/애칭(가명이 있으면 가명), 출신, 나이, 외모·체형, 배경 경위, 상대 캐릭터와의 관계, 내면(동기·자존심·약점), 말투·습관.',
      `- profile은 크랙 대화 프로필 설명 칸에 넣을 글. 공백 포함 ${pl}자 이내. 나이, 외모·체형, 성격, 말투·습관 위주. 이름은 name에만 넣고 profile에는 반복하지 말 것. 압축: 조사·서술어 삭제, 기호(_ · / +)로 연결, 한자 치환(時·有·無·禁 등), 의미 유지.`,
      `- usernote는 크랙 유저노트에 넣을 초압축본. 공백 포함 ${len}자 이내(넘으면 실패). profile에 쓴 외모·성격은 반복하지 말고, 비설(남들이 모르는 비밀 설정), 신분·출신, 배경 경위, 숨긴 목적, 상대 캐릭터와의 관계 위주. [항목:...] 대괄호 묶음으로. ${COMP}`,
      '',
      'JSON으로만 답해. 형식:',
      '{"personas":[{"name":"대화 프로필 이름","concept":"한 줄 컨셉","hook":"첫 장면 훅","detail":"상세 설정","profile":"대화 프로필 설명","usernote":"유저노트용"}]}',
    ];
  }

  function buildRevise(info, cur, req, len) {
    return [
      '너는 크랙(AI 캐릭터 채팅) 유저 페르소나를 다듬는 도우미야.',
      '아래 현재 페르소나를 사용자의 수정 요청대로 고쳐. 요청에서 언급하지 않은 부분은 최대한 그대로 둘 것.',
      '세계관, 시대, 상대 캐릭터 설정과 충돌하지 않게 할 것. 고증상 어색한 점이 있으면 자연스럽게 맞출 것.',
      ...formatRules(len),
      '결과는 personas 배열에 1개만 넣을 것.',
      '',
      '[수정 요청]',
      req,
      '',
      '[현재 페르소나]',
      JSON.stringify(cur),
      '',
      '[캐릭터·스토리 정보]',
      info,
    ].join('\n');
  }

  function buildPrompt(info, cond, n, len) {
    const draftRules = cond ? [
      '- 사용자가 준 페르소나 초안의 외모, 체구, 나이, 성격, 말버릇 같은 키워드는 하나도 빼거나 바꾸지 말고 그대로 살릴 것.',
      '- 초안에 없는 부분(이름, 세계관 속 신분·직업·소속, 배경과 과거, 상대 캐릭터와의 관계와 첫 만남, 말투, 습관, 취향, 약점 등)을 세계관과 상대 캐릭터에 맞게 구체적으로 채울 것.',
      '- 초안의 성격이 상대 캐릭터 앞에서 어떻게 드러나는지 보이게 쓸 것.',
      `- ${n}개는 초안은 같게 두고, 신분·배경·관계 설정을 서로 다른 방향으로 잡을 것.`,
      '- 초안에 고민 중인 선택지(예: ① 왕녀 ② 몰락 귀족)가 있으면 선택지마다 한 버전씩 만들고, 남는 개수는 다른 방향으로 채울 것.',
    ] : [
      `- 사용자 초안이 없으니 케미가 잘 살 페르소나 ${n}개를 서로 확실히 다른 방향으로 자유롭게 만들 것.`,
    ];
    return [
      '너는 크랙(AI 캐릭터 채팅) 유저가 쓸 "유저 페르소나"를 만들어 주는 도우미야.',
      '아래 캐릭터·스토리 정보를 읽고, 이 캐릭터와 롤플레이할 유저 페르소나를 완성해.',
      '',
      '규칙:',
      ...draftRules,
      '- 세계관, 시대, 설정과 충돌하지 않게 만들 것.',
      '- 캐릭터 정보에 이미 나온 인물을 그대로 쓰지 말 것.',
      '- 각 페르소나마다 캐릭터와의 관계, 그리고 롤플을 바로 시작할 수 있는 첫 장면 훅을 넣을 것.',
      ...formatRules(len),
      '',
      '[사용자 페르소나 초안]',
      cond || '(없음)',
      '',
      '[캐릭터·스토리 정보]',
      info,
    ].join('\n');
  }

  // ---- 사용량·비용 계산 ----
  function priceFor(model) {
    const m = (model || '').toLowerCase();
    const after2027 = new Date() >= new Date(2027, 0, 1);
    if (/flash-lite/.test(m)) return null;
    if (/gemini-3\.(6|7|8)-flash/.test(m)) return after2027 ? [1.5, 7.5] : [0.75, 3.75];
    if (/gemini-4-argon/.test(m)) return [4, 20];
    return null;
  }
  function curPrice() {
    const auto = priceFor(get('model'));
    const pin = parseFloat(get('priceIn')), pout = parseFloat(get('priceOut'));
    if (pin > 0 && pout > 0) return [pin, pout];
    return auto || [0.75, 3.75];
  }
  function costLine(data) {
    const u = (data && data.usageMetadata) || {};
    const tin = u.promptTokenCount || 0;
    const tout = (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0);
    const [pi, po] = curPrice();
    const usd = (tin * pi + tout * po) / 1e6;
    const rate = parseFloat(get('krw')) || 1350;
    const now = new Date();
    const mk = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    let st = {};
    try { st = JSON.parse(get('usage') || '{}'); } catch (e) { st = {}; }
    const mon = st[mk] || { calls: 0, tin: 0, tout: 0, usd: 0 };
    mon.calls += 1; mon.tin += tin; mon.tout += tout; mon.usd += usd;
    st[mk] = mon;
    set('usage', JSON.stringify(st));
    const won = (x) => '₩' + Math.round(x * rate).toLocaleString();
    return `입력 ${tin.toLocaleString()} · 출력 ${tout.toLocaleString()} 토큰 · 이번 ${won(usd)} · 이번 달 ${won(mon.usd)} (${mon.calls}회)`;
  }
  function usageSummary() {
    let st = {};
    try { st = JSON.parse(get('usage') || '{}'); } catch (e) { st = {}; }
    const rate = parseFloat(get('krw')) || 1350;
    const keys = Object.keys(st).sort().reverse().slice(0, 3);
    if (!keys.length) return '아직 사용 기록이 없어요.';
    return keys.map((k) => `${k}: ${st[k].calls}회 · ₩${Math.round(st[k].usd * rate).toLocaleString()} (입력 ${st[k].tin.toLocaleString()} / 출력 ${st[k].tout.toLocaleString()} 토큰)`).join('\n');
  }

  function callGemini(prompt, plain) {
    return new Promise((resolve, reject) => {
      const model = get('model') || DEF.model;
      GM_xmlhttpRequest({
        method: 'POST',
        url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': get('apiKey') },
        data: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: plain ? { temperature: 0.8 } : { temperature: 1.0, responseMimeType: 'application/json' },
        }),
        timeout: 120000,
        onload: (r) => {
          let data;
          try { data = JSON.parse(r.responseText); } catch (e) { return reject(new Error(`응답을 읽지 못했어요 (HTTP ${r.status})`)); }
          if (data.error) return reject(new Error(data.error.message || `HTTP ${r.status}`));
          if (data.promptFeedback && data.promptFeedback.blockReason) {
            return reject(new Error('AI 안전 필터에 막혔어요: ' + data.promptFeedback.blockReason));
          }
          resolve(data);
        },
        onerror: () => reject(new Error('네트워크 오류예요. 화면을 켠 채로 다시 시도해 주세요.')),
        ontimeout: () => reject(new Error('시간이 초과됐어요. 정보를 줄여서 다시 시도해 주세요.')),
      });
    });
  }

  function parsePersonas(data) {
    const parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
    let text = parts.map((p) => p.text || '').join('').trim();
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    const obj = JSON.parse(text);
    const list = Array.isArray(obj) ? obj : obj.personas;
    if (!Array.isArray(list) || !list.length) throw new Error('추천 결과가 비어 있어요.');
    return list;
  }

  function copy(text, btn) {
    try {
      GM_setClipboard(text, 'text');
    } catch (e) {
      if (navigator.clipboard) navigator.clipboard.writeText(text);
    }
    const old = btn.textContent;
    btn.textContent = '복사됨 ✓';
    setTimeout(() => { btn.textContent = old; }, 1200);
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render(list) {
    out.innerHTML = '';
    list.forEach((p, i) => out.appendChild(makeCard(p, i)));
  }

  function makeCard(p, i) {
    const card = el('div', 'card');
    card.appendChild(el('h3', null, `${i + 1}. ${p.name || '(이름 없음)'}`));
    if (p.concept) card.appendChild(el('div', 'concept', p.concept));
    if (p.hook) { card.appendChild(el('div', 'k', '첫 장면 훅')); card.appendChild(el('div', 'v', p.hook)); }
    const detail = p.detail || p.description || '';
    const note = withFixed(p.usernote || '');
    card.appendChild(el('div', 'k', '상세 설정'));
    card.appendChild(el('div', 'desc', detail));
    const prof = p.profile || '';
    card.appendChild(el('div', 'k', `대화 프로필 · 이름: ${p.name || ''} (${prof.length}자)`));
    card.appendChild(el('div', 'desc', prof));
    const pb = el('div', 'btns');
    const bn = el('button', null, '이름 복사');
    const bp = el('button', null, '프로필 복사');
    bn.addEventListener('click', () => copy(p.name || '', bn));
    bp.addEventListener('click', () => copy(prof, bp));
    pb.appendChild(bn); pb.appendChild(bp);
    card.appendChild(pb);
    card.appendChild(el('div', 'k', `유저노트용 (${note.length}자${note.length > get('descLen') ? ' ⚠ 한도 넘음, 수정 요청으로 줄여요' : ''})`));
    card.appendChild(el('div', 'desc', note));
    const btns = el('div', 'btns');
    const b1 = el('button', null, '상세 복사');
    const b2 = el('button', null, '유노용 복사');
    b1.addEventListener('click', () => copy(detail, b1));
    b2.addEventListener('click', () => copy(note, b2));
    btns.appendChild(b1); btns.appendChild(b2);
    card.appendChild(btns);

    const rev = el('div', 'rev');
    const ta = document.createElement('textarea');
    ta.rows = 2;
    ta.placeholder = '수정 요청 (예: 세베린을 남편이 아니라 상관으로, 키 158로, 첩자 설정 빼줘)';
    const rb = el('button', null, '이 버전 수정하기');
    rb.style.cssText = 'width:100%;margin-top:6px;padding:10px;border-radius:10px;border:1px solid #555;background:#333;color:#eee;font-size:14px;';
    rb.addEventListener('click', async () => {
      const req = ta.value.trim();
      if (!req) return setStatus('수정할 내용을 적어 주세요.', true);
      rb.disabled = true;
      setStatus('수정하는 중… 끝날 때까지 화면을 켜 두세요.');
      try {
        const data = await callGemini(buildRevise(src.value.trim(), p, req, get('descLen')));
        const np = parsePersonas(data)[0];
        card.replaceWith(makeCard(np, i));
        setStatus('수정 완료 · ' + costLine(data));
      } catch (e) {
        setStatus('실패: ' + (e && e.message ? e.message : e), true);
        rb.disabled = false;
      }
    });
    rev.appendChild(ta); rev.appendChild(rb);
    card.appendChild(rev);
    return card;
  }

  // ---- 상담 탭 ----
  const COMP = '압축 규칙: 조사·서술어 삭제하고 명사 나열, 띄어쓰기 대신 _ · / + → 기호로 연결, 자주 쓰는 말은 한자로 치환(時·有·無·禁·過去·現·初見·祕·執着 등), 같은 주어는 [이름:...] 대괄호 하나로 묶기, 대화 프로필에 들어갈 외모·나이 같은 기본 정보와 중복 지시는 삭제. 의미는 빠짐없이 유지.';
  const MODES = {
    unote: { t: '유노 꽉 참', hint: '지금 유저노트 전체를 붙여넣어요.', ctx: false,
      p: (n) => `아래 크랙 유저노트를 공백 포함 ${n}자 이내로 압축해. ${COMP} 신분·관계·비밀·핵심 사건·물증, 오래 안 나오는 인물과의 관계는 꼭 남길 것. 압축본만 출력하고, 맨 끝에 [글자 수: N자] 와 [대화 프로필로 옮길 것: ...] 한 줄씩.` },
    guide: { t: '보조 지침 만들기', hint: '상대 캐릭터 성격을 짧게 적어요. 예: 냉혹한 황제, 다정 금지', ctx: true,
      p: (n) => `크랙 유저노트에 넣을 "RP 보조 지침"을 공백 포함 ${Math.min(n, 350)}자 이내로 써줘. 포함: 캐릭터=공동창작자+배우(assistant 말투 금지), 유저 대기 없이 능동 전개, 1응답 1진전, 설정 단어 그대로 읊기 금지(감각·행동으로), 대사 존재감, 최근 응답 표현 반복 금지, 유저 행동·대사·감정 대필 금지. 캐릭터가 차갑거나 악역이면 다정해지게 만드는 항목은 넣지 말 것. 성적·폭력 수위나 동의 관련 규칙은 넣지 말 것. ${COMP} 상대 캐릭터 이름을 직접 쓰고, 지침만 출력.` },
    drift: { t: '캐붕 남', hint: '캐붕 난 최근 답변 몇 개를 붙여넣어요.', ctx: true,
      p: () => '아래 작품 정보와 최근 답변을 보고, 캐릭터가 원래 설정에서 어긋난 지점을 2~4개 짚어줘(어디가, 왜). 그다음 유저노트에 넣을 교정 문구를 150자 이내로 제안해. 특정 행동이나 감정을 나열하지 말고 원칙형으로 써서 고착되지 않게 할 것. 형식: [어긋난 점] 목록 → [유노용 문구] 한 덩어리.' },
    repeat: { t: '같은 말 반복', hint: '최근 답변 몇 개를 붙여넣어요.', ctx: false,
      p: () => '아래 답변들에서 반복되는 표현, 말버릇, 문장 패턴, 전개 패턴을 찾아 목록으로 짚어줘. 그다음 유저노트에 넣을 반복 방지 문구를 120자 이내로 제안해. 금지어 나열보다 원칙형으로. 형식: [반복 패턴] 목록 → [유노용 문구].' },
    godmod: { t: '내 행동 대필', hint: 'AI가 내 행동·대사를 대신 쓴 답변을 붙여넣어요.', ctx: false,
      p: () => '아래 답변에서 AI가 유저 캐릭터의 행동·대사·감정을 대신 쓴 부분을 짚어줘. 그다음 이를 막는 유저노트 문구를 100자 이내로 제안해. 형식: [대필된 부분] → [유노용 문구].' },
    aiish: { t: 'AI처럼 굶', hint: 'AI 같다고 느낀 답변을 붙여넣어요.', ctx: true,
      p: () => '아래 답변에서 AI 티가 나는 부분(설명조, 과한 배려, 상담사 말투, 정리하는 말투, 갑자기 착해짐 등)을 짚고, 캐릭터답게 몰입을 유지하도록 유저노트 문구를 120자 이내로 제안해. 형식: [AI 티 나는 부분] → [유노용 문구].' },
    compress: { t: '프롬 압축(제작자)', hint: '캐릭터 프롬프트나 설정을 붙여넣어요.', ctx: false,
      p: () => '아래는 크랙 캐릭터 프롬프트(설정)야. 의미와 캐릭터성을 유지하면서 분량을 원본의 30~50%로 줄여 다시 써줘. 중복 제거, 키워드화, 문장 축약, 예시는 대표 1개만. 결과물만 출력하고 맨 끝에 [원본 대비 약 N%] 한 줄.' },
    idea: { t: '아이디어(제작자)', hint: '장르·키워드를 적어요. 예: 동양풍, 폐위된 황후, 복수', ctx: false,
      p: () => '아래 키워드로 크랙 스토리 아이디어 3개를 서로 다른 방향으로 짜줘. 각각: 제목, 한 줄 소개, 세계관 핵심, 주요 인물 2~3명(한 줄씩), 첫 장면 훅. 성인 수위 묘사는 넣지 말 것.' },
    free: { t: '자유 질문', hint: '물어볼 내용을 적어요.', ctx: true,
      p: () => '너는 크랙(AI 캐릭터 채팅) 플레이와 제작을 잘 아는 상담사야. 아래 질문에 실용적으로, 바로 쓸 수 있는 문구나 방법 위주로 짧게 답해.' },
  };
  let mode = 'unote';
  const modesEl = $('modes');
  Object.keys(MODES).forEach((k) => {
    const b = el('button', null, MODES[k].t);
    b.dataset.k = k;
    b.addEventListener('click', () => setMode(k));
    modesEl.appendChild(b);
  });
  function setMode(k) {
    mode = k;
    modesEl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    $('hin').placeholder = MODES[k].hint;
  }
  setMode('unote');
  function showTab(which) {
    $('t-per').classList.toggle('on', which === 'per');
    $('t-help').classList.toggle('on', which === 'help');
    $('t-next').classList.toggle('on', which === 'next');
    $('p-per').hidden = which !== 'per';
    $('p-help').hidden = which !== 'help';
    $('p-next').hidden = which !== 'next';
    $('srcbox').hidden = which !== 'per';
    if (which === 'next') { $('nme').value = get('me') || ''; $('nchat').value = recentChat(); }
    setStatus('');
  }
  $('t-per').addEventListener('click', () => showTab('per'));
  $('t-help').addEventListener('click', () => showTab('help'));
  $('t-next').addEventListener('click', () => showTab('next'));

  // ---- 다음 턴 / 전개 추천 ----
  // 화면 글을 순서대로 모으되, 고정된 메뉴·입력창·숨긴 사이드 메뉴·이 확프 창은 뺌
  function recentChat() {
    const cache = new WeakMap();
    const okEl = (el) => {
      if (!el || el === document.body || el === document.documentElement) return true;
      if (cache.has(el)) return cache.get(el);
      let v = true;
      const tag = el.tagName ? el.tagName.toLowerCase() : '';
      if (el.id === 'crp-host' || tag === 'nav' || tag === 'aside' || tag === 'textarea' || tag === 'button' ||
          tag === 'script' || tag === 'style' || (el.getAttribute && el.getAttribute('role') === 'dialog')) {
        v = false;
      } else {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed' || cs.position === 'sticky') v = false;
        else {
          const r = el.getBoundingClientRect();
          if (r.right < 0 || r.left > window.innerWidth) v = false;
        }
      }
      if (v) v = okEl(el.parentElement);
      cache.set(el, v);
      return v;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const blocks = [];
    let cur = null, n, seq = 0;
    while ((n = walker.nextNode())) {
      const t = n.nodeValue;
      if (!t || !t.trim()) continue;
      const par = n.parentElement;
      if (!okEl(par)) continue;
      const block = par.closest('p, li, div, section, article, blockquote, pre, h1, h2, h3, h4') || par;
      if (!cur || cur.el !== block) {
        const r = block.getBoundingClientRect();
        cur = { el: block, top: r.top + window.scrollY, seq: seq++, text: '' };
        blocks.push(cur);
      }
      cur.text += t;
    }
    // 화면에 보이는 위치(위→아래) 순서로 정렬: 최신 메시지가 HTML 앞쪽에 있는 화면도 바르게 읽힘
    blocks.sort((x, y) => (x.top - y.top) || (x.seq - y.seq));
    return cleanText(blocks.map((x) => x.text).join('\n')).slice(-6000);
  }
  function findInput() {
    const list = Array.from(document.querySelectorAll('textarea, [contenteditable="true"]'))
      .filter((e) => !e.closest('#crp-host'))
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter((x) => x.r.width > 0 && x.r.height > 0)
      .sort((a, b) => b.r.top - a.r.top);
    return list.length ? list[0].e : null;
  }
  function putInput(text) {
    const ta = findInput();
    if (!ta) return false;
    if (ta.isContentEditable) {
      ta.focus();
      ta.textContent = text;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    try {
      const desc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
      desc.set.call(ta, text);
    } catch (e) { ta.value = text; }
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
    ta.focus();
    return true;
  }
  function buildNext(kind) {
    const me = $('nme').value.trim() || '유저 캐릭터';
    const want = $('nwant').value.trim();
    const story = stripComments((findSavedDetail() || {}).text || '');
    const common = [
      `유저가 연기하는 캐릭터 이름: ${me}`,
      '아래 [최근 대화]는 크랙 채팅 화면에서 가져온 글이라 유저와 상대 캐릭터의 메시지, 상황창(INFO)이 섞여 있어. 흐름을 파악해서 써.',
      '세계관, 시대, 말투, 지금까지 쌓인 관계와 어긋나지 않게 할 것. 노골적인 성적 묘사는 쓰지 말고 필요하면 암시로만.',
      want ? `[원하는 느낌] ${want}` : '',
    ];
    const task = kind === 'line' ? [
      `${me}가 다음 턴에 보낼 입력 3개를 서로 다른 방향(예: 다가가기, 밀어내기, 화제 돌리기)으로 써줘.`,
      `각 text는 크랙 입력창에 그대로 보낼 글. ${me}의 행동 묘사와 대사를 섞어 150~400자. 최근 대화에서 유저가 쓰던 인칭과 문체를 따라 할 것.`,
      '상대 캐릭터의 대사나 반응은 쓰지 말 것.',
      'JSON으로만: {"options":[{"title":"두세 단어 방향","text":"입력 글"}]}',
    ] : [
      '지금 흐름에서 이야기를 재밌게 틀 수 있는 전개 방향 3개를 서로 확실히 다르게 제안해줘(예: 새 인물 등장, 비밀 노출, 장소 이동, 시간 점프, 관계 시험).',
      `각 항목: title(짧게), desc(어떤 전개고 왜 재밌는지 2문장), text(그 방향으로 유도하는 ${me}의 다음 입력, 150~300자, 상대 캐릭터 대사 없이).`,
      'JSON으로만: {"options":[{"title":"","desc":"","text":""}]}',
    ];
    return [...common, '', ...task, '', story ? '[작품 정보]\n' + story.slice(0, 3000) + '\n' : '', '[최근 대화]', ($('nchat').value.trim() || recentChat())].join('\n');
  }
  async function runNext(kind, btn) {
    if (!get('apiKey')) { $('settings').hidden = false; return setStatus('⚙ 설정에 API 키를 먼저 넣어 주세요.', true); }
    set('me', $('nme').value.trim());
    btn.disabled = true;
    $('nout').innerHTML = '';
    setStatus('최근 대화를 읽는 중… 화면을 켜 두세요.');
    try {
      const data = await callGemini(buildNext(kind));
      const ps = (((data.candidates || [])[0] || {}).content || {}).parts || [];
      let text = ps.map((x) => x.text || '').join('').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
      const opts = (JSON.parse(text).options) || [];
      if (!opts.length) throw new Error('추천이 비어 있어요. 다시 눌러 주세요.');
      opts.forEach((o) => {
        const card = el('div', 'card');
        card.appendChild(el('h3', null, o.title || ''));
        if (o.desc) card.appendChild(el('div', 'concept', o.desc));
        card.appendChild(el('div', 'desc', o.text || ''));
        const b = el('div', 'btns');
        const b1 = el('button', null, '입력창에 넣기');
        const b2 = el('button', null, '복사');
        b1.addEventListener('click', () => {
          if (putInput(o.text || '')) { ov.hidden = true; } else { copy(o.text || '', b1); setStatus('입력창을 못 찾아서 복사해뒀어요. 붙여넣어 주세요.'); }
        });
        b2.addEventListener('click', () => copy(o.text || '', b2));
        b.appendChild(b1); b.appendChild(b2);
        card.appendChild(b);
        $('nout').appendChild(card);
      });
      setStatus('완료 · ' + costLine(data));
    } catch (e) {
      setStatus('실패: ' + (e && e.message ? e.message : e), true);
    } finally {
      btn.disabled = false;
    }
  }
  $('nreload').addEventListener('click', () => { $('nchat').value = recentChat(); setStatus('최근 대화를 다시 가져왔어요.'); });
  $('ngo1').addEventListener('click', () => runNext('line', $('ngo1')));
  $('ngo2').addEventListener('click', () => runNext('dir', $('ngo2')));
  $('hgo').addEventListener('click', async () => {
    if (!get('apiKey')) { $('settings').hidden = false; return setStatus('⚙ 설정에 API 키를 먼저 넣어 주세요.', true); }
    const input = $('hin').value.trim();
    if (!input) return setStatus('붙여넣을 내용을 넣어 주세요.', true);
    const m = MODES[mode];
    const parts = [m.p(parseInt($('hlen').value, 10) || 500), ''];
    const extra = $('hq').value.trim();
    if (extra) parts.push('[추가 요청]', extra, '');
    if (m.ctx && src.value.trim()) parts.push('[작품 정보]', src.value.trim().slice(0, 6000), '');
    parts.push('[붙여넣은 내용]', input);
    $('hgo').disabled = true;
    $('hout').innerHTML = '';
    setStatus('생각하는 중… 화면을 켜 두세요.');
    try {
      const data = await callGemini(parts.join('\n'), true);
      const ps = (((data.candidates || [])[0] || {}).content || {}).parts || [];
      const text = ps.map((x) => x.text || '').join('').trim();
      if (!text) throw new Error('답이 비어 있어요. 다시 눌러 주세요.');
      const card = el('div', 'card');
      card.appendChild(el('div', 'desc', text));
      const btns = el('div', 'btns');
      const cb = el('button', null, '전체 복사');
      cb.addEventListener('click', () => copy(text, cb));
      btns.appendChild(cb);
      card.appendChild(btns);
      $('hout').appendChild(card);
      setStatus('완료 · ' + costLine(data));
    } catch (e) {
      setStatus('실패: ' + (e && e.message ? e.message : e), true);
    } finally {
      $('hgo').disabled = false;
    }
  });

  go.addEventListener('click', async () => {
    if (!get('apiKey')) { $('settings').hidden = false; return setStatus('⚙ 설정에 API 키를 먼저 넣어 주세요.', true); }
    const info = src.value.trim();
    if (info.length < 20) return setStatus('캐릭터·스토리 정보가 너무 짧아요. 화면에서 가져오거나 직접 붙여넣어 주세요.', true);
    set('want', want.value.trim());
    go.disabled = true;
    out.innerHTML = '';
    setStatus('추천 만드는 중… 끝날 때까지 화면을 켜 두세요.');
    try {
      const data = await callGemini(buildPrompt(info, want.value.trim(), get('count'), get('descLen')));
      render(parsePersonas(data));
      setStatus('완료 · ' + costLine(data));
    } catch (e) {
      setStatus('실패: ' + (e && e.message ? e.message : e), true);
    } finally {
      go.disabled = false;
    }
  });
  } catch (e) {
    showErr((e && e.message) ? e.message : String(e));
  }
})();
