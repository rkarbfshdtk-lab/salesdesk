'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const id of ['daily25Q','callSearch','callSearchCount','contactMatchQ','groupSearch','leadQ','leadRunBtn','leadManualStatus']){
 assert(html.includes(`id="${id}"`),`UI missing #${id}`);
}
for(const fn of ['callQueueList','resetMineFilters','resetContactFlowFilters','resetLeadFilters','manualLeadCollect']){
 assert(html.includes('function '+fn+'(')||html.includes('async function '+fn+'('),`missing function ${fn}`);
}
for(const cls of ['--sd-control-height:40px','--sd-small-height:34px','.btn.small,.btn.tiny','.table-wrap .btn','.api-source{display:inline-flex']){
 assert(html.includes(cls),`button design token missing: ${cls}`);
}
assert(html.includes("'/api/manual-leads-refresh'"),'manual refresh API is not wired');
assert(html.includes("sb.auth.getSession()"),'client manual trigger does not require user session');
assert(!html.includes('process.env.CRON_SECRET'),'cron secret leaked into browser');

const manual=require(path.join(root,'api/manual-leads-refresh.js'));
function resMock(){let status=200,body=null;return {setHeader(){return this},status(x){status=x;return this},json(x){body=x;return this},result(){return {status,body}}}}
async function main(){
 const before={...process.env};
 process.env.SUPABASE_URL='https://example.supabase.co';
 process.env.SUPABASE_SERVICE_ROLE_KEY='sb_secret_test_not_real';
 process.env.SALES_DESK_OWNER_ID='11111111-1111-4111-8111-111111111111';
 process.env.CRON_SECRET='integration-test-secret';
 try{
  let r=resMock();await manual({method:'GET',headers:{}},r);assert.equal(r.result().status,405,'GET must be rejected');
  r=resMock();await manual({method:'POST',headers:{}},r);assert.equal(r.result().status,401,'unauthenticated POST must be rejected');
  const oldFetch=global.fetch;
  try{
   global.fetch=async ()=>({ok:false,status:401,json:async()=>({})});
   r=resMock();await manual({method:'POST',headers:{authorization:'Bearer a.b.c'}},r);assert.equal(r.result().status,401,'invalid user token must be rejected');
   global.fetch=async ()=>({ok:true,status:200,json:async()=>({id:'22222222-2222-4222-8222-222222222222'})});
   r=resMock();await manual({method:'POST',headers:{authorization:'Bearer a.b.c'}},r);assert.equal(r.result().status,403,'other user must be rejected');
  }finally{global.fetch=oldFetch;}
 }finally{
  for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SALES_DESK_OWNER_ID','CRON_SECRET']){
   if(before[k]===undefined)delete process.env[k];else process.env[k]=before[k];
  }
 }
 console.log('PASS: 12 tabs UX search/button controls, sizing tokens, manual endpoint authentication guard');
}
main().catch(e=>{console.error(e);process.exitCode=1});
