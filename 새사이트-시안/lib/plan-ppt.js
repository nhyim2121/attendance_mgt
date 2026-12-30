// 사업계획서 PPT 보기와 .pptx 저장. 시안-사업계획서.html의 자료(A·DUTY·MON·DEC·V)와 T()를 같이 쓴다.
// 화면의 슬라이드(1280×720px = 13.33×7.5인치)를 재서 그대로 파워포인트 표·글상자로 옮긴다.
let view=(()=>{try{return localStorage.getItem("plan2027-view")||"ppt"}catch{return"ppt"}})();
const setView=v=>{view=v;try{localStorage.setItem("plan2027-view",v)}catch{}};
const PPT_COL={dk1:"1B2333",lt1:"FFFFFF",dk2:"0C3994",lt2:"F3F6FB",accent1:"0C3994",accent2:"C8211F",accent3:"15803D",accent4:"B45309",accent5:"5F6877",accent6:"E6ECFA",hlink:"0C3994",folHlink:"5F6877"};
const PPT_FONT="맑은 고딕";
document.head.insertAdjacentHTML("beforeend",`<style>
.bar2,.top{max-width:1500px}
.row.ppt{max-width:none;grid-template-columns:auto 290px;justify-content:center}
.sl{width:1280px;height:720px;background:#fff;position:relative;overflow:hidden;box-shadow:0 2px 10px #1b233322;font:14pt/1.33 "Malgun Gothic",sans-serif;color:#1b2333}
.sl .t{display:none}
.sl .ti{position:absolute;left:48px;top:30px;width:1184px;height:58px;display:flex;align-items:center;font-size:26pt;font-weight:700;color:var(--n)}
.sl .bdy{position:absolute;left:48px;top:104px;width:1184px;height:566px;display:grid;gap:26px;align-items:start}
.sl .col{display:flex;flex-direction:column;gap:12px;min-width:0}
.sl .h{font-size:16pt;font-weight:700;color:var(--n);margin-top:4px}
.sl table{font-size:var(--fs,14pt);line-height:1.33;table-layout:fixed}
.sl th,.sl td{padding:var(--pd,5px) 8px;vertical-align:middle;border-bottom:1px solid #dde2ea}
.sl tr:last-child td{border-bottom:1px solid #dde2ea}.sl .fx{background:#e6ecfa}.sl .sec{background:var(--s);color:var(--n);font-weight:700}
.sl .num{text-align:right;white-space:normal}.sl tr.sum td{font-weight:700;background:var(--s);border-top:0}
.sl .bx{background:var(--s);border-radius:10px;padding:12px 16px;font-size:var(--fs,14pt)}.sl .bx p{margin:0 0 6px}.sl .bx p:last-child{margin:0}
.sl .bx p.li{padding-left:18px;text-indent:-18px}.sl .bx p.li::before{content:"•";display:inline-block;width:18px;text-indent:0}
.sl .bx.key{background:var(--n);color:#fff;font-weight:700}.sl .bx.key [data-k]{color:#fff}.sl .bx.key [data-k]:hover,.sl .bx.key [data-k]:focus{color:#1b2333}
.sl .ch{height:220px;display:flex;flex-direction:column;justify-content:space-between;font-size:12pt}.sl .ch div{display:grid;grid-template-columns:120px 1fr 40px;gap:8px;align-items:center}.sl .ch i{height:18px;background:var(--n)}
.sl .fo{position:absolute;left:48px;right:48px;top:684px;display:flex;justify-content:space-between;font-size:10pt;color:var(--mu)}
.sl.cv .cvp{position:absolute;left:845px;top:0;width:435px;height:720px;background:var(--n)}
.sl.cv .cvl{position:absolute;left:905px;top:170px;width:330px;color:#fff;font-size:20pt;font-weight:700;line-height:63px}
.sl.cv img{position:absolute;left:64px;top:64px;width:237px;height:44px}
.sl.cv .cvt{position:absolute;left:64px;top:210px;width:740px;height:150px;font-size:44pt;font-weight:700;line-height:1.25;color:var(--n)}
.sl.cv .cvs{position:absolute;left:64px;top:376px;width:740px;font-size:18pt}
.sl.cv table{position:absolute;left:64px;top:500px;width:720px;--fs:14pt;--pd:9px}
.over{outline:3px solid var(--r)}.tip .warn{color:var(--r);font-weight:700}
@media print{.row.ppt .tip{display:none}.sl{box-shadow:none;break-inside:avoid;zoom:.876!important;margin:21mm 0 0;print-color-adjust:exact;-webkit-print-color-adjust:exact}.row.ppt{break-after:page}.row.ppt:last-of-type{break-after:auto}.over{outline:0}}
</style>`);

/* ── 슬라이드 내용 ── */
// 표: w = 칸 너비 비율, rows = [칸…]. 칸은 HTML 글자 또는 {h,c(클래스),s(합칠 칸 수)}
const pTable=(w,head,rows)=>{const S=w.reduce((a,b)=>a+b,0),cell=(c,g)=>{const o=typeof c=="object"?c:{h:c};return `<${g}${o.c?` class="${o.c}"`:""}${o.s?` colspan="${o.s}"`:""}>${o.h}</${g}>`};
return `<table class="tb" data-b><colgroup>${w.map(x=>`<col style="width:${x/S*100}%">`).join("")}</colgroup>${head?`<tr>${head.map(c=>cell(c,"th")).join("")}</tr>`:""}${rows.map(r=>`<tr${r.sum?' class="sum"':""}>${r.map(c=>cell(c,"td")).join("")}</tr>`).join("")}</table>`};
const pB=x=>`<b>${x}</b>`,pN=x=>({h:x,c:"num"}),pH=x=>`<div class="h" data-b>${x}</div>`;
const pBox=(L,c="")=>`<div class="bx ${c}" data-b>${L.join("")}</div>`,pLi=x=>`<p class="li">${x}</p>`,pP=x=>`<p>${x}</p>`;
const pCols=(w,...c)=>`<div class="bdy" style="grid-template-columns:${w.map(x=>`minmax(0,${x}fr)`).join(" ")}">${c.map(x=>`<div class="col">${x}</div>`).join("")}</div>`;
const pSum=L=>Object.assign(L,{sum:1});
function sumSlides(){const P=sumPages(),tip=i=>P[i][1],S=A.map(tot),a=add(S.map(x=>x[0])),b=add(S.map(x=>x[1])),nm=id=>A.find(x=>x.id==id).n,wt=wsum(),
 qt=L=>pTable([3,2.2,2.2,2.2,2.2],["과제","1분기","2분기","3분기","4분기"],L.flatMap(x=>[[{h:x.n,c:"sec",s:5}],...x.task.map((t,i)=>[T(`${x.id}.t${i}.0`,t[0]),...t[3].map((v,q)=>{const k=`${x.id}.t${i}.q${q}`;return {h:T(k,v),c:val(k,v)?"fx":""}})])])),
 mo=(s,e)=>pTable([.75,...A.map(()=>2)],["월",...A.map(x=>x.n)],MON.slice(s,e).map((m,n)=>{const i=s+n;return [pB(i+1+"월"),...m.map((x,j)=>{const k=`m${i}.${j}`;return {h:T(k,x.replace(/\*/g,"")),c:x.includes("*")&&!(k in V)?"fx":""}})]}));
return[
{sec:"종합",cover:1,title:"2027년 관리팀 사업계획서",tip:tipH("표지",["묶는 방법","‘전체 보기’에서 저장하면 종합 9장 뒤에 분야별 3장씩, 모두 27장이 됩니다."])},
{title:"1. 종합 요약",tip:tip(1),html:pCols([1],pBox([pP(T("s.lead","2027년 관리팀은 제2공장 행정 전환을 상반기에 마치고, 외부감사와 법정 의무를 기한 안에 처리하며, 반복 업무를 자동화합니다."))],"key")+`<div style="display:grid;grid-template-columns:1.75fr 1fr;gap:24px;align-items:start"><div class="col">${pH("분야별 대표 목표")}${pTable([1.35,2.9,1.7,1.9],["분야","할 일","2026년","2027년 목표(안)"],A.map(x=>{const g=x.goal[0],k=x.id+".g0.";return [pB(x.n),T(k+0,g[0]),T(k+2,g[2],g[3]),pB(T(k+4,g[4]))]}))}</div><div class="col">${pH("대표님 결정이 필요한 사항")}${pBox(DEC.map((d,i)=>pLi(T("s.dec"+i,d))))}${pH("예산과 인력")}${pBox([pP(`예산: ${b==null?"금액을 넣기 전입니다.":won(b)+"만원"}${miss()?` (항목 ${cnt}개 중 ${miss()}개 미정)`:""}`),pP(`인력: ${T("s.man","현 인원 2명, 업무마다 백업 담당 지정")}`)])}</div></div>`)},
{title:"2. 분야별 과제와 비중",tip:tip(2),html:pCols([2.5,1],pTable([1.4,2.9,2.9,.8],["분야","맡는 일","중점 과제",pN("비중(%)")],[...A.map(x=>[pB(x.n),x.sc,x.task.map((t,i)=>`<div>${i+1}. ${T(`${x.id}.t${i}.0`,t[0])}</div>`).join(""),pN(T(x.id+".w",x.w))]),pSum([{h:"합계",s:3},pN(wt)])]),
 pH("분야별 비중(%)")+`<div class="ch" data-b>${A.map(x=>{const w=num(x.id+".w",x.w)||0;return `<div data-n="${x.n}" data-v="${w}"><span>${x.n}</span><span><i style="display:block;width:${w/Math.max(1,...A.map(y=>num(y.id+".w",y.w)||0))*100}%"></i></span><span>${w}</span></div>`}).join("")}</div>`+(wt!=100?pBox([pP("비중 합계가 "+wt+"입니다. 100이 되게 맞춰 주세요.")]):""))},
{title:"3. 업무분장(안)",tip:tip(3),html:pCols([1],pTable([1.5,3.3,1,1,3],["분야","업무","주담당","백업","백업 범위"],DUTY.map((d,i)=>[pB(nm(d[0])),...[1,2,3,4].map(j=>T(`u${i}.${j}`,d[j]))]))+pBox([pP("두 사람이 서로 다른 핵심 업무를 단독으로 맡고 있습니다. 업무마다 백업을 정하고 분기마다 인수인계서를 갱신합니다.")]))},
{title:"4. 분기별 일정 (1/2)",tip:tip(4),html:pCols([1],qt(A.slice(0,3)))},
{title:"4. 분기별 일정 (2/2)",tip:tip(4),html:pCols([1],qt(A.slice(3)))},
{title:"5. 월별 일정 (상반기)",tip:tip(5),html:pCols([1],mo(0,6)+pBox([pP("파란 칸은 2027년 날짜가 확인된 일정이 있는 달입니다. 나머지는 2026년 처리 시기로 잡았습니다.")]))},
{title:"5. 월별 일정 (하반기)",tip:tip(5),html:pCols([1],mo(6,12)+pBox([pP("매월: 계산서 마감(10일), 급여(15일 전후), 가결산 보고(15일), 근태 확정, 운영일지 점검, 보건관리 방문검진")]))},
{title:"6. 종합 예산",tip:tip(6),html:pCols([1.25,1],pH("분야별 예산 (단위: 만원)")+pTable([2,1.3,1.3,1,1],["분야",pN("2026년"),pN("2027년"),pN("증감"),pN("미정")],[...A.map((x,i)=>[pB(x.n),pN(W(S[i][0])),pN(W(S[i][1])),pN(full(x)?DF(...S[i]):"-"),pN(x.bud.filter((_,q)=>amt(x,q,1)==null).length+" / "+x.bud.length)]),pSum(["합계",pN(W(a)),pN(W(b)),pN(A.every(full)?DF(a,b):"-"),pN(miss()+" / "+cnt)])]),
 pH("금액을 정해야 할 항목")+pTable([1,2.6],["분야","항목"],A.map(x=>[pB(x.n),x.bud.map((y,q)=>amt(x,q,1)==null?h(val(`${x.id}.b${q}.n`,y[0])):"").filter(Boolean).join(", ")||"모두 입력"])))}
].map(s=>({sec:"종합",...s}))}
function areaSlides(a){const I=a.id+".",S=tot(a),P=areaPages(a);return[
{title:`${a.n}: 2026년 돌아보기와 2027년 목표`,tip:P[0][1],html:pCols([1,1.55],pH("맡는 일과 담당")+pBox([pP(a.sc),pP("담당: "+T(I+"who",a.who))])+pH("2026년 돌아보기")+pBox(a.did.map((d,i)=>pLi(T(I+"d"+i,d[0],d[1])))),pH("2027년 목표")+pTable([2.4,1.6,1.5,1.6],["목표","지표","2026년","2027년"],a.goal.map((g,i)=>{const k=`${I}g${i}.`;return [pB(T(k+0,g[0])),T(k+1,g[1]),T(k+2,g[2],g[3]),pB(T(k+4,g[4]))]})))},
{title:`${a.n}: 중점 과제와 리스크`,tip:P[0][1],html:pCols([1],pH("중점 과제와 분기별 일정")+pTable([1.9,3.6,1,1.4,1.4,1.4,1.4],["과제","할 일","기간","1분기","2분기","3분기","4분기"],a.task.map((t,i)=>[pB(T(`${I}t${i}.0`,t[0])),T(`${I}t${i}.1`,t[1]),T(`${I}t${i}.2`,t[2]),...t[3].map((v,q)=>{const k=`${I}t${i}.q${q}`;return {h:T(k,v),c:val(k,v)?"fx":""}})]))+pH("리스크")+pTable([1,1,1],["생길 수 있는 일","미리 할 일","생기면 할 일"],a.risk.map((r,i)=>r.map((x,j)=>T(`${I}r${i}.${j}`,x)))))},
{title:`${a.n}: KPI와 예산`,tip:P[1][1],html:pCols([1,1.15],pH("KPI (비중: %)")+pTable([1.5,2.2,1.5,.8],["지표","계산식","2027년 목표",pN("비중")],a.goal.map((g,i)=>{const k=`${I}g${i}.`;return [T(k+1,g[1]),T(k+5,g[5]),pB(T(k+4,g[4])),pN(T(k+6,g[6]))]})),pH("예산 (단위: 만원)")+pTable([2.3,1,1,.9,2],["항목",pN("2026년"),pN("2027년"),pN("증감"),"시기·상태"],[...a.bud.map((x,i)=>{const k=`${I}b${i}.`;return [T(k+"n",x[0]),pN(T(k+0,x[2]?won(x[2]):"",x[2]?"r":"x")),pN(T(k+1,"")),pN(DF(amt(a,i,0),amt(a,i,1))),T(k+"y",x[1])]}),pSum(["합계",pN(W(S[0])),pN(W(S[1])),pN(full(a)?DF(...S):"-"),"넣은 금액만 합산"])]))}
].map(s=>({sec:a.n,...s}))}
const slidesOf=t=>t=="sum"?sumSlides():t=="all"?[...sumSlides(),...A.flatMap(areaSlides)]:areaSlides(A.find(a=>a.id==t));
const FOOT="주식회사 에쓰엔 관리팀 · 2027년 사업계획서";
const slideHtml=(s,i)=>s.cover?`<article class="sl cv"><img src="${PLAN_LOGO}" alt="회사 로고"><div class="cvp"></div><div class="cvl">${A.map(x=>`<div>${x.n}</div>`).join("")}</div><div class="cvt">2027년 관리팀<br>사업계획서</div><div class="cvs">${T("c.slogan","제2공장 전환, 외부감사 대응, 반복 업무 자동화")}</div>${pTable([1,4],null,[["작성 부서","주식회사 에쓰엔 관리팀"],["작성일",T("c.day","2027년 1월 ○일")],["결재",T("c.sign","담당 ○○○ / 차장 ○○○ / 대표이사 ○○○")]].map(r=>[{h:r[0],c:"sec"},r[1]]))}</article>`
 :`<article class="sl"><div class="ti">${s.title}</div>${s.html}<div class="fo"><span>${FOOT}</span><span>${i+1}</span></div></article>`;

/* ── 한 장에 맞추기: 글자 14pt부터 줄이고(최소 10pt), 남으면 줄 간격을 넓힌다 ── */
function fitSlide(el){const b=el.querySelector(".bdy");if(!b)return true;const H=b.clientHeight-10,
 ok=()=>[...b.children].every(c=>c.scrollHeight<=H)&&[...b.querySelectorAll("td,th,.bx")].every(c=>c.scrollWidth<=c.clientWidth+1),set=(f,p)=>{el.style.setProperty("--fs",f+"pt");el.style.setProperty("--pd",p+"px")};
 let f=14;for(;f>=10;f-=.5){set(f,5);if(ok())break}if(f<10){set(10,3);const r=ok();el.classList.toggle("over",!r);return r}
 let p=5;while(p<16){set(f,p+1);if(!ok()){set(f,p);break}p++}return true}
function drawPpt(){const y=scrollY,L=slidesOf(cur),nm=TABS.find(t=>t[0]==cur)[1],z=Math.max(.45,Math.min(1,(document.documentElement.clientWidth-(innerWidth>1150?350:40))/1280));
 drawTabs(nm);
 document.getElementById("m").innerHTML=L.map((s,i)=>`<section class="row ppt">${slideHtml(s,i)}<aside class="tip">${s.tip}</aside></section>`).join("");
 let bad=0;document.querySelectorAll("#m .sl").forEach(el=>{if(!fitSlide(el)){bad++;el.nextElementSibling.insertAdjacentHTML("afterbegin",'<p class="warn">글이 많아 한 장을 넘칩니다. 조금 줄여 주세요.</p>')}});
 document.querySelectorAll("#m .sl").forEach(el=>el.style.zoom=z);document.body.dataset.bad=bad;scrollTo(0,y)}

/* ── .pptx 만들기 ── */
async function buildPptx(tab){
 const box=document.createElement("div");box.style.cssText="position:absolute;left:-20000px;top:0;width:1280px";document.body.append(box);
 try{const L=slidesOf(tab);box.innerHTML=L.map(slideHtml).join("");const E=[...box.children];const over=E.map((e,i)=>fitSlide(e)?0:i+1).filter(Boolean);
 const X=new PptxGenJS(),C=X.SchemeColor;X.layout="LAYOUT_WIDE";X.lang="ko-KR";X.theme={headFontFace:PPT_FONT,bodyFontFace:PPT_FONT};X.title="2027년 관리팀 사업계획서";X.author="관리팀";X.company="주식회사 에쓰엔";
 const K="ko-KR",ph=(x,y,w,h2,size,extra)=>({placeholder:{options:{name:"title",type:"title",x,y,w,h:h2,margin:0,fontSize:size,bold:true,color:C.text2,align:"left",valign:"middle",...extra},text:"제목"}});
 X.defineSlideMaster({title:"표지",background:{color:C.background1},objects:[{rect:{x:845/96,y:0,w:435/96,h:7.5,fill:{color:C.text2}}},{image:{x:64/96,y:64/96,w:237/96,h:44/96,data:PLAN_LOGO}},ph(64/96,210/96,740/96,150/96,44)]});
 X.defineSlideMaster({title:"내용",background:{color:C.background1},objects:[ph(.5,30/96,1184/96,58/96,26),{text:{text:FOOT,options:{x:.5,y:684/96,w:8,h:.25,margin:0,fontSize:10,color:C.accent5,isTextBox:true,lang:K}}}],slideNumber:{x:11.83,y:684/96,w:1,h:.25,margin:0,fontSize:10,color:C.accent5,align:"right"}});
 const secs=new Set(),clean=n=>{const c=n.cloneNode(true);c.querySelectorAll(".t").forEach(x=>x.remove());return c.textContent.replace(/\s+/g," ").trim()};
 L.forEach((s,i)=>{if(!secs.has(s.sec)){secs.add(s.sec);X.addSection({title:s.sec})}
  const el=E[i],o=el.getBoundingClientRect(),R=n=>{const r=n.getBoundingClientRect();return{x:(r.left-o.left)/96,y:(r.top-o.top)/96,w:r.width/96,h:r.height/96}},pt=n=>Math.round(parseFloat(getComputedStyle(n).fontSize)*.75*10)/10;
  const sl=X.addSlide({masterName:s.cover?"표지":"내용",sectionTitle:s.sec});sl.addText(s.cover?[{text:"2027년 관리팀",options:{breakLine:true,lang:K}},{text:"사업계획서",options:{lang:K}}]:[{text:s.title,options:{lang:K}}],{placeholder:"title"});
  if(s.cover){const l=R(el.querySelector(".cvl")),d=l.h/A.length;A.forEach((a,n)=>sl.addText(a.n,{x:l.x,y:l.y+d*n,w:l.w,h:d,margin:0,fontSize:20,bold:true,color:C.background1,valign:"middle",isTextBox:true,lang:K,objectName:"분야 "+(n+1)}));
   const q=el.querySelector(".cvs");sl.addText(clean(q),{...R(q),margin:0,fontSize:18,color:C.text1,valign:"middle",isTextBox:true,lang:K,objectName:"부제"})}
  let no=0;el.querySelectorAll("[data-b]").forEach(b=>{const r=R(b),fs=pt(b);no++;
   if(b.matches(".h"))sl.addText(clean(b),{...r,margin:0,fontSize:fs,bold:true,color:C.text2,valign:"middle",isTextBox:true,lang:K,objectName:"소제목 "+no});
   else if(b.matches(".bx")){const key=b.matches(".key"),P=[...b.children];sl.addText(P.map((p,n)=>({text:clean(p),options:{lang:K,breakLine:n<P.length-1,paraSpaceAfter:n<P.length-1?4:0,...(p.matches(".li")?{bullet:{indent:13}}:{})}})),{shape:X.ShapeType.roundRect,rectRadius:.1,...r,margin:[9,12,9,12],fontSize:fs,bold:key,color:key?C.background1:C.text1,fill:{color:key?C.text2:C.background2},align:"left",valign:"middle",objectName:"글상자 "+no})}
   else if(b.matches(".ch")){const D=[...b.children];sl.addChart(X.ChartType.bar,[{name:"비중(%)",labels:D.map(d=>d.dataset.n),values:D.map(d=>+d.dataset.v)}],{...r,h:Math.max(r.h,3.2),barDir:"bar",barGapWidthPct:45,chartColors:[PPT_COL.dk2],showValue:true,dataLabelPosition:"outEnd",dataLabelFormatCode:"0",dataLabelFontFace:"+mn-lt",dataLabelFontSize:12,dataLabelColor:C.text1,catAxisOrientation:"maxMin",catAxisLabelFontFace:"+mn-lt",catAxisLabelFontSize:12,catAxisLabelColor:C.text1,valAxisHidden:true,valAxisMinVal:0,valGridLine:{style:"none"},catGridLine:{style:"none"},showLegend:false,altText:"분야별 비중 막대그래프",objectName:"비중 그래프"})}
   else{const tr=[...b.rows],W1=[...tr.find(t=>[...t.cells].every(c=>c.colSpan==1)).cells].map(c=>R(c).w),pd=parseFloat(getComputedStyle(b.rows[0].cells[0]).paddingTop)/96;
    sl.addTable(tr.map(t=>[...t.cells].map(c=>{const hd=c.tagName=="TH"||c.matches(".sec"),sum=t.matches(".sum"),dv=c.querySelectorAll(":scope>div"),ln=dv.length?[...dv].map(clean):[clean(c)],bold=hd||sum||!!c.querySelector("b");
     return{text:ln.map((x,n)=>({text:x,options:{lang:K,bold,fontSize:fs,color:hd?C.text2:C.text1,breakLine:n<ln.length-1}})),options:{fontSize:fs,bold,color:hd?C.text2:C.text1,align:c.matches(".num")?"right":"left",valign:"middle",margin:[Math.min(pd,.05),.083,Math.min(pd,.05),.083],...(c.colSpan>1?{colspan:c.colSpan}:{}),...(hd||sum?{fill:{color:C.background2}}:c.matches(".fx")?{fill:{color:C.accent6}}:{}),border:[{type:"none"},{type:"none"},{type:"solid",pt:.75,color:"DDE2EA"},{type:"none"}]}}})),{x:r.x,y:r.y,w:r.w,colW:W1,rowH:tr.map(t=>R(t).h),objectName:"표 "+no})}});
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
async function savePpt(btn){const nm=TABS.find(t=>t[0]==cur)[1],old=btn.textContent;btn.disabled=true;btn.textContent="만드는 중…";
 try{await document.fonts.ready;const{blob,over}=await buildPptx(cur);if(over.length&&!confirm(`${over.join(", ")}쪽은 글이 많아 아래로 넘칩니다. 그대로 저장할까요?`))return;
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`2027년 관리팀 사업계획서_${cur=="all"?"전체":nm}.pptx`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
 catch(e){console.error(e);alert("PPT를 만들지 못했습니다: "+e.message)}finally{btn.disabled=false;btn.textContent=old}}
addEventListener("resize",()=>{clearTimeout(savePpt.t);savePpt.t=setTimeout(()=>{if(view=="ppt"&&!document.activeElement?.dataset?.k)draw()},200)});
