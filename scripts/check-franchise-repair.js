'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const handler=require('../api/franchise.js');
const {field,gatherRows,canonicalize,findMetadata,xmlToMinimalObject}=handler._test;
const mocks=[
 {brandNm:'테스트중식',jnghqNm:'테스트외식법인',jngBizCrtrYr:'2025',mainPrdlstNm:'짬뽕',frcstrCnt:45},
 {BRAND_NM:'해물짬뽕',JNGHQ_NM:'해물외식',TPBIZ_MCLSF_NM:'중식'},
 {jngBrndNm:'낙지볶음브랜드',frcsHdqrtrsNm:'외식본부',mainProductNm:'낙지볶음'}
];
for(const r of mocks){const c=canonicalize(r,'15165094',2025);assert(c.brandName&&c.headOfficeName);}
assert.equal(field(mocks[0],['BRAND_NM','brandNm']),'테스트중식');
const obj={response:{header:{resultCode:'00',resultMsg:'NORMAL SERVICE.'},body:{items:{item:mocks},totalCount:3}}};
assert.equal(gatherRows(obj).rows.length,3);
assert.equal(gatherRows({response:{header:{resultCode:'00'},body:{items:{item:mocks[0]}}}}).rows.length,1);
assert.equal(gatherRows({response:{header:{resultCode:'00'},body:{items:[mocks[0]]}}}).rows.length,1);
assert.equal(gatherRows({response:{header:{resultCode:'30',resultMsg:'NO AUTH'},body:{items:[{resultCode:'30',resultMsg:'ERROR'}]}}}).rows.length,0);
assert.equal(findMetadata(obj).total,3);
const xml=`<?xml version="1.0"?><response><header><resultCode>00</resultCode></header><body><items><item><brandNm>테스트</brandNm><jnghqNm>외식본부</jnghqNm></item></items><totalCount>1</totalCount></body></response>`;
assert.equal(gatherRows(xmlToMinimalObject(xml)).rows.length,1);
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
assert(html.includes("useDate=prospectSource!=='franchise'"));
assert(html.includes("if(src==='franchise'&&previous!=='franchise')"));
const originalFetch=global.fetch,old=process.env.DATA_GO_KR_SERVICE_KEY;
process.env.DATA_GO_KR_SERVICE_KEY='mock+key/abc';
async function invoke(query){let status=200,body=null;const res={setHeader(){return this;},status(n){status=n;return this;},json(o){body=o;return this;}};await handler({query},res);return{status,body};}
(async()=>{
 let usedYears=[];
 global.fetch=async url=>{
  const u=new URL(url);assert.equal(u.searchParams.get('serviceKey'),'mock+key/abc');
  usedYears.push(u.searchParams.get('jngBizCrtrYr'));
  return {ok:true,status:200,text:async()=>JSON.stringify(obj)};
 };
 let out=await invoke({from:'2024-01-01',to:'2025-12-31',rows:30});
 assert.equal(out.status,200);assert.equal(out.body.rows.length,3);assert.equal(out.body.meta.outcome,'ok');assert.equal(usedYears[0],'2025');
 usedYears=[];
 global.fetch=async()=>({ok:true,status:200,text:async()=>JSON.stringify({response:{header:{resultCode:'30',resultMsg:'SERVICE_KEY_IS_NOT_REGISTERED_ERROR'}}})});
 out=await invoke({from:'2025',to:'2025'});
 assert.equal(out.status,200);assert.equal(out.body.rows.length,0);assert.equal(out.body.meta.outcome,'upstream_error_or_empty');
 assert(out.body.meta.warnings.some(s=>s.includes('기관 코드 30')));
 // Parser never exports credentials or full source rows in diagnostics.
 assert(!JSON.stringify(out.body.meta).includes('mock+key/abc'));
 console.log('PASS: franchise annual filter, JSON/XML row shapes, aliases, metadata vs rows, error diagnostics, key secrecy');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{global.fetch=originalFetch;if(old===undefined)delete process.env.DATA_GO_KR_SERVICE_KEY;else process.env.DATA_GO_KR_SERVICE_KEY=old});
