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


  // ---------- שכבה חזותית לטופס: שלבים, פס משכורת, מדרגות מס, ילדים ונקודות ----------
  const RATES = BRACKETS.map(([, r]) => Math.round(r * 100));
  const SAL_MAX = 40000;
  const SAL_CHIPS = [8000, 12000, 16000, 22000, 30000];
  const ICO_OK = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  function stepH(n, t, sub) {
    return `<div class="pstep" data-pstep="${n}"><span class="pstep__n"><em>${n}</em>${ICO_OK}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
  }
  function buildVisual() {
    const head = root.querySelector('.plan__head');
    head.querySelector('.plan__p0').insertAdjacentHTML('afterend', `<div class="prail" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`);
    head.querySelector('.plan__mode').insertAdjacentHTML('beforebegin', stepH(1, 'למי החישוב'));
    root.querySelector('.plan__people').insertAdjacentHTML('beforebegin', stepH(2, 'ההכנסה', 'גוררים, בוחרים סכום מוכן, או מקלידים'));
    root.querySelector('.plan__kids').insertAdjacentHTML('beforebegin', stepH(3, 'ילדים ונקודות זיכוי', 'לא חובה, אבל משפר את הדיוק'));
    root.querySelector('.plan__prev').insertAdjacentHTML('beforebegin', stepH(4, 'מה כבר תרמתם השנה', 'לא חובה. ככה יודעים כמה נשאר עם זיכוי'));
    ['a', 'b'].forEach(p => {
      const mono = root.querySelector(`[data-mono="${p}"]`).closest('.plan__mono');
      mono.insertAdjacentHTML('afterend', `<div class="sal" data-sal="${p}">
        <input type="range" class="sim__range sal__range" data-salr="${p}" min="0" max="${SAL_MAX}" step="250" value="0" aria-label="ברוטו חודשי, גוררים כדי לשנות">
        <div class="sal__chips">${SAL_CHIPS.map(v => `<button type="button" class="sal__chip" data-salc="${p}" data-v="${v}">${v.toLocaleString('en-US')}</button>`).join('')}</div>
        <div class="sal__yr">בשנה: <b class="num" data-saly="${p}">0 ₪</b></div>
      </div>`);
      root.querySelector(`[data-person="${p}"] .plan__pts`).insertAdjacentHTML('beforebegin', `<div class="brk" data-brk="${p}" hidden>
        <div class="brk__bar">${RATES.map(r => `<i><span>${r}%</span></i>`).join('')}</div>
        <small data-brkt="${p}"></small></div>`);
      const ps = root.querySelector(`[data-pts-show="${p}"]`);
      ps.insertAdjacentHTML('afterend', `<span class="ptchips" data-ptchips="${p}"></span>`);
    });
    root.querySelectorAll('.plan__kid').forEach(k => k.insertAdjacentHTML('beforeend', '<span class="kdots" aria-hidden="true"></span>'));
    root.querySelector('.plan__kids .plan__lbl').insertAdjacentHTML('afterend', '<p class="plan__ksum" data-ksum></p>');
  }
  function bracketOf(income) { for (let i = 0; i < BRACKETS.length; i++) if (income <= BRACKETS[i][0]) return i; return BRACKETS.length - 1; }
  function visual(A, B) {
    [['a', A], ['b', B]].forEach(([p, x]) => {
      if (!x) return;
      const el = pel(p);
      const mono = root.querySelector(`[data-mono="${p}"]`);
      const r = root.querySelector(`[data-salr="${p}"]`);
      const mv = toNum(mono.value);
      if (document.activeElement !== r) r.value = Math.min(SAL_MAX, mv);
      r.style.setProperty('--fill', (r.value / SAL_MAX * 100) + '%');
      root.querySelector(`[data-sal="${p}"]`).hidden = el.dataset.detail === '1';
      root.querySelectorAll(`[data-salc="${p}"]`).forEach(c => c.classList.toggle('is-on', +c.dataset.v === mv));
      root.querySelector(`[data-saly="${p}"]`).textContent = fmt(x.sal);
      const brk = root.querySelector(`[data-brk="${p}"]`);
      brk.hidden = !(x.income > 0);
      if (x.income > 0) {
        const bi = bracketOf(x.income);
        brk.querySelectorAll('.brk__bar i').forEach((s, i) => { s.classList.toggle('is-on', i <= bi); s.classList.toggle('is-cur', i === bi); });
        root.querySelector(`[data-brkt="${p}"]`).innerHTML = `ההכנסה מגיעה למדרגת מס של <b>${RATES[bi]}%</b> · מס הכנסה בערך <b class="num">${fmt(x.tax)}</b> בשנה`;
      }
    });
    // ילדים
    let nk = 0, mom = 0, dad = 0;
    root.querySelectorAll('[data-kid]').forEach(inp => {
      const n = toNum(inp.value); nk += n;
      const [m, d] = KIDS[inp.dataset.kid]; mom += n * m; dad += n * d;
      const card = inp.closest('.plan__kid');
      card.classList.toggle('is-on', n > 0);
      card.querySelector('.kdots').innerHTML = '<i></i>'.repeat(Math.min(n, 10));
    });
    root.querySelector('[data-ksum]').innerHTML = nk
      ? `<b class="num">${nk}</b> ${nk === 1 ? 'ילד' : 'ילדים'} · <b class="num">+${mom.toLocaleString('en-US')}</b> נקודות לאם${dad ? `, <b class="num">+${dad.toLocaleString('en-US')}</b> לאב` : ''}`
      : 'אין ילדים בגילים האלה? אפשר לדלג';
    // שלבים
    const done = {
      1: true,
      2: A.income > 0 || !!(B && B.income > 0),
      3: nk > 0 || [...root.querySelectorAll('[data-extra], [data-ptotal]')].some(i => toNum(i.value) > 0),
      4: toNum($('plan-prev').value) > 0
    };
    root.querySelectorAll('[data-pstep]').forEach(s => s.classList.toggle('is-done', !!done[s.dataset.pstep]));
    root.querySelectorAll('.prail i').forEach((i, k) => i.classList.toggle('is-on', !!done[k + 1]));
  }

  function showPoints() {
    ['a', 'b'].forEach(p => {
      const el = root.querySelector(`[data-pts-show="${p}"]`); if (!el) return;
      const exact = toNum(root.querySelector(`[data-ptotal="${p}"]`).value) > 0;
      el.textContent = personPoints(p).toLocaleString('en-US');
      const chips = root.querySelector(`[data-ptchips="${p}"]`);
      if (chips) {
        if (exact) chips.innerHTML = '<i class="is-x">מהתלוש</i>';
        else {
          const fem = root.querySelector(`[data-sex="${p}"].is-on`)?.dataset.v === 'f';
          let kp = 0;
          for (const [k, [m, d]] of Object.entries(KIDS)) kp += toNum(root.querySelector(`[data-kid="${k}"]`).value) * (fem ? m : d);
          const ex = toNum(root.querySelector(`[data-extra="${p}"]`).value);
          chips.innerHTML = '<i>תושב 2.25</i>' + (fem ? '<i>אישה 0.5</i>' : '') + (kp ? `<i class="is-k">ילדים ${kp.toLocaleString('en-US')}</i>` : '') + (ex ? `<i class="is-k">נוספות ${ex.toLocaleString('en-US')}</i>` : '');
        }
      }
      root.querySelector(`[data-pts-src="${p}"]`).textContent = exact ? 'לפי המספר מהתלוש' : 'לפי הפרטים שמילאתם';
      root.querySelector(`[data-person="${p}"]`).classList.toggle('is-exact', exact);
    });
  }

  function render() {
    showPoints();
    saveState();
    const A = person('a'), B = couple ? person('b') : null;
    visual(A, B);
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
    const impact = '<div class="pl" id="pl"></div>';
    out.innerHTML = `
      <div class="plan__big">
        <div><span>אפשר לתרום השנה עם זיכוי מלא עד</span><b class="num">${fmt(prev > 0 ? room : totalMaxDon)}</b></div>
        <div class="is-gold"><span>וזה מה שיחזור ${B ? 'אליכם' : 'אליך'}</span><b class="num">${fmt(prev > 0 ? roomBack : totalBack)}</b></div>
      </div>
      ${impact}
      <div class="plan__cards">${cards}</div>
      <p class="plan__advice">${advice}</p>
      ${`<a class="btn btn--gold" id="plan-donate" data-ned data-amount="${suggest}" href="https://www.matara.pro/nedarimplus/online/?mosad=7000218"><span>לתרומה של <b class="num">${fmt(suggest)}</b> לחיים בכבוד</span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></a>`}`;
    const nm = k => B ? root.querySelector(`[data-name="${k}"]`).textContent : 'אתה';
    planner({ people: (B ? [['a', A], ['b', B]] : [['a', A]]).map(([k, x]) => ({ name: nm(k), maxDon: x.maxDon, maxBack: x.maxBack, tax: x.tax })), prev, couple: !!B, suggest });
  }


  // ---------- מתכנן התרומה: מד תקרה, פס גרירה, המס שיורד והסלים שמצטברים ----------
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function planner(ctx) {
    const box = $('pl');
    if (!box) return;
    // הסדר: קודם על שם מי שהתקרה שלו גדולה יותר. מה שכבר נתרם השנה נכנס קודם.
    const ppl = ctx.people.slice().sort((x, y) => y.maxDon - x.maxDon);
    const caps = ppl.map(x => x.maxBack > 0 ? x.maxDon : 0);
    let pv = ctx.prev;
    const free = caps.map(c => { const u = Math.min(c, pv); pv -= u; return c - u; });
    const room = free.reduce((a, b) => a + b, 0);
    const taxAll = ppl.reduce((a, x) => a + x.tax, 0);
    const usedPrev = caps.reduce((a, c) => a + c, 0) - room;
    const capTotal = caps.reduce((a, c) => a + c, 0);
    const top = Math.max(1000, Math.round((room > 0 ? room * 1.3 : 20000) / 100) * 100);
    const step = 10;
    const bk = window.ChaimImpact;

    box.innerHTML = `
      <div class="pl__head"><span class="pl__tag">מתכנן התרומה</span>
        <h4>גרור, ותראה איך התרומה שלך <em>משנה את התמונה</em></h4></div>
      <div class="pl__top">
        <div class="pl__gauge">
          <svg viewBox="0 0 220 128" aria-hidden="true">
            <defs><linearGradient id="plg" x1="1" x2="0" y1="0" y2="0"><stop offset="0" stop-color="#B88E46"/><stop offset="1" stop-color="#F1DDB0"/></linearGradient></defs>
            <path class="pl__arc0" d="M200 112 A90 90 0 0 0 20 112" pathLength="100"/>
            <path class="pl__arcp" id="pl-arcp" d="M200 112 A90 90 0 0 0 20 112" pathLength="100"/>
            <path class="pl__arc" id="pl-arc" d="M200 112 A90 90 0 0 0 20 112" pathLength="100"/>
            <circle class="pl__dot" id="pl-dot" r="9" cx="200" cy="112"/>
          </svg>
          <div class="pl__gtxt"><b class="num" id="pl-pct">0%</b><span id="pl-gl">מהזיכוי של השנה</span></div>
          <div class="pl__glabels"><span>0</span><span>התקרה שלך<br><b class="num">${fmt(capTotal)}</b></span></div>
        </div>
        <div class="pl__ctrl">
          <span class="pl__lbl">${ctx.couple ? 'תורמים' : 'אני תורם'} השנה</span>
          <b class="pl__big num" id="pl-d">0 ₪</b>
          <input class="sim__range pl__range" id="pl-range" type="range" min="0" max="${top}" step="${step}" value="${Math.min(ctx.suggest, top)}" aria-label="סכום התרומה השנה, גוררים כדי לשנות">
          <div class="sim__scale" aria-hidden="true"><span class="num">0 ₪</span><span class="sim__drag">גרור</span><span class="num">${fmt(top)}</span></div>
          ${room > 0 ? `<button type="button" class="pl__snap" id="pl-snap">להגיע בדיוק לתקרה: <b class="num">${fmt(room)}</b></button>` : ''}
        </div>
      </div>
      <div class="pl__bars">
        <div class="pl__row"><div class="pl__rl"><span>מס הכנסה ${ctx.couple ? 'שלכם' : 'שלך'} השנה</span><b><s class="num" id="pl-t0">${fmt(taxAll)}</s> <span class="num" id="pl-t1">${fmt(taxAll)}</span></b></div>
          <div class="pl__track"><i class="pl__tax" id="pl-tax"></i><i class="pl__back" id="pl-back"></i></div>
          <small id="pl-tsub"></small></div>
        ${ctx.couple ? `<div class="pl__row"><div class="pl__rl"><span>על שם מי הקבלה</span><b id="pl-who"></b></div>
          <div class="pl__track pl__track--split">${ppl.map((x, i) => `<i class="pl__seg pl__seg--${i}" id="pl-seg${i}"></i>`).join('')}<i class="pl__seg pl__seg--over" id="pl-segx"></i></div>
          <div class="pl__keys">${ppl.map((x, i) => `<span class="pl__key pl__key--${i}"><i></i>${x.name}: <b class="num" id="pl-k${i}">0 ₪</b></span>`).join('')}<span class="pl__key pl__key--over"><i></i>בלי זיכוי השנה: <b class="num" id="pl-kx">0 ₪</b></span></div></div>` : ''}
        <div class="pl__row"><div class="pl__rl"><span>מגיע למשפחות</span><b class="num" id="pl-f">0 ₪</b></div>
          <div class="pl__bks" id="pl-bks" aria-hidden="true"></div>
          <small id="pl-fsub"></small></div>
      </div>
      <p class="pl__msg" id="pl-msg" aria-live="polite"></p>`;

    const range = $('pl-range'), arc = $('pl-arc'), arcp = $('pl-arcp'), dot = $('pl-dot');
    let lastN = -1;
    function show() {
      const d = +range.value;
      range.style.setProperty('--fill', (d / top * 100) + '%');
      // חלוקה לפי הסדר, עד התקרה של כל אחד
      let rest = d;
      const alloc = free.map(f => { const u = Math.min(f, rest); rest -= u; return u; });
      const over = rest;
      const eligible = ctx.prev + d >= MIN_YEAR;
      const back = eligible ? ppl.reduce((a, x, i) => a + Math.min(alloc[i] * CREDIT, Math.max(0, x.maxBack - (caps[i] - free[i]) * CREDIT)), 0) : 0;
      const usedNow = d - over;
      const pct = capTotal ? Math.min(100, (usedPrev + usedNow) / capTotal * 100) : 0;
      const pPrev = capTotal ? usedPrev / capTotal * 100 : 0;
      $('pl-d').textContent = fmt(d);
      arcp.style.strokeDasharray = `${pPrev} 100`;
      arc.style.strokeDasharray = `${pct} 100`;
      const ang = Math.PI * pct / 100;
      dot.setAttribute('cx', (110 + 90 * Math.cos(ang)).toFixed(1));
      dot.setAttribute('cy', (112 - 90 * Math.sin(ang)).toFixed(1));
      box.classList.toggle('is-over', over > 0);
      box.classList.toggle('is-full', over === 0 && room > 0 && room - usedNow < step);
      $('pl-pct').textContent = capTotal ? Math.round(pct) + '%' : '0%';
      $('pl-gl').textContent = capTotal ? (over > 0 ? 'מעבר לתקרה' : 'מהזיכוי של השנה') : 'אין מס לקזז השנה';
      // המס
      let t1 = Math.max(0, taxAll - back);
      if (t1 < step * CREDIT) t1 = 0; // עיגול: בתקרה המס מתאפס
      $('pl-t1').textContent = fmt(t1);
      $('pl-t0').hidden = back <= 0;
      $('pl-tax').style.width = taxAll ? (t1 / taxAll * 100) + '%' : '0%';
      $('pl-back').style.width = taxAll ? (back / taxAll * 100) + '%' : '0%';
      $('pl-tsub').innerHTML = back > 0 ? `<b class="num">${fmt(back)}</b> חוזרים ${ctx.couple ? 'אליכם' : 'אליך'}, והתרומה עולה בפועל <b class="num">${fmt(d - back)}</b>` : (taxAll ? 'גרור כדי לראות איך המס יורד' : '');
      // בני זוג
      if (ctx.couple) {
        alloc.forEach((u, i) => { $('pl-seg' + i).style.width = d ? (u / d * 100) + '%' : '0%'; $('pl-k' + i).textContent = fmt(u); });
        $('pl-segx').style.width = d ? (over / d * 100) + '%' : '0%';
        $('pl-kx').textContent = fmt(over);
        $('pl-kx').closest('.pl__key').hidden = over <= 0;
        $('pl-who').textContent = alloc[1] > 0 ? `קודם ${ppl[0].name}, ואחר כך ${ppl[1].name}` : `הכל על שם ${ppl[0].name}`;
      }
      // המשפחות
      $('pl-f').textContent = fmt(d);
      const n = Math.floor(d / 540);
      if (bk && n !== lastN) { $('pl-bks').innerHTML = bk.baskets(d, window.innerWidth < 700 ? 18 : 30); lastN = n; }
      $('pl-fsub').innerHTML = bk && d ? bk.text(d) : '';
      // ההודעה
      let m;
      if (!capTotal) m = 'לפי הנתונים לא משולם מס הכנסה השנה, ולכן הזיכוי לא יחזיר כסף. התרומה עדיין מגיעה במלואה למשפחות.';
      else if (!d) m = 'גרור את הפס, ותראה כמה מהתקרה שלך התרומה מנצלת.';
      else if (!eligible) m = `הזיכוי מתחיל כשסך התרומות בשנה עולה על ${MIN_YEAR} ₪.`;
      else if (over > 0) m = `<b class="num">${fmt(over)}</b> מעבר לתקרה לא יזכו השנה בזיכוי. לפי כל זכות, סכום שעובר את התקרה עובר לשלוש שנות המס הבאות, והתרומה כולה מגיעה למשפחות.`;
      else if (room - usedNow < step) m = 'בדיוק בתקרה: כל שקל מהתרומה מזכה בזיכוי המלא.';
      else m = `נשאר עוד <b class="num">${fmt(room - usedNow)}</b> שאפשר לתרום השנה עם זיכוי מלא, ויחזירו עוד <b class="num">${fmt((room - usedNow) * CREDIT)}</b>.`;
      $('pl-msg').innerHTML = m;
      // כפתור התרומה והשליחה למייל לפי הסכום שנבחר
      const btn = $('plan-donate');
      if (btn && d >= 1) { btn.dataset.amount = d; btn.querySelector('b').textContent = fmt(d); }
      if (last) last.amount = d || last.amount;
    }
    range.addEventListener('input', show);
    const snap = $('pl-snap');
    if (snap) snap.addEventListener('click', () => { range.value = Math.floor(room / step) * step; show(); });
    show();
    if (!reduce) box.classList.add('is-in');
  }


  // ---------- שמירה במכשיר: הנתונים מחכים לתורם כשהוא חוזר לדף (רק בדפדפן שלו, לא נשלח לשום מקום) ----------
  const KEY = 'chaim-plan-v1';
  let restoring = false, saveT = 0;
  const fields = () => [...root.querySelectorAll('input[type="text"]')].filter(i => !i.closest('.pl') && !i.closest('#plan-send'));
  const keyOf = i => i.id ? 'id:' + i.id : Object.entries(i.dataset).map(([k, v]) => k + ':' + v)[0];
  function saveState() {
    if (restoring) return;
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      try {
        const vals = {};
        fields().forEach(i => { if (i.value) vals[keyOf(i)] = i.value; });
        if (!Object.keys(vals).length) { localStorage.removeItem(KEY); return; }
        const st = { couple, vals, sex: {}, src: {}, detail: {} };
        ['a', 'b'].forEach(p => {
          st.sex[p] = root.querySelector(`[data-sex="${p}"].is-on`)?.dataset.v;
          const el = pel(p);
          st.src[p] = { sal: el.dataset.sal !== '0', biz: el.dataset.biz === '1' };
          st.detail[p] = el.dataset.detail === '1';
        });
        localStorage.setItem(KEY, JSON.stringify(st));
      } catch (e) { /* מצב פרטי: בלי שמירה */ }
    }, 350);
  }
  function restoreState() {
    let st;
    try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { st = null; }
    if (!st || !st.vals) return false;
    restoring = true;
    if (st.couple) setCouple(true);
    ['a', 'b'].forEach(p => {
      if (st.sex && st.sex[p]) root.querySelectorAll(`[data-sex="${p}"]`).forEach(b => b.classList.toggle('is-on', b.dataset.v === st.sex[p]));
      const src = st.src && st.src[p];
      if (src) ['sal', 'biz'].forEach(k => {
        const on = !!src[k], b = root.querySelector(`[data-src="${p}"][data-v="${k}"]`);
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on);
        pel(p).dataset[k] = on ? '1' : '0';
        root.querySelector(`[data-${k === 'sal' ? 'salbox' : 'bizbox'}="${p}"]`).hidden = !on;
      });
    });
    fields().forEach(i => { const v = st.vals[keyOf(i)]; if (v != null) i.value = v; });
    ['a', 'b'].forEach(p => { if (st.detail && st.detail[p]) root.querySelector(`[data-more="${p}"]`).click(); });
    restoring = false;
    const bar = document.createElement('div');
    bar.className = 'plan__back';
    bar.innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg><span>החזרנו את הנתונים מהביקור הקודם שלך. הם שמורים רק במכשיר הזה.</span><button type="button" data-reset>להתחיל מחדש</button>`;
    root.querySelector('.plan__head').after(bar);
    bar.querySelector('[data-reset]').addEventListener('click', () => {
      try { localStorage.removeItem(KEY); } catch (e) { }
      location.hash = 'plan'; location.reload();
    });
    return true;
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
  buildVisual();
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.closest('.pl') || t.closest('#plan-send')) return;
    if (t.matches('[data-salr]')) { const m = root.querySelector(`[data-mono="${t.dataset.salr}"]`); m.value = +t.value ? (+t.value).toLocaleString('en-US') : ''; render(); return; }
    if (t.matches('[data-m], [data-mono], [data-biz], #plan-prev')) { const v = toNum(t.value); t.value = v ? Math.round(v).toLocaleString('en-US') : ''; }
    render();
  });
  root.addEventListener('click', e => {
    const sc = e.target.closest('[data-salc]');
    if (sc) { root.querySelector(`[data-mono="${sc.dataset.salc}"]`).value = (+sc.dataset.v).toLocaleString('en-US'); render(); return; }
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
  restoreState();
  render();
})();
