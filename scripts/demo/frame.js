// Runs before the app inside the demo page. A page inside Claude cannot change its address, open windows, share, or
// show the browser's own alert, so these stand in for them.
{
  // The app's address and history, kept in memory. pack.mjs points the app here.
  const at = new URL('https://race-crew.demo/');
  at.assign = at.replace = (to) => { at.href = new URL(to, at).href; };
  at.reload = () => location.reload();
  window.rcLocation = at;
  const steps = [{ state: null, href: at.href }];
  let now = 0;
  const put = (state, to) => ({ state, href: to ? new URL(to, at).href : at.href });
  window.rcHistory = {
    get state() { return steps[now].state; },
    get length() { return steps.length; },
    pushState(state, _, to) { steps.splice(now + 1, steps.length, put(state, to)); now++; at.href = steps[now].href; },
    replaceState(state, _, to) { steps[now] = put(state, to); at.href = steps[now].href; },
    go(n) {
      if (!steps[now + n]) return;
      now += n;
      at.href = steps[now].href;
      setTimeout(() => dispatchEvent(new PopStateEvent('popstate', { state: steps[now].state })));
    },
    back() { this.go(-1); },
    forward() { this.go(1); },
  };

  // Where the browser keeps nothing for a page, remember until it closes.
  try { localStorage.getItem('race-crew'); } catch {
    const kept = new Map();
    Object.defineProperty(window, 'localStorage', { configurable: true, value: {
      getItem: (k) => kept.get(String(k)) ?? null, setItem: (k, v) => { kept.set(String(k), String(v)); }, removeItem: (k) => { kept.delete(String(k)); },
      clear: () => kept.clear(), key: (i) => [...kept.keys()][i] ?? null, get length() { return kept.size; },
    } });
  }

  // Light or dark: what Claude is set to, else what the device is set to. The page around this one says which.
  const real = matchMedia('(prefers-color-scheme: dark)'), look = new EventTarget();
  let chosen = window.name;
  Object.defineProperty(look, 'matches', { get: () => (chosen ? chosen === 'dark' : real.matches) });
  look.media = real.media;
  look.addListener = (f) => look.addEventListener('change', f);
  look.removeListener = (f) => look.removeEventListener('change', f);
  const paint = () => {
    document.documentElement.style.colorScheme = look.matches ? 'dark' : 'light';
    look.dispatchEvent(Object.assign(new Event('change'), { matches: look.matches, media: look.media }));
  };
  real.addEventListener('change', paint);
  paint();
  const plain = window.matchMedia.bind(window);
  window.matchMedia = (q) => (/prefers-color-scheme:\s*dark/.test(q) ? look : plain(q));

  addEventListener('message', ({ data, source }) => {
    if (source !== parent) return;
    if (data?.look !== undefined) { chosen = data.look; paint(); }
    if (data?.startOver) {
      for (const k of Object.keys(localStorage)) if (k.startsWith('race-crew/')) localStorage.removeItem(k);
      parent.postMessage({ cleared: true }, '*');
    }
  });

  // Boxes with a question, a message or a link.
  window.rcBox = ({ title, message, choices = [], close, link }) => {
    const make = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
    const d = make('dialog', 'rc-box'), row = make('div', 'rc-row');
    d.setAttribute('aria-label', title);
    d.append(make('h2', '', title));
    if (message) d.append(make('p', '', message));
    if (link) {
      const a = make('a', 'rc-main', `Open ${new URL(link).hostname.replace(/^www\./, '')}`);
      a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.onclick = () => setTimeout(() => d.close());
      row.append(a);
    }
    for (const c of choices) {
      const b = make('button', 'rc-main', c.text);
      b.onclick = () => { if (!c.stay) d.close(); c.onPress(b); };
      row.append(b);
    }
    const no = make('button', '', close);
    no.onclick = () => d.close();
    row.append(no);
    d.append(row);
    d.onclick = (e) => { if (e.target === d) d.close(); };
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
  };

  window.open = (to) => {
    const link = String(to);
    if (/^https:\/\//.test(link)) window.rcBox({ title: 'This is on another website', link, close: 'Stay here' });
    else window.rcBox({ title: 'This works on a phone', message: link.replace(/^[a-z]+:/i, ''), close: 'OK' });
    return null;
  };

  const copy = async (words, by) => {
    try { await navigator.clipboard.writeText(words); return true; } catch {}
    const t = document.createElement('textarea');
    t.value = words;
    by.after(t);
    t.select();
    const done = document.execCommand('copy');
    t.remove();
    by.focus();
    return done;
  };
  const share = ({ title, text = '', url }) => {
    const words = [text, url].filter(Boolean).join('\n');
    window.rcBox({
      title: 'Your phone’s share menu opens here',
      message: `${title === 'picture' ? 'It sends the picture with these words:' : 'It sends:'}\n\n${words}`,
      choices: [{ text: 'Copy the words', stay: true, onPress: async (b) => { b.textContent = (await copy(words, b)) ? 'Copied' : 'Could not copy here'; } }],
      close: 'Close',
    });
    return Promise.resolve();
  };
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
}
