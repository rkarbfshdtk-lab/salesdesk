'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const haccp=require('../api/haccp.js');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const daily=fs.readFileSync(path.join(__dirname,'../api/daily-leads-refresh.js'),'utf8');
assert(html.includes('function matchesLeadKeyword('),'franchise menu search missing');
assert(html.includes('id="franchiseQuickFilters"'),'franchise quick filter buttons missing');
assert(html.includes("if(src==='haccp'&&previous!=='haccp')"),'HACCP default date filter reset missing');
assert(html.includes("if(prospectSource==='haccp')return;"),'HACCP date default may reapply the 7-day filter');
assert(html.includes("'species','SPECIES'"),'HACCP species alias missing');
assert(daily.includes("'species','SPECIES'"),'HACCP species alias missing in scheduled ingestion');
const originalFetch=global.fetch;
const oldKey=process.env.DATA_GO_KR_SERVICE_KEY;
process.env.DATA_GO_KR_SERVICE_KEY='test+key/NOTREAL';
function makeRes(){let status=200,payload;return{setHeader(){},status(x){status=x;return this},json(x){payload=x;return this},result(){return {status,payload}}};}
async function invoke(query={page:1,rows:20}){const res=makeRes();await haccp({method:'GET',query},res);return res.result();}
const fall={appointno:'2026-6-9012',company:'테스트해물제조',businessnm:'식품제조가공업',species:'즉석조리식품',sido:'경기도',sgg:'고양시',issuedate:'2026-11-11'};
(async()=>{
  let seen=[];
  global.fetch=async (url,opts)=>{
    const u=new URL(url);seen.push(u);
    assert.equal(u.searchParams.get('ServiceKey'),'test+key/NOTREAL');
    const fallback=u.pathname.includes('FoodCompanyListService');
    if(!fallback)return new Promise((resolve,reject)=>{opts.signal.addEventListener('abort',()=>reject(Object.assign(new Error('Aborted'),{name:'AbortError'})),{once:true});});
    return {ok:true,status:200,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify({response:{header:{resultCode:'00',resultMsg:'NORMAL SERVICE'},body:{totalCount:32,items:{item:[fall]}}}})};
  };
  let out=await invoke();
  assert.equal(out.status,200);
  assert.equal(out.payload.service,'15065475');
  assert.equal(out.payload.rows.length,1);
  assert.equal(out.payload.rows[0].businessitemNm,'즉석조리식품');
  assert.equal(out.payload.rows[0].companykindNm,'식품제조가공업');
  assert.equal(out.payload.rows[0].worksaddr,'경기도 고양시');
  assert.equal(out.payload.rows[0].issuedate,'2026-11-11');
  assert.equal(out.payload.meta.totalCount,32);
  assert(seen.some(u=>u.searchParams.get('retunType')==='json'),'official fallback retunType misspelling not preserved');
  assert(!JSON.stringify(out.payload).includes('NOTREAL'),'API secret leaked');

  // A single item object and valid XML both need to become a real candidate, not a fake response row.
  global.fetch=async (url)=>{
    const primary=String(url).includes('CertCompanyListService2');
    return {ok:true,status:200,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify({response:{header:{resultCode:'00'},body:{items:{item:primary?fall:{}}}}})};
  };
  out=await invoke();
  assert.equal(out.status,200);assert.equal(out.payload.rows[0].company,'테스트해물제조');
  global.fetch=async(url)=>{
    const primary=String(url).includes('CertCompanyListService2');
    return {ok:true,status:200,headers:{get:()=> 'application/xml'},text:async()=>primary?'<?xml version="1.0"?><response><header><resultCode>00</resultCode></header><body><items><item><company>테스트XML식품</company><species>소스류</species></item></items></body></response>':'<response><header><resultCode>03</resultCode></header></response>'};
  };
  out=await invoke();assert.equal(out.status,200);assert.equal(out.payload.rows[0].company,'테스트XML식품');
  assert.equal(out.payload.meta.format,'xml');
  global.fetch=async()=>({ok:true,status:200,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify({response:{header:{resultCode:'30',resultMsg:'SERVICE_KEY_IS_NOT_REGISTERED_ERROR'},body:{}}})});
  out=await invoke();assert.equal(out.status,504);assert(out.payload.meta.warnings.some(x=>x.includes('기관 30')));
  console.log('PASS v7.6: HACCP fallback concurrency, official company/species fields, XML/single-item response, upstream error, no credential leakage, dates/search UI');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{global.fetch=originalFetch;if(oldKey===undefined)delete process.env.DATA_GO_KR_SERVICE_KEY;else process.env.DATA_GO_KR_SERVICE_KEY=oldKey;});
