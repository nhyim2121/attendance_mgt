// 사업계획서 PPT 보기와 .pptx 저장. 시안-사업계획서.html의 자료(A·DUTY·MON·DEC·V)와 T()를 같이 쓴다.
// 화면의 슬라이드(1280×720px = 13.33×7.5인치)를 재서 그대로 파워포인트 표·글상자로 옮긴다.
let view=(()=>{try{return localStorage.getItem("plan2027-view")=="out"?"out":"write"}catch{return"write"}})();
const setView=v=>{view=v;exOn=v=="out"?exOut:exIn;try{localStorage.setItem("plan2027-view",v)}catch{}};
const PPT_COL={dk1:"1B2333",lt1:"FFFFFF",dk2:"0C3994",lt2:"EEF1F6",accent1:"0C3994",accent2:"C8211F",accent3:"15803D",accent4:"B45309",accent5:"5F6877",accent6:"E6ECFA",hlink:"0C3994",folHlink:"5F6877"};
const PPT_FONT="맑은 고딕";
document.head.insertAdjacentHTML("beforeend",`<style>
.bar2,.top{max-width:1500px}
.row.ppt{max-width:none;grid-template-columns:auto 290px;justify-content:center}
.sl{width:1280px;height:720px;background:var(--bg);position:relative;overflow:hidden;box-shadow:0 2px 10px #1b233322;font:14pt/1.33 "Malgun Gothic",sans-serif;color:#1b2333}
.sl .t{display:none}
.sl .ti{position:absolute;left:48px;top:30px;width:1184px;height:58px;display:flex;align-items:center;font-size:26pt;font-weight:700;color:var(--n)}
.sl .bdy{position:absolute;left:48px;top:104px;width:1184px;height:566px;display:grid;gap:26px;align-items:start}
.sl .col{display:flex;flex-direction:column;gap:12px;min-width:0}
.sl .h{font-size:16pt;font-weight:700;color:var(--n);margin-top:4px}
.sl table{background:#fff;font-size:var(--fs,14pt);line-height:1.33;table-layout:fixed}
.sl th,.sl td{padding:var(--pd,5px) 8px;vertical-align:middle;border-bottom:1px solid #dde2ea}
.sl tr:last-child td{border-bottom:1px solid #dde2ea}.sl .fx{background:var(--tn)}.sl .sec{background:var(--s);color:var(--n);font-weight:700}
.sl .num{text-align:right;white-space:normal}.sl tr.sum td{font-weight:700;background:var(--s);border-top:0}
.sl .bx{background:var(--bx);border-radius:10px;padding:12px 16px;font-size:var(--fs,14pt)}.sl .bx p{margin:0 0 6px}.sl .bx p:last-child{margin:0}
.sl .bx p.li{padding-left:18px;text-indent:-18px}.sl .bx p.li::before{content:"•";display:inline-block;width:18px;text-indent:0}
.sl .bx.key{background:var(--n);color:#fff;font-weight:700}.sl .bx.key [data-k]{color:#fff}.sl .bx.key [data-k]:hover,.sl .bx.key [data-k]:focus{color:#1b2333}
.sl .ch{height:220px;display:flex;flex-direction:column;justify-content:space-between;font-size:12pt}.sl .ch div{display:grid;grid-template-columns:120px 1fr 40px;gap:8px;align-items:center}.sl .ch i{height:18px;background:var(--n)}
.sl .fo{position:absolute;left:48px;right:48px;top:684px;display:flex;justify-content:space-between;font-size:10pt;color:var(--mu)}
.over{outline:3px solid var(--r)}.tip .warn{color:var(--r);font-weight:700}
@media print{.row.ppt .tip{display:none}.sl{box-shadow:none;break-inside:avoid;zoom:.876!important;margin:21mm 0 0;print-color-adjust:exact;-webkit-print-color-adjust:exact}.row.ppt{break-after:page}.row.ppt:last-of-type{break-after:auto}.over{outline:0}}
</style>`);

/* ── 슬라이드 내용 ── */
function tipH2(t,q){return `<h3>${t}</h3><dl>${q.map((x,j)=>j%2?`<dd>${x}</dd>`:`<dt>${x}</dt>`).join("")}</dl>`}
// 표: w = 칸 너비 비율, rows = [칸…]. 칸은 HTML 글자 또는 {h,c(클래스),s(합칠 칸 수)}
const pTable=(w,head,rows)=>{const S=w.reduce((a,b)=>a+b,0),cell=(c,g)=>{const o=typeof c=="object"?c:{h:c};return `<${g}${o.c?` class="${o.c}"`:""}${o.s?` colspan="${o.s}"`:""}>${o.h}</${g}>`};
return `<table class="tb" data-b><colgroup>${w.map(x=>`<col style="width:${x/S*100}%">`).join("")}</colgroup>${head?`<tr>${head.map(c=>cell(c,"th")).join("")}</tr>`:""}${rows.map(r=>`<tr${r.sum?' class="sum"':""}>${r.map(c=>cell(c,"td")).join("")}</tr>`).join("")}</table>`};
const pB=x=>`<b>${x}</b>`,pN=x=>({h:x,c:"num"}),pH=x=>`<div class="h" data-b>${x}</div>`;
const pBox=(L,c="")=>`<div class="bx ${c}" data-b>${L.join("")}</div>`,pLi=x=>`<p class="li">${x}</p>`,pP=x=>`<p>${x}</p>`;
const pCols=(w,...c)=>`<div class="bdy" style="grid-template-columns:${w.map(x=>`minmax(0,${x}fr)`).join(" ")}">${c.map(x=>`<div class="col">${x}</div>`).join("")}</div>`;
const pSum=L=>Object.assign(L,{sum:1});
function sumSlides(){const P=sumPages(),tip=i=>P[i][1],S=A.map(tot),S5=A.map(x=>add(x.bud.map((_,i)=>amt25(x,i)))),a=add(S.map(x=>x[0])),b=add(S.map(x=>x[1])),nm=id=>A.find(x=>x.id==id).n,wt=wsum(),
 qt=L=>pTable([3,2.2,2.2,2.2,2.2],["과제","1분기","2분기","3분기","4분기"],L.flatMap(x=>[[{h:x.n,c:"sec",s:5}],...x.task.map((t,i)=>[T(`${x.id}.t${i}.0`,t[0]),...t[3].map((v,q)=>{const k=`${x.id}.t${i}.q${q}`;const pk=`${x.id}.t${i}.p${q}`,pr=val(pk,"");return {h:T(k,v)+(pr?exw(isEx(pk,"")," ("+h(pr)+")"):""),c:val(k,v)?"fx":""}})])])),
 mo=(s,e)=>pTable([.75,...A.map(()=>2)],["월",...A.map(x=>x.n)],MON.slice(s,e).map((m,n)=>{const i=s+n;return [pB(i+1+"월"),...m.map((x,j)=>{const k=`m${i}.${j}`;return {h:T(k,x.replace(/\*/g,"")),c:x.includes("*")&&!(k in V)?"fx":""}})]}));
return[
{sec:"종합",cover:1,title:"2027년 관리팀 사업계획서",tip:tipH("표지",["묶는 방법","‘전체 보기’에서 저장하면 종합 뒤에 분야별 장이 모두 붙습니다. 글이 많은 표는 다음 장으로 자동으로 이어집니다."])},
{title:"1. 종합 요약",tip:tip(1),html:pCols([1],pBox([pP(T("s.lead","2027년 관리팀은 제2공장 행정 전환을 상반기에 마치고, 외부감사와 법정 의무를 기한 안에 처리하며, 반복 업무를 자동화합니다."))],"key")+`<div style="display:grid;grid-template-columns:1.75fr 1fr;gap:24px;align-items:start"><div class="col">${pH("분야별 대표 목표")}${pTable([1.35,2.6,1,1.6,1.8],["분야","할 일","2025년","2026년","2027년 목표(안)"],A.map(x=>{const g=x.goal[0],k=x.id+".g0.";return [pB(x.n),T(k+0,g[0]),T(k+"p",G25[x.id]?.[0]||"",G25[x.id]?.[0]?"r":"x"),T(k+2,g[2],g[3]),pB(T(k+4,g[4]))]}))}</div><div class="col">${pH("대표님 결정이 필요한 사항")}${pBox(DEC.map((d,i)=>pLi(T("s.dec"+i,d))))}${pH("예산과 인력")}${pBox([pP(`예산: ${b==null?"금액을 넣기 전입니다.":won(b)+"만원"+exNote()}${miss()?` (항목 ${cntN()}개 중 ${miss()}개 미정)`:""}`),pP(`인력: ${T("s.man","현 인원 2명, 업무마다 백업 담당 지정")}`)])}</div></div>`)},
{title:"2. 분야별 과제와 비중",tip:tip(2),html:pCols([2.5,1],pTable([1.4,2.9,2.9,.8],["분야","맡는 일","중점 과제",pN("비중(%)")],[...A.map(x=>[pB(x.n),x.sc,x.task.map((t,i)=>`<div>${i+1}. ${T(`${x.id}.t${i}.0`,t[0])}</div>`).join(""),pN(T(x.id+".w",x.w))]),pSum([{h:"합계",s:3},pN(wt)])]),
 pH("분야별 비중(%)")+`<div class="ch" data-b>${A.map(x=>{const w=num(x.id+".w",x.w)||0;return `<div data-n="${x.n}" data-v="${w}"><span>${x.n}</span><span><i style="display:block;width:${w/Math.max(1,...A.map(y=>num(y.id+".w",y.w)||0))*100}%"></i></span><span>${w}</span></div>`}).join("")}</div>`+(wt!=100?pBox([pP("비중 합계가 "+wt+"입니다. 100이 되게 맞춰 주세요.")]):""))},
{title:"3. 업무분장(안)",tip:tip(3),html:pCols([1],B.duty()+pBox([pP("두 사람이 서로 다른 핵심 업무를 단독으로 맡고 있습니다. 업무마다 백업을 정하고 분기마다 인수인계서를 갱신합니다.")]))},
{title:"4. 2025년과 2026년 비교",tip:CMPTIP,html:pCols([1],B.allCmp())},
{title:"5. 업무별 실적과 문제점",tip:STTIP,html:pCols([1],B.allSt())},
{title:"6. 분기별 일정 (1/2)",tip:tip(6),html:pCols([1],qt(A.slice(0,3)))},
{title:"6. 분기별 일정 (2/2)",tip:tip(6),html:pCols([1],qt(A.slice(3)))},
{title:"7. 월별 일정 (상반기)",tip:tip(7),html:pCols([1],mo(0,6)+pBox([pP("파란 칸은 2027년 날짜가 확인된 일정이 있는 달입니다. 나머지는 2026년 처리 시기로 잡았습니다.")]))},
{title:"7. 월별 일정 (하반기)",tip:tip(7),html:pCols([1],mo(6,12)+pBox([pP("매월: 계산서 마감(10일), 급여(15일 전후), 가결산 보고(15일), 근태 확정, 운영일지 점검, 보건관리 방문검진")]))},
{title:"8. 종합 예산",tip:tip(8),html:pCols([1.25,1],pH("분야별 예산 (단위: 만원)"+exNote())+pTable([2,1.1,1.1,1.1,1,1.1],["분야",pN("2025년"),pN("2026년"),pN("2027년"),pN("증감"),pN("미정")],[...A.map((x,i)=>[pB(x.n),pN(W(S5[i])),pN(W(S[i][0])),pN(W(S[i][1])),pN(full(x)?DF(...S[i]):"-"),pN(x.bud.filter((_,q)=>noAmt(x,q)).length+" / "+x.bud.length)]),pSum(["합계",pN(W(add(S5))),pN(W(a)),pN(W(b)),pN(A.every(full)?DF(a,b):"-"),pN(miss()+" / "+cntN())])]),
 pH("금액을 정해야 할 항목")+pTable([1,2.6],["분야","항목"],A.map(x=>[pB(x.n),x.bud.map((y,q)=>noAmt(x,q)?h(val(`${x.id}.b${q}.n`,y[0])):"").filter(Boolean).join(", ")||"모두 입력"])))}
].map(s=>({sec:"종합",...s}))}
const CMPTIP=tipH2("2025년과 2026년 비교",["자동으로 모입니다","분야마다 비교 항목의 앞 두 줄이 나옵니다. 중요한 항목을 분야별 표의 앞에 두세요."]),STTIP=tipH2("업무별 실적과 문제점",["자동으로 모입니다","분야별로 쓴 실적, 문제점, 개선 방향이 나옵니다. 여기서 고쳐도 분야별 표에 반영됩니다."]);
const slidesOf=t=>(syncRows(),t=="sum"?sumSlides():t=="all"?[...sumSlides(),...A.flatMap(areaSlides)]:areaSlides(A.find(a=>a.id==t)));
const FOOT="주식회사 에쓰엔 관리팀 · 2027년 사업계획서";
const slideHtml=(s,i)=>s.cover?coverHtml()
 :`<article class="sl d${dsn()}">${dsn()=="A"?'<i data-m style="left:48px;top:24px;width:1184px;height:3px;background:#111"></i><i data-m style="left:48px;top:92px;width:1184px;height:1px;background:#111"></i>':""}${s.lab?`<div class="tx lb2" data-b>${s.lab}</div>`:""}<div class="ti"><span>${s.tih||s.title}</span></div>${s.html}<div class="fo"><span>${FOOT}</span><span>${i+1}</span></div></article>`;

function layoutSlides(L,fill){const box=document.createElement("div");box.style.cssText="position:absolute;left:-20000px;top:0;width:1280px";document.body.append(box);box.innerHTML=L.map(slideHtml).join("");if(fill!==undefined){box.querySelectorAll(".mst").forEach(x=>{const k=x.querySelector("[data-k]");if(!k.textContent&&!k.dataset.ex)x.textContent=""});box.querySelectorAll(".nop").forEach(x=>x.textContent="이 분기 계획 없음")}if(fill)box.querySelectorAll("[data-ex]").forEach(x=>{x.textContent=x.dataset.ex;x.classList.add("exv")});
 const Q=[...box.children].map((el,i)=>({s:L[i],el})),out=[];while(Q.length){const x=Q.shift();x.ok=fitSlide(x.el);if(!x.s.cover&&(!x.ok||parseFloat(x.el.style.getPropertyValue("--fs"))<11)){const c=splitSlide(x.el);if(c){Q.unshift(x,{s:{...x.s,title:c.querySelector(".ti").textContent},el:c});continue}}out.push(x)}
 out.forEach((x,i)=>{const f=x.el.querySelector(".fo span:last-child");if(f)f.textContent=i+1});return{box,out}}
function drawPpt(){const y=scrollY,{box,out}=layoutSlides(slidesOf(cur),exOn),nm=TABS.find(t=>t[0]==cur)[1],z=Math.max(.45,Math.min(1,(document.documentElement.clientWidth-60)/1280)),m=document.getElementById("m");
 drawTabs(nm);m.innerHTML=out.map(x=>`<section class="row ppt"><aside class="tip">${x.ok?"":'<p class="warn">글이 많아 한 장을 넘칩니다. 조금 줄여 주세요.</p>'}</aside></section>`).join("");
 out.forEach((x,i)=>{x.el.style.zoom=z;m.children[i].prepend(x.el);x.el.querySelectorAll("[data-k]").forEach(n=>n.removeAttribute("contenteditable"))});box.remove();document.body.dataset.bad=out.filter(x=>!x.ok).length;scrollTo(0,y)}

/* ── .pptx 만들기 ── */
async function buildPptx(tab,ex=false){
 const{box,out}=withEx(ex,()=>layoutSlides(slidesOf(tab),ex));
 try{const L=out.map(x=>x.s),E=out.map(x=>x.el),over=out.map((x,i)=>x.ok?0:i+1).filter(Boolean);
 const X=new PptxGenJS(),C=X.SchemeColor;X.layout="LAYOUT_WIDE";X.lang="ko-KR";X.theme={headFontFace:PPT_FONT,bodyFontFace:PPT_FONT};X.title="2027년 관리팀 사업계획서";X.author="관리팀";X.company="주식회사 에쓰엔";
 const K="ko-KR",ph=(x,y,w,h2,size,extra)=>({placeholder:{options:{name:"title",type:"title",x,y,w,h:h2,margin:0,fontSize:size,bold:true,color:C.text2,align:"left",valign:"middle",...extra},text:"제목"}});
 // 바탕: 화면에서 data-m으로 표시한 로고·상자·선과 제목 자리를 그대로 잰다
 const bgc={color:toScheme(C,cssHex(DS[dsn()].bg.replace(/#(..)(..)(..)/,(_,a,b,c)=>`rgb(${[a,b,c].map(x=>parseInt(x,16))})`)))},mst=(el,q)=>{const o=el.getBoundingClientRect(),m=n=>{const r=n.getBoundingClientRect();return{x:(r.left-o.left)/96,y:(r.top-o.top)/96,w:r.width/96,h:r.height/96}},t=el.querySelector(q),ts=getComputedStyle(t),tr=m(t);
  return[...[...el.querySelectorAll("[data-m]")].map(n=>{if(n.tagName=="IMG")return{image:{...m(n),data:PLAN_LOGO}};const cs=getComputedStyle(n),f=cssHex(cs.backgroundColor),rd=parseFloat(cs.borderTopLeftRadius)||0,bw=parseFloat(cs.borderTopWidth)||0;return{text:{text:"",options:{shape:rd?X.ShapeType.roundRect:X.ShapeType.rect,...(rd?{rectRadius:rd/96}:{}),...m(n),...(f?{fill:{color:toScheme(C,f)}}:{}),...(bw?{line:{color:cssHex(cs.borderTopColor),width:bw*.75}}:{})}}}}),ph(tr.x,tr.y,tr.w,tr.h,Math.round(parseFloat(ts.fontSize)*.75),{color:toScheme(C,cssHex(ts.color)),align:ts.justifyContent=="center"||ts.textAlign=="center"?"center":"left",valign:ts.alignItems=="flex-end"?"bottom":"middle"})]};
 const eC=E[L.findIndex(s=>s.cover)],eN=E[L.findIndex(s=>!s.cover)];
 if(eC)X.defineSlideMaster({title:"표지",background:bgc,objects:mst(eC,".cvt")});
 if(eN)X.defineSlideMaster({title:"내용",background:bgc,objects:[...mst(eN,".ti"),{text:{text:FOOT,options:{x:.5,y:684/96,w:8,h:.25,margin:0,fontSize:10,color:C.accent5,isTextBox:true,lang:K}}}],slideNumber:{x:11.83,y:684/96,w:1,h:.25,margin:0,fontSize:10,color:C.accent5,align:"right"}});
 const secs=new Set(),clean=n=>{const c=n.cloneNode(true);c.querySelectorAll(".t").forEach(x=>x.remove());return c.textContent.replace(/\s+/g," ").trim()},lines=n=>{const c=n.cloneNode(true);c.querySelectorAll(".t").forEach(x=>x.remove());const L=c.textContent.split("\n").map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean);return L.length?L:[""]};
 L.forEach((s,i)=>{if(!secs.has(s.sec)){secs.add(s.sec);X.addSection({title:s.sec})}
  const el=E[i],o=el.getBoundingClientRect(),R=n=>{const r=n.getBoundingClientRect();return{x:(r.left-o.left)/96,y:(r.top-o.top)/96,w:r.width/96,h:r.height/96}},pt=n=>Math.round(parseFloat(getComputedStyle(n).fontSize)*.75*10)/10;
  const sl=X.addSlide({masterName:s.cover?"표지":"내용",sectionTitle:s.sec});const tt=el.querySelector(s.cover?".cvt":".ti").innerHTML.split("<br>").map(x=>{const d=document.createElement("div");d.innerHTML=x;return d.textContent.trim()});sl.addText(tt.map((t,i)=>({text:t,options:{lang:K,...(i<tt.length-1?{breakLine:true}:{})}})),{placeholder:"title"});
  let no=0;el.querySelectorAll("[data-b]").forEach(b=>{const r=R(b),fs=pt(b);no++;
   if(exportVisual(X,C,sl,b,r,no))return;
   if(b.matches(".h"))sl.addText(clean(b),{...r,margin:0,fontSize:fs,bold:true,color:C.text2,valign:"middle",isTextBox:true,lang:K,objectName:"소제목 "+no});
   else if(b.matches(".bx")){const key=b.matches(".key"),P=[...b.children],cs=getComputedStyle(b),rd=parseFloat(cs.borderTopLeftRadius)||0,bw=parseFloat(cs.borderTopWidth)||0;sl.addText(P.map((p,n)=>({text:clean(p),options:{lang:K,breakLine:n<P.length-1,paraSpaceAfter:n<P.length-1?4:0,...(p.matches(".li")?{bullet:{indent:13}}:{})}})),{shape:rd?X.ShapeType.roundRect:X.ShapeType.rect,...(rd?{rectRadius:rd/96}:{}),...(bw?{line:{color:cssHex(cs.borderTopColor),width:bw*.75}}:{}),...r,margin:[9,12,9,12],fontSize:fs,bold:key,color:toScheme(C,cssHex(cs.color)),fill:{color:toScheme(C,cssHex(cs.backgroundColor)||"FFFFFF")},align:"left",valign:"middle",objectName:"글상자 "+no})}
   else if(b.matches(".ch")){const D=[...b.children];sl.addChart(X.ChartType.bar,[{name:"비중(%)",labels:D.map(d=>d.dataset.n),values:D.map(d=>+d.dataset.v)}],{...r,h:Math.max(r.h,3.2),barDir:"bar",barGapWidthPct:45,chartColors:[PPT_COL.dk2],showValue:true,dataLabelPosition:"outEnd",dataLabelFormatCode:"0",dataLabelFontFace:"+mn-lt",dataLabelFontSize:12,dataLabelColor:C.text1,catAxisOrientation:"maxMin",catAxisLabelFontFace:"+mn-lt",catAxisLabelFontSize:12,catAxisLabelColor:C.text1,valAxisHidden:true,valAxisMinVal:0,valGridLine:{style:"none"},catGridLine:{style:"none"},showLegend:false,altText:"분야별 비중 막대그래프",objectName:"비중 그래프"})}
   else{const tr=[...b.rows],W1=[...tr.find(t=>[...t.cells].every(c=>c.colSpan==1)).cells].map(c=>R(c).w),pd=parseFloat(getComputedStyle(b.rows[0].cells[0]).paddingTop)/96;
    sl.addTable(tr.map(t=>[...t.cells].map(c=>{const cs=getComputedStyle(c),bg=cssHex(cs.backgroundColor)||cssHex(getComputedStyle(t).backgroundColor)||cssHex(getComputedStyle(b).backgroundColor),bd=["Top","Right","Bottom","Left"].map(q=>{const w=parseFloat(cs["border"+q+"Width"]);return w?{type:"solid",pt:Math.max(.75,w*.75),color:cssHex(cs["border"+q+"Color"])||"DDE2EA"}:{type:"none"}});
     return{text:textRuns(C,c,{fontSize:fs,lang:K}),options:{fontSize:fs,bold:false,color:toScheme(C,cssHex(cs.color)),align:{right:"right",center:"center"}[cs.textAlign]||"left",valign:"middle",margin:[Math.min(pd,.05),.083,Math.min(pd,.05),.083],...(c.colSpan>1?{colspan:c.colSpan}:{}),...(bg?{fill:{color:toScheme(C,bg)}}:{}),border:bd}}})),{x:r.x,y:r.y,w:r.w,colW:W1,rowH:tr.map(t=>R(t).h),objectName:"표 "+no})}});
  // 발표자 노트: 작성 도움말 + 아직 확인이 필요한 내용
  const d=document.createElement("div");d.innerHTML=s.tip;const chk=[...new Set([...el.querySelectorAll('[data-s=ex]')].map(x=>x.textContent.trim()).filter(Boolean))];
  sl.addNotes([...d.querySelectorAll("h3,dt,dd")].map(x=>(x.tagName=="DT"?"■ ":"")+x.textContent).join("\n")+(chk.length?"\n\n■ 제안이거나 확인이 필요한 내용\n"+chk.map(x=>"- "+x).join("\n"):""))});
 // pptxgenjs가 못 쓰는 것: 테마 색·한글 글꼴, 한글 단어 안에서 줄 바꾸지 않기
 const z=await JSZip.loadAsync(await X.write({outputType:"arraybuffer"}));
 for(const f of Object.keys(z.files)){if(/^ppt\/theme\/theme\d+\.xml$/.test(f)){let t=await z.file(f).async("string");t=t.replace(/<a:clrScheme[\s\S]*?<\/a:clrScheme>/,`<a:clrScheme name="관리팀">${["dk1","lt1","dk2","lt2","accent1","accent2","accent3","accent4","accent5","accent6","hlink","folHlink"].map(k=>`<a:${k}><a:srgbClr val="${PPT_COL[k]}"/></a:${k}>`).join("")}</a:clrScheme>`).replace(/<a:ea typeface="[^"]*"/g,`<a:ea typeface="${PPT_FONT}"`);z.file(f,t)}
  else if(/^ppt\/(slides|slideLayouts)\/[^/]+\.xml$/.test(f)){let t=await z.file(f).async("string");t=t.replace(/<a:pPr(?![^>]*eaLnBrk)/g,'<a:pPr eaLnBrk="0"').replace(/<a:p>(?!<a:pPr)/g,'<a:p><a:pPr eaLnBrk="0"/>');z.file(f,t)}}
 for(const f of Object.keys(z.files))if(z.files[f].dir)delete z.files[f]; // 빈 폴더 항목은 클라우드에서 열 때 문제가 된다
 return{blob:await z.generateAsync({type:"blob",compression:"DEFLATE",mimeType:"application/vnd.openxmlformats-officedocument.presentationml.presentation"}),over}
 }finally{box.remove()}}
async function savePpt(btn,ex=exOn){const nm=TABS.find(t=>t[0]==cur)[1],old=btn.textContent;btn.disabled=true;btn.textContent="만드는 중…";
 try{await document.fonts.ready;const{blob,over}=await buildPptx(cur,ex);if(over.length&&!confirm(`${over.join(", ")}쪽은 글이 많아 아래로 넘칩니다. 그대로 저장할까요?`))return;
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`2027년 관리팀 사업계획서_${cur=="all"?"전체":nm}_${DS[dsn()].t.replace(/[→·]/g," ")}${ex?"_예시":""}.pptx`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
 catch(e){console.error(e);alert("PPT를 만들지 못했습니다: "+e.message)}finally{btn.disabled=false;btn.textContent=old}}
addEventListener("resize",()=>{clearTimeout(savePpt.t);savePpt.t=setTimeout(()=>{if(view=="out"&&!document.activeElement?.dataset?.k)draw()},200)});
