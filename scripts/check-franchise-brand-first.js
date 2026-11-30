'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const handler=require('../api/franchise.js');
const {field,gatherRows,canonicalize,findMetadata}=handler._test;
const brand={
  brandMnno:'BRD_2025001',jnghdqrtrsMnno:'JNG_0030',
  jnghdqrtrsConmNm:'테스트한식법인',brandNm:'바다짬뽕',
  brno:'0001112233',indutyLclasNm:'외식',indutyMlsfcNm:'중식',
  majrGdsNm:'해물짬뽕',jngBizCrtraYr:'2025'
};
const stats={alsBrandMngNo:'192408232424576',alsJnghqMngNo:'682318130489576',
  jngBizCrtrYr:'2025',tpbizMclsfNm:'한식',frcsCnt:'63',dmsCnt:'2',avgSlsAmt:'124178'};
assert.equal(gatherRows({response:{body:{items:{item:[brand]}}}}).rows.length,1);
assert.equal(gatherRows({response:{body:{items:{item:[stats]}}}}).rows.length,0);
const row=canonicalize(brand,'15125467',2025);
assert.equal(row.brandName,'바다짬뽕');
assert.equal(row.headOfficeName,'테스트한식법인');
assert.equal(row.mainProductName,'해물짬뽕');
assert.equal(row.industryNm,'외식 / 중식');
assert.equal(row.brandManageNo,'BRD_2025001');
assert.equal(row.headOfficeManageNo,'JNG_0030');
assert.equal(row.businessNo,'0001112233');
assert.equal(canonicalize(stats,'15165094',2025).franchiseStoreCount,63);
assert.equal(canonicalize(stats,'15165094',2025).directStoreCount,2);
assert.equal(field(stats,['brandNm']),'');
assert.equal(findMetadata({response:{body:{totalCount:'6519'}}}).total,6519);
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
assert(html.includes("useDate=prospectSource!=='franchise'"));
const originalFetch=global.fetch,prevKey=process.env.DATA_GO_KR_SERVICE_KEY;
process.env.DATA_GO_KR_SERVICE_KEY='mock+key/abc';
async function invoke(query){let status=200,body=null;const res={setHeader(){return this},status(s){status=s;return this},json(v){body=v;return this}};await handler({query},res);return{status,body}}
(async()=>{
 const seen=[];
 global.fetch=async url=>{
  const u=new URL(url);seen.push(u);
  assert.equal(u.searchParams.get('serviceKey'),'mock+key/abc');
  return {ok:true,status:200,text:async()=>JSON.stringify({response:{header:{resultCode:'00',resultMsg:'NORMAL SERVICE'},body:{items:{item:[brand]},totalCount:6410}}})};
 };
 let r=await invoke({from:'2024-01-01',to:'2025-12-31',rows:5});
 assert.equal(r.status,200);
 assert.equal(r.body.rows.length,1);
 assert.equal(r.body.service,'15125467');
 assert.equal(r.body.rows[0].brandName,'바다짬뽕');
 assert.equal(seen.length,1);
 assert(seen[0].pathname.includes('FftcBrandRlsInfo2_Service'));
 assert.equal(seen[0].searchParams.get('jngBizCrtraYr'),'2025');
 assert.equal(seen[0].searchParams.get('jngBizCrtrYr'),null);
 assert.equal(r.body.meta.outcome,'ok');
 assert(!JSON.stringify(r.body).includes('mock+key/abc'));
 // Brand list is inaccessible: never synthesize identifiable company from the anonymous stats rows.
 global.fetch=async url=>{
  const u=new URL(url);
  if(u.pathname.includes('FftcBrandRlsInfo2_Service'))return {ok:true,status:200,text:async()=>JSON.stringify({response:{header:{resultCode:'30',resultMsg:'SERVICE_KEY_IS_NOT_REGISTERED_ERROR'}}})};
  return {ok:true,status:200,text:async()=>JSON.stringify({response:{header:{resultCode:'00',resultMsg:'NORMAL SERVICE'},body:{items:{item:[stats]},totalCount:6519}}})};
 };
 r=await invoke({from:'2025',to:'2025',rows:5});
 assert.equal(r.status,200);
 assert.equal(r.body.rows.length,0);
 assert.equal(r.body.meta.outcome,'upstream_error_or_empty');
 assert(r.body.meta.warnings.some(x=>x.includes('기관 코드 30')));
 assert(r.body.meta.warnings.some(x=>x.includes('통계형 자료')));
 console.log('PASS v7.5.3: real brand fields, brand list priority, annual parameter, anonymous stats rejection, auth error, secrets not leaked');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{global.fetch=originalFetch;if(prevKey===undefined)delete process.env.DATA_GO_KR_SERVICE_KEY;else process.env.DATA_GO_KR_SERVICE_KEY=prevKey});
