// אזור הניהול: פניות, טקסטים, לוגו ותמונות, פרטי קשר וצבעים.
// נטען רק כשבכתובת יש ?admin. עם Supabase: כניסה במייל ושמירה בענן. בלי Supabase: מצב הדגמה בדפדפן.
(async function () {
  const S = window.LazySite;
  if (!S || document.querySelector('.adm')) return;

  const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  const STATUSES = ['חדש', 'בטיפול', 'נסגר'];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brand = () => S.current('brand.name') || 'האתר שלי';

  const root = document.createElement('div');
  root.className = 'adm';
  root.dir = 'rtl';
  document.body.append(root);
  document.documentElement.classList.add('adm-open');

  let sb = null;

  // ---------- חיבור ----------
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.append(s);
    });
  }

  const api = S.LIVE ? {
    async listLeads() {
      const { data, error } = await sb.from('leads').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    async updateLead(id, patch) {
      const { error } = await sb.from('leads').update(patch).eq('id', id);
      if (error) throw error;
    },
    async deleteLead(id) {
      const { error } = await sb.from('leads').delete().eq('id', id);
      if (error) throw error;
    },
    async saveContent(map) {
      const now = new Date().toISOString();
      const upserts = Object.entries(map).filter(([, v]) => v !== null).map(([key, value]) => ({ key: (S.PREFIX || '') + key, value, updated_at: now }));
      const removals = Object.entries(map).filter(([, v]) => v === null).map(([k]) => (S.PREFIX || '') + k);
      if (upserts.length) {
        const { error } = await sb.from('site_content').upsert(upserts);
        if (error) throw error;
      }
      if (removals.length) {
        const { error } = await sb.from('site_content').delete().in('key', removals);
        if (error) throw error;
      }
    },
    async uploadImage(key, file) {
      const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
      const path = `images/${(S.PREFIX || '').replace(/[^a-z0-9]+/gi, '')}-${key.replace(/[^a-z0-9]+/gi, '-')}-${Date.now()}.${ext}`;
      const { error } = await sb.storage.from('site').upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      return sb.storage.from('site').getPublicUrl(path).data.publicUrl;
    }
  } : {
    async listLeads() { return S.demo.getLeads(); },
    async updateLead(id, patch) {
      const leads = S.demo.getLeads();
      const lead = leads.find(l => l.id === id);
      if (lead) Object.assign(lead, patch);
      S.demo.setLeads(leads);
    },
    async deleteLead(id) { S.demo.setLeads(S.demo.getLeads().filter(l => l.id !== id)); },
    async saveContent(map) {
      const content = S.demo.getContent();
      for (const [k, v] of Object.entries(map)) { if (v === null) delete content[k]; else content[k] = v; }
      if (!S.demo.setContent(content)) throw new Error('הדפדפן לא הצליח לשמור. אולי התמונה גדולה מדי.');
    },
    async uploadImage(key, file) { return shrinkToDataUrl(file, key === 'brand.logo' ? 600 : 1400); }
  };

  // במצב הדגמה מקטינים תמונות כדי שייכנסו לזיכרון של הדפדפן
  function shrinkToDataUrl(file, max) {
    return new Promise((resolve, reject) => {
      if (file.type === 'image/svg+xml') {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        resolve(file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  // במצב הדגמה, פניות לדוגמה כדי שאזור הניהול לא יהיה ריק
  function seedDemo() {
    return; // בדף התרומות אין טופס פניות, ולכן אין פניות לדוגמה
    if (S.LIVE || S.demo.isSeeded()) return;
    const ago = min => new Date(Date.now() - min * 60000).toISOString();
    const leads = S.demo.getLeads();
    leads.push(
      { id: 'demo-1', created_at: ago(25), name: 'רונית לוי (דוגמה)', phone: '050-1234567', service: 'ניקוי יסודי', message: 'שני מזגנים בדירה ברמת גן, אפשר מחר בבוקר?', status: 'חדש' },
      { id: 'demo-2', created_at: ago(60 * 26), name: 'יוסי כהן (דוגמה)', phone: '052-7654321', service: 'תיקון תקלה', message: 'המזגן בחדר השינה מטפטף מים', status: 'בטיפול' },
      { id: 'demo-3', created_at: ago(60 * 24 * 3), name: 'מיכל אברהם (דוגמה)', phone: '054-1112233', service: 'התקנת מזגן', message: '', status: 'נסגר' }
    );
    S.demo.setLeads(leads);
    S.demo.markSeeded();
  }

  // ---------- כלים ----------
  function toast(text, bad) {
    const t = root.querySelector('.adm-toast');
    if (!t) return;
    t.textContent = text;
    t.classList.toggle('adm-toast--bad', Boolean(bad));
    t.classList.add('adm-toast--on');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('adm-toast--on'), 2600);
  }

  function timeAgo(iso) {
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (min < 1) return 'עכשיו';
    if (min < 60) return min === 1 ? 'לפני דקה' : `לפני ${min} דקות`;
    const h = Math.round(min / 60);
    if (h < 24) return h === 1 ? 'לפני שעה' : h === 2 ? 'לפני שעתיים' : `לפני ${h} שעות`;
    const d = Math.round(h / 24);
    if (d === 1) return 'אתמול';
    if (d < 7) return `לפני ${d} ימים`;
    return new Date(iso).toLocaleDateString('he-IL');
  }

  // כל השדות שניתנים לעריכה, לפי הסימונים בדף
  function fields() {
    const map = new Map();
    const add = (key, el, type) => {
      if (!key || el.closest('.adm')) return;
      const f = map.get(key);
      if (f) { if (!f.labelled && el.dataset.label) { f.label = el.dataset.label; f.labelled = true; } return; }
      map.set(key, {
        key, type,
        label: el.dataset.label || key,
        labelled: Boolean(el.dataset.label),
        section: el.closest('[data-section]')?.dataset.section || (el.closest('head') ? 'גוגל ושיתוף' : 'תפריט')
      });
    };
    document.querySelectorAll('[data-edit]').forEach(el => add(el.dataset.edit, el, el.dataset.type || 'text'));
    document.querySelectorAll('[data-edit-meta]').forEach(el => add(el.dataset.editMeta, el, el.dataset.type || 'text'));
    document.querySelectorAll('[data-edit-img]').forEach(el => add(el.dataset.editImg, el, 'image'));
    return [...map.values()];
  }

  // ---------- מסך כניסה ----------
  function renderLogin(note) {
    root.innerHTML = `
      <div class="adm-login">
        <form class="adm-card adm-login__card">
          <span class="adm-badge">אזור ניהול</span>
          <h1>${esc(brand())}</h1>
          <p>נשלח לך למייל קישור כניסה. אין צורך בסיסמה.</p>
          <label class="adm-field"><span>המייל שלך</span><input type="email" name="email" required autocomplete="email" dir="ltr" placeholder="name@example.com"></label>
          <button class="adm-btn adm-btn--yellow adm-btn--wide" type="submit">שלחו לי קישור כניסה</button>
          <p class="adm-login__note" role="status">${esc(note || '')}</p>
          <a class="adm-link" href="index.html">חזרה לאתר</a>
        </form>
      </div>`;
    const form = root.querySelector('form');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const email = form.email.value.trim();
      const out = root.querySelector('.adm-login__note');
      out.textContent = 'שולח...';
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: location.href.split('#')[0] }
      });
      out.textContent = error
        ? 'המייל הזה לא רשום כמנהל של האתר.'
        : 'שלחנו לך קישור. פתחו את המייל ולחצו עליו, והכניסה תתבצע כאן.';
    });
  }

  // ---------- המסך הראשי ----------
  const TABS = [
    { id: 'texts', label: 'טקסטים' },
    { id: 'videos', label: 'סרטונים' },
    { id: 'sends', label: 'שליחות למייל' },
    { id: 'removals', label: 'הסרות מהתפוצה' },
    { id: 'images', label: 'לוגו ותמונות' },
    { id: 'settings', label: 'פרטי קשר וצבעים' }
  ];
  let tab = 'texts';
  let dirty = {};

  function renderApp() {
    root.innerHTML = `
      <header class="adm-top">
        <div class="adm-top__brand"><span class="adm-top__mark"></span><span>אזור ניהול</span><b>${esc(brand())}</b></div>
        <div class="adm-top__actions">
          <button class="adm-btn adm-btn--ghost adm-btn--sm" data-act="view">צפייה באתר</button>
          ${S.LIVE ? '<button class="adm-btn adm-btn--ghost adm-btn--sm" data-act="logout">יציאה</button>' : ''}
        </div>
      </header>
      ${S.LIVE ? '' : '<p class="adm-demo"><b>מצב הדגמה.</b> השינויים נשמרים רק בדפדפן הזה. אחרי חיבור ל-Supabase הכל נשמר בענן, ועובד מכל מכשיר.</p>'}
      <div class="adm-body">
        <nav class="adm-tabs" aria-label="לשוניות">
          ${TABS.map(t => `<button class="adm-tab" data-tab="${t.id}">${t.label}<span class="adm-tab__count" data-count="${t.id}"></span></button>`).join('')}
        </nav>
        <main class="adm-main"></main>
      </div>
      <div class="adm-save" hidden>
        <span>יש שינויים שעוד לא נשמרו</span>
        <div><button class="adm-btn adm-btn--ghost-dark adm-btn--sm" data-act="discard">ביטול</button><button class="adm-btn adm-btn--yellow" data-act="save">שמירה</button></div>
      </div>
      <div class="adm-toast" role="status" aria-live="polite"></div>`;

    root.querySelector('.adm-tabs').addEventListener('click', e => {
      const b = e.target.closest('[data-tab]');
      if (b) show(b.dataset.tab);
    });
    root.addEventListener('click', async e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'view') closeAdmin();
      if (act === 'logout') { await sb.auth.signOut(); location.href = 'index.html'; }
      if (act === 'save') save();
      if (act === 'discard') { location.reload(); }
    });
    show(tab);
  }

  function closeAdmin() {
    if (Object.keys(dirty).length && !confirm('יש שינויים שלא נשמרו. לצאת בכל זאת?')) return;
    root.remove();
    document.documentElement.classList.remove('adm-open');
    history.replaceState(null, '', location.pathname);
  }

  function show(id) {
    tab = id;
    root.querySelectorAll('.adm-tab').forEach(b => b.classList.toggle('adm-tab--on', b.dataset.tab === id));
    const main = root.querySelector('.adm-main');
    ({ leads: viewLeads, texts: viewTexts, images: viewImages, settings: viewSettings, removals: viewRemovals, videos: viewVideos, sends: viewSends })[id](main);
  }

  function markDirty(key, value) {
    dirty[key] = value;
    S.preview(key, value);
    root.querySelector('.adm-save').hidden = false;
  }

  async function save() {
    const btn = root.querySelector('[data-act="save"]');
    btn.disabled = true;
    try {
      await api.saveContent(dirty);
      dirty = {};
      root.querySelector('.adm-save').hidden = true;
      toast('נשמר. השינויים כבר באתר.');
    } catch (err) {
      toast(err.message || 'השמירה נכשלה. נסו שוב.', true);
    }
    btn.disabled = false;
  }

  // ---------- פניות ----------
  let leadFilter = 'הכל';


  // ---------- הסרות מרשימת התפוצה ----------
  // ---------- מונה: כמה אנשים שלחו לעצמם את החישוב ----------
  async function viewSends(main) {
    main.innerHTML = '<p class="adm-empty">טוען את המונה...</p>';
    let rows = [];
    try {
      if (!S.LIVE) throw new Error('demo');
      const { data, error } = await sb.from('chaim_mail_sends').select('created_at,email,email_hash,couple,room,back,consent').order('created_at', { ascending: false }).limit(5000);
      if (error) throw error;
      rows = data;
    } catch { main.innerHTML = '<p class="adm-empty">לא הצלחנו לטעון את המונה. בדקו את החיבור לאינטרנט ונסו שוב.</p>'; return; }
    const dayKey = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
    const today = dayKey(Date.now());
    const weekAgo = Date.now() - 7 * 864e5;
    const people = new Set(rows.map(r => r.email_hash)).size;
    const todayN = rows.filter(r => dayKey(r.created_at) === today).length;
    const weekN = rows.filter(r => new Date(r.created_at) > weekAgo).length;
    const couples = rows.filter(r => r.couple).length;
    const fmtN = n => Math.round(n).toLocaleString('en-US');
    const potential = rows.reduce((a, r) => a + (r.room || 0), 0);
    // 14 הימים האחרונים
    const days = [];
    for (let i = 13; i >= 0; i--) { const t = Date.now() - i * 864e5; days.push({ k: dayKey(t), label: new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' }), n: 0 }); }
    rows.forEach(r => { const d = days.find(x => x.k === dayKey(r.created_at)); if (d) d.n++; });
    const max = Math.max(1, ...days.map(d => d.n));
    // רשימת הכתובות: כל כתובת פעם אחת, עם השליחה האחרונה
    const byMail = new Map();
    rows.forEach(r => { if (!r.email) return; const x = byMail.get(r.email); if (x) { x.n++; if (r.consent) x.consent = true; } else byMail.set(r.email, { email: r.email, last: r.created_at, n: 1, room: r.room, back: r.back, couple: r.couple, consent: !!r.consent }); });
    const all = [...byMail.values()];
    const agreed = all.filter(r => r.consent).length;
    let onlyAgreed = viewSends.onlyAgreed || false;
    const list = onlyAgreed ? all.filter(r => r.consent) : all;
    const dateHe = d => new Date(d).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' });
    root.querySelector('[data-count="sends"]').textContent = rows.length || '';
    main.innerHTML = `
      <div class="adm-head">
        <div><h2>שליחות למייל</h2><p>מי ששלח לעצמו את החישוב מהמחשבון המתקדם. הכתובות נשמרות מ־ח' טבת תשפ"ז.</p></div>
        <div class="adm-head__btns"><button class="adm-btn adm-btn--ghost-dark adm-btn--sm" data-csv ${list.length ? '' : 'disabled'}>הורדה לאקסל</button><button class="adm-btn adm-btn--ghost-dark adm-btn--sm" data-reload>רענון</button></div>
      </div>
      <div class="adm-stats adm-stats--2x2">
        <div class="adm-stat"><b>${fmtN(rows.length)}</b><span>שליחות בסך הכל</span></div>
        <div class="adm-stat"><b>${fmtN(people)}</b><span>אנשים שונים</span></div>
        <div class="adm-stat"><b>${fmtN(todayN)}</b><span>היום</span></div>
        <div class="adm-stat"><b>${fmtN(weekN)}</b><span>ב־7 הימים האחרונים</span></div>
      </div>
      <div class="adm-card adm-sends">
        <h3>14 הימים האחרונים</h3>
        <div class="adm-bars">${days.map(d => `<div class="adm-bar" title="${d.label}: ${d.n}"><i style="height:${Math.round(d.n / max * 100)}%"></i><b>${d.n || ''}</b><span>${d.label}</span></div>`).join('')}</div>
        <p class="adm-note">${rows.length ? `${fmtN(couples)} מהשליחות היו של בני זוג. סך כל התרומות שהמחשבון הציע לשולחים: ${fmtN(potential)} ₪.` : 'עוד אין שליחות. ברגע שמישהו ישלח לעצמו את החישוב, הוא יופיע כאן.'}</p>
      </div>
      <div class="adm-subrow"><h3 class="adm-sub">הכתובות <small>(${fmtN(all.length)}, מתוכם ${fmtN(agreed)} ביקשו עדכונים)</small></h3>
        <label class="adm-filter"><input type="checkbox" data-only ${onlyAgreed ? 'checked' : ''}> רק מי שביקש עדכונים</label></div>
      <div class="adm-leads">
        ${list.length ? list.map(r => `
          <article class="adm-card adm-lead">
            <div class="adm-lead__head"><b dir="ltr">${esc(r.email)}</b>${r.consent ? '<span class="adm-ok">ביקש עדכונים</span>' : ''}<time>${esc(dateHe(r.last))}</time></div>
            <div class="adm-lead__meta">אפשר לתרום עם זיכוי עד ${fmtN(r.room)} ₪, חוזר ${fmtN(r.back)} ₪${r.couple ? ' · בני זוג' : ''}${r.n > 1 ? ` · שלח ${r.n} פעמים` : ''}</div>
          </article>`).join('') : '<p class="adm-empty">עוד אין כתובות שמורות.</p>'}
      </div>`;
    main.onclick = e => {
      if (e.target.closest('[data-reload]')) return viewSends(main);
      const only = e.target.closest('[data-only]');
      if (only) { viewSends.onlyAgreed = only.checked; return viewSends(main); }
      if (e.target.closest('[data-csv]')) {
        const csv = '\ufeff' + 'מייל,ביקש עדכונים,תאריך אחרון,כמה פעמים שלח,אפשר לתרום עם זיכוי עד,חוזר,בני זוג\n' +
          list.map(r => [r.email, r.consent ? 'כן' : 'לא', dateHe(r.last), r.n, r.room, r.back, r.couple ? 'כן' : 'לא'].join(',')).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        a.download = 'שליחות-חישוב-למייל.csv'; a.click();
      }
    };
  }

  async function viewRemovals(main) {
    main.innerHTML = '<p class="adm-empty">טוען את רשימת ההסרות...</p>';
    let rows = [];
    try {
      if (!S.LIVE) throw new Error('demo');
      const { data, error } = await sb.from('chaim_unsubscribes').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      rows = data;
    } catch { main.innerHTML = '<p class="adm-empty">לא הצלחנו לטעון את רשימת ההסרות. בדקו את החיבור לאינטרנט ונסו שוב.</p>'; return; }
    const uniq = [...new Map(rows.map(r => [r.email, r])).values()];
    const draw = () => {
      root.querySelector('[data-count="removals"]').textContent = uniq.length || '';
      main.innerHTML = `
        <div class="adm-head">
          <div><h2>הסרות מרשימת התפוצה</h2><p>מי שביקש לא לקבל עוד מיילים, דרך הקישור במייל. לפני כל שליחה מוחקים את הכתובות האלה מרשימת הנמענים.</p></div>
          <button class="adm-btn adm-btn--ghost-dark adm-btn--sm" data-csv ${uniq.length ? '' : 'disabled'}>הורדה לאקסל</button>
        </div>
        <div class="adm-leads">
          ${uniq.length ? uniq.map(r => `
            <article class="adm-card adm-lead">
              <div class="adm-lead__head"><b dir="ltr">${esc(r.email)}</b><time>${esc(new Date(r.created_at).toLocaleDateString('he-IL'))}</time></div>
              <div class="adm-lead__foot"><button class="adm-link adm-link--danger" data-del="${esc(r.email)}">מחיקה מהרשימה</button></div>
            </article>`).join('') : '<p class="adm-empty">עוד אין בקשות הסרה.</p>'}
        </div>`;
    };
    draw();
    main.onclick = async e => {
      if (e.target.closest('[data-csv]')) {
        const csv = '\ufeff' + 'מייל,תאריך\n' + uniq.map(r => `${r.email},${new Date(r.created_at).toLocaleDateString('he-IL')}`).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        a.download = 'הסרות-מרשימת-התפוצה.csv'; a.click();
        return;
      }
      const del = e.target.closest('[data-del]');
      if (del && confirm('למחוק את הכתובת מרשימת ההסרות? היא תחזור לקבל מיילים.')) {
        const { error } = await sb.from('chaim_unsubscribes').delete().eq('email', del.dataset.del);
        if (!error) { const i = uniq.findIndex(r => r.email === del.dataset.del); uniq.splice(i, 1); draw(); }
      }
    };
  }


  // ---------- סרטונים: סדר, כותרות, מחיקה והעלאה עם כיווץ בדפדפן ----------
  // הסרטון מכווץ כאן במחשב, עולה זמנית ל-Supabase, ופונקציה בשרת מעבירה אותו לאחסון של האתר (GitHub).
  function compressVideo(file, onProgress) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const v = document.createElement('video');
      v.src = url; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
      v.onerror = () => reject(new Error('הקובץ לא נפתח. נסו קובץ MP4.'));
      v.onloadedmetadata = async () => {
        try {
          const H = Math.min(480, v.videoHeight), W = Math.round(v.videoWidth * H / v.videoHeight / 2) * 2;
          const shape = v.videoWidth >= v.videoHeight ? 'wide' : 'tall';
          const c = document.createElement('canvas'); c.width = W; c.height = H;
          const x = c.getContext('2d');
          // תמונת פתיחה מהשנייה ה-5 (או מ-20% מהסרטון)
          v.currentTime = Math.min(5, v.duration * 0.2);
          await new Promise(r => { v.onseeked = r; });
          x.drawImage(v, 0, 0, W, H);
          const poster = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
          v.currentTime = 0;
          await new Promise(r => { v.onseeked = r; });
          const ac = new AudioContext();
          const dest = ac.createMediaStreamDestination();
          try { ac.createMediaElementSource(v).connect(dest); } catch { /* בלי שמע */ }
          const stream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
          const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
          const type = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
          if (!type) throw new Error('הדפדפן הזה לא יודע לכווץ סרטונים. נסו בכרום במחשב.');
          const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 420000, audioBitsPerSecond: 64000 });
          const chunks = [];
          rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
          rec.onstop = () => {
            ac.close(); URL.revokeObjectURL(url);
            resolve({ blob: new Blob(chunks, { type: type.split(';')[0] }), poster, shape, ext: type.includes('mp4') ? 'mp4' : 'webm' });
          };
          let stopped = false;
          const draw = () => {
            if (stopped) return;
            x.drawImage(v, 0, 0, W, H);
            onProgress(Math.min(99, Math.round(v.currentTime / v.duration * 100)));
            if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(draw); else requestAnimationFrame(draw);
          };
          v.onended = () => { stopped = true; setTimeout(() => rec.stop(), 300); };
          rec.start(1000);
          await ac.resume();
          await v.play();
          draw();
        } catch (e) { reject(e); }
      };
    });
  }

  async function viewVideos(main) {
    const C = window.ChaimVideos;
    let list = (C ? C.list() : []).map(v => ({ ...v }));
    const persist = async () => {
      const json = JSON.stringify(list);
      S.preview('videos.list', json);
      if (C) C.render(list);
      await api.saveContent({ 'videos.list': json });
      toast('נשמר. השינוי כבר באתר.');
    };
    const draw = () => {
      root.querySelector('[data-count="videos"]').textContent = list.length || '';
      main.innerHTML = `
        <div class="adm-head"><div><h2>סרטונים</h2><p>הסרטון הראשון ברשימה מוצג גדול בראש האזור. סרטון חדש מכווץ כאן במחשב לפני ההעלאה, כדי שייטען מהר וישמור על האתר קל.</p></div></div>
        <div class="adm-card adm-vup">
          <h3>הוספת סרטון</h3>
          <label class="adm-field"><span>כותרת</span><input class="adm-input" data-vtitle placeholder="למשל: חלוקת חנוכה תשפ״ז"></label>
          <label class="adm-field"><span>קובץ וידאו</span><input type="file" accept="video/*" data-vfile></label>
          <button class="adm-btn adm-btn--yellow" data-vup>כיווץ והעלאה</button>
          <p class="adm-vup__st" data-vst></p>
          <p class="adm-hint">הכיווץ נמשך בערך כאורך הסרטון. השאירו את הלשונית הזו פתוחה וגלויה עד הסוף.</p>
        </div>
        <div class="adm-vlist">
          ${list.map((v, i) => `
            <article class="adm-card adm-vrow" data-i="${i}">
              ${v.poster ? `<img src="${esc(v.poster)}" alt="">` : '<span class="adm-vrow__ph"></span>'}
              <input class="adm-input" data-title="${i}" value="${esc(v.title || '')}" aria-label="כותרת הסרטון">
              <span class="adm-pill">${v.shape === 'tall' ? 'לאורך' : 'לרוחב'}</span>
              <div class="adm-vrow__btns">
                <button class="adm-btn adm-btn--ghost-dark adm-btn--sm" data-up="${i}" ${i ? '' : 'disabled'} aria-label="למעלה">↑</button>
                <button class="adm-btn adm-btn--ghost-dark adm-btn--sm" data-down="${i}" ${i < list.length - 1 ? '' : 'disabled'} aria-label="למטה">↓</button>
                <button class="adm-link adm-link--danger" data-vdel="${i}">הסרה מהאתר</button>
              </div>
            </article>`).join('') || '<p class="adm-empty">אין סרטונים באתר.</p>'}
        </div>`;
    };
    draw();
    main.onchange = async e => {
      const t = e.target.closest('[data-title]');
      if (t) { list[+t.dataset.title].title = t.value.trim(); await persist(); }
    };
    main.onclick = async e => {
      const up = e.target.closest('[data-up]'), down = e.target.closest('[data-down]'), del = e.target.closest('[data-vdel]');
      if (up || down) {
        const i = +(up ? up.dataset.up : down.dataset.down), j = up ? i - 1 : i + 1;
        [list[i], list[j]] = [list[j], list[i]]; draw(); await persist(); return;
      }
      if (del) {
        if (!confirm('להסיר את הסרטון מהאתר?')) return;
        list.splice(+del.dataset.vdel, 1); draw(); await persist(); return;
      }
      if (e.target.closest('[data-vup]')) {
        const file = main.querySelector('[data-vfile]').files[0];
        const title = main.querySelector('[data-vtitle]').value.trim();
        const st = main.querySelector('[data-vst]');
        const btn = e.target.closest('[data-vup]');
        if (!file) { st.textContent = 'בחרו קובץ וידאו.'; return; }
        if (!S.LIVE) { st.textContent = 'העלאת סרטונים עובדת רק באתר החי.'; return; }
        btn.disabled = true;
        try {
          st.textContent = 'מכווץ את הסרטון... 0%';
          const out = await compressVideo(file, pct => { st.textContent = `מכווץ את הסרטון... ${pct}%`; });
          const mb = (out.blob.size / 1048576).toFixed(1);
          if (out.blob.size > 90 * 1048576) throw new Error(`הסרטון יצא ${mb} מגה, גדול מדי. נסו סרטון קצר יותר.`);
          st.textContent = `מעלה (${mb} מגה)...`;
          const id = 'v' + Date.now().toString(36);
          const tmp = `chaim-videos-tmp/${id}`;
          let r = await sb.storage.from('site').upload(`${tmp}.${out.ext}`, out.blob, { contentType: out.blob.type, upsert: true });
          if (r.error) throw r.error;
          r = await sb.storage.from('site').upload(`${tmp}.jpg`, out.poster, { contentType: 'image/jpeg', upsert: true });
          if (r.error) throw r.error;
          st.textContent = 'מעביר לאחסון של האתר...';
          const { data, error } = await sb.functions.invoke('chaim-video', { body: { id, ext: out.ext } });
          if (error || !data || !data.src) throw new Error((data && data.error) || 'ההעברה לאחסון נכשלה.');
          list.unshift({ id, src: data.src, poster: data.poster, title: title || file.name.replace(/\.[^.]+$/, ''), shape: out.shape });
          await persist(); draw();
          main.querySelector('[data-vst]').textContent = 'הסרטון נוסף. הוא יופיע באתר תוך דקה או שתיים, אחרי שהאחסון יתעדכן.';
        } catch (err) {
          st.textContent = 'לא הצלחנו: ' + (err.message || err);
          btn.disabled = false;
        }
      }
    };
  }

  async function viewLeads(main) {
    main.innerHTML = '<p class="adm-empty">טוען פניות...</p>';
    let leads;
    try { leads = await api.listLeads(); } catch { main.innerHTML = '<p class="adm-empty">לא הצלחנו לטעון את הפניות. בדקו את החיבור לאינטרנט ונסו שוב.</p>'; return; }

    const draw = () => {
      const count = s => leads.filter(l => l.status === s).length;
      root.querySelector('[data-count="leads"]').textContent = count('חדש') || '';
      const list = leadFilter === 'הכל' ? leads : leads.filter(l => l.status === leadFilter);
      main.innerHTML = `
        <div class="adm-head">
          <div><h2>פניות</h2><p>כל מי שמילא את הטופס באתר.</p></div>
          <button class="adm-btn adm-btn--ghost-dark adm-btn--sm" data-csv ${leads.length ? '' : 'disabled'}>הורדה לאקסל</button>
        </div>
        <div class="adm-stats">
          ${STATUSES.map(s => `<div class="adm-stat adm-stat--${STATUSES.indexOf(s)}"><b>${count(s)}</b><span>${s}</span></div>`).join('')}
        </div>
        <div class="adm-filters">
          ${['הכל', ...STATUSES].map(s => `<button class="adm-chip ${s === leadFilter ? 'adm-chip--on' : ''}" data-filter="${s}">${s}</button>`).join('')}
        </div>
        <div class="adm-leads">
          ${list.length ? list.map(l => `
            <article class="adm-card adm-lead adm-lead--${STATUSES.indexOf(l.status)}">
              <div class="adm-lead__head">
                <b>${esc(l.name)}</b>
                ${l.service ? `<span class="adm-pill">${esc(l.service)}</span>` : ''}
                <time>${esc(timeAgo(l.created_at))}</time>
              </div>
              ${l.message ? `<p class="adm-lead__msg">${esc(l.message)}</p>` : ''}
              <div class="adm-lead__foot">
                <a class="adm-btn adm-btn--blue adm-btn--sm" href="tel:+${S.intl(l.phone)}" dir="ltr">${esc(l.phone)}</a>
                <a class="adm-btn adm-btn--wa adm-btn--sm" href="https://wa.me/${S.intl(l.phone)}" target="_blank" rel="noopener">וואטסאפ</a>
                <select class="adm-select" data-status="${esc(l.id)}" aria-label="סטטוס">
                  ${STATUSES.map(s => `<option ${s === l.status ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
                <button class="adm-link adm-link--danger" data-del="${esc(l.id)}">מחיקה</button>
              </div>
            </article>`).join('') : `<p class="adm-empty">${leads.length ? 'אין פניות בסטטוס הזה.' : 'עוד אין פניות. כשמישהו ימלא את הטופס באתר, הפנייה תופיע כאן.'}</p>`}
        </div>`;
    };
    draw();

    main.onclick = async e => {
      const f = e.target.closest('[data-filter]');
      if (f) { leadFilter = f.dataset.filter; draw(); return; }
      const del = e.target.closest('[data-del]');
      if (del && confirm('למחוק את הפנייה?')) {
        try { await api.deleteLead(del.dataset.del); leads = leads.filter(l => l.id !== del.dataset.del); draw(); toast('הפנייה נמחקה'); }
        catch { toast('המחיקה נכשלה', true); }
        return;
      }
      if (e.target.closest('[data-csv]')) downloadCsv(leads);
    };
    main.onchange = async e => {
      const s = e.target.closest('[data-status]');
      if (!s) return;
      try {
        await api.updateLead(s.dataset.status, { status: s.value });
        const lead = leads.find(l => l.id === s.dataset.status);
        if (lead) lead.status = s.value;
        draw();
        toast('הסטטוס עודכן');
      } catch { toast('העדכון נכשל', true); }
    };
  }

  function downloadCsv(leads) {
    const cols = [['created_at', 'תאריך'], ['name', 'שם'], ['phone', 'טלפון'], ['service', 'שירות'], ['message', 'הודעה'], ['status', 'סטטוס']];
    const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [cols.map(c => cell(c[1])).join(','), ...leads.map(l => cols.map(([k]) => cell(k === 'created_at' ? new Date(l[k]).toLocaleString('he-IL') : l[k])).join(','))];
    const blob = new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `פניות-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------- טקסטים ----------
  const isSetting = k => k.startsWith('contact.') || k.startsWith('seo.') || k.startsWith('theme.') || k.startsWith('brand.');

  function fieldHtml(f) {
    const value = f.key in dirty ? (dirty[f.key] ?? S.defaults[f.key]) : S.current(f.key);
    const long = f.type === 'long' || f.type === 'list' || String(value).length > 70;
    const input = long
      ? `<textarea data-key="${esc(f.key)}" rows="${f.type === 'list' ? 3 : 2}">${esc(value)}</textarea>`
      : `<input data-key="${esc(f.key)}" value="${esc(value)}">`;
    const changed = S.current(f.key) !== S.defaults[f.key];
    return `<label class="adm-field"><span>${esc(f.label)}${changed ? ' <i class="adm-dot" title="שונה מהמקור"></i>' : ''}</span>
      <div class="adm-field__row">${input}<button type="button" class="adm-reset" data-reset="${esc(f.key)}" title="חזרה לטקסט המקורי" aria-label="חזרה לטקסט המקורי">↺</button></div></label>`;
  }

  function bindFields(main) {
    main.oninput = e => {
      const el = e.target.closest('[data-key]');
      if (el) markDirty(el.dataset.key, el.value);
    };
    main.onclick = e => {
      const r = e.target.closest('[data-reset]');
      if (!r) return;
      const key = r.dataset.reset;
      const el = main.querySelector(`[data-key="${CSS.escape(key)}"]`);
      if (el) el.value = S.defaults[key] ?? '';
      markDirty(key, null);
    };
  }

  function viewTexts(main) {
    const groups = new Map();
    fields().filter(f => f.type !== 'image' && !isSetting(f.key)).forEach(f => {
      if (!groups.has(f.section)) groups.set(f.section, []);
      groups.get(f.section).push(f);
    });
    main.innerHTML = `
      <div class="adm-head"><div><h2>טקסטים</h2><p>כל טקסט באתר. משנים, רואים את השינוי באתר מאחור, ושומרים.</p></div></div>
      ${[...groups].map(([section, list], i) => `
        <details class="adm-card adm-group" ${i === 0 ? 'open' : ''}>
          <summary><b>${esc(section)}</b><span>${list.length} שדות</span></summary>
          <div class="adm-group__body">${list.map(fieldHtml).join('')}</div>
        </details>`).join('')}`;
    bindFields(main);
  }

  // ---------- לוגו ותמונות ----------
  function viewImages(main) {
    const list = fields().filter(f => f.type === 'image');
    const tips = { 'brand.logo': 'עדיף קובץ PNG עם רקע שקוף, ברוחב של 400 פיקסלים לפחות.', 'hero.image': 'תמונה ריבועית, ברוחב של 1200 פיקסלים לפחות.' };
    main.innerHTML = `
      <div class="adm-head"><div><h2>לוגו ותמונות</h2><p>מחליפים בלחיצה, והאתר מתעדכן מיד.</p></div></div>
      <div class="adm-images">
        ${list.map(f => {
          const src = S.current(f.key);
          return `<div class="adm-card adm-image">
            <div class="adm-image__preview ${f.key === 'brand.logo' ? 'adm-image__preview--logo' : ''}">${src ? `<img src="${esc(src)}" alt="">` : '<span>עוד אין תמונה</span>'}</div>
            <b>${esc(f.label)}</b>
            <p>${esc(tips[f.key] || '')}</p>
            <div class="adm-image__actions">
              <label class="adm-btn adm-btn--yellow adm-btn--sm">העלאת תמונה<input type="file" accept="image/*" data-upload="${esc(f.key)}" hidden></label>
              <button class="adm-link" data-img-reset="${esc(f.key)}">חזרה למקור</button>
            </div>
          </div>`;
        }).join('')}
      </div>`;

    main.onchange = async e => {
      const input = e.target.closest('[data-upload]');
      if (!input || !input.files[0]) return;
      const file = input.files[0];
      if (!file.type.startsWith('image/')) { toast('זה לא קובץ תמונה', true); return; }
      if (file.size > 8 * 1024 * 1024) { toast('התמונה גדולה מ-8MB. נסו תמונה קטנה יותר.', true); return; }
      toast('מעלה...');
      try {
        const url = await api.uploadImage(input.dataset.upload, file);
        await api.saveContent({ [input.dataset.upload]: url });
        S.preview(input.dataset.upload, url);
        viewImages(main);
        toast('התמונה הוחלפה');
      } catch (err) { toast(err.message || 'ההעלאה נכשלה', true); }
    };
    main.onclick = async e => {
      const r = e.target.closest('[data-img-reset]');
      if (!r) return;
      try {
        await api.saveContent({ [r.dataset.imgReset]: null });
        S.preview(r.dataset.imgReset, null);
        viewImages(main);
        toast('חזרנו לתמונה המקורית');
      } catch { toast('לא הצלחנו לשמור', true); }
    };
  }

  // ---------- פרטי קשר וצבעים ----------
  function viewSettings(main) {
    const all = fields();
    const pick = keys => keys.map(k => all.find(f => f.key === k)).filter(Boolean);
    const contact = pick(['brand.name', 'brand.tagline', 'contact.phone']);
    const seo = pick(['seo.title', 'seo.description']);
    const colors = [['theme.ink', 'צבע כהה (רקעים וכותרות)'], ['theme.blue', 'צבע משני'], ['theme.yellow', 'צבע הדגשה (כפתורים)'], ['theme.teal', 'צבע הדגשה משני']];
    main.innerHTML = `
      <div class="adm-head"><div><h2>פרטי קשר וצבעים</h2><p>הטלפון מתעדכן בכל מקום באתר. כפתורי התרומה מובילים תמיד לנדרים פלוס.</p></div></div>
      <section class="adm-card adm-group adm-group--flat"><h3>פרטי הארגון</h3>${contact.map(fieldHtml).join('')}</section>
      <section class="adm-card adm-group adm-group--flat"><h3>גוגל ושיתוף</h3>${seo.map(fieldHtml).join('')}</section>
      <section class="adm-card adm-group adm-group--flat"><h3>צבעים</h3>
        <div class="adm-colors">
          ${colors.map(([k, label]) => `<label class="adm-color"><input type="color" data-key="${k}" value="${esc(S.current(k) || '#000000')}"><span>${label}</span><button type="button" class="adm-reset" data-reset="${k}" title="חזרה לצבע המקורי" aria-label="חזרה לצבע המקורי">↺</button></label>`).join('')}
        </div>
      </section>`;
    bindFields(main);
  }

  // ---------- הפעלה ----------
  if (!S.LIVE) {
    seedDemo();
    renderApp();
    return;
  }
  root.innerHTML = '<div class="adm-login"><p class="adm-empty">טוען...</p></div>';
  try {
    await loadScript(SUPABASE_JS);
    sb = window.supabase.createClient(S.CFG.supabaseUrl, S.CFG.supabaseKey);
  } catch {
    root.innerHTML = '<div class="adm-login"><p class="adm-empty">לא הצלחנו להתחבר. בדקו את החיבור לאינטרנט ונסו שוב.</p></div>';
    return;
  }
  const { data } = await sb.auth.getSession();
  if (data.session) renderApp(); else renderLogin();
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session && !root.querySelector('.adm-top')) renderApp();
  });
})();
