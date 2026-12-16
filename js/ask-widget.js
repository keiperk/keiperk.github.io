// "Ask about my work" widget — a corner button on every page that opens a
// small chat panel (full screen on phones). Answers come from one Vercel
// function (kevin-agent-api) that holds the Claude API key and answers only
// from a curated knowledge file. Loaded by main.js, so every page gets it.
(function () {
  const API = 'https://kevin-agent-api.vercel.app/api/ask';
  const MAX_HISTORY = 10;
  const STORE = 'kk-ask-history';

  const css = `
  .askw-btn {
    position: fixed; right: 20px; bottom: 20px; z-index: 200;
    font-family: var(--font-mono); font-size: 13px; letter-spacing: 0.02em;
    color: var(--paper); background: var(--ink); border: 1px solid var(--ink);
    border-radius: 999px; padding: 0 20px; min-height: 48px; cursor: pointer;
    box-shadow: 0 6px 24px rgba(0,0,0,0.18); display: flex; align-items: center; gap: 8px;
  }
  .askw-btn svg { width: 16px; height: 16px; stroke: currentColor; }
  .askw-btn[aria-expanded="true"] { display: none; }
  .askw-panel {
    position: fixed; right: 20px; bottom: 20px; z-index: 201;
    width: min(420px, calc(100vw - 40px)); height: min(640px, calc(100vh - 40px));
    background: var(--paper); color: var(--ink); border: 1px solid var(--line-strong);
    border-radius: 8px; box-shadow: 0 12px 48px rgba(0,0,0,0.22);
    display: flex; flex-direction: column; overflow: hidden;
  }
  .askw-panel[hidden] { display: none; }
  .askw-head { display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 12px 12px 12px 20px; border-bottom: 1px solid var(--line); }
  .askw-title { font-weight: 600; font-size: 15px; }
  .askw-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .askw-close { width: 44px; height: 44px; border: 0; background: transparent; cursor: pointer;
    border-radius: 4px; color: var(--ink); font-size: 22px; line-height: 1; }
  .askw-close:hover { background: var(--line); }
  .askw-body { flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
  .askw-intro { font-size: 14px; color: var(--muted); line-height: 1.6; }
  .askw-chips { display: flex; flex-direction: column; gap: 8px; }
  .askw-chips[hidden] { display: none; }
  .askw-body > * { flex-shrink: 0; }
  .askw-chip { font-family: var(--font-mono); font-size: 12px; text-align: left; color: var(--ink);
    background: transparent; border: 1px solid var(--line-strong); border-radius: 4px;
    padding: 10px 12px; min-height: 44px; cursor: pointer; }
  .askw-chip:hover { border-color: var(--ink); background: var(--ink); color: var(--paper); }
  .askw-msg { font-size: 14px; line-height: 1.65; }
  .askw-msg--user { align-self: flex-end; max-width: 85%; background: var(--line); border-radius: 8px;
    padding: 10px 12px; white-space: pre-wrap; max-height: 10em; overflow: auto; }
  .askw-msg--error { color: #8C2C22; }
  .askw-msg p + p, .askw-msg p + ul, .askw-msg ul + p { margin-top: 10px; }
  .askw-msg ul { list-style: disc; padding-left: 1.2em; }
  .askw-msg li + li { margin-top: 6px; }
  .askw-msg a { text-decoration: underline; text-underline-offset: 3px; }
  .askw-thinking { font-family: var(--font-mono); font-size: 12px; color: var(--muted); }
  .askw-form { border-top: 1px solid var(--line); padding: 12px; display: flex; gap: 8px; align-items: flex-end; }
  .askw-input { flex: 1; resize: none; min-height: 44px; max-height: 140px; font-size: 16px; line-height: 1.4;
    color: var(--ink); background: #fff; border: 1px solid var(--line-strong); border-radius: 4px; padding: 10px 12px; }
  .askw-input:focus { outline: none; border-color: var(--ink); }
  .askw-send { min-height: 44px; padding: 0 16px; font-family: var(--font-mono); font-size: 12px; cursor: pointer;
    color: var(--paper); background: var(--ink); border: 1px solid var(--ink); border-radius: 4px; }
  .askw-send:disabled { opacity: 0.5; cursor: default; }
  .askw-foot { font-size: 11px; color: var(--muted); padding: 0 12px 10px; line-height: 1.5; }
  .askw-foot a { text-decoration: underline; }
  @media (max-width: 600px) {
    .askw-btn { right: 16px; bottom: 16px; }
    .askw-panel { inset: 0; width: 100%; height: 100%; border-radius: 0; border: 0; }
  }`;

  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'askw-btn';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'askw-panel');
  btn.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke-width="1.4" aria-hidden="true"><path d="M2 4.5a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 14 4.5v5A1.5 1.5 0 0 1 12.5 11H6l-3 3v-3H3.5A1.5 1.5 0 0 1 2 9.5v-5Z"/></svg>Ask my agent about my work';

  const panel = document.createElement('section');
  panel.className = 'askw-panel';
  panel.id = 'askw-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Ask about Kevin’s work');
  panel.innerHTML = `
    <div class="askw-head">
      <div><div class="askw-title">Ask my agent about my work</div>
      <div class="askw-sub">AI assistant, answers from my case studies and resume</div></div>
      <button type="button" class="askw-close" aria-label="Close">&times;</button>
    </div>
    <div class="askw-body" aria-live="polite">
      <p class="askw-intro">Paste a job description to see which projects fit, or ask a question. It links to its sources, and when something isn’t in my record, it says so.</p>
      <div class="askw-chips">
        <button type="button" class="askw-chip">Which projects fit an AI product role?</button>
        <button type="button" class="askw-chip">Has he worked in fintech?</button>
        <button type="button" class="askw-chip">Does he code?</button>
        <button type="button" class="askw-chip">How does he show the business value of design?</button>
      </div>
    </div>
    <form class="askw-form">
      <textarea class="askw-input" rows="1" maxlength="8000" aria-label="Your question or job description" placeholder="Ask, or paste a job description"></textarea>
      <button type="submit" class="askw-send">Ask</button>
    </form>
    <p class="askw-foot">Questions are logged anonymously; no names or IP addresses are stored. Prefer a person? <a href="mailto:kevin@kevinkeiper.com">Email Kevin</a>.</p>`;

  document.body.appendChild(btn);
  document.body.appendChild(panel);

  const body = panel.querySelector('.askw-body');
  const chips = panel.querySelector('.askw-chips');
  const form = panel.querySelector('.askw-form');
  const input = panel.querySelector('.askw-input');
  const send = panel.querySelector('.askw-send');
  let busy = false;
  let history = [];

  function esc(s) {
    return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  // Minimal, safe Markdown: https links, **bold**, "- " lists, paragraphs.
  function inline(s) {
    s = esc(s);
    s = s.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (m, text, url) => {
      const internal = /^https:\/\/(www\.)?kevinkeiper\.com\//.test(url);
      return '<a href="' + url + '"' + (internal ? '' : ' target="_blank" rel="noopener"') + '>' + text + '</a>';
    });
    return s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }
  function render(md) {
    return md.trim().split(/\n{2,}/).map(b => {
      const lines = b.split('\n');
      if (lines.every(l => /^\s*[-*] /.test(l))) {
        return '<ul>' + lines.map(l => '<li>' + inline(l.replace(/^\s*[-*] /, '')) + '</li>').join('') + '</ul>';
      }
      return '<p>' + lines.map(inline).join('<br>') + '</p>';
    }).join('');
  }

  function addMsg(kind, html) {
    const el = document.createElement('div');
    el.className = 'askw-msg askw-msg--' + kind;
    el.innerHTML = html;
    body.appendChild(el);
    body.scrollTop = body.scrollHeight;
    return el;
  }

  // Remember the conversation while the visitor moves between pages.
  function save() { try { sessionStorage.setItem(STORE, JSON.stringify(history)); } catch (e) {} }
  function restore() {
    try {
      const h = JSON.parse(sessionStorage.getItem(STORE) || '[]');
      if (Array.isArray(h) && h.length) {
        history = h;
        chips.hidden = true;
        h.forEach(m => addMsg(m.role === 'user' ? 'user' : 'bot', m.role === 'user' ? esc(m.content) : render(m.content)));
      }
    } catch (e) {}
  }

  function open() {
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    input.focus();
    body.scrollTop = body.scrollHeight;
  }
  function close() {
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }

  async function ask(question) {
    question = question.trim();
    if (busy) return;
    if (!question) { input.focus(); return; }
    busy = true; send.disabled = true; chips.hidden = true;
    addMsg('user', esc(question));
    const pending = addMsg('bot', '<span class="askw-thinking">Reading Kevin’s case studies…</span>');
    input.value = '';
    const messages = history.slice(-MAX_HISTORY).concat({ role: 'user', content: question });
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.reply) throw new Error(data.error || '');
      pending.innerHTML = render(data.reply);
      history = messages.concat({ role: 'assistant', content: data.reply });
      save();
    } catch (err) {
      pending.remove();
      addMsg('error', esc(err.message || 'The assistant couldn’t answer just now.') + ' Your question is back in the box, so you can try again.');
      input.value = question; // never lose what they typed
    } finally {
      busy = false; send.disabled = false;
      body.scrollTop = body.scrollHeight;
      input.focus();
    }
  }

  btn.addEventListener('click', open);
  panel.querySelector('.askw-close').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close(); });
  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
  });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 140) + 'px'; });
  chips.addEventListener('click', e => { const b = e.target.closest('.askw-chip'); if (b) ask(b.textContent); });

  restore();
})();
