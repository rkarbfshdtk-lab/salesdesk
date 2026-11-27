// SALES DESK v7.5 — authenticated, on-demand public-data ingestion.
// Supabase service key and CRON_SECRET remain server-side; neither is sent to the browser.
const dailyRefresh = require('./daily-leads-refresh.js');

module.exports = async function manualLeadsRefresh(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ok:false,error:'POST 요청만 허용합니다.'});

  const supabaseUrl = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  const ownerId = String(process.env.SALES_DESK_OWNER_ID || '').trim();
  const cronSecret = String(process.env.CRON_SECRET || '');
  if (!supabaseUrl || !serviceKey || !ownerId || !cronSecret)
    return res.status(503).json({ok:false,error:'자동 수집 서버 환경변수가 설정되지 않았습니다.'});
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl))
    return res.status(503).json({ok:false,error:'SUPABASE_URL을 확인하세요.'});

  const match = /^Bearer\s+([^\s]+)$/i.exec(String(req.headers?.authorization || ''));
  if (!match || match[1].split('.').length !== 3)
    return res.status(401).json({ok:false,error:'SALES DESK 로그인 인증이 필요합니다.'});

  try {
    // Validate the USER JWT against Supabase Auth; never trust a user id supplied by the browser.
    // Secret key is only in the apikey header, not used as Bearer Authorization.
    const result = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method:'GET',
      headers:{apikey:serviceKey,Authorization:`Bearer ${match[1]}`},
      signal:AbortSignal.timeout(12000)
    });
    if (!result.ok) return res.status(401).json({ok:false,error:'로그인 인증 확인 실패. 다시 로그인해 주세요.'});
    const verified = await result.json();
    if (!verified?.id || verified.id !== ownerId)
      return res.status(403).json({ok:false,error:'해당 SALES DESK 계정은 수집 실행 권한이 없습니다.'});

    // Reuse the same protected ingestion and exclusion logic as the scheduled cron.
    // No client input can select a target user or overwrite CRM data.
    return await dailyRefresh({method:'GET',query:{},headers:{authorization:`Bearer ${cronSecret}`}}, res);
  } catch (e) {
    console.error('manual leads refresh failed:', e?.name || 'Error');
    return res.status(502).json({ok:false,error:'수집 요청을 처리하지 못했습니다. Vercel Runtime Logs를 확인하세요.'});
  }
};
