'use strict';
/* SALES DESK v7.5.3 — FTC franchise BRAND-FIRST API adapter.
 * Franchise data is annual. Do not interpret the year as an establishment date.
 * Never expose API keys, full upstream URLs, or unfiltered upstream records in diagnostics.
 */
const asText=v=>String(v??'').trim();
const plainKey=s=>asText(s).replace(/[^a-z0-9가-힣]/gi,'').toLowerCase();
const decodeKey=s=>{const k=asText(s);try{return k.includes('%')?decodeURIComponent(k):k}catch{return k}};
const numeric=v=>{const n=Number(asText(v).replace(/,/g,''));return Number.isFinite(n)?n:0};
function field(o,aliases){
 if(!o||typeof o!=='object')return '';
 const byKey=new Map(Object.keys(o).map(k=>[plainKey(k),k]));
 for(const name of aliases){const actual=byKey.get(plainKey(name));if(actual!==undefined){const v=o[actual];if(v!==undefined&&v!==null&&typeof v!=='object'&&asText(v))return asText(v)}}
 return '';
}
const aliases={
 brand:['brandName','brandNm','brand_name','brndNm','brndName','brdNm','jngBrndNm','frcsBrndNm','alsBrandNm','alsBrndNm','jngBizBrndNm','frcsBrandNm','브랜드명','가맹브랜드명','가명브랜드명'],
 hq:['headOfficeName','jnghqNm','jngHqNm','jnghdqrtrsNm','frcsHdqrtrsNm','frcsHqNm','frcshdqNm','alsJnghqNm','jnghdqrtrsConmNm','jnghdqrtrsConmName','corpNm','corpName','bznmNm','가맹본부명','가맹본부상호명','가맹본부상호','법인명','상호명'],
 products:['majrGdsNm','mainProductName','mainPrdlstNm','mnPrdlstNm','mainPrdlst','mainPrdlstName','mainProductNm','mjrPrdlstNm','주요상품명','주요상품'],
 year:['jngBizCrtrYr','jngBizCrtraYr','frcsBizCrtrYr','baseYear','year','기준년도','가맹사업기준년도'],
 industry:['indutyLclasNm','indutyMlsfcNm','tpbizLclsfNm','tpbizMclsfNm','industryNm','industryName','midClsNm','lsClsNm','업종명','업종대분류명','업종중분류명'],
 industryLarge:['indutyLclasNm','tpbizLclsfNm','lsClsNm','industryLargeNm','업종대분류명'],
 industryMid:['indutyMlsfcNm','tpbizMclsfNm','midClsNm','industryMidNm','업종중분류명'],
 brandId:['brandMnno','brandMngNo','brandManageNo','brndMngNo','jngBrndMgtNo','frcsBrndMgtNo','jngBrndMngNo','브랜드관리번호'],
 hqId:['jnghdqrtrsMnno','jnghqMngNo','jnghqMgtNo','frcsHdqrtrsMgtNo','headOfficeManageNo','가맹본부관리번호']
};
function businessSignature(o){
 if(!o||typeof o!=='object'||Array.isArray(o))return false;
 const brand=field(o,aliases.brand),hq=field(o,aliases.hq);
 const keys=Object.keys(o).map(plainKey);
 // Metadata includes resultCode, totalCount, items: do not count it as a brand.
 const hasIndustry=!!field(o,aliases.industry);
 return !!(brand || (hq&&(hasIndustry||field(o,aliases.brandId)||field(o,aliases.hqId)||field(o,aliases.products))));
}
function gatherRows(data){
 const rows=[],samples=[],seen=new Set();
 function walk(v,depth=0){
  if(depth>14||v==null)return;
  if(Array.isArray(v)){for(const item of v)walk(item,depth+1);return}
  if(typeof v!=='object')return;
  if(businessSignature(v)){
   const sig=JSON.stringify(v);if(!seen.has(sig)){seen.add(sig);rows.push(v)}
   return;
  }
  const keys=Object.keys(v);
  if(depth>0&&samples.length<4&&keys.length) samples.push(keys.slice(0,16));
  for(const value of Object.values(v))if(value&&typeof value==='object')walk(value,depth+1);
 }
 walk(data);
 return {rows,sampleKeys:samples[0]||[],shapeHints:samples.slice(1,3)};
}
function findMetadata(data){
 let total=null,code='',message='';
 function walk(v,depth=0){
  if(depth>9||!v||typeof v!=='object'||Array.isArray(v))return;
  for(const [key,value] of Object.entries(v)){
   const k=plainKey(key);
   if(total===null&&/(totalcount|totalcnt|recordcount)/.test(k)&&Number.isFinite(Number(value)))total=Number(value);
   if(!code&&/(resultcode|returncode|errorcode)/.test(k)&&typeof value!=='object')code=asText(value);
   if(!message&&/(resultmsg|returnmsg|errormsg|errormessage)/.test(k)&&typeof value!=='object')message=asText(value);
   if(value&&typeof value==='object')walk(value,depth+1);
  }
 }
 walk(data);
 return {total,resultCode:code,resultMsg:message.slice(0,180)};
}
function decodeXmlValue(s){return asText(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;/g,"'")}
function xmlToMinimalObject(xml){
 // The government XML may contain <item> records; never treat top-level metadata as a record.
 const scan=s=>{const obj={};for(const m of s.matchAll(/<([\w-]+)(?:\s[^>]*)?>([^<>]*)<\/\1>/g))obj[m[1]]=decodeXmlValue(m[2]);return obj};
 const pickTag=(name)=>{const m=xml.match(new RegExp(`<${name}>([^<>]*)<\\/${name}>`,'i'));return m?decodeXmlValue(m[1]):''};
 const items=[...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map(m=>scan(m[1]));
 return {response:{header:{resultCode:pickTag('resultCode'),resultMsg:pickTag('resultMsg')},body:{items:{item:items},totalCount:pickTag('totalCount')}}};
}
async function fetchUpstream(url,timeoutMs){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetch(url,{signal:controller.signal,headers:{Accept:'application/json, application/xml;q=0.5'}});
  const raw=await response.text();let data;
  try{data=JSON.parse(raw)}catch{
   if(/^\s*<\?xml|^\s*<response|^\s*<OpenAPI_ServiceResponse|^\s*<item/i.test(raw))data=xmlToMinimalObject(raw);
   else throw new Error(`HTTP ${response.status} · JSON/XML이 아닌 응답 (${raw.slice(0,90).replace(/\s+/g,' ')})`);
  }
  const meta=findMetadata(data),extracted=gatherRows(data);
  if(!response.ok)throw new Error(`HTTP ${response.status}${meta.resultMsg?' · '+meta.resultMsg:''}`);
  if(meta.resultCode&&!['00','0','000','NORMAL_SERVICE','INFO-000'].includes(meta.resultCode))throw new Error(`기관 코드 ${meta.resultCode} · ${meta.resultMsg||'서비스 요청 확인 필요'}`);
  return {rows:extracted.rows,meta:{...meta,sampleKeys:extracted.sampleKeys,shapeHints:extracted.shapeHints},status:response.status};
 }finally{clearTimeout(timer)}
}
function makeUrl(serviceName,operation,key,page,count,year,legacy=false){
 const url=new URL(`https://apis.data.go.kr/1130000/${serviceName}/${operation}`);
 // URLSearchParams handles decoded keys, avoiding accidental double percent encoding.
 for(const [k,v] of Object.entries({serviceKey:key,pageNo:page,numOfRows:count,resultType:'json'}))url.searchParams.set(k,String(v));
 // Two different FTC services use different year parameter spellings.
 url.searchParams.set(legacy?'jngBizCrtraYr':'jngBizCrtrYr',String(year));
 return url;
}
function canonicalize(o,source,queryYear){
 const brand=field(o,aliases.brand),hq=field(o,aliases.hq),major=field(o,aliases.products);
 const large=field(o,aliases.industryLarge),mid=field(o,aliases.industryMid);
 return {
  _source:source,brandName:brand,headOfficeName:hq,corpNm:field(o,['corpNm','corpName','법인명'])||hq,
  representative:field(o,['jnghdqrtrsRprsvNm','jnghqRprsvNm','frcsHdqrtrsRprsvNm','rprsvNm','representative','대표자명']),
  businessNo:field(o,['brno','bizrNo','bizrno','businessNo','사업자등록번호']),
  brandManageNo:field(o,aliases.brandId),headOfficeManageNo:field(o,aliases.hqId),
  mainProductName:major,
  industryNm:[large,mid].filter(Boolean).join(' / ')||field(o,aliases.industry),midIndustryNm:mid,
  baseYear:field(o,aliases.year)||String(queryYear),
  franchiseStoreCount:numeric(field(o,['frcsCnt','frcstrCnt','frcstorCo','frcsStorCo','frcsStoreCnt','franchiseStoreCount','가맹점수'])),
  directStoreCount:numeric(field(o,['dmsCnt','drctstorCnt','drctStorCo','directStoreCount','직영점수'])),
  avgSales:numeric(field(o,['avgSlsAmt','frcsAvgSlsAmt','averageSales','평균매출액'])),
  annualSales:numeric(field(o,['anlsSlsAmt','yrSlsAmt','annualSales','연간매출액'])),
  address:field(o,['jnghqAddr','frcsHdqrtrsAdres','jnghdqrtrsAdres','address','addr','주소','소재지']),
  phone:field(o,['telno','tel','phone','전화번호']),fax:field(o,['faxNo','fax','팩스번호'])
 };
}
const norm=s=>asText(s).toLowerCase().replace(/\(주\)|㈜|주식회사|유한회사/g,'').replace(/[^0-9a-z가-힣]/g,'');
function dedupe(rows){
 const byKey=new Map();for(const r of rows){
  const k=r.brandManageNo?`id:${r.brandManageNo}`:`name:${norm(r.brandName)}|${norm(r.headOfficeName)}`;
  if(!r.brandName&&!r.headOfficeName)continue;
  if(!byKey.has(k))byKey.set(k,r);
 }return [...byKey.values()]
}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  const rawKey=process.env.DATA_GO_KR_SERVICE_KEY;
  if(!rawKey)return res.status(500).json({error:'DATA_GO_KR_SERVICE_KEY 환경변수가 없습니다.'});
  const key=decodeKey(rawKey),page=Math.max(1,Math.min(10000,Number(req.query?.page||req.query?.pageNo||1)||1));
  const count=Math.max(1,Math.min(100,Number(req.query?.rows||req.query?.numOfRows||30)||30));
  const keyword=asText(req.query?.keyword);const currentYear=new Date().getFullYear();
  const yearOf=s=>{const m=asText(s).match(/^\d{4}/);return m?Number(m[0]):null};
  const start=yearOf(req.query?.from||req.query?.startYear),end=yearOf(req.query?.to||req.query?.endYear);
  let years=[];
  if(start&&end){for(let y=Math.min(currentYear,Math.max(start,end));y>=Math.max(2017,Math.min(start,end));y--)years.push(y)}
  else years=[currentYear-1,currentYear-2,currentYear-3];
  years=years.slice(0,3);
  if(!years.length)return res.status(400).json({error:'2017년 이후 조회 가능한 기준연도를 선택하세요.'});
  // Business prospects require names. The statistics API 15165094 contains only
  // pseudonymous als* identifiers and industry/store-count data, so it MUST NOT
  // be mistaken for an identified company or linked to brandMnno by assumption.
  // 15125467 explicitly publishes brandNm, jnghdqrtrsConmNm and majrGdsNm.
  const services=[
   {id:'15125467',service:'FftcBrandRlsInfo2_Service',op:'getBrandinfo',legacy:true},
   {id:'15165094',service:'FftcBrandFrcsBzmnIntgInfoEatoutTpbizStats2_Service',op:'getBrandFrcsBzmnIntgInfoEatoutTpbiz2',statsOnly:true}
  ];
  const diagnostics=[],warnings=[];let result=[],chosen=null,selectedYear=null,rawRecordCount=0,remoteTotal=null;
  // Each year first tries the AI-ready service and immediately falls back to the brand-list service.
  // This avoids exhausting the browser timeout on three broken years of one service.
  // Keep the total response time below the 25 second browser timeout in normal conditions.
  const deadline=Date.now()+21000;
  outer:for(const year of years){for(const s of services){
   if(Date.now()>deadline-2500){warnings.push('Vercel 응답시간 보호를 위해 남은 연도 조회를 생략했습니다.');break outer}
   try{
    const timeout=Math.min(5500,Math.max(1800,deadline-Date.now()-1200));
    const upstream=await fetchUpstream(makeUrl(s.service,s.op,key,page,count,year,s.legacy),timeout);
    const canonical=s.statsOnly?[]:upstream.rows.map(r=>canonicalize(r,s.id,year)).filter(r=>r.brandName||r.headOfficeName);
    const diagnostic={source:s.id,year,httpStatus:upstream.status,remoteTotal:upstream.meta.total,
      rawBusinessRows:upstream.rows.length,validRows:canonical.length,
      sampleKeys:upstream.meta.sampleKeys.slice(0,14),resultCode:upstream.meta.resultCode,
      resultMsg:upstream.meta.resultMsg};
    diagnostics.push(diagnostic);
    if(canonical.length){result=canonical;chosen=s.id;selectedYear=year;rawRecordCount=upstream.rows.length;remoteTotal=upstream.meta.total;break outer}
    if(s.statsOnly){warnings.push(`${s.id} ${year}년: 통계형 자료에는 실제 브랜드명/가맹본부명이 없어 영업 후보로 사용할 수 없습니다.`);}
    else warnings.push(`${s.id} ${year}년: 브랜드 목록 0건 또는 업체명 필드 미인식 (기관 전체 ${upstream.meta.total??'미표시'}건 / 응답 필드 ${upstream.meta.sampleKeys.join(', ')||'없음'})`);
   }catch(e){const reason=e.name==='AbortError'?'기관 응답시간 초과':asText(e.message);diagnostics.push({source:s.id,year,error:reason.slice(0,200)});warnings.push(`${s.id} ${year}년: ${reason.slice(0,150)}`)}
  }}
  let rows=dedupe(result);
  if(keyword){const q=norm(keyword);rows=rows.filter(r=>norm([r.brandName,r.headOfficeName,r.corpNm,r.mainProductName,r.industryNm].join(' ')).includes(q))}
  return res.status(200).json({source:'FTC Franchise',service:chosen,year:selectedYear,rows,
   meta:{page,requestedRows:count,attemptedYears:years,rawBusinessRows:rawRecordCount,remoteTotal,
    validBusinessRows:rows.length,warnings:warnings.slice(0,8),diagnostics,hasMore:remoteTotal!=null?((page*count)<remoteTotal):rows.length>=count,
    outcome:rows.length?'ok':diagnostics.some(d=>d.error)?'upstream_error_or_empty':'empty_or_unknown_schema',
    leadSource:rows.length?'official_brand_list':'none',
    joinNotice:'15165094 통계자료의 als* 관리번호는 15125467 브랜드관리번호와 동일하다고 간주하지 않습니다.',
    note:'조회 기준연도는 인허가일이 아닙니다. 수집 필드명과 기관 응답 상태만 진단에 포함됩니다.'}});
 }catch(e){return res.status(500).json({error:asText(e.message)||'프랜차이즈 조회 오류'})}
};
// Export pure helpers for local unit tests. Vercel uses the handler above.
module.exports._test={field,gatherRows,canonicalize,findMetadata,xmlToMinimalObject};
