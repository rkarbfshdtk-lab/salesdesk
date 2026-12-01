// SALES DESK v7.6 - HACCP multi-source, bounded-time public-data fetch.
// Public agency rows only. No secret is returned to the browser.
const SERVICE_PRIMARY = '15033311';
const SERVICE_FALLBACK = '15065475';
const NAME_FIELDS = ['company', 'companyNm', 'COMPANY', 'COMPANY_NM', 'company_name', '업체명'];
function str(v) { return String(v ?? '').trim(); }
function pick(row, keys) { for (const k of keys) if (str(row?.[k])) return str(row[k]); return ''; }
function decodeKey(v) { const s = str(v); try { return s.includes('%') ? decodeURIComponent(s) : s; } catch { return s; } }
function xmlUnescape(s) { return String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&'); }
function xmlField(xml, tag) { const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i')); return m ? xmlUnescape(m[1]).trim() : ''; }
function parseResponse(text, contentType='') {
  let data;
  try { data = JSON.parse(text); return {data,format:'json'}; } catch { /* XML can be the default on the agency side */ }
  if (!/\<\?xml|\<response|\<OpenAPI|\<items|\<item|\<resultCode/i.test(text))
    throw new Error('기관 응답이 JSON/XML 형식이 아닙니다: '+text.slice(0,120));
  const itemBlocks = [...text.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)];
  const items = itemBlocks.map(m => { const r={}; for(const match of m[1].matchAll(/<([a-zA-Z][\w:-]*)(?:\s[^>]*)?>([^<]*)<\/\1>/g)) r[match[1]]=xmlUnescape(match[2]).trim(); return r; });
  data={response:{header:{resultCode:xmlField(text,'resultCode'),resultMsg:xmlField(text,'resultMsg')},body:{totalCount:xmlField(text,'totalCount'),items:{item:items}}}};
  return {data,format:'xml'};
}
function getStatus(data){
  const h=data?.response?.header || data?.header || data?.response || data;
  const code=str(h?.resultCode ?? h?.RESULT_CODE ?? data?.resultCode ?? '');
  const msg=str(h?.resultMsg ?? h?.RESULT_MSG ?? data?.resultMsg ?? '');
  if (code && !['00','0000','0','NORMAL_SERVICE','NORMAL SERVICE'].includes(code.toUpperCase()))
    throw new Error(`원기관 ${code}: ${msg||'응답 오류'}`);
  return {code:code||'미제공',message:msg||'미제공'};
}
function collectRows(data) {
  const candidates=[];
  function walk(v,d=0){
    if(d>9 || v == null) return;
    if(Array.isArray(v)){for(const x of v)walk(x,d+1);return;}
    if(typeof v==='object'){
      if(pick(v,NAME_FIELDS))candidates.push(v);
      for(const value of Object.values(v))walk(value,d+1);
    }
  }
  walk(data);
  const seen=new Set(),out=[];
  for(const row of candidates){
    const k=pick(row,['appointno','APPOINTNO','licenseno','LICENSENO']) || JSON.stringify(row);
    if(seen.has(k))continue;seen.add(k);out.push(row);
  }
  return out;
}
function normalizeRow(row){
  // Preserve original official fields while offering the stable keys used by the SALES DESK screen.
  const company=pick(row,NAME_FIELDS);
  const region=[pick(row,['sido','SIDO']),pick(row,['sgg','SGG'])].filter(Boolean).join(' ');
  return {...row,
    company,
    worksaddr:pick(row,['worksaddr','WORKSADDR','address','ADDRESS','addr','ADDR','worksAddr'])||region,
    businessitemNm:pick(row,['businessitemNm','BUSINESSITEMNM','species','SPECIES','itemNm','ITEM_NM']),
    companykindNm:pick(row,['companykindNm','COMPANYKINDNM','businessnm','BUSINESSNM']),
    issuedate:pick(row,['issuedate','ISSUEDATE','appointDate','APPOINT_DATE','certDate','CERT_DATE']),
    appointno:pick(row,['appointno','APPOINTNO','haccpNo','haccp_no']),
    ceoname:pick(row,['ceoname','CEONAME','representative','REPRESENTATIVE'])
  };
}
async function agencyRequest({service,url,key,params,controller,timeoutMs}){
  const qs=new URLSearchParams({ServiceKey:key,...params});
  let timer;
  try{
    timer=setTimeout(()=>controller.abort(),timeoutMs);
    const response=await fetch(url+'?'+qs.toString(),{signal:controller.signal,headers:{Accept:'application/json, application/xml;q=0.8','User-Agent':'SALES-DESK/1.0'}});
    const text=await response.text();
    const parsed=parseResponse(text,response.headers?.get?.('content-type')||'');
    if(!response.ok)throw new Error(`${service}: HTTP ${response.status}`);
    const status=getStatus(parsed.data);
    const rows=collectRows(parsed.data).map(normalizeRow);
    const body=parsed.data?.response?.body||parsed.data?.body||parsed.data;
    const totalCount=Number(body?.totalCount||parsed.data?.totalCount||0)||0;
    return {service,rows,format:parsed.format,totalCount,agency:status};
  }catch(e){
    if(e?.name==='AbortError')throw new Error(`${service}: 원기관 ${timeoutMs/1000}초 응답시간 초과`);
    throw e;
  }finally{clearTimeout(timer);}
}
module.exports = async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method && req.method!=='GET')return res.status(405).json({error:'GET 요청만 허용합니다.'});
  const rawKey=process.env.DATA_GO_KR_SERVICE_KEY;
  if(!rawKey)return res.status(503).json({error:'DATA_GO_KR_SERVICE_KEY 미설정'});
  const key=decodeKey(rawKey);
  const pageNo=Math.min(10000,Math.max(1,parseInt(req.query?.page||req.query?.pageNo||'1',10)||1));
  const numOfRows=Math.min(100,Math.max(1,parseInt(req.query?.rows||req.query?.numOfRows||'20',10)||20));
  const keyword=str(req.query?.keyword).slice(0,100);
  const controllers=[new AbortController(),new AbortController()];
  const warnings=[];
  const configs=[
    {service:SERVICE_PRIMARY,url:'https://apis.data.go.kr/B553748/CertCompanyListService2/getCertCompanyListService2',key,params:{pageNo:String(pageNo),numOfRows:String(numOfRows),returnType:'json',...(keyword?{company:keyword}:{})},controller:controllers[0],timeoutMs:25000},
    {service:SERVICE_FALLBACK,url:'https://apis.data.go.kr/B553748/FoodCompanyListService/getFoodCompanyList',key,params:{pageNo:String(pageNo),numOfRows:String(numOfRows),retunType:'json'},controller:controllers[1],timeoutMs:25000}
  ];
  // Both services are requested at once so a stalled one cannot block a healthy one for 30+30 seconds.
  const jobs=configs.map(c=>agencyRequest(c).then(result=>{
    if(!result.rows.length)throw new Error(`${result.service}: 정상 응답이나 유효 업체 0건`);
    return result;
  }).catch(e=>{warnings.push(str(e?.message));throw e;}));
  try{
    const winning=await Promise.any(jobs);
    controllers.forEach(c=>c.abort());
    // Client-side keyword matching is also applied when the provider lacks a keyword parameter.
    const k=keyword.replace(/\s+/g,'').toLowerCase();
    const rows=keyword?winning.rows.filter(r=>[r.company,r.worksaddr,r.businessitemNm,r.companykindNm].join(' ').replace(/\s+/g,'').toLowerCase().includes(k)):winning.rows;
    if(keyword && winning.service===SERVICE_FALLBACK)warnings.push('제조가공 대체 API의 키워드는 현재 페이지에서만 필터링했습니다. 전체 검색 결과로 해석하지 마세요.');
    return res.status(200).json({source:'HACCP',service:winning.service,rows,meta:{pageNo,numOfRows,totalCount:winning.totalCount,rawCount:winning.rows.length,count:rows.length,format:winning.format,keyword,agency:winning.agency,warnings,primaryService:SERVICE_PRIMARY,fallbackService:SERVICE_FALLBACK,hasMore:winning.totalCount?winning.totalCount>pageNo*numOfRows:winning.rows.length>=numOfRows}});
  }catch(e){
    controllers.forEach(c=>c.abort());
    return res.status(504).json({source:'HACCP',error:'HACCP 인증업체 조회 실패. 원기관 요청 지연·응답 형식·유효 데이터 여부를 아래 경고에서 확인하세요.',meta:{pageNo,numOfRows,warnings},warnings});
  }
};
