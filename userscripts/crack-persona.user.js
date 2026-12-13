// ==UserScript==
// @name         크랙 페르소나 추천
// @namespace    hyeji.crack.persona
// @version      1.7.1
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
    GM_registerMenuCommand('🎭 떠 있는 버튼 숨기기/보이기', () => { if (api) api.toggleFab(); });
    GM_registerMenuCommand('🎭 버튼 위치 초기화', () => { if (api) api.resetFab(); });
  } catch (e) { /* 메뉴 미지원 */ }

  try {

  const DEF = { apiKey: '', model: 'gemini-3.8-flash', count: 3, descLen: 900, profLen: 500, want: '', details: '[]', fabX: -1, fabY: -1, fabHidden: false,
    fixed: '캐릭터는 원래 설정의 본성·가치관·말투를 지키되, 감정과 태도는 사건과 관계에 따라 스스로 변해간다. 변화는 계기가 있을 때 이전 태도에서 이어지게 일어난다. 캐릭터는 자기 목적과 욕망에 따라 먼저 행동하고 상황을 움직이며, 같은 반응을 반복하지 않는다.' };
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
  #fab.drag { opacity: .9; }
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
  .rev { margin-top: 10px; }
  .rev textarea { font-size: 14px; }
  .btns button { flex: 1; padding: 10px; border-radius: 10px; border: 1px solid #555; background: #333; color: #eee; font-size: 14px; }
</style>
<button id="fab" title="페르소나 추천">🎭</button>
<div id="ov" hidden>
  <div id="panel">
    <header><b>🎭 페르소나 추천</b><span><button id="gear" title="설정">⚙</button><button id="close" title="닫기">✕</button></span></header>
    <section id="settings" hidden>
      <label>Gemini API Key</label>
      <input id="key" type="password" placeholder="AIza..." autocomplete="off">
      <label>모델</label>
      <input id="model" placeholder="gemini-3.8-flash">
      <div class="row">
        <label>추천 개수<input id="count" type="number" min="1" max="6"></label>
        <label>유노용 글자 수<input id="len" type="number" min="200" max="2000"></label>
      </div>
      <div class="row">
        <label>대화 프로필 글자 수<input id="plen" type="number" min="100" max="2000"></label>
      </div>
      <label>유노 고정 문구 (유노용 맨 끝에 항상 붙음, 비우면 안 붙음)</label>
      <textarea id="fixed" rows="4"></textarea>
      <button id="save">설정 저장</button>
    </section>
    <label>캐릭터·스토리 정보 <button id="grab" class="mini">화면에서 다시 가져오기</button></label>
    <textarea id="src" rows="7" placeholder="캐릭터 소개 화면에서 열면 자동으로 채워져요. 원하는 부분만 길게 눌러 선택한 뒤 열어도 돼요."></textarea>
    <label>내 페르소나 초안 (키워드로 대충)</label>
    <textarea id="want" rows="3" placeholder="예: 긴 흑발에 금안, 작고 말랑한 체구, 사랑스러운 성격, 25살. 할 말 다 함, 겁 없음"></textarea>
    <button id="go" class="primary">디테일 살리기</button>
    <div id="status"></div>
    <div id="out"></div>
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
      return { text: cleanText(main.innerText).slice(0, 15000), note: '작품 소개 화면에서 가져왔어요.' };
    }
    const d = findSavedDetail();
    if (d) return { text: d.text, note: `저장해 둔 소개 설명을 불러왔어요: ${d.title}` };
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
    for (let i = 0; i < 5 && n; i++, n = n.parentElement) {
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
      if (zone === 'bottom' && !nearInput(par)) return;
      const top = Math.min(...list.map((x) => x.getBoundingClientRect().top));
      const better = zone === 'top' ? (!best || top > best.top) : (!best || top > best.top);
      if (better) best = { par, list, top };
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
  $('grab').addEventListener('click', () => { const g = grabPage(); src.value = g.text; setStatus(g.note); });

  $('save').addEventListener('click', () => {
    set('apiKey', $('key').value.trim());
    set('model', $('model').value.trim() || DEF.model);
    set('count', Math.min(6, Math.max(1, parseInt($('count').value, 10) || DEF.count)));
    set('descLen', Math.min(2000, Math.max(200, parseInt($('len').value, 10) || DEF.descLen)));
    set('fixed', $('fixed').value.trim());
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
      `- profile은 크랙 대화 프로필 설명 칸에 넣을 글. 공백 포함 ${pl}자 이내. 나이, 외모·체형, 성격, 말투·습관 위주로 쓸 것. 이름은 name에만 넣고 profile에는 반복하지 말 것.`,
      `- usernote는 크랙 유저노트에 넣을 글. 공백 포함 ${lo}~${len}자. profile에 쓴 외모·성격은 반복하지 말고, 신분·출신, 배경 경위, 숨긴 비밀이나 목적, 상대 캐릭터와의 관계 위주로 "항목: 내용" 형식의 짧은 줄로 쓸 것.`,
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

  function callGemini(prompt) {
    return new Promise((resolve, reject) => {
      const model = get('model') || DEF.model;
      GM_xmlhttpRequest({
        method: 'POST',
        url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': get('apiKey') },
        data: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 1.0, responseMimeType: 'application/json' },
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
    card.appendChild(el('div', 'k', `유저노트용 (${note.length}자)`));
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
        const u = data.usageMetadata || {};
        setStatus(`수정 완료 · 입력 ${u.promptTokenCount || '?'} · 출력 ${u.candidatesTokenCount || '?'} 토큰`);
      } catch (e) {
        setStatus('실패: ' + (e && e.message ? e.message : e), true);
        rb.disabled = false;
      }
    });
    rev.appendChild(ta); rev.appendChild(rb);
    card.appendChild(rev);
    return card;
  }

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
      const u = data.usageMetadata || {};
      setStatus(`완료 · 입력 ${u.promptTokenCount || '?'} · 출력 ${u.candidatesTokenCount || '?'} 토큰`);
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
