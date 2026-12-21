// Plunder Bot — claims every FREE item in the Fortnite web Item Shop.
// Safety: only clicks cards showing FREE, and re-checks the purchase dialog
// before confirming. If any V-Bucks or real-money price appears, it aborts
// that item. It never spends anything.
(() => {
  if (window.__plunderBot) return;
  window.__plunderBot = true;

  let stop = false;
  let fastMode = true;
  let running = false;
  const failCounts = new Map(); const MAX_TRIES = 3;

  const sleep = async (ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (stop) throw new Error('__STOPPED__');
      await new Promise((r) => setTimeout(r, Math.min(40, end - Date.now())));
    }
    if (stop) throw new Error('__STOPPED__');
  };
  const jitter = () => {
    const r = Math.random();
    // Mostly quick, sometimes a longer human pause — never a fixed rhythm.
    if (r > 0.96) return 1800 + Math.random() * 1500;
    return fastMode ? 250 + r * r * 550 : 700 + r * r * 1300;
  };
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
  };

  // ---------- panel ----------
  const panel = document.createElement('div');
  panel.id = 'pb-panel';
  panel.innerHTML = `
    <style>
      #pb-panel *{box-sizing:border-box;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
      #pb-panel .pb-head{display:flex;align-items:center;gap:8px}
      #pb-panel .pb-title{font-size:15px;font-weight:800;letter-spacing:.2px;color:#f8fafc}
      #pb-panel .pb-ver{font-size:10px;font-weight:700;color:#0b1220;background:#a3e635;border-radius:999px;padding:2px 7px}
      #pb-panel .pb-sub{font-size:11.5px;color:#94a3b8;margin:4px 0 12px;line-height:1.45}
      #pb-panel button{border:0;border-radius:10px;font-weight:700;cursor:pointer;transition:filter .15s,transform .05s}
      #pb-panel button:hover{filter:brightness(1.12)}
      #pb-panel button:active{transform:scale(.98)}
      #pb-panel button:disabled{opacity:.45;cursor:not-allowed;filter:none}
      #pb-go{width:100%;padding:12px;background:#a3e635;color:#111827;font-size:14px;font-weight:800;border-radius:10px}
      #pb-panel .pb-row{display:flex;gap:8px;margin-top:8px}
      #pb-stop{flex:1;padding:9px;background:#450a0a;color:#fca5a5;font-size:12.5px}
      #pb-panel .pb-seg{display:flex;background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:3px;margin-top:8px;gap:3px}
      #pb-panel .pb-seg button{flex:1;padding:7px;background:transparent;color:#94a3b8;font-size:12px;border-radius:7px}
      #pb-panel .pb-seg button.pb-on{background:#a3e635;color:#111827}
      #pb-log{margin-top:10px;max-height:150px;overflow-y:auto;font-size:11.5px;line-height:1.55;color:#cbd5e1;background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:8px 10px;scrollbar-width:thin}

      #pb-panel .pb-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#a3e635;margin-left:auto}
      #pb-panel .pb-progress{height:3px;border-radius:999px;background:#0f172a;overflow:hidden;margin-top:10px;display:none}
      #pb-panel.pb-claiming .pb-progress{display:block}
      #pb-panel .pb-progress i{display:block;height:100%;width:100%;background:#a3e635}
      #pb-panel .pb-seg button{transition:background .2s,color .2s}
      #pb-panel .pb-foot{font-size:10.5px;color:#64748b;margin-top:8px;text-align:center}
    </style>
    <div class="pb-head"><span style="font-size:17px">🏴‍☠️</span><span class="pb-title">Plunder Bot</span><span class="pb-ver">v2.9</span><span class="pb-dot"></span></div>
    <div class="pb-sub">Claims every FREE item, row by row. Never spends V-Bucks.</div>
    <button id="pb-go"><span class="pb-go-lbl">Claim All Free</span></button>
    <button id="pb-stop" style="width:100%;margin-top:8px;padding:9px">Stop</button>
    <div class="pb-seg">
      <button id="pb-mode-safe">Safe</button>
      <button id="pb-mode-fast" class="pb-on">Fast</button>
    </div>
    <div class="pb-progress"><i></i></div><div id="pb-log"></div>
    <div class="pb-foot">Runs only in your browser · No token sharing</div>`;
  Object.assign(panel.style, {
    position: 'fixed', right: '16px', bottom: '16px', width: '292px', zIndex: '2147483647',
    background: 'rgba(11,18,32,.96)', color: '#f8fafc', border: '1px solid #334155',
    borderRadius: '16px', padding: '14px', boxShadow: '0 16px 48px rgba(0,0,0,.65)',
    backdropFilter: 'blur(8px)'
  });
  document.body.appendChild(panel);
  const logEl = panel.querySelector('#pb-log');
  const log = (msg) => {
    const line = document.createElement('div');
    line.textContent = msg;
    logEl.appendChild(line);
    while (logEl.children.length > 80) logEl.removeChild(logEl.firstChild);
    logEl.scrollTop = logEl.scrollHeight;
  };
  log('Ready. Click Claim All Free — row by row, top to bottom.');

  // ---------- human-like cursor ----------
  const cursor = document.createElement('div');
  Object.assign(cursor.style, {
    position: 'fixed', width: '14px', height: '14px', borderRadius: '50%',
    background: 'rgba(163,230,53,.9)', border: '2px solid #111', zIndex: '2147483647',
    pointerEvents: 'none', left: '50%', top: '50%', transition: 'none',
    boxShadow: '0 2px 8px rgba(0,0,0,.5)'
  });
  document.body.appendChild(cursor);
  let cx = innerWidth / 2, cy = innerHeight / 2;
  async function moveCursorTo(el) {
    const r = el.getBoundingClientRect();
    const tx = r.left + r.width * (0.3 + Math.random() * 0.4);
    const ty = r.top + r.height * (0.3 + Math.random() * 0.4);
    const steps = 14 + Math.floor(Math.random() * 12);
    const sx = cx, sy = cy;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      // slight wobble, like a real hand
      cx = sx + (tx - sx) * ease + Math.sin(t * 9) * 3 * (1 - t);
      cy = sy + (ty - sy) * ease + Math.cos(t * 7) * 3 * (1 - t);
      cursor.style.left = cx + 'px';
      cursor.style.top = cy + 'px';
      if (i % 3 === 0) {
        const dot = document.createElement('div');
        Object.assign(dot.style, { position:'fixed', width:'7px', height:'7px', borderRadius:'50%',
          background:'rgba(163,230,53,.55)', zIndex:'2147483646', pointerEvents:'none',
          left:(cx+3)+'px', top:(cy+3)+'px', transition:'opacity .5s, transform .5s' });
        document.body.appendChild(dot);
        requestAnimationFrame(() => { dot.style.opacity = '0'; dot.style.transform = 'scale(.3)'; });
        setTimeout(() => dot.remove(), 550);
      }
      await sleep(16 + Math.random() * 22);
    }
    el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: cx, clientY: cy }));
    await sleep(60 + Math.random() * 180); // brief hover before clicking
  }

  // ---------- finding free items ----------
  const isFreeText = (t) => /\bfree\b/i.test(t) || /\b0\s*v-?bucks\b/i.test(t);
  const isOwnedText = (t) => /\bowned\b/i.test(t);

  function cardName(el) {
    const lines = (el.innerText || '').split('\n').map(norm).filter(Boolean);
    const skip = /^(free|owned|new|bundle|v-?bucks|0)$/i;
    return lines.find((l) => !skip.test(l) && !/^\d[\d,]*$/.test(l)) || 'Item';
  }

  function findFreeCards() {
    const found = new Map();
    // Item cards are usually links to an item page.
    document.querySelectorAll('a[href*="/item-shop"]').forEach((a) => {
      const t = norm(a.innerText);
      if (!t || !isFreeText(t) || isOwnedText(t)) return;
      const key = a.href.split('?')[0];
      if (!found.has(key)) found.set(key, { el: a, key, name: cardName(a), bundle: /bundle/i.test(t) });
    });
    // Fallback: clickable ancestors of a visible "FREE" label.
    if (found.size === 0) {
      document.querySelectorAll('span,div,p').forEach((leaf) => {
        if (leaf.children.length || !/^\s*free\s*$/i.test(leaf.textContent || '')) return;
        let el = leaf;
        for (let i = 0; i < 6 && el; i++) {
          el = el.parentElement;
          if (el && (el.tagName === 'A' || el.tagName === 'BUTTON' || el.getAttribute('role') === 'button')) break;
        }
        if (!el || !visible(el)) return;
        const t = norm(el.innerText);
        if (isOwnedText(t)) return;
        const key = (el.href || '') + '|' + cardName(el);
        if (!found.has(key)) found.set(key, { el, key, name: cardName(el), bundle: /bundle/i.test(t) });
      });
    }
    // Row by row, top to bottom, left to right within each row:
    // finish the first row completely, then move to the second, until the end.
    // (Bundles still go first within their own row.)
    const pos = (c) => {
      const r = c.el.getBoundingClientRect();
      return { top: r.top + window.scrollY, left: r.left, h: r.height || 200 };
    };
    return [...found.values()].sort((a, b) => {
      const pa = pos(a), pb = pos(b);
      const rowA = Math.round(pa.top / Math.max(80, pa.h / 2));
      const rowB = Math.round(pb.top / Math.max(80, pb.h / 2));
      if (rowA !== rowB) return rowA - rowB;
      if (a.bundle !== b.bundle) return a.bundle ? -1 : 1;
      return pa.left - pb.left;
    });
  }

  async function loadWholeShop() {
    log('Scrolling to load the whole shop…');
    let last = 0;
    for (let i = 0; i < 60; i++) {
      window.scrollBy({ top: window.innerHeight * (0.5 + Math.random() * 0.7), behavior: 'smooth' });
      await sleep(350 + Math.random() * 650);
      if (Math.random() < 0.12) { window.scrollBy({ top: -300, behavior: 'smooth' }); await sleep(400); }
      const h = document.documentElement.scrollHeight;
      if (window.scrollY + window.innerHeight >= h - 50 && h === last) break;
      last = h;
    }
    window.scrollTo(0, 0);
    await sleep(300);
  }

  // ---------- purchase dialog handling ----------
  function findButton(patterns) {
    const els = [...document.querySelectorAll('button, [role="button"], a')].filter(visible);
    for (const p of patterns) {
      const hit = els.find((el) => p.test(norm(el.innerText || el.getAttribute('aria-label') || '')));
      if (hit) return hit;
    }
    return null;
  }

  async function waitFor(fn, timeout = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const v = fn();
      if (v) return v;
      await sleep(150);
    }
    return null;
  }

  // Find the purchase panel that contains the Buy/Claim button.
  // IMPORTANT (v1.5 fix): price checks must ONLY look inside this panel.
  // v1.4 scanned the whole page body, so other items' V-Bucks prices in
  // the shop grid made it abort every single claim.
  function purchaseScope(buyBtn) {
    const dlg = document.querySelector('[role="dialog"]');
    if (dlg && visible(dlg)) return dlg;
    let el = buyBtn;
    for (let i = 0; i < 8 && el; i++) {
      el = el.parentElement;
      if (!el) break;
      const t = norm(el.innerText);
      // A purchase panel is small and mentions free/price/buy; the shop
      // grid is huge and mentions many items. Stop before it gets big.
      if (t.length > 600) break;
      if (/free|v-?bucks|\$|€|£/i.test(t)) return el;
    }
    return buyBtn.parentElement || buyBtn;
  }

  function priceDetected(scope) {
    const t = norm(scope ? scope.innerText : '');
    if (/\$\s?\d/.test(t) || /€\s?\d/.test(t) || /£\s?\d/.test(t)) return 'real-money price';
    const m = t.match(/([\d][\d,]*)\s*v-?bucks/i);
    if (m && parseInt(m[1].replace(/,/g, ''), 10) > 0) return m[0];
    return null;
  }

  async function closeDialogOrBack(startPath) {
    const closeBtn = findButton([/^×$/, /^close$/i, /close/i]);
    if (closeBtn) { closeBtn.click(); await sleep(350); }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(250);
    if (location.pathname !== startPath) {
      history.back();
      await sleep(800);
    }
  }

  const rowTopOf = (el) => el.getBoundingClientRect().top + window.scrollY;

  async function claimOne(card) {
    const startPath = location.pathname;
    // Re-find the card fresh: the shop re-renders after navigation, so the
    // old element reference can be stale/dead (v1.5 fix).
    const fresh = findFreeCards().find((c) => c.key === card.key);
    if (fresh) card = fresh;
    if (!document.contains(card.el)) return 'retry';
    card.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await sleep(250 + Math.random() * 250);
    if (!visible(card.el)) { card.el.scrollIntoView({ block: 'center' }); await sleep(400); }
    await moveCursorTo(card.el);
    card.el.click();
    await sleep(jitter());

    const buyBtn = await waitFor(() =>
      findButton([/^buy$/i, /^claim$/i, /^purchase$/i, /buy now/i, /claim now/i, /^get$/i]));
    if (!buyBtn) {
      // Maybe it was already owned, or the page is still loading.
      if (isOwnedText(norm(document.body.innerText)) && location.pathname !== startPath) {
        log(`✔️ ${card.name}: already owned.`);
        await closeDialogOrBack(startPath);
        return 'owned';
      }
      log(`⚠️ ${card.name}: no Buy/Claim button yet, will retry.`);
      await closeDialogOrBack(startPath);
      return 'retry';
    }

    const scope = purchaseScope(buyBtn);
    const price = priceDetected(scope);
    if (price) {
      log(`🛑 ${card.name}: shows a price (${price}) — NOT claiming.`);
      await closeDialogOrBack(startPath);
      return 'priced';
    }
    if (!isFreeText(norm(scope.innerText)) && !isFreeText(norm(buyBtn.innerText))) {
      log(`🛑 ${card.name}: FREE not shown in purchase panel — NOT claiming.`);
      await closeDialogOrBack(startPath);
      return 'priced';
    }

    await moveCursorTo(buyBtn);
    buyBtn.click();
    await sleep(jitter());

    // Confirmation step, if Epic shows one.
    const confirmBtn = await waitFor(() =>
      findButton([/^confirm$/i, /confirm purchase/i, /^yes$/i, /^claim$/i, /^buy$/i]), 2200);
    if (confirmBtn) {
      const price2 = priceDetected(purchaseScope(confirmBtn));
      if (price2) {
        log(`🛑 ${card.name}: price appeared at confirm (${price2}) — aborted.`);
        await closeDialogOrBack(startPath);
        return 'priced';
      }
      await moveCursorTo(confirmBtn);
      confirmBtn.click();
      await sleep(jitter());
    }

    const done = await waitFor(() => {
      const t = norm(document.body.innerText);
      return /owned|success|added to your locker|purchase complete|thank you/i.test(t);
    }, 3000);
    log(done ? `✅ Claimed: ${card.name}` : `❓ ${card.name}: clicked through, check your locker.`);
    await closeDialogOrBack(startPath);
    return done ? 'claimed' : 'retry';
  }

  // ---------- main ----------
  const modeSafeBtn = panel.querySelector('#pb-mode-safe');
  const modeFastBtn = panel.querySelector('#pb-mode-fast');
  const setMode = (fast) => {
    fastMode = fast;
    modeSafeBtn.classList.toggle('pb-on', !fast);
    modeFastBtn.classList.toggle('pb-on', fast);
    log(fast ? 'Fast mode on — quick claiming, no breaks.' : 'Safe mode on — slower, with human breaks.');
  };
  modeSafeBtn.onclick = () => setMode(false);
  modeFastBtn.onclick = () => setMode(true);
  panel.querySelector('#pb-stop').onclick = () => { stop = true; log('Stopping after current item…'); };

  const goBtn = panel.querySelector('#pb-go');
  panel.querySelector('#pb-go').onclick = async () => {
    if (running) return;
    running = true;
    goBtn.disabled = true; panel.classList.add('pb-claiming');
    goBtn.querySelector('.pb-go-lbl').textContent = 'Claiming…';
    stop = false;
    failCounts.clear();
    let claimed = 0;
    let nextBreakAt = 8 + Math.floor(Math.random() * 7);
    try {
      window.scrollTo(0, 0);
      await sleep(300);
      let emptyScrolls = 0;
      while (!stop) {
        const all = findFreeCards().filter((c) => (failCounts.get(c.key) || 0) < MAX_TRIES);
        if (!all.length) {
          // No free item anywhere in the loaded page: scroll down one screen
          // to load the next rows, then check again.
          const before = window.scrollY;
          window.scrollBy({ top: window.innerHeight * 0.9, behavior: 'smooth' });
          await sleep(650);
          if (window.scrollY === before || ++emptyScrolls >= 3) break;
          continue;
        }
        emptyScrolls = 0;
        // Lock onto the topmost row that still has free items.
        const firstTop = rowTopOf(all[0].el);
        const rowCards = all.filter((c) => Math.abs(rowTopOf(c.el) - firstTop) < 60);
        log(`Row: ${rowCards.length} free item(s) to claim here.`);
        // Claim EVERY free item in this row before moving anywhere.
        // After each claim, re-scan the same row (the shop re-renders),
        // so the item beside the one just claimed is never skipped.
        let rowEmptyChecks = 0;
        while (!stop && rowEmptyChecks < 2) {
          const inRow = findFreeCards()
            .filter((c) => (failCounts.get(c.key) || 0) < MAX_TRIES)
            .filter((c) => Math.abs(rowTopOf(c.el) - firstTop) < 60);
          if (!inRow.length) {
            rowEmptyChecks++;
            window.scrollTo({ top: Math.max(0, firstTop - 120), behavior: 'smooth' });
            await sleep(450); // let the row re-render, then confirm it is really empty
            continue;
          }
          rowEmptyChecks = 0;
          const card = inRow[0];
          const pageText = norm(document.body.innerText);
          if (/captcha|verify you are human|too many requests|rate limit|temporarily blocked/i.test(pageText)) {
            log('🛑 Safety stop: Epic is asking for verification or limiting requests. Stopping to protect your account.');
            stop = true; break;
          }
          if (!fastMode && claimed > 0 && claimed >= nextBreakAt) {
            nextBreakAt = claimed + 8 + Math.floor(Math.random() * 7);
            const rest = 20000 + Math.random() * 20000;
            log(`☕ Taking a human break for ${Math.round(rest / 1000)}s after ${claimed} claims…`);
            await sleep(rest);
          }
          log(`Claiming ${claimed + 1}: ${card.name} (${inRow.length} free left in this row)`);
          const result = await claimOne(card);
          if (result === 'claimed') { claimed++; failCounts.delete(card.key); }
          else if (result === 'owned' || result === 'priced') { failCounts.set(card.key, MAX_TRIES); }
          else {
            const n = (failCounts.get(card.key) || 0) + 1;
            failCounts.set(card.key, n);
            log(n < MAX_TRIES ? `↩️ ${card.name}: will retry (${n}/${MAX_TRIES}).` : `⏭️ ${card.name}: giving up after ${MAX_TRIES} tries.`);
            await sleep(jitter());
          }
          // Stay on this row: scroll back to it before claiming the next one.
          window.scrollTo({ top: Math.max(0, firstTop - 120), behavior: 'smooth' });
          await sleep(250);
        }
        // Row is fully done. Only now scroll down to the next row.
        if (!stop) {
          window.scrollBy({ top: window.innerHeight * 0.85, behavior: 'smooth' });
          await sleep(600);
        }
      }
      if (!stop) log(`🏴‍☠️ Done! Claimed ${claimed} item(s). Refresh to see them owned.`);
    } catch (e) {
      if (e.message === '__STOPPED__') log(`⏹️ Stopped immediately. Claimed ${claimed} item(s).`);
      else log('Error: ' + e.message);
    } finally {
      running = false;
      goBtn.disabled = false; panel.classList.remove('pb-claiming');
      goBtn.querySelector('.pb-go-lbl').textContent = 'Claim All Free';
    }
  };
})();
