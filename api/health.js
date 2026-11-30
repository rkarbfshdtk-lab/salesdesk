module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    ok: true,
    version: '7.5.3-franchise-brand-first',
    runtime: 'vercel-node',
    timestamp: new Date().toISOString(),
    env: {
      foodSafety: Boolean(process.env.FOODSAFETY_API_KEY),
      dataGoKr: Boolean(process.env.DATA_GO_KR_SERVICE_KEY),
      kakao: Boolean(process.env.KAKAO_REST_API_KEY),
      supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      owner: Boolean(process.env.SALES_DESK_OWNER_ID),
      cronProtected: Boolean(process.env.CRON_SECRET)
    }
  });
};
