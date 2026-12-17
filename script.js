// דף תרומות חיים בכבוד: טופס תשלום בתוך הדף (נדרים פלוס), מחשבון הזיכוי, מחשבון זכאות,
// ספירה לאחור, שיתוף ותנועה.
(function () {
  const NEDARIM = 'https://www.matara.pro/nedarimplus/online/?mosad=7000218';
  const DEFAULT_GROUP = 'תרומות והנצחות';                // מטרה כללית שקיימת בנדרים פלוס
  const CREDIT = 0.35;                                    // יחיד ועוסק, סעיף 46
  const CREDIT_COMPANY = 0.23;                            // חברה בע"מ
  const MIN_YEAR = 207;                                   // סף שנתי 2026
  const CAP_SHEKEL = 10354816;                            // תקרה בשקלים 2026
  const TAX_YEAR_END = new Date(2026, 11, 31, 23, 59, 59); // כ"א טבת תשפ"ז

  const $ = id => document.getElementById(id);
  const toNum = s => parseInt(String(s || '').replace(/[^\d]/g, ''), 10) || 0;
  const fmt = n => Math.round(n).toLocaleString('en-US') + ' ₪';

  // ---------- כתובת טופס נדרים פלוס ----------
  function nedUrl({ amount = 0, monthly = false, group = DEFAULT_GROUP, method = '' } = {}) {
    let u = NEDARIM + '&RemoveBg=1';
    if (amount > 0) u += '&Amount=' + amount;
    if (method === 'bit') u += '&OnlyBit=1';                 // ביט בלבד
    else if (method === 'masav') u += '&onlymasav=1';        // הוראת קבע מחשבון הבנק
    else u += monthly ? '&KevaDefault=1' : (amount > 0 ? '&NormalDefault=1' : '');
    if (group) u += '&groupe=' + encodeURIComponent(group);
    return u;
  }

  // ---------- חלון התשלום ----------
  const pay = $('pay');
  const frame = $('pay-frame');
  let lastFocus = null;

  function openPay(opts) {
    if (!pay) return;
    const { amount = 0, monthly = false, title = '', method = '' } = opts;
    const perMonth = monthly || method === 'masav';
    const parts = [];
    if (title) parts.push(title);
    if (method === 'bit') parts.push('תשלום בביט');
    if (method === 'masav') parts.push('הוראת קבע מהבנק');
    if (amount > 0) parts.push(fmt(amount) + (perMonth ? ' בכל חודש' : ''));
    if (amount > 0) parts.push('חוזר אליך ' + fmt(amount * CREDIT) + (perMonth ? ' בחודש' : ''));
    $('pay-sum').textContent = parts.length ? parts.join(' · ') : 'בוחרים סכום בטופס';
    $('pay-loading').hidden = false;
    frame.src = nedUrl(opts);
    lastFocus = document.activeElement;
    pay.hidden = false;
    document.documentElement.classList.add('pay-open');
    requestAnimationFrame(() => pay.classList.add('is-open'));
    pay.querySelector('.pay__x').focus();
  }

  function closePay() {
    if (!pay || pay.hidden) return;
    pay.classList.remove('is-open');
    document.documentElement.classList.remove('pay-open');
    setTimeout(() => { pay.hidden = true; frame.src = 'about:blank'; }, 250);
    if (lastFocus) lastFocus.focus();
  }

  function setupPay() {
    if (!pay) return;
    frame.addEventListener('load', () => { if (frame.src !== 'about:blank') $('pay-loading').hidden = true; });
    pay.addEventListener('click', e => { if (e.target.closest('[data-close]')) closePay(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closePay(); });

    // כל כפתור תרומה פותח את הטופס בתוך הדף
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-ned]');
      if (!a) return;
      e.preventDefault();
      const card = a.closest('.pack');
      if (a.dataset.method) return openPay({ amount: a.closest('.calc__card') ? calc.amount : 0, method: a.dataset.method });
      if (a.id === 'calc-btn') return openPay({ amount: calc.amount, monthly: calc.monthly });
      if (a.id === 'wiz-btn') return openPay({ amount: wiz.donation });
      if (a.dataset.amount) return openPay({ amount: toNum(a.dataset.amount) });
      if (card && a.hasAttribute('data-pack')) {
        const title = card.querySelector('.pack__nm').textContent.replace(/\s+/g, ' ').trim();
        return openPay({ amount: toNum(card.querySelector('[data-amount-text]').textContent), title, group: title });
      }
      openPay({});
    });
  }

  // ---------- מסלולים: הסכום בפועל והקישור הגיבוי ----------
  function syncPacks() {
    document.querySelectorAll('.pack').forEach(card => {
      const amtEl = card.querySelector('[data-amount-text]');
      if (!amtEl) return;
      const amount = toNum(amtEl.textContent);
      const net = card.querySelector('[data-net]');
      const netText = fmt(amount * (1 - CREDIT));
      if (net && net.textContent !== netText) net.textContent = netText; // רק כשיש שינוי, כדי שלא ייווצר מעגל
      const title = card.querySelector('.pack__nm').textContent.replace(/\s+/g, ' ').trim();
      const btn = card.querySelector('[data-pack]');
      if (btn) btn.href = nedUrl({ amount, group: title });
    });
  }

  // ---------- מחשבון הזיכוי ----------
  const calc = { amount: 1000, monthly: false };

  function setupCalc() {
    const input = $('calc-input');
    if (!input) return;
    const pills = document.querySelectorAll('.calc__pick .pill');
    const modes = document.querySelectorAll('.calc__mode .mode');
    const card = document.querySelector('.calc__card');

    function render() {
      const a = calc.amount;
      $('out-give').textContent = fmt(a);
      $('out-fam').textContent = fmt(a);
      $('out-back').textContent = fmt(a * CREDIT);
      $('out-net').textContent = fmt(a * (1 - CREDIT));
      $('calc-btn-sum').textContent = fmt(a);
      $('calc-btn').href = nedUrl({ amount: a, monthly: calc.monthly });
      card.classList.toggle('is-monthly', calc.monthly);
      $('calc-note').hidden = !calc.monthly;
      pills.forEach(p => p.classList.toggle('is-on', toNum(p.dataset[calc.monthly ? 'monthly' : 'once']) === a));
    }

    function labelPills() {
      pills.forEach(p => { p.textContent = fmt(toNum(p.dataset[calc.monthly ? 'monthly' : 'once'])); });
    }

    pills.forEach(p => p.addEventListener('click', () => {
      calc.amount = toNum(p.dataset[calc.monthly ? 'monthly' : 'once']);
      input.value = calc.amount.toLocaleString('en-US');
      render();
    }));

    modes.forEach(m => m.addEventListener('click', () => {
      calc.monthly = m.dataset.mode === 'monthly';
      modes.forEach(x => { const on = x === m; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on); });
      labelPills();
      const def = [...pills].find(p => p.classList.contains('is-def')) || pills[1];
      calc.amount = toNum(def.dataset[calc.monthly ? 'monthly' : 'once']);
      input.value = calc.amount.toLocaleString('en-US');
      render();
    }));

    input.addEventListener('input', () => {
      calc.amount = Math.min(toNum(input.value), 9999999);
      input.value = calc.amount ? calc.amount.toLocaleString('en-US') : '';
      render();
    });

    pills[1].classList.add('is-def');
    calc.amount = toNum(input.value);
    render();
  }

  // ---------- מחשבון זכאות ----------
  const wiz = { who: 'person', tax: 'salary', prev: 0, donation: 1000, income: 0, taxPaid: 0 };
  const HOW = {
    salary: 'באזור האישי באתר רשות המסים, תחת "מיצוי זכויות" ו"תרומות", מאשרים למעסיק לקבל את סכום התרומות, והזיכוי מופיע בתלוש. אם המעסיק לא מחובר למערכת, עושים תיאום מס, או מבקשים החזר מס אחרי סוף השנה, עד 6 שנים אחורה.',
    pension: 'כמו שכיר: באזור האישי באתר רשות המסים מאשרים לגוף שמשלם את הפנסיה לקבל את סכום התרומות, והזיכוי מופיע בתלוש הפנסיה. אפשר גם בתיאום מס, או בבקשת החזר מס אחרי סוף השנה, עד 6 שנים אחורה.',
    self: 'מצרפים את הקבלות לדוח השנתי. הזיכוי ניתן בשומה השנתית, ולא במקדמות במהלך השנה.',
    company: 'החברה מצרפת את הקבלות לדוח השנתי שלה. הזיכוי לחברה בע"מ הוא בשיעור מס החברות, 23%.',
    none: 'אם בן או בת הזוג משלמים מס הכנסה, בני הזוג יכולים לבחור שהזיכוי יינתן להם, ואז הם מקבלים אותו בתלוש או בהחזר מס.'
  };

  function setupWiz() {
    const box = $('wiz');
    if (!box) return;
    const don = $('wiz-don'), prev = $('wiz-prev'), inc = $('wiz-inc');

    // קישור עם סכום מוכן: ?d=5000 (תרומה עכשיו), ?p=12000 (כבר תרם השנה)
    const q = new URLSearchParams(location.search);
    if (toNum(q.get('d'))) don.value = toNum(q.get('d')).toLocaleString('en-US');
    if (toNum(q.get('p'))) prev.value = toNum(q.get('p')).toLocaleString('en-US');

    function render() {
      const company = wiz.who === 'company';
      $('wiz-tax').hidden = company;
      $('wiz-n3').firstChild.textContent = (company ? '2. כמה החברה כבר תרמה השנה ' : '3. כמה כבר תרמת השנה ');
      $('wiz-n4').textContent = (company ? '3. ' : '4. ') + 'כמה תתרום עכשיו לחיים בכבוד';
      const rate = company ? CREDIT_COMPANY : CREDIT;
      const p = wiz.prev, d = wiz.donation, total = p + d;
      const cap = Math.min(CAP_SHEKEL, wiz.income > 0 ? wiz.income * 0.3 : Infinity);
      const baseTotal = Math.min(total, cap), basePrev = Math.min(p, cap);
      const limit = wiz.taxPaid > 0 && !company ? wiz.taxPaid : Infinity;   // הזיכוי לא עולה על המס ששולם
      const creditTotal = total > MIN_YEAR ? Math.min(baseTotal * rate, limit) : 0;
      const creditNow = total > MIN_YEAR ? Math.max(0, creditTotal - Math.min(basePrev * rate, limit)) : 0;
      const taxCapped = baseTotal * rate > limit;
      const excess = Math.max(0, total - baseTotal);
      const room = wiz.income > 0 ? Math.max(0, cap - total) : 0;
      let state = 'ok', badge = 'זכאי לזיכוי', msg = '';

      if (!company && wiz.tax === 'none') {
        state = 'warn'; badge = 'כנראה לא תקבל זיכוי בעצמך';
        msg = 'הזיכוי מקטין מס הכנסה שאתה משלם, ולכן מי שלא משלם מס הכנסה לא נהנה ממנו. גם מס על הכנסות אחרות, כמו ריבית או רווחי הון, נחשב. התרומה עדיין מגיעה במלואה למשפחות.';
      } else if (total <= MIN_YEAR) {
        state = 'warn'; badge = 'עוד לא עברת את הסף';
        msg = `הזיכוי ניתן כשסך התרומות שלך בשנה, לכל המוסדות עם סעיף 46 יחד, עולה על ${MIN_YEAR} ₪.`;
      } else {
        msg = `על כל התרומות של השנה (${fmt(total)}) מגיע לך זיכוי של ${fmt(creditTotal)}.`;
        if (p > 0 && creditNow > 0) msg += ` מתוכם ${fmt(creditNow)} בזכות התרומה עכשיו.`;
        if (taxCapped) msg += ` הזיכוי לא יכול לעלות על המס שאתה משלם בשנה (כ־${fmt(limit)} לפי התלוש), ולכן זה המקסימום.`;
        else if (excess > 0) msg += ` הזיכוי מוגבל ל־30% מההכנסה החייבת, ולכן ${fmt(excess)} עוברים לשנים הבאות, עד 3 שנות מס קדימה.`;
        else if (room > 0) msg += ` לפי ההכנסה שהזנת, אפשר לתרום השנה עוד עד ${fmt(room)} ולקבל עליהם זיכוי.`;
      }

      $('wiz-res').dataset.state = state;
      $('res-badge-t').textContent = badge;
      $('res-nums').hidden = state !== 'ok';
      $('res-total').textContent = fmt(creditTotal);
      $('res-credit').textContent = fmt(creditNow);
      $('res-net').textContent = fmt(d - creditNow);
      $('res-msg').textContent = msg;
      $('res-how').textContent = company ? HOW.company : HOW[wiz.tax];
      $('wiz-btn-sum').textContent = fmt(d);
      $('wiz-btn').href = nedUrl({ amount: d });
    }

    box.querySelectorAll('.opt').forEach(o => o.addEventListener('click', () => {
      wiz[o.dataset.k] = o.dataset.v;
      box.querySelectorAll(`.opt[data-k="${o.dataset.k}"]`).forEach(x => {
        const on = x === o; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on);
      });
      render();
    }));
    [[don, 'donation'], [prev, 'prev'], [inc, 'income']].forEach(([el, k]) => {
      el.addEventListener('input', () => {
        wiz[k] = Math.min(toNum(el.value), 999999999);
        el.value = wiz[k] ? wiz[k].toLocaleString('en-US') : '';
        render();
      });
      wiz[k] = toNum(el.value);
    });
    render();
    // נתונים מקורא התלוש
    window.ChaimWiz = {
      apply({ income = 0, taxPaid = 0, prev: pv = null, donation = null, tax: tx = 'salary' }) {
        wiz.who = 'person'; wiz.tax = tx;
        if (pv !== null) { wiz.prev = Math.round(pv); prev.value = wiz.prev ? wiz.prev.toLocaleString('en-US') : ''; }
        if (donation !== null && donation > 0) { wiz.donation = Math.round(donation); don.value = wiz.donation.toLocaleString('en-US'); }
        box.querySelectorAll('.opt').forEach(x => {
          const on = wiz[x.dataset.k] === x.dataset.v; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on);
        });
        if (income > 0) { wiz.income = Math.round(income); inc.value = wiz.income.toLocaleString('en-US'); }
        wiz.taxPaid = Math.round(taxPaid);
        render();
      }
    };
  }

  // ---------- שנים אחורה ----------
  function setupBack() {
    const box = $('back');
    if (!box) return;
    const rows = [...box.querySelectorAll('.back__row')];
    const run = () => {
      let sum = 0;
      rows.forEach(r => {
        const v = toNum(r.querySelector('input').value), min = +r.dataset.min;
        const c = v > min ? v * CREDIT : 0;
        sum += c;
        const out = r.querySelector('.back__r');
        out.textContent = fmt(c);
        r.classList.toggle('is-on', c > 0);
        r.classList.toggle('is-low', v > 0 && v <= min);
        out.title = v > 0 && v <= min ? `מתחת לסף של ${min} ₪ באותה שנה` : '';
      });
      $('back-total').textContent = fmt(sum);
    };
    rows.forEach(r => r.querySelector('input').addEventListener('input', e => {
      const v = toNum(e.target.value); e.target.value = v ? v.toLocaleString('en-US') : ''; run();
    }));
    run();
  }

  // ---------- תזכורת ליומן (נוצרת בדפדפן, בלי שרת) ----------
  function setupCalendar() {
    const b = $('calrem');
    if (!b) return;
    b.addEventListener('click', () => {
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//chaim//donate//HE', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
        'UID:chaim-taxyear-2026@trumot.chimb.org', 'DTSTAMP:20261217T000000Z',
        'DTSTART:20261229T080000Z', 'DTEND:20261229T083000Z',
        'SUMMARY:תרומה לפני סוף שנת המס (כ"א טבת)',
        'DESCRIPTION:תרומה עד סוף שנת המס מזכה ב־35% זיכוי ממס הכנסה. ' + SHARE_URL,
        'URL:' + SHARE_URL,
        'BEGIN:VALARM', 'TRIGGER:-PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:תרומה לפני סוף שנת המס', 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'תזכורת-סוף-שנת-המס.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    });
  }

  // ---------- סרטונים: נבנים מרשימה (נערכת באזור הניהול), נטענים רק בלחיצה ----------
  const DEFAULT_VIDEOS = [
    { id: 'tishrei', src: 'assets/video/tishrei.mp4', poster: 'assets/video/tishrei.jpg', title: 'סיכום חלוקת חודש תשרי תשפ"ז', shape: 'wide' },
    { id: 'pesach', src: 'assets/video/pesach.mp4', poster: 'assets/video/pesach.jpg', title: 'חלוקת קמחא דפסחא', shape: 'wide' },
    { id: 'shavuot', src: 'assets/video/shavuot.mp4', poster: 'assets/video/shavuot.jpg', title: 'חלוקת מוצרי חלב לשבועות', shape: 'wide' },
    { id: 'prep', src: 'assets/video/prep.mp4', poster: 'assets/video/prep.jpg', title: 'ההכנות לחלוקת הפסח', shape: 'tall' },
    { id: 'night', src: 'assets/video/night.mp4', poster: 'assets/video/night.jpg', title: 'ערב החלוקה', shape: 'tall' }
  ];
  const safeSrc = s => typeof s === 'string' && /^(assets\/video\/|videos\/)[\w\-./]+$/.test(s);
  function videoList() {
    try {
      const raw = window.LazySite && window.LazySite.current('videos.list');
      const list = raw ? JSON.parse(raw) : null;
      if (Array.isArray(list)) return list.filter(v => v && safeSrc(v.src) && (!v.poster || safeSrc(v.poster)));
    } catch { /* רשימה פגומה: חוזרים לברירת המחדל */ }
    return DEFAULT_VIDEOS;
  }
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  function videoCard(v, cls) {
    const f = document.createElement('figure');
    f.className = 'vid ' + cls;
    f.innerHTML = `<div class="vid__box"><video preload="none" playsinline></video>
      <button type="button" class="vid__play">${PLAY}</button>
      <p class="vid__blocked" hidden>הסרטון לא נטען. אם יש לך סינון, ייתכן שהוא עוד ממתין לאישור.</p></div><figcaption></figcaption>`;
    const vid = f.querySelector('video');
    if (v.poster) vid.poster = v.poster;
    vid.dataset.src = v.src;
    f.querySelector('figcaption').textContent = v.title || '';
    f.querySelector('.vid__play').setAttribute('aria-label', 'הפעלת הסרטון: ' + (v.title || ''));
    return f;
  }
  function renderVideos(list) {
    const box = $('vids');
    if (!box) return;
    list = list || videoList();
    box.replaceChildren();
    const sec = $('videos');
    if (sec) sec.hidden = !list.length;
    if (!list.length) return;
    const [first, ...rest] = list;
    box.append(videoCard(first, 'vid--feat'));
    const wide = rest.filter(v => v.shape !== 'tall'), tall = rest.filter(v => v.shape === 'tall');
    if (wide.length) { const g = document.createElement('div'); g.className = 'vids__wide'; wide.forEach(v => g.append(videoCard(v, 'vid--wide'))); box.append(g); }
    if (tall.length) { const g = document.createElement('div'); g.className = 'vids__tall'; tall.forEach(v => g.append(videoCard(v, 'vid--tall'))); box.append(g); }
    box.querySelectorAll('.vid').forEach(wireVideo);
  }
  function wireVideo(f) {
    const v = f.querySelector('video'), btn = f.querySelector('.vid__play'), msg = f.querySelector('.vid__blocked');
    const others = () => document.querySelectorAll('.vid video').forEach(o => { if (o !== v) o.pause(); });
    btn.addEventListener('click', () => {
      others();
      if (!v.getAttribute('src')) v.src = v.dataset.src;
      v.controls = true;
      f.classList.add('is-on');
      v.play().catch(() => {});
    });
    v.addEventListener('play', () => { f.classList.add('is-on'); others(); });
    v.addEventListener('error', () => { if (v.getAttribute('src')) { msg.hidden = false; f.classList.add('is-err'); } });
  }
  function setupVideos() {
    renderVideos();
    document.addEventListener('lazysite:ready', () => renderVideos());
    window.ChaimVideos = { defaults: DEFAULT_VIDEOS, list: videoList, render: renderVideos };
  }

  // ---------- שליחה לחבר ----------
  const SHARE_URL = 'https://trumot.chimb.org/';
  const SHARE_TEXT = 'מצאתי מחשבון שמראה בחצי דקה כמה מס חוזר על כל התרומות של השנה. שווה לבדוק לפני סוף שנת המס (כ"א טבת):';
  function setupSharebox() {
    const box = document.querySelector('.sharebox');
    if (!box) return;
    const ok = box.querySelector('.sharebox__ok');
    const copied = () => { ok.hidden = false; setTimeout(() => { ok.hidden = true; }, 3500); };
    const copy = async () => { try { await navigator.clipboard.writeText(SHARE_URL); copied(); } catch { /* */ } };
    box.querySelector('[data-share="mail"]').href =
      'mailto:?subject=' + encodeURIComponent('כמה מהתרומות שלך חוזר אליך? מחשבון לסוף שנת המס') +
      '&body=' + encodeURIComponent(SHARE_TEXT + '\n' + SHARE_URL);
    box.querySelector('[data-share="copy"]').addEventListener('click', copy);
    box.querySelector('[data-share="native"]').addEventListener('click', async () => {
      if (navigator.share) { try { await navigator.share({ title: 'מחשבון החזר מס על תרומות', text: SHARE_TEXT, url: SHARE_URL }); } catch { /* בוטל */ } return; }
      copy();
    });
  }

  // ---------- ספירה לאחור ----------
  function setupCountdown() {
    const left = () => TAX_YEAR_END - new Date();
    const chip = $('countdown');
    const days = Math.ceil(left() / 86400000);
    if (chip && days >= 1) {
      chip.textContent = days === 1 ? 'היום האחרון לזיכוי השנה' : `נשארו עוד ${days} ימים`;
      chip.hidden = false;
    }
    const ticker = $('ticker');
    if (!ticker || left() <= 0) return;
    ticker.hidden = false;
    const cells = { d: 86400000, h: 3600000, m: 60000, s: 1000 };
    const pad = n => String(n).padStart(2, '0');
    const tick = () => {
      let ms = Math.max(0, left());
      for (const [k, unit] of Object.entries(cells)) {
        const v = Math.floor(ms / unit); ms -= v * unit;
        const el = ticker.querySelector(`[data-t="${k}"]`);
        if (el.textContent !== pad(v)) el.textContent = pad(v);
      }
    };
    tick();
    setInterval(tick, 1000);
  }

  // ---------- שיתוף ----------
  function setupShare() {
    const btn = $('share-btn');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const data = { title: 'מחשבון החזר מס על תרומות', text: SHARE_TEXT, url: SHARE_URL };
      if (navigator.share) { try { await navigator.share(data); } catch { /* המשתמש ביטל */ } return; }
      try { await navigator.clipboard.writeText(SHARE_URL); } catch { return; }
      const ok = $('share-ok');
      ok.hidden = false;
      setTimeout(() => { ok.hidden = true; }, 3500);
    });
  }

  // ---------- כניסה עדינה של מקטעים ----------
  function setupReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { items.forEach(i => i.classList.add('is-in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(i => io.observe(i));
  }

  // ---------- פס התרומה בטלפון מופיע אחרי הפתיחה ----------
  function setupDock() {
    const dock = document.querySelector('.dock');
    const hero = document.querySelector('.hero');
    if (!dock || !hero || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(([e]) => dock.classList.toggle('is-on', !e.isIntersecting), { threshold: 0.05 }).observe(hero);
  }

  function init() {
    syncPacks();
    setupCalc();
    setupWiz();
    setupBack();
    setupCalendar();
    // קישור מהמייל: ?a=סכום פותח ישר את טופס התרומה בסכום שחושב
    const qa = Math.round(toNum(new URLSearchParams(location.search).get('a')));
    if (qa >= 100 && qa <= 5e7) setTimeout(() => openPay({ amount: qa }), 700);
    setupVideos();
    document.querySelectorAll('[data-dlg]').forEach(b => b.addEventListener('click', () => $(b.dataset.dlg).showModal()));
    document.querySelectorAll('.dlg').forEach(d => { d.querySelector('[data-close-dlg]').addEventListener('click', () => d.close()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); });
    setupSharebox();
    setupPay();
    setupCountdown();
    setupShare();
    setupReveal();
    setupDock();
    // כשמשנים סכום או שם מסלול באזור הניהול, הנתונים מתעדכנים
    new MutationObserver(syncPacks).observe($('packs'), { subtree: true, characterData: true, childList: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
