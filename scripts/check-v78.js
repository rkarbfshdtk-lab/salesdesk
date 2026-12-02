'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),h=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const word of ['kQueuedCount','kQueuePreview','kSelectAll','kakaoQueueToggle','kakaoQueueSelected','kakaoOpenQueueReview','kakaoSaveReviewed','kakao-review-item','kakaoQueueBack','kakao-review-confirm'])assert(h.includes(word),'missing kakao queue: '+word);
for(const word of ['--sd-control-height:36px','--sd-small-height:30px','.kakao-basket-bar','.kakao-review-fields','@media(max-width:620px)'])assert(h.includes(word),'missing compact design: '+word);
assert(h.includes('새 검색을 실행하세요.'),'Kakao paging changed unexpectedly');
const js=[...h.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(Boolean);assert(js.length);for(const j of js)new (require('vm').Script)(j,{filename:'index.html'});
assert(!h.includes('onclick="kakaoSaveReviewed()" disabled'),'submit permanently disabled');
console.log('PASS v7.8: ephemeral Kakao queue, batch shortlist, verified-only persistence, compact responsive UI, syntax');
