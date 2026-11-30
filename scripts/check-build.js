'use strict';
const fs=require('fs');
const path=require('path');
const vm=require('vm');
const cp=require('child_process');
const assert=require('assert');
const root=path.resolve(__dirname,'..');
const read=(p)=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html');
const config=JSON.parse(read('vercel.json'));
const pack=JSON.parse(read('package.json'));
assert.equal(pack.version,'7.5.3');
assert.match(html,/<title>.*v7\.5\.3 FRANCHISE REPAIR/);
const jsBlocks=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(Boolean);
assert(jsBlocks.length>0,'missing inline application script');
for(const script of jsBlocks)new vm.Script(script,{filename:'index.html inline JS'});
const apiFiles=fs.readdirSync(path.join(root,'api')).filter(x=>x.endsWith('.js')).sort();
assert.equal(apiFiles.length,10,'expected 10 API functions');
for(const f of apiFiles){
  cp.execFileSync(process.execPath,['--check',path.join(root,'api',f)],{stdio:'pipe'});
  assert.match(read(path.join('api',f)),/module\.exports\s*=/,`API lacks handler export: ${f}`);
}
assert(!Object.hasOwn(config,'functions'),'Forbidden: functions glob pattern reintroduced');
assert(!Object.hasOwn(config,'crons'),'Cron should be disabled for initial clean deployment');
assert(fs.existsSync(path.join(root,'config','vercel.cron-after-verification.json')));
const tabNames=[...html.matchAll(/data-tab="([\w]+)"/g)].map(m=>m[1]);
assert.equal(new Set(tabNames).size,12,'Expected 12 distinct sidebar tabs');
for(const tab of tabNames)assert(html.includes('id="tab-'+tab+'"'),`Missing panel for tab ${tab}`);
const sql=read('SUPABASE_LEADS_SETUP.sql');
const mig=read('SUPABASE_LEADS_V74_MIGRATION.sql');
for(const c of ['permit_date','change_date','target_segment','first_call_cta']) assert(mig.includes(c), 'missing leads v7.4 schema '+c);
assert(mig.includes('sw_lead_daily_history'), 'missing lead history migration');
for(const id of ['leadSegment','leadRegion','leadWindow','leadSource','leadHistory']) assert(html.includes(`id="${id}"`), 'missing filter '+id);
for(const table of ['sw_contact_pool','sw_contact_actions','sw_lead_candidates','sw_lead_runs'])assert(sql.includes('create table if not exists public.'+table));
assert(!/drop\s+table\s/i.test(sql),'SQL should not drop tables');
for(const name of ['문','거','직납','외식전','수엑'])assert(html.includes(name),'Missing contact prefix '+name);
assert(html.includes('balancedLeadSelection(filtered,25)'),'Balanced lead selector not used');
// /api/health smoke test
const health=require(path.join(root,'api/health.js'));
let status=200,payload=null;
const res={setHeader(){return this},status(n){status=n;return this},json(o){payload=o;return this}};
Promise.resolve(health({method:'GET'},res)).then(()=>{
 assert.equal(status,200);assert.equal(payload.version,'7.5.3-franchise-brand-first');assert.equal(payload.ok,true);
 const cron=require(path.join(root,'api/daily-leads-refresh.js'));
 let cstatus=200,cpayload=null;
 const cres={status(n){cstatus=n;return this},json(o){cpayload=o;return this}};
 return Promise.resolve(cron({headers:{},method:'GET'},cres)).then(()=>{
  assert([401,503].includes(cstatus),'Unprotected cron!');
  console.log('PASS: HTML JS, 10 API syntax, sidebar 12 tabs, Supabase SQL, no broken Vercel functions pattern, cron locked, health version 7.5.3');
 });
}).catch(e=>{console.error(e.stack);process.exitCode=1});
