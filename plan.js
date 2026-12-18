// מחשבון מתקדם: 12 חודשי ברוטו, ליחיד או לבני זוג, עם נקודות זיכוי.
// הנתונים לשנת 2026 לפי "כל זכות": מדרגות מס להכנסה מעבודה, שווי נקודת זיכוי 2,904 ₪ בשנה,
// נקודות זיכוי לילדים לפי גיל. החישוב הוא הערכה, לפי ברוטו, בלי הפרשות לפנסיה וזיכויים מיוחדים.
(function () {
  const $ = id => document.getElementById(id);
  const root = $('plan');
  if (!root) return;

  const BRACKETS = [[84120, 0.10], [120720, 0.14], [228000, 0.20], [301200, 0.31], [560280, 0.35], [721560, 0.47], [Infinity, 0.50]];
  const POINT = 2904;           // שווי נקודת זיכוי בשנה, 2026
  const CREDIT = 0.35;          // זיכוי על תרומה, סעיף 46
  const MIN_YEAR = 207;         // סף שנתי
  const CAP_SHEKEL = 10354816;  // תקרה בשקלים
  // נקודות לילד לפי קבוצת גיל: [אם, אב]
  const KIDS = { k0: [2.5, 2.5], k12: [4.5, 4.5], k3: [3.5, 3.5], k45: [2.5, 2.5], k617: [2, 1], k18: [0.5, 0] };
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const toNum = s => parseFloat(String(s || '').replace(/[^\d.]/g, '')) || 0;
  const fmt = n => Math.round(n).toLocaleString('en-US') + ' ₪';

  let couple = false;
  let last = null; // הנתונים האחרונים, לשליחה במייל

  function taxOn(income) {
    let tax = 0, prev = 0;
    for (const [top, rate] of BRACKETS) {
      if (income <= prev) break;
      tax += (Math.min(income, top) - prev) * rate;
      prev = top;
    }
    return tax;
  }

  // בניית 12 שדות לכל אדם
  function buildMonths() {
    ['a', 'b'].forEach(p => {
      const box = root.querySelector(`[data-months="${p}"]`);
      box.innerHTML = MONTHS.map((m, i) => `<label class="pm"><span>${m}</span><input type="text" inputmode="numeric" data-m="${p}${i}" placeholder="0" aria-label="ברוטו ${m}"></label>`).join('');
    });
  }

  function personPoints(p) {
    const exact = toNum(root.querySelector(`[data-ptotal="${p}"]`)?.value);
    if (exact > 0) return exact;
    const fem = root.querySelector(`[data-sex="${p}"].is-on`)?.dataset.v === 'f';
    let pts = 2.25 + (fem ? 0.5 : 0) + toNum(root.querySelector(`[data-extra="${p}"]`).value);
    // ילדים: אצל בני זוג האם מקבלת את חלק האם והאב את חלק האב. ביחיד: לפי המין שנבחר.
    for (const [k, [mom, dad]] of Object.entries(KIDS)) {
      const n = toNum(root.querySelector(`[data-kid="${k}"]`).value);
      pts += n * (fem ? mom : dad);
    }
    return pts;
  }

  const pel = p => root.querySelector(`[data-person="${p}"]`);
  function person(p) {
    const el = pel(p);
    const useSal = el.dataset.sal !== '0', useBiz = el.dataset.biz === '1', detail = el.dataset.detail === '1';
    const months = [...root.querySelectorAll(`[data-m^="${p}"]`)].map(i => toNum(i.value));
    const sal = !useSal ? 0 : detail ? months.reduce((a, b) => a + b, 0) : toNum(root.querySelector(`[data-mono="${p}"]`).value) * 12;
    const biz = useBiz ? toNum(root.querySelector(`[data-biz="${p}"]`).value) : 0;
    const income = sal + biz;
    const filled = useSal && detail ? months.filter(Boolean).length : 0;
    const points = personPoints(p);
    const tax = Math.max(0, taxOn(income) - points * POINT);
    const capDon = Math.min(CAP_SHEKEL, income * 0.3);
    const maxBack = Math.min(tax, capDon * CREDIT);
    return { income, sal, biz, filled, points, tax, maxBack, maxDon: maxBack / CREDIT };
  }

  function showPoints() {
    ['a', 'b'].forEach(p => {
      const el = root.querySelector(`[data-pts-show="${p}"]`); if (!el) return;
      const exact = toNum(root.querySelector(`[data-ptotal="${p}"]`).value) > 0;
      el.textContent = personPoints(p).toLocaleString('en-US');
      root.querySelector(`[data-pts-src="${p}"]`).textContent = exact ? 'לפי המספר מהתלוש' : 'לפי הפרטים שמילאתם';
      root.querySelector(`[data-person="${p}"]`).classList.toggle('is-exact', exact);
    });
  }

  function render() {
    showPoints();
    const A = person('a'), B = couple ? person('b') : null;
    const prev = toNum($('plan-prev').value);
    const out = $('plan-out');
    const sendBox = $('plan-send');
    if (!A.income && !(B && B.income)) { last = null; if (sendBox) sendBox.hidden = true; out.innerHTML = '<p class="plan__empty">הקלידו את הברוטו החודשי או את ההכנסה מהעסק, והחישוב יופיע כאן.</p>'; return; }
    const people = B ? [['בעל', A], ['אישה', B]] : [['אתה', A]];
    const nameA = B ? root.querySelector('[data-name="a"]').textContent : '';
    const totalMaxDon = people.reduce((s, [, x]) => s + x.maxDon, 0);
    const totalBack = people.reduce((s, [, x]) => s + x.maxBack, 0);
    const room = Math.max(0, totalMaxDon - prev);
    const roomBack = room * CREDIT;

    const cards = people.map(([label, x], i) => {
      const nm = B ? root.querySelector(`[data-name="${i ? 'b' : 'a'}"]`).textContent : 'הנתונים שלך';
      return `<div class="plan__card">
        <h4>${nm}</h4>
        <dl>
          <div><dt>הכנסה בשנה${x.filled && x.filled < 12 ? ` <small>(${x.filled} חודשים)</small>` : ''}${x.sal && x.biz ? ` <small>(משכורת ${fmt(x.sal)} ועסק ${fmt(x.biz)})</small>` : x.biz ? ' <small>(מהעסק)</small>' : ''}</dt><dd>${fmt(x.income)}</dd></div>
          <div><dt>נקודות זיכוי</dt><dd>${x.points.toLocaleString('en-US')}</dd></div>
          <div><dt>מס הכנסה בשנה, בערך</dt><dd>${fmt(x.tax)}</dd></div>
          <div class="is-hi"><dt>עד כמה יכול לחזור מתרומות</dt><dd>${fmt(x.maxBack)}</dd></div>
        </dl>
      </div>`;
    }).join('');

    let advice = '';
    if (!totalBack) {
      advice = 'לפי הנתונים לא משולם מס הכנסה, ולכן זיכוי על תרומה לא יחזיר כסף השנה. התרומה עדיין מגיעה במלואה למשפחות.';
    } else if (B) {
      const [big, small] = A.maxDon >= B.maxDon ? [['a', A], ['b', B]] : [['b', B], ['a', A]];
      const bigName = root.querySelector(`[data-name="${big[0]}"]`).textContent;
      const smallName = root.querySelector(`[data-name="${small[0]}"]`).textContent;
      advice = `<b>איך הכי משתלם:</b> בני זוג בוחרים על שם מי נרשמת הקבלה. כדאי לרשום קודם על שם ${bigName}, עד ${fmt(big[1].maxDon)} בשנה`;
      advice += small[1].maxDon > 0 ? `, ואת מה שמעבר לזה על שם ${smallName}, עד עוד ${fmt(small[1].maxDon)}.` : `. ${smallName.replace(/^ה/, 'ל')} לפי הנתונים אין מס לקזז.`;
    } else {
      advice = `<b>איך הכי משתלם:</b> כל תרומה עד ${fmt(A.maxDon)} השנה מחזירה לך 35%. שכירים יכולים לבקש שהזיכוי ייכנס כבר בתלוש, דרך האזור האישי באתר רשות המסים.`;
    }
    if (totalBack && (A.biz || (B && B.biz))) advice += ' לבעלי עסק: הזיכוי ניתן בדוח השנתי, ולא דרך המקדמות. סכום שעובר את התקרה עובר לשלוש שנות המס הבאות.';
    const we = B ? 'תרמתם' : 'תרמת';
    if (totalBack && prev > 0 && room > 0) advice += ` כבר ${we} השנה ${fmt(prev)}, ולכן נשאר מקום לעוד ${fmt(room)} עם זיכוי, שמחזירים עד ${fmt(roomBack)}.`;
    if (totalBack && prev > 0 && room <= 0) advice += ` כבר ${we} השנה ${fmt(prev)}, וזה מנצל את כל הזיכוי האפשרי לשנה הזו. תרומה נוספת לא תחזיר מס השנה, אבל היא עדיין מגיעה במלואה למשפחות.`;
    if (totalBack && prev + room < MIN_YEAR) advice += ` הזיכוי ניתן רק כשסך התרומות בשנה עולה על ${MIN_YEAR} ₪.`;

    let suggest = Math.round(Math.max(0, prev > 0 ? room : totalMaxDon) / 10) * 10;
    last = {
      couple: !!B, prev, room: Math.round(prev > 0 ? room : totalMaxDon), back: Math.round(prev > 0 ? roomBack : totalBack),
      people: people.map(([, x]) => ({ income: x.income, sal: x.sal, biz: x.biz, points: x.points, tax: x.tax, back: x.maxBack, maxDon: x.maxDon }))
    };
    if (sendBox) sendBox.hidden = false;
    if (suggest < 100) suggest = 540; // אין זיכוי לנצל: מציעים את מסלול שבת מברכים
    last.amount = suggest;
    // ממלאים גם את המחשבון שמתחת ("זכאות"), לפי מי שכדאי לרשום על שמו את הקבלה
    if (window.ChaimWiz) {
      const best = B && B.maxDon > A.maxDon ? B : A;
      window.ChaimWiz.apply({ income: best.income, taxPaid: best.tax, prev, donation: suggest, tax: best.biz && !best.sal ? 'self' : 'salary' });
    }
    let impact = '';
    if (window.ChaimImpact) {
      const backNow = totalBack ? Math.min(suggest * CREDIT, prev > 0 ? roomBack : totalBack) : 0;
      impact = `<div class="plan__impact">
        <div class="plan__bks" aria-hidden="true">${window.ChaimImpact.baskets(suggest, 24)}</div>
        <p>תרומה של <b class="num">${fmt(suggest)}</b> ${window.ChaimImpact.text(suggest)}.${backNow ? ` אחרי הזיכוי היא עולה ${B ? 'לכם' : 'לך'} בפועל <b class="num">${fmt(suggest - backNow)}</b>.` : ''}</p>
      </div>`;
    }
    out.innerHTML = `
      <div class="plan__big">
        <div><span>אפשר לתרום השנה עם זיכוי מלא עד</span><b class="num">${fmt(prev > 0 ? room : totalMaxDon)}</b></div>
        <div class="is-gold"><span>וזה מה שיחזור ${B ? 'אליכם' : 'אליך'}</span><b class="num">${fmt(prev > 0 ? roomBack : totalBack)}</b></div>
      </div>
      ${impact}
      <div class="plan__cards">${cards}</div>
      <p class="plan__advice">${advice}</p>
      ${`<a class="btn btn--gold" data-ned data-amount="${suggest}" href="https://www.matara.pro/nedarimplus/online/?mosad=7000218"><span>לתרומה של <b class="num">${fmt(suggest)}</b> לחיים בכבוד</span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></a>`}`;
  }

  function setCouple(v) {
    couple = v;
    root.classList.toggle('is-couple', v);
    root.querySelector('[data-name="a"]').textContent = v ? 'הבעל' : 'אתה';
    root.querySelector('[data-name="b"]').textContent = 'האישה';
    root.querySelectorAll('[data-mode-p]').forEach(b => { const on = (b.dataset.modeP === 'couple') === v; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on); });
    // בני זוג: הראשון גבר והשנייה אישה, לחלוקת נקודות הילדים
    if (v) {
      root.querySelectorAll('[data-sex="a"]').forEach(b => b.classList.toggle('is-on', b.dataset.v === 'm'));
      root.querySelectorAll('[data-sex="b"]').forEach(b => b.classList.toggle('is-on', b.dataset.v === 'f'));
    }
    render();
  }

  buildMonths();
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-m], [data-mono], [data-biz], #plan-prev')) { const v = toNum(t.value); t.value = v ? Math.round(v).toLocaleString('en-US') : ''; }
    render();
  });
  root.addEventListener('click', e => {
    const m = e.target.closest('[data-mode-p]');
    if (m) { setCouple(m.dataset.modeP === 'couple'); return; }
    const src = e.target.closest('[data-src]');
    if (src) {
      const p = src.dataset.src, el = pel(p), key = src.dataset.v;
      const on = !src.classList.contains('is-on');
      const other = root.querySelector(`[data-src="${p}"][data-v="${key === 'sal' ? 'biz' : 'sal'}"]`);
      if (!on && !other.classList.contains('is-on')) return; // לפחות מקור אחד
      src.classList.toggle('is-on', on); src.setAttribute('aria-pressed', on);
      el.dataset[key] = on ? '1' : '0';
      root.querySelector(`[data-${key === 'sal' ? 'salbox' : 'bizbox'}="${p}"]`).hidden = !on;
      if (on) root.querySelector(key === 'sal' ? `[data-mono="${p}"]` : `[data-biz="${p}"]`).focus();
      render(); return;
    }
    const more = e.target.closest('[data-more]');
    if (more) {
      const p = more.dataset.more, el = pel(p), box = root.querySelector(`[data-detail="${p}"]`);
      const open = el.dataset.detail !== '1';
      const mono = root.querySelector(`[data-mono="${p}"]`);
      const ms = [...root.querySelectorAll(`[data-m^="${p}"]`)];
      if (open) { if (toNum(mono.value)) ms.forEach(i => { if (!toNum(i.value)) i.value = mono.value; }); }
      else { const f = ms.map(i => toNum(i.value)).filter(Boolean); mono.value = f.length ? Math.round(f.reduce((a, b) => a + b, 0) / f.length).toLocaleString('en-US') : mono.value; }
      el.dataset.detail = open ? '1' : '0';
      box.hidden = !open; more.setAttribute('aria-expanded', open);
      more.firstChild.textContent = open ? 'חזרה לסכום חודשי אחד ' : 'לפרט לפי חודשים ';
      more.querySelector('small').hidden = open;
      mono.closest('.plan__mono').classList.toggle('is-off', open); mono.disabled = open;
      render(); return;
    }
    const s = e.target.closest('[data-sex]');
    if (s) { root.querySelectorAll(`[data-sex="${s.dataset.sex}"]`).forEach(b => b.classList.toggle('is-on', b === s)); render(); return; }
    const f = e.target.closest('[data-fill]');
    if (f) {
      const p = f.dataset.fill, inputs = [...root.querySelectorAll(`[data-m^="${p}"]`)];
      const first = inputs.find(i => toNum(i.value));
      if (first) inputs.forEach(i => { if (!toNum(i.value)) i.value = first.value; });
      render(); return;
    }
    const k = e.target.closest('[data-kstep]');
    if (k) {
      const inp = root.querySelector(`[data-kid="${k.dataset.kid2}"]`);
      inp.value = Math.max(0, toNum(inp.value) + (+k.dataset.kstep)) || '';
      render();
    }
  });
  // שליחת החישוב למייל: דרך הפונקציה chaim-mail ב-Supabase, שמעבירה לחשבון info@chimb.org
  const sendForm = $('plan-send');
  if (sendForm) sendForm.addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('plan-email'), msg = $('plan-sendmsg'), btn = $('plan-sendbtn');
    const to = email.value.trim();
    const say = (t, ok) => { msg.textContent = t; msg.classList.toggle('is-ok', !!ok); msg.classList.toggle('is-err', !ok); };
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(to)) { say('נראה שכתובת המייל לא שלמה. כדאי לבדוק אותה.'); email.focus(); return; }
    if (!last) { say('קודם ממלאים את הנתונים במחשבון.'); return; }
    const cfg = window.SITE_CONFIG || {};
    btn.disabled = true; say('שולחים...', true);
    try {
      const r = await fetch(`${cfg.supabaseUrl}/functions/v1/chaim-mail`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseKey },
        body: JSON.stringify({ to, ...last, consent: !!($('plan-consent') && $('plan-consent').checked) })
      });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { say('נשלח! החישוב בדרך אליך. אם הוא לא מגיע תוך כמה דקות, כדאי להציץ גם בתיקיית הספאם או בקידומי מכירות.', true); email.value = ''; }
      else if (j.err === 'email') say('נראה שכתובת המייל לא תקינה. כדאי לבדוק אותה.');
      else if (j.err === 'limit') say('כבר שלחנו לכתובת הזו כמה פעמים בשעות האחרונות. אפשר לנסות שוב מאוחר יותר.');
      else say('לא הצלחנו לשלוח כרגע. אפשר לנסות שוב בעוד כמה דקות, או להתקשר 03-6148001.');
    } catch { say('לא הצלחנו לשלוח כרגע. אפשר לנסות שוב בעוד כמה דקות, או להתקשר 03-6148001.'); }
    btn.disabled = false;
  });

  // מילוי מהתלוש: ברוטו חודשי לכל החודשים
  window.ChaimPlan = {
    fillMonthly(gross) {
      if (!gross) return;
      const v = Math.round(gross).toLocaleString('en-US');
      root.querySelector('[data-mono="a"]').value = v;
      root.querySelectorAll('[data-m^="a"]').forEach(i => { i.value = v; });
      const salBtn = root.querySelector('[data-src="a"][data-v="sal"]');
      if (!salBtn.classList.contains('is-on')) salBtn.click();
      render();
    }
  };
  render();
})();
