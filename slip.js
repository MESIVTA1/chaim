// קורא התלוש: קורא תלוש שכר או טופס 106 בתוך הדפדפן בלבד.
// הקובץ לא נשלח לשום שרת ולא נשמר. הספריות (pdf.js ו־tesseract) נטענות מאותו אתר, רק כשמעלים קובץ.
(function () {
  const $ = id => document.getElementById(id);
  const root = $('slip');
  if (!root) return;

  const CREDIT = 0.35;
  const CAP_SHEKEL = 10354816;
  const LIB = new URL('assets/lib/', document.baseURI).href;
  const toNum = s => parseFloat(String(s || '').replace(/[^\d.]/g, '')) || 0;
  const fmt = n => Math.round(n).toLocaleString('en-US') + ' ₪';

  const drop = $('slip-drop'), work = $('slip-work'), out = $('slip-out');
  const taxIn = $('slip-tax'), incIn = $('slip-inc');
  let mode = 'month';   // month = תלוש חודשי, year = טופס 106

  // ---------- טעינת ספריות לפי הצורך ----------
  const loaded = {};
  function loadScript(src) {
    if (!loaded[src]) loaded[src] = new Promise((ok, bad) => {
      const s = document.createElement('script');
      s.src = LIB + src; s.onload = ok; s.onerror = () => bad(new Error('load ' + src));
      document.head.appendChild(s);
    });
    return loaded[src];
  }
  async function pdfLib() {
    await loadScript('pdf.min.js');
    const lib = window['pdfjs-dist/build/pdf'];
    lib.GlobalWorkerOptions.workerSrc = LIB + 'pdf.worker.min.js';
    return lib;
  }
  // שני קוראים: עברית למילים, ואנגלית עם ספרות בלבד למספרים (העברית מתבלבלת במספרים בטבלה)
  let ocrWorker = null, digWorker = null;
  const TOPT = () => ({ workerPath: LIB + 'worker.min.js', corePath: LIB + 'tess-core', langPath: LIB + 'lang', cacheMethod: 'none' });
  function linesOf(data) {
    const out = [];
    (data.blocks || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => out.push({ y0: l.bbox.y0, y1: l.bbox.y1, t: l.text.trim() }))));
    return out;
  }
  async function ocr(canvas) {
    await loadScript('tesseract.min.js');
    cleanGrid(canvas);
    if (!ocrWorker) {
      stage('מכין את קורא הטקסט (פעם ראשונה לוקח כמה שניות)...', 8);
      ocrWorker = await Tesseract.createWorker('heb', 1, { ...TOPT(), logger: m => { if (m.status === 'recognizing text') stage('קורא את המילים...', 15 + m.progress * 40); } });
      await ocrWorker.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' });
      digWorker = await Tesseract.createWorker('eng', 1, { ...TOPT(), logger: m => { if (m.status === 'recognizing text') stage('קורא את המספרים...', 55 + m.progress * 40); } });
      await digWorker.setParameters({ tessedit_pageseg_mode: '4', tessedit_char_whitelist: '0123456789.,/%' });
    }
    const A = linesOf((await ocrWorker.recognize(canvas, {}, { text: true, blocks: true })).data);
    const B = linesOf((await digWorker.recognize(canvas, {}, { text: true, blocks: true })).data);
    // מצמידים לכל שורת מילים את המספרים שבאותו גובה
    return A.map(a => {
      const words = a.t.replace(/[\d.,/%]+/g, ' ').replace(/\s+/g, ' ').trim();
      const ns = B.filter(b => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.4 * Math.min(a.y1 - a.y0, b.y1 - b.y0)).map(b => b.t);
      return words + ' ' + ns.join(' ');
    }).join('\n') + '\n' + B.map(b => b.t).join('\n');
  }

  // מוחק קווים ארוכים של טבלה, שמבלבלים את הקריאה
  function cleanGrid(c) {
    const x = c.getContext('2d'), W = c.width, H = c.height;
    const id = x.getImageData(0, 0, W, H), d = id.data, n = W * H;
    let sum = 0; for (let i = 0; i < n; i++) sum += d[i * 4];
    const th = Math.min(160, (sum / n) * 0.72);
    const dark = new Uint8Array(n), kill = new Uint8Array(n);
    for (let i = 0; i < n; i++) dark[i] = d[i * 4] < th ? 1 : 0;
    for (let y = 0; y < H; y++) { let r = 0; for (let k = 0; k <= W; k++) { if (k < W && dark[y * W + k]) r++; else { if (r > W * 0.2) for (let q = k - r; q < k; q++) kill[y * W + q] = 1; r = 0; } } }
    for (let k = 0; k < W; k++) { let r = 0; for (let y = 0; y <= H; y++) { if (y < H && dark[y * W + k]) r++; else { if (r > H * 0.05) for (let q = y - r; q < y; q++) kill[q * W + k] = 1; r = 0; } } }
    for (let i = 0; i < n; i++) { const v = kill[i] || !dark[i] ? 255 : 0; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
    x.putImageData(id, 0, 0);
  }

  // ---------- הכנת תמונה: הקטנה ואפור, כדי שהקריאה תהיה מהירה ומדויקת ----------
  function imageToCanvas(file) {
    return new Promise((ok, bad) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 2400, sc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        const x = c.getContext('2d');
        x.filter = 'grayscale(1)';
        x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('img')); };
      img.src = url;
    });
  }

  // מסדר את הטקסט של PDF לשורות: פריטים באותו גובה, ופריטים צמודים מתחברים למילה או מספר אחד
  const HEB = /[\u0590-\u05FF]/;
  function pdfLines(items) {
    const its = items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || 10 }));
    its.sort((a, b) => b.y - a.y);
    const rows = [];
    its.forEach(it => {
      const r = rows.find(r => Math.abs(r.y - it.y) < Math.max(r.h, it.h) * 0.45);
      if (r) r.items.push(it); else rows.push({ y: it.y, h: it.h, items: [it] });
    });
    return rows.map(r => {
      const a = r.items.sort((p, q) => p.x - q.x), toks = [];
      a.forEach(it => {
        const t = toks[toks.length - 1];
        if (t && it.x - (t.x + t.w) < it.h * 0.25 && !/\s$/.test(t.parts[t.parts.length - 1].s) && !/^\s/.test(it.s)) { t.parts.push(it); t.w = it.x + it.w - t.x; }
        else toks.push({ x: it.x, w: it.w, parts: [it] });
      });
      // מימין לשמאל: עברית מתחברת מימין, מספרים משמאל
      return toks.sort((p, q) => q.x - p.x).map(t => {
        const heb = t.parts.some(p => HEB.test(p.s));
        return (heb ? [...t.parts].reverse() : t.parts).map(p => p.s).join('').trim();
      }).join(' ');
    }).join('\n');
  }

  async function pdfText(file) {
    const lib = await pdfLib();
    const buf = await file.arrayBuffer();
    const doc = await lib.getDocument({ data: buf, isEvalSupported: false }).promise;
    let text = '';
    const pages = Math.min(doc.numPages, 3);
    for (let i = 1; i <= pages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      text += pdfLines(tc.items) + '\n';
      stage('קורא את הקובץ...', 20 + (i / pages) * 40);
    }
    if (text.replace(/\s/g, '').length > 40) { doc.destroy(); return text; }
    // PDF סרוק, בלי טקסט: מציירים את העמוד הראשון וקוראים אותו
    const page = await doc.getPage(1);
    const vp = page.getViewport({ scale: 2.2 });
    const c = document.createElement('canvas');
    c.width = vp.width; c.height = vp.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    doc.destroy();
    return ocr(c);
  }

  // ---------- איתור המספרים בטקסט ----------
  const NUM = /\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{1,2}|\d{3,7}/g;
  const nums = line => (line.match(NUM) || []).map(v => parseFloat(v.replace(/,/g, ''))).filter(v => v > 0);
  const norm = t => t.replace(/[״"']/g, '"').replace(/[ \t]+/g, ' ');

  function pick(lines, test, { min = 1, max = 1e7, skip = [] } = {}) {
    for (const line of lines) {
      if (!test(line)) continue;
      const c = nums(line).filter(v => v >= min && v <= max && !skip.includes(v));
      if (!c.length) continue;
      const dec = c.filter(v => v % 1 !== 0);
      return (dec.length ? dec : c)[0];
    }
    return 0;
  }

  function parse(raw) {
    const text = norm(raw);
    const lines = text.split(/\n+/).map(l => l.trim()).filter(Boolean);
    const is106 = /106/.test(text) && /(042|158|172)/.test(text) || /טופס\s*106/.test(text);
    if (is106) {
      const tax = pick(lines, l => /(^|\D)042(\D|$)/.test(l) || /מס\s*הכנסה\s*שנוכה|ניכוי\s*מס\s*הכנסה/.test(l), { min: 1, max: 5e6, skip: [42, 106] });
      const inc = pick(lines, l => /(^|\D)(158|172)(\D|$)/.test(l) || /הכנסה\s*חייבת|משכורת\s*חייבת/.test(l), { min: 1000, max: 5e7, skip: [158, 172, 106] });
      return { kind: 'year', tax, inc };
    }
    const isTax = l => /מס\s*הכנסה|מ"ה(\s|$)/.test(l) && !/מצטבר|ברוטו|חייב|נקודות|זיכוי|שולי|%|תאום|תיאום|פטור/.test(l);
    const isInc = l => /ברוטו\s*(ל|לצורך\s*)?מס|שכר\s*חייב|הכנסה\s*חייבת|חייב\s*במס|חייב\s*מס/.test(l) && !/מצטבר/.test(l);
    const isGross = l => /סה"כ\s*תשלומים|שכר\s*ברוטו|ברוטו/.test(l) && !/מצטבר/.test(l);
    const tax = pick(lines, isTax, { min: 1, max: 300000 });
    let inc = pick(lines, isInc, { min: 500, max: 2e6 });
    let gross = false;
    if (!inc) { inc = pick(lines, isGross, { min: 500, max: 2e6 }); gross = !!inc; }
    return { kind: 'month', tax, inc, gross };
  }

  // ---------- תצוגה ----------
  function stage(t, pct) {
    $('slip-stage').textContent = t;
    if (pct != null) $('slip-bar').style.width = Math.min(100, pct) + '%';
  }
  function show(which) {
    drop.hidden = which !== 'drop'; work.hidden = which !== 'work'; out.hidden = which !== 'out';
  }
  function setFound(el, ok, txt) {
    el.textContent = txt; el.dataset.ok = ok ? '1' : '0';
  }

  function fill(r, demo) {
    mode = r.kind;
    $('slip-kind').textContent = demo ? 'דוגמה: תלוש שכר של שכיר (מספרים לדוגמה בלבד)'
      : r.kind === 'year' ? 'זיהינו טופס 106: החישוב לפי השנה שבטופס' : 'זיהינו תלוש שכר חודשי';
    $('slip-l-tax').textContent = r.kind === 'year' ? 'מס הכנסה שנוכה בשנה' : 'מס הכנסה בחודש';
    $('slip-l-inc').textContent = r.kind === 'year' ? 'הכנסה חייבת בשנה' : (r.gross ? 'שכר ברוטו בחודש' : 'שכר חייב במס בחודש');
    taxIn.value = r.tax ? Math.round(r.tax).toLocaleString('en-US') : '';
    incIn.value = r.inc ? Math.round(r.inc).toLocaleString('en-US') : '';
    const src = demo ? 'דוגמה' : 'נמצא בקובץ, כדאי לוודא';
    setFound($('slip-f-tax'), !!r.tax, r.tax ? src : 'לא מצאנו. אפשר להקליד מהתלוש');
    setFound($('slip-f-inc'), !!r.inc, r.inc ? (r.gross ? 'מצאנו ברוטו, ייתכן שהחייב במס נמוך יותר' : src) : 'לא מצאנו. אפשר להקליד, או להשאיר ריק');
    show('out');
    calc();
  }

  function calc() {
    const k = mode === 'year' ? 1 : 12;
    const taxY = toNum(taxIn.value) * k, incY = toNum(incIn.value) * k;
    const res = $('slip-res');
    if (!taxY) {
      res.innerHTML = toNum(taxIn.value) === 0 && taxIn.value !== ''
        ? '<p class="slip__warn">לפי הנתונים לא נוכה ממך מס הכנסה, ולכן הזיכוי לא יחזיר לך כסף ישירות. אם בן או בת הזוג משלמים מס, אפשר לבחור שהזיכוי יירשם אצלם.</p>'
        : '<p class="slip__warn">הקלד את סכום מס ההכנסה מהתלוש, ונראה לך את החישוב.</p>';
      return;
    }
    const capDon = Math.min(CAP_SHEKEL, incY > 0 ? incY * 0.3 : Infinity);
    const maxBack = Math.min(taxY, capDon * CREDIT);
    const donToMax = maxBack / CREDIT;
    res.innerHTML = `
      <div class="slip__tiles">
        <div><span>המס שלך בשנה, בערך</span><b class="num">${fmt(taxY)}</b></div>
        <div class="is-hi"><span>המקסימום שיכול לחזור אליך מתרומות</span><b class="num">${fmt(maxBack)}</b></div>
        <div><span>סך התרומות בשנה שמנצל את כל זה</span><b class="num">${fmt(donToMax)}</b></div>
      </div>
      <p class="slip__say">על כל 1,000 ₪ שתתרום השנה, 350 ₪ חוזרים אליך, עד ${fmt(maxBack)}. ${maxBack < capDon * CREDIT ? 'התקרה כאן היא המס שאתה משלם: הזיכוי לא יכול לעלות עליו.' : 'התקרה כאן היא 30% מההכנסה החייבת.'}</p>`;
    root.dataset.taxy = taxY; root.dataset.incy = incY;
  }

  async function handle(file) {
    if (!file) return;
    show('work'); stage('פותח את הקובץ...', 5);
    try {
      let text;
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) text = await pdfText(file);
      else { const c = await imageToCanvas(file); stage('מכין את התמונה...', 12); text = await ocr(c); c.width = c.height = 0; }
      if (/debug/.test(location.search)) window.__slipText = text;   // לבדיקה בלבד
      stage('מחפש את המספרים...', 98);
      fill(parse(text));
      text = null;
    } catch (e) {
      console.warn(e);
      fill({ kind: 'month', tax: 0, inc: 0 });
      $('slip-kind').textContent = 'לא הצלחנו לקרוא את הקובץ. אפשר להקליד את המספרים מהתלוש כאן:';
    }
  }

  // ---------- חיבור ----------
  ['slip-cam', 'slip-file'].forEach(id => $(id).addEventListener('change', e => {
    handle(e.target.files[0]); e.target.value = '';
  }));
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('is-over'); }));
  drop.addEventListener('drop', e => handle(e.dataTransfer.files[0]));
  $('slip-demo').addEventListener('click', () => fill({ kind: 'month', tax: 1450, inc: 14200 }, true));
  [taxIn, incIn].forEach(el => el.addEventListener('input', () => {
    const v = toNum(el.value); el.value = v ? Math.round(v).toLocaleString('en-US') : (el.value === '0' ? '0' : '');
    calc();
  }));
  $('slip-clear').addEventListener('click', () => {
    taxIn.value = incIn.value = ''; delete root.dataset.taxy; delete root.dataset.incy;
    $('slip-res').innerHTML = ''; show('drop');
    if (ocrWorker) { ocrWorker.terminate(); digWorker.terminate(); ocrWorker = digWorker = null; }
  });
  $('slip-use').addEventListener('click', () => {
    const taxY = +root.dataset.taxy || 0, incY = +root.dataset.incy || 0;
    if (window.ChaimWiz) window.ChaimWiz.apply({ income: incY, taxPaid: taxY });
    // ממלאים גם את המחשבון החודשי: ההכנסה השנתית מחולקת ל־12 חודשים
    if (window.ChaimPlan && incY) window.ChaimPlan.fillMonthly(incY / 12);
    const to = document.getElementById(window.ChaimPlan && incY ? 'plan' : 'wiz');
    if (window.ChaimTabs) window.ChaimTabs.openFor('#' + to.id);
    to.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  window.addEventListener('pagehide', () => { if (ocrWorker) { ocrWorker.terminate(); digWorker.terminate(); } });

  // לבדיקה בלבד
  window.__slipParse = parse;
})();
