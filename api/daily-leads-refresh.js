// SALES DESK v7.4 — focused public data daily lead refresh
// No NAVER/KAKAO data is copied into Supabase. No client-side service-role credential.
const crypto=require('crypto');
function clean(v){return String(v??'').trim()}
function pick(r,keys){for(const k of keys){if(r?.[k]!==undefined&&r[k]!==null&&clean(r[k]))return clean(r[k])}return ''}
function normName(v){return clean(v).toLowerCase().replace(/[\s()（）.,·\-]/g,'').replace(/(주식회사|\(주\)|㈜|유한회사|법인)/g,'')}
function phoneKey(v){let n=clean(v).replace(/\D/g,'');if(n.startsWith('82')&&n.length>=11)n='0'+n.slice(2);return n}
function sqlDate(v){
  const x=clean(v).replace(/[^0-9]/g,'');if(x.length<8)return null;
  const date=x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6,8);
  const dt=new Date(date+'T00:00:00Z');return Number.isNaN(dt.getTime())||dt.toISOString().slice(0,10)!==date?null:date;
}
function targetSegment(l){
 const t=[l.company,l.industry,l.products].join(' ').toLowerCase();
 if(/양념|쭈꾸미볶음|주꾸미볶음|낙지볶음|해물탕|짬뽕|밀키트|간편식|oem|odm|제조|가공|haccp/.test(t))return '제조·가공';
 if(/프랜차이즈|가맹|물류협력/.test(t))return '프랜차이즈 물류';
 if(/급식/.test(t))return '급식 납품';
 if(/중식|마라탕|중화요리/.test(t)&&/식자재|유통|납품|도매/.test(t))return '중식 식자재';
 if(/식자재|유통|납품|상사|무역/.test(t))return '식자재 유통';
 if(/수산|해산물|씨푸드|도매/.test(t))return '수산 도매';
 return '기타 검증';
}
function recommend(l){
 const t=[l.company,l.products,l.industry].join(' ');
 if(/양념.*(쭈꾸미|주꾸미)|쭈꾸미볶음|주꾸미볶음/.test(t))return '주꾸미·절단주꾸미 (실사용 확인 필요)';
 if(/낙지볶음/.test(t))return '절단낙지 (실사용 확인 필요)';
 if(/짬뽕|해물탕|마라탕/.test(t))return '새우살·오징어·절단낙지·조개류 (사용 확인 필요)';
 if(/중식|식자재/.test(t))return '생칵·새우살·절단낙지·오징어 (취급 확인 필요)';
 return '새우살·낙지·주꾸미·오징어 중 적합 품목 확인';
}
function firstCTA(l){
 const seg=l.target_segment;
 if(seg==='제조·가공')return '원료 구매 담당자 연결 → 실제 사용 원물·규격 확인 → 샘플 제안';
 if(seg==='수산 도매'||seg==='식자재 유통'||seg==='중식 식자재')return '매입 담당자 연결 → 취급 규격 확인 → 신규 공급 제안 허락';
 if(seg==='급식 납품')return '급식 구매 담당자 확인 → 규격·납기 조건 파악';
 if(seg==='프랜차이즈 물류')return '구매·물류 담당자 연결 → 납품 품목 및 물류 조건 확인';
 return '냉동수산 원료 취급 여부 먼저 확인';
}
function scoreLead(lead){const text=[lead.company,lead.industry,lead.products].join(' ').toLowerCase();let score=38;const checks=[[/수산|해물|해산|seafood/i,30],[/냉동|가공|제조|원료|haccp/i,12],[/도매|유통|식자재|급식/i,15],[/새우|낙지|쭈꾸미|주꾸미|오징어|연체|조개/i,14]];for(const [r,p] of checks)if(r.test(text))score+=p;return Math.min(100,score)}
function relevant(x){const t=[x.company,x.industry,x.products].join(' ');return /수산|해물|해산|냉동|식품제조|식품가공|식자재|유통|도매|새우|낙지|쭈꾸미|주꾸미|오징어|조개|밀키트|간편식/i.test(t)}
function sourceId(source,r){const direct=source==='foodsafety'?pick(r,['LCNS_NO','PRDLST_REPORT_NO']):pick(r,['appointno','APPOINTNO','haccpNo','haccp_no','appointNo']);if(direct)return direct;const company=pick(r,['BSSH_NM','company','COMPANY','companyNm','company_name','COMPANY_NM','업체명']);const addr=pick(r,['ADDR','SITE_ADDR','LOCP_ADDR','worksaddr','WORKSADDR','ADDRESS','address','addr']);return crypto.createHash('sha256').update(`${company}|${addr}`).digest('hex').slice(0,30)}
function normalize(source,r){let x;if(source==='foodsafety'){
  x={company:pick(r,['BSSH_NM','업소명']),region:'',address:pick(r,['ADDR','SITE_ADDR','LOCP_ADDR']),industry:pick(r,['INDUTY_CD_NM','INDUTY_NM']),phone:pick(r,['TELNO','PHONE']),products:Array.isArray(r.productNames)?r.productNames.join(' / '):'',evidence:'식품안전나라 인허가 변경자료. 원료 매입 여부 및 영업상태 별도 확인 필요'};
 }else{
  x={company:pick(r,['company','COMPANY','companyNm','COMPANY_NM','company_name','업체명']),region:'',address:pick(r,['worksaddr','WORKSADDR','address','ADDRESS','addr','ADDR']),industry:[pick(r,['companykindNm','COMPANYKINDNM','bizTypeNm','BIZTYPE_NM']),pick(r,['businessitemNm','BUSINESSITEMNM','typeNm','TYPE_NM','species','SPECIES'])].filter(Boolean).join(' / '),phone:pick(r,['tel','TEL','telNo','TEL_NO','phone','PHONE']),products:pick(r,['businessitemNm','BUSINESSITEMNM','typeNm','TYPE_NM','itemNm','ITEM_NM','species','SPECIES']),evidence:'공공 HACCP 인증업체 조회. 최근 인증·신규 설립 여부 별도 확인 필요'};
 }
 x.source=source;x.source_key=sourceId(source,r);
 // PRMS_DT is a permit/registration date; CHNG_DT is a change date, not a new permit.
 // HACCP designation dates are not treated as food-manufacturing permit dates.
 x.permit_date=source==='foodsafety'?sqlDate(pick(r,['PRMS_DT'])):null;
 x.change_date=source==='foodsafety'?sqlDate(pick(r,['CHNG_DT'])):null;
 x.target_segment=targetSegment(x);
 x.recommended_products=recommend(x);
 x.first_call_cta=firstCTA(x);
 x.score=scoreLead(x);
 const focus=/양념쭈꾸미|양념주꾸미|낙지볶음|해물탕|짬뽕|밀키트|중식|마라탕|프랜차이즈|급식/.test([x.company,x.industry,x.products].join(' '));
 if(focus)x.score=Math.min(100,x.score+8);
 return x;
}
function fakeResponse(){let code=200,body=null;return {status(n){code=n;return this},setHeader(){return this},json(o){body=o;return this},result(){return {code,body}}}}
async function callInternal(name,query){const handler=require('./'+name+'.js');const res=fakeResponse();await handler({query,method:'GET'},res);const r=res.result();if(r.code<200||r.code>=300)throw new Error(`${name} HTTP ${r.code}: ${clean(r.body?.error)}`);return r.body}
function httpFail(res,n,error){return res.status(n).json({ok:false,error})}
async function supa(table,opts={}){
 const url=process.env.SUPABASE_URL,secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!secret)throw Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 미설정');
 const suffix=opts.query?'?'+opts.query:'';
 const headers={apikey:secret,'Content-Type':'application/json',Prefer:opts.prefer||'return=minimal',...(opts.range?{Range:opts.range}:{})};
 if(secret.startsWith('eyJ'))headers.Authorization='Bearer '+secret; // legacy service_role JWT only
 const r=await fetch(url.replace(/\/$/,'')+'/rest/v1/'+table+suffix,{method:opts.method||'GET',headers,body:opts.body?JSON.stringify(opts.body):undefined});
 const raw=await r.text();if(!r.ok)throw Error(`Supabase ${table} HTTP ${r.status}: ${raw.slice(0,250)}`);return raw?JSON.parse(raw):null;
}
async function allRows(table,fields,owner,maxPages=15){const out=[];for(let i=0;i<maxPages;i++){const q=`select=${encodeURIComponent(fields)}&owner_id=eq.${owner}&limit=1000&offset=${i*1000}`;const rows=await supa(table,{query:q});out.push(...(rows||[]));if((rows||[]).length<1000)break}return out}
async function main(req,res){
 const s=process.env.CRON_SECRET;
 if(!s)return httpFail(res,503,'CRON_SECRET 미설정: 안전을 위해 자동 실행 비활성화');
 if(req.headers?.authorization!==`Bearer ${s}`)return httpFail(res,401,'Unauthorized');
 const owner=clean(process.env.SALES_DESK_OWNER_ID);
 if(!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(owner))return httpFail(res,503,'SALES_DESK_OWNER_ID 설정 필요');
 let warnings=[],sourceNames=[],rows=[];
 const collected=await Promise.allSettled([
   callInternal('foodsafety',{mode:'recent',rows:'200',page:'1'}),
   callInternal('haccp',{page:'1',rows:'20'})
 ]);
 const sources=['foodsafety','haccp'];
 for(let i=0;i<collected.length;i++){const x=collected[i],source=sources[i];if(x.status==='rejected'){warnings.push(source+': '+clean(x.reason?.message));continue}
   sourceNames.push(source);const batch=Array.isArray(x.value?.rows)?x.value.rows:[];if(x.value?.meta?.warnings?.length)warnings.push(...x.value.meta.warnings.map(w=>source+': '+w));rows.push(...batch.map(r=>normalize(source,r)).filter(x=>x.company&&x.source_key&&relevant(x)));}
 if(!sourceNames.length){
   // Keep an audit record of total upstream failure when Supabase remains reachable.
   try{await supa('sw_lead_runs',{method:'POST',body:{owner_id:owner,sources:[],received_count:0,saved_count:0,skipped_count:0,warnings}})}
   catch(e){console.error('Failed to record upstream failure:',e?.message||e)}
   return httpFail(res,504,'모든 원기관 API 호출 실패: '+warnings.join('; ').slice(0,300));
 }
 const received=rows.length;
 const seen=new Set();rows=rows.filter(r=>{const k=r.source+'|'+r.source_key;if(seen.has(k))return false;seen.add(k);return true});
 let skipped=0,saved=0;
 try{
  const [crm,legacy,contacts,existing]=await Promise.all([
   allRows('sw_crm_customers','company,phone,mobile,legacy_phone,excluded,sales_status,exclusion_type',owner),
   allRows('sw_legacy_accounts','company_name',owner),
   allRows('sw_contact_pool','phone_norm',owner),
   allRows('sw_lead_candidates','source,source_key,review_status,company,first_seen_at',owner),
  ]);
  const excludeName=new Set([...crm.filter(c=>c.excluded||c.exclusion_type||c.sales_status==='영업제외').map(c=>normName(c.company)),...legacy.map(c=>normName(c.company_name))]);
  const crmNames=new Set(crm.map(c=>normName(c.company))),names=new Set([...excludeName,...crmNames]);
  const phones=new Set([...crm.flatMap(c=>[c.phone,c.mobile,c.legacy_phone]),...contacts.map(c=>c.phone_norm)].map(phoneKey).filter(Boolean));
  const old=new Map(existing.map(x=>[x.source+'|'+x.source_key,x]));
  const now=new Date().toISOString();const toSave=[];
  for(const row of rows){
   const k=row.source+'|'+row.source_key,already=old.get(k);
   // Preserve manually excluded/processed candidates and avoid re-adding any known contacts.
   if(already && already.review_status!=='신규'){skipped++;continue}
   const n=normName(row.company),p=phoneKey(row.phone);
   if(n&&(names.has(n)||(p&&phones.has(p)))){skipped++;continue}
   toSave.push({...row,owner_id:owner,review_status:'신규',first_seen_at:already?.first_seen_at||now,last_seen_at:now});
  }
  for(let i=0;i<toSave.length;i+=100){const batch=toSave.slice(i,i+100);
   await supa('sw_lead_candidates',{method:'POST',query:'on_conflict=owner_id,source,source_key',prefer:'resolution=merge-duplicates,return=minimal',body:batch});saved+=batch.length}
  await supa('sw_lead_runs',{method:'POST',body:{owner_id:owner,sources:sourceNames,received_count:received,saved_count:saved,skipped_count:skipped,warnings}});
  return res.status(200).json({ok:true,sources:sourceNames,received,saved,skipped,warnings,at:now});
 }catch(e){return httpFail(res,500,'후보 DB 저장 실패: '+e.message)}
}
module.exports=main;
