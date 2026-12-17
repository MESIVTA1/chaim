// חיבור ל-Supabase: אותו פרויקט של אתר כתף לילד.
// המפתח הציבורי (publishable) מיועד להיות גלוי באתר. אף פעם לא שמים כאן את המפתח הסודי.
// keyPrefix: כל התוכן של הדף הזה נשמר עם הקידומת, ולא נוגע בתוכן של כתף לילד.
// apiBase: קריאת התוכן עוברת דרך הכתובת של האתר עצמו (הפניה ב-_redirects), כדי שתעבוד גם בנטפרי.
window.SITE_CONFIG = {
  supabaseUrl: 'https://rqrbkhvrfaaykevlxyjx.supabase.co',
  supabaseKey: 'sb_publishable_jmJKAIHZUdwp2TUkBvK7Qw_jbz-OmxB',
  keyPrefix: 'chaim:',
  apiBase: location.hostname.endsWith('netlify.app') ? '/chaim/api' : ''
};
