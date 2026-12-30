// 시안 C(원인→결과 흐름)·D(연간 로드맵)·F(분기 진행 보드)를 합친 분야별 슬라이드와, 그 도형을 파워포인트로 옮기는 부분
var exOn=(()=>{try{return localStorage.getItem("plan2027-ex")!="0"}catch{return true}})();
const setEx=v=>{exOn=v;try{localStorage.setItem("plan2027-ex",v?"1":"0")}catch{}draw()};
const withEx=(v,f)=>{const o=exOn;exOn=v;try{return f()}finally{exOn=o}};
const exw=(on,t)=>on?`<span class="exv">${t}</span>`:t;
// 인쇄에는 예시를 넣지 않는다
let exBack=null;addEventListener("beforeprint",()=>{if(exOn){exBack=true;exOn=false;draw()}});addEventListener("afterprint",()=>{if(exBack){exBack=null;exOn=true;draw()}});
document.head.insertAdjacentHTML("beforeend",`<style>
.sl .cd,.sl .cl{border-radius:12px;background:#fff;position:relative}.sl .tx,.sl .sb{font-size:var(--fs,14pt);line-height:1.33}
.sl .lab{font-weight:700}
.sl .red{color:#c8211f}
.sl .sub{color:#5f6877;margin-top:3px}
.sl .chg{display:grid;gap:16px;align-items:start}.sl .chg>.cd{padding:14px 18px}.sl .cr{display:grid;grid-template-columns:1.2fr 1fr 150px 1.25fr 1.4fr;gap:0 14px;align-items:center;padding:var(--pd,8px) 0}
.sl .hd{font-weight:700;color:#0c3994}.sl .rt2{text-align:right}.sl .mid{text-align:center}.sl .v2{font-size:17pt;font-weight:700}
.sl .aw{display:grid;grid-template-columns:1fr auto 1fr 14px;align-items:center;gap:0}.sl .aw .sh{height:3px}.sl .aw .tx{padding:0 7px;text-align:center;font-weight:700;white-space:nowrap}.sl .ar{width:14px;height:14px;clip-path:polygon(0 0,100% 50%,0 100%);background:#0c3994;flex:none}
.sl .slope{position:relative;height:400px}.sl .slope>*{position:absolute}.sl .slope svg{left:0;top:0}.sl .slope .tx{white-space:nowrap}
.sl .fl{display:grid;grid-template-columns:185px 1fr 14px 1fr 14px 1fr 14px 1fr;gap:0 9px;align-items:center;margin-bottom:11px}.sl .fl .sb{align-self:stretch;padding-right:22px!important}.sl .sb{background:#fff;border-radius:8px;padding:var(--pd,8px) 13px}
.sl .sb.pr{background:#fdeceb}.sl .sb.gp{background:#e6ecfa}.sl .sb.gl{background:#0c3994;color:#fff;font-weight:700}.sl .sb.gl [data-s]:not(:focus):not(:hover){color:#fff}.sl .sb.gl [data-ex]:empty:not(:focus):not(:hover)::before,.sl .sb.gl .exv{color:#dfe6f5!important}
.sl .rm{padding:12px 18px}.sl .rw{display:grid;grid-template-columns:180px repeat(4,1fr);gap:0 6px;align-items:center;padding:calc(var(--pd,8px)*.7) 0}.sl .rw.mo{display:grid;grid-template-columns:180px repeat(12,1fr);gap:0;font-size:14pt}
.sl .rw .sb{background:#e6ecfa;padding:6px 11px;align-self:stretch}.sl .rw .qs{background:#eef1f6}.sl .rl{height:1px;background:#dde2ea}.sl .rl.d{height:2px;background:#0c3994}.sl .mst{color:#c8211f;font-weight:700;padding:3px 0 0 4px;font-size:calc(var(--fs,14pt)*.92)}
.sl .bd2{display:grid;grid-template-columns:1fr 1fr;gap:16px}.sl .cl{background:#dfe5f1;padding:11px}.sl .ch2{display:flex;justify-content:space-between;padding:0 6px 7px}.sl .ch2 .tx:first-child{font-size:17pt;font-weight:700;color:#0c3994}
.sl .cl .cd{padding:var(--pd,8px) 13px;margin-bottom:9px;display:grid;grid-template-columns:1.15fr 1fr;gap:0 16px}.sl .cl .cd:last-child{margin-bottom:0}.sl .tn{font-weight:700;color:#0c3994}
.sl .rl.ck0{margin:5px 0 4px}
.sl.cv{--fs:14pt;--pd:8px}.sl.cv .c0{position:absolute;left:48px;top:40px;width:1184px;height:270px;border-radius:14px;background:#fff}.sl.cv img{position:absolute;left:84px;top:66px;width:237px;height:44px}
.sl.cv .cvt{position:absolute;left:84px;top:124px;width:560px;height:134px;font-size:40pt;font-weight:700;line-height:1.25;color:#0c3994}.sl.cv .cvs{position:absolute;left:84px;top:264px;width:560px;font-size:16pt}.sl.cv table{position:absolute;left:660px;top:112px;width:536px;--pd:9px}
.sl.cv .cvf{position:absolute;left:48px;top:330px;width:1184px;display:grid;grid-template-columns:1fr 14px 1fr 14px 1fr 14px 1fr;gap:0 9px;align-items:center}.sl.cv .cvf .sb{font-size:16pt;font-weight:700;padding:12px 18px}
.sl.cv .cvq{position:absolute;left:48px;top:408px;width:1184px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.sl.cv .cl .cd{grid-template-columns:46px 1fr;gap:0 8px;padding:17px 13px}
@media print{.sl .mst:has([data-k]:empty){visibility:hidden}}
</style>`);

/* ── 화면 조각 ── */
const tx=(c,t)=>`<div class="tx ${c}" data-b>${t}</div>`,sb=(c,t)=>`<div class="sb ${c}" data-b>${t}</div>`,sh=(st,c="")=>`<i class="sh ${c}" data-b style="display:block;${st}"></i>`,AR=(c="#0c3994")=>`<i class="ar" data-b style="background:${c}"></i>`;
const NAVY="#0c3994",RED="#c8211f";
// 늘어나면 나쁜 항목 (빨강)
const BAD={hr:[2,3,4,5],env:[0],ehs:[0,3],plan:[1,3],fin:[2,3]};
// 로드맵에 찍을 날짜: 분야 → 과제 → 분기
const MS={ga:[["1/7 선임, 2/6 신고"],["1월 투찰 분석"],["1/31 홈페이지 만료","","8월 비품 실사","11월 KT 만료"]],hr:[[],["3월 계약학과 시작","","7월 신청","11월 자가점검"],["1/18~19 소방교육","5월 법정교육","9월 가점평가","10월 법정교육"]],env:[[],[],["","6월 측정","7월 제출, 9월 측정"]],ehs:[[],["1월 결정 요청"],["3월 측정","","7월 건강검진","10월 소방점검"]],plan:[[],["","5월 ISO 27001","7월 사후심사","11월 AEO 평가"],[]],fin:[["2월 감사","4월 감사보고서","","10월 중간점검"],["매월 15일","매월 15일","매월 15일","매월 15일"],["1월·3월 신고","4월·6월","7월·8월 신고","10월·11월"]]};
const ms=(a,i,q)=>MS[a.id]?.[i]?.[q]||"";
const cm=(a,i)=>{const c=a.cmp[i],k=`${a.id}.c${i}.`,x=val(k+"a",c[1]),y=val(k+"b",c[3]),u=unit(x),v=unit(y),same=u&&v&&u[1]==v[1],d=diff(x,y),up=same&&v[0]>u[0];return{c,k,u,v,same,ex:isEx(k+"a",c[1])||isEx(k+"b",c[3]),d:d=="-"?"비교 전":d.replace(/ \(.*/,""),col:up&&BAD[a.id]?.includes(i)&&i<baseN(a,"cmp")?RED:NAVY,A:T(k+"a",c[1],c[2]),B:T(k+"b",c[3],c[4]),N:T(k+"n",c[0]),Y:T(k+"y",c[5])}};
// D: 기울기 그래프 (단위가 같은 항목이 둘 이상일 때만)
function vSlope(a){const G={};a.cmp.forEach((_,i)=>{const m=cm(a,i);if(m.same)(G[m.v[1]]??=[]).push(m)});const L=Object.values(G).sort((x,y)=>y.length-x.length)[0];if(!L||L.length<2)return "";
 const all=L.flatMap(m=>[m.u[0],m.v[0]]),lo=Math.min(...all),hi=Math.max(...all),y=v=>370-(v-lo)/((hi-lo)||1)*310,X1=84,X2=200;
 const sp=k=>{const o=L.map((m,i)=>[i,y(m[k][0])]).sort((p,q)=>p[1]-q[1]);for(let i=1;i<o.length;i++)if(o[i][1]-o[i-1][1]<24)o[i][1]=o[i-1][1]+24;const over=(o.at(-1)?.[1]||0)-382;if(over>0)for(let i=o.length-1;i>=0;i--)o[i][1]=Math.min(o[i][1],382-(o.length-1-i)*24);return Object.fromEntries(o)},l1=sp("u"),l2=sp("v"),nm=m=>h(raw(m.k+"n",m.c[0]));
 return `<div class="cd once" data-b><div class="slope"><svg width="420" height="400" aria-hidden="true">${L.map(m=>`<line x1="${X1}" y1="${y(m.u[0])}" x2="${X2}" y2="${y(m.v[0])}" stroke="${m.col}" stroke-width="3"/>`).join("")}</svg>
 <div class="tx mid" data-b style="left:${X1-40}px;width:80px;top:0;font-weight:700">2025년</div><div class="tx mid" data-b style="left:${X2-40}px;width:80px;top:0;font-weight:700">2026년</div>${[X1,X2].map(x=>sh(`left:${x-1}px;top:32px;width:1.5px;height:354px;background:#5f6877`)).join("")}
 ${L.map((m,i)=>`<i class="ln" data-b data-c="${m.col}" data-f="${m.v[0]>m.u[0]?1:0}" style="left:${X1}px;top:${Math.min(y(m.u[0]),y(m.v[0]))}px;width:${X2-X1}px;height:${Math.abs(y(m.u[0])-y(m.v[0]))}px"></i>${[[X1,m.u[0]],[X2,m.v[0]]].map(p=>sh(`left:${p[0]-6}px;top:${y(p[1])-6}px;width:12px;height:12px;border-radius:50%;background:${m.col}`,"dot")).join("")}<div class="tx rt2 fx12" data-b style="left:0;width:${X1-12}px;top:${l1[i]-11}px;font-size:12pt">${exw(isEx(m.k+"a",m.c[1]),m.u[0].toLocaleString("ko-KR")+m.u[1])}</div><div class="tx fx12" data-b style="left:${X2+12}px;width:190px;top:${l2[i]-11}px;font-size:12pt;font-weight:700;color:${m.col}">${exw(isEx(m.k+"b",m.c[3]),m.v[0].toLocaleString("ko-KR")+m.v[1])} ${nm(m)}</div>`).join("")}</div></div>`}
// C: 변화 화살표
const vChange=a=>{const s=vSlope(a);return `<div class="once" style="margin-bottom:14px">${pWho(a)}</div><div class="chg" style="grid-template-columns:${s?"430px ":""}minmax(0,1fr)">${s}<div class="cd" data-b><div class="cr" style="padding:0 0 6px">${tx("hd","항목")}${tx("hd rt2","2025년")}${tx("hd mid","변화")}${tx("hd","2026년")}${tx("hd","변화 원인")}</div>${sh("","rl d")}${a.cmp.map((_,i)=>{const m=cm(a,i);return `<div class="it" data-i="${i}"><div class="cr">${tx("lab",m.N)}${tx("rt2",m.A)}<div class="aw">${sh("background:"+m.col)}<div class="tx" data-b style="color:${m.col}">${exw(m.ex&&m.same,m.d)}</div>${sh("background:"+m.col)}${AR(m.col)}</div>${tx("v2",m.B)}${tx("",m.Y)}</div>${sh("","rl")}</div>`}).join("")}</div></div>`};
// C: 실적 → 문제점·원인 → 개선 과제 → 2027년 목표
const vFlow=a=>`<div><div class="fl" style="margin-bottom:5px">${tx("hd","업무 / 담당")}${tx("hd","2026년 실적")}<i></i>${tx("hd","문제점과 원인")}<i></i>${tx("hd","개선 과제")}<i></i>${tx("hd","2027년 목표")}</div>${dutyOf(a).map((x,i)=>{const r=stRow(a,x);return `<div class="fl it" data-i="${i}">${tx("",r[0])}${sb("",r[1])}${AR()}${sb("pr",r[2]+`<div>원인: ${r[3]}</div>`)}${AR()}${sb("",r[4])}${AR()}${sb(raw(x.k+".s4","")||isEx(x.k+".s4","")?"gl":"gp",r[5])}</div>`}).join("")}</div>`;
// D: 12개월 로드맵
const pc=(a,i,q)=>{const u=unit(val(`${a.id}.t${i}.p${q}`,""));return u?u[0]:null};
const vRoad=a=>`<div class="cd rm" data-b><div class="rw mo">${tx("hd","과제")}${Array.from({length:12},(_,i)=>tx("hd mid",i+1+"월")).join("")}</div>${sh("","rl d")}${a.task.map((t,i)=>{const k=`${a.id}.t${i}.`,x=TK[a.id][i]?.[3]||[];return `<div class="it" data-i="${i}"><div class="rw">${tx("lab",T(k+0,t[0]))}${[0,1,2,3].map(q=>`<div style="align-self:stretch;display:flex;flex-direction:column">${val(k+"q"+q,t[3][q])||exOn&&!t[3].some(Boolean)?`<div class="sb" data-b style="flex:1"><b>${T(k+"q"+q,t[3][q])}</b><div>${T(k+"o"+q,x[q]?.[1]||"")}</div></div>${tx("mst","◆ "+T(k+"m"+q,ms(a,i,q)))}`:""}</div>`).join("")}</div>${sh("","rl")}</div>`}).join("")}<div class="rw">${tx("lab","분기 성과")}${[0,1,2,3].map(q=>{const L=a.task.map((_,i)=>pc(a,i,q)).filter(v=>v!=null),ex=a.task.some((_,i)=>isEx(`${a.id}.t${i}.p${q}`,""));return sb("qs",`<b>평균 달성률 ${L.length?exw(ex,Math.round(L.reduce((s,v)=>s+v,0)/L.length)+"%"):"-"}</b><div>${T(`${a.id}.qs${q}`,"")}</div>`)}).join("")}</div></div>`;
// F: 분기 진행 보드 (달성률 100%면 완료에 체크)
const vBoard=(a,Q)=>`<div class="bd2">${Q.map(q=>{const P=a.task.map((_,i)=>pc(a,i,q)),n=a.task.filter((t,i)=>val(`${a.id}.t${i}.q${q}`,t[3][q])).length,ex=a.task.some((_,i)=>isEx(`${a.id}.t${i}.p${q}`,""));return `<div class="cl" data-b><div class="ch2">${tx("",q+1+"분기")}${tx("","완료 "+exw(ex,P.filter(v=>v>=100).length)+" / "+n)}</div>${a.task.map((t,i)=>{const k=`${a.id}.t${i}.`,x=TK[a.id][i]?.[3]?.[q]||[],p=P[i],has=val(k+"q"+q,t[3][q]);return `<div class="cd it" data-b data-i="${i}">${has?`${tx("",`<div class="tn">${T(k+0,t[0])}</div><div><b>계획</b> ${T(k+"q"+q,t[3][q])}</div><div>${T(k+"d"+q,x[0]||"")}</div><div><b>목표</b> ${T(k+"o"+q,x[1]||"")}</div>`)}<div>${tx("",`<div><b>실제 성과</b> ${T(k+"r"+q,"")}</div><div><b>미달 사유·보완</b> ${T(k+"c"+q,"")}</div>`)}</div><div style="grid-column:1/-1">${sh("","rl ck0")}${tx(p!=null&&p<80?"red":"",`<b>${exw(isEx(k+"p"+q,""),p>=100?"☑ 완료":"☐ 완료")}</b> &nbsp; <b>달성률</b> ${T(k+"p"+q,"")}`)}</div>`:`${tx("",`<div class="tn">${T(k+0,t[0])}</div>`)}${tx("sub nop",`<b>계획</b> ${T(k+"q"+q,"")}`)}`}</div>`}).join("")}</div>`}).join("")}</div>`;
Object.assign(HELP,{road:()=>tipH2("12개월 로드맵",["막대","굵은 글씨는 분기 계획, 아래는 목표 성과입니다. 짧게 쓸수록 잘 보입니다.","◆ 빨간 글씨","날짜가 정해진 일정(신고, 심사, 교육)을 적습니다.","분기 성과","달성률은 진행 보드에 쓴 값의 평균입니다."]),flow:a=>HELP.st(a)+tipH2("화살표로 이어지게",["2027년 목표","앞의 문제가 해결됐는지 숫자로 알 수 있게 적습니다."])});
function areaSlides(a){const s=(t,k,html,rows)=>({sec:a.n,title:`${a.n}: ${t}`,tip:HELP[k](a)+rowTools(a,rows),html:pCols([1],html)});return[
 s("2025년에서 2026년으로 무엇이 달라졌나","cmp",vChange(a),["cmp"]),s("업무별 실적에서 목표까지","flow",vFlow(a),["st"]),s("2027년 목표와 KPI","goal",B.goal(a),["goal"]),s("중점 과제","task",B.task(a),["task"]),
 s("2027년 로드맵","road",vRoad(a),["task"]),s("상반기 진행 보드","qtr",vBoard(a,[0,1]),["task"]),s("하반기 진행 보드","qtr",vBoard(a,[2,3]),["task"]),s("예산과 리스크","bud",pH("예산 (단위: 만원)")+B.bud(a)+pH("리스크")+B.risk(a),["bud","risk"])]}
// 표지: C의 네 단계 흐름 + D의 열두 달 + F의 분기 칸
const CM=["정보통신 선임","외부감사","작업환경측정","감사보고서","ISO 27001 심사","대기측정","건강검진","비품 실사","대기측정","소방점검","AEO 평가","2028년 계획"];
function coverHtml(){return `<article class="sl cv"><div class="c0"></div><img src="${PLAN_LOGO}" alt="회사 로고"><div class="cvt">2027년 관리팀<br>사업계획서</div><div class="cvs tx" data-b>${T("c.slogan","제2공장 전환, 외부감사 대응, 반복 업무 자동화")}</div>${pTable([1,3.8],null,[["작성 부서","주식회사 에쓰엔 관리팀"],["작성일",T("c.day","2027년 1월 ○일")],["결재",T("c.sign","담당 ○○○ / 차장 ○○○ / 대표이사 ○○○")]].map(r=>[{h:r[0],c:"sec"},r[1]]))}
 <div class="cvf">${[["","2025·2026년 비교"],["pr","문제점과 원인"],["","개선 과제"],["gl","2027년 목표"]].map(x=>sb(...x)).join(AR())}</div>
 <div class="cvq">${[0,1,2,3].map(q=>`<div class="cl" data-b><div class="ch2">${tx("",q+1+"분기")}</div>${[0,1,2].map(j=>{const m=q*3+j;return `<div class="cd" data-b>${tx("tn",m+1+"월")}${tx("",T("c.m"+m,CM[m]))}</div>`}).join("")}</div>`).join("")}</div></article>`}

/* ── 한 장에 맞추기: 14pt부터 줄이고(최소 10pt), 남으면 간격을 넓힌다 ── */
const setFit=(el,f,p)=>{el.style.setProperty("--fs",f+"pt");el.style.setProperty("--pd",p+"px")};
const okFit=el=>{const b=el.querySelector(".bdy"),H=b.clientHeight-10;return [...b.children].every(c=>c.scrollHeight<=H)&&[...b.querySelectorAll("td,th,.bx,.sb,.tx:not(.fx12)")].every(c=>c.scrollWidth<=c.clientWidth+2)};
function fitSlide(el){el.classList.remove("over");if(!el.querySelector(".bdy"))return true;let f=14;for(;f>=10;f-=.5){setFit(el,f,5);if(okFit(el))break}if(f<10){setFit(el,10,3);const r=okFit(el);el.classList.toggle("over",!r);return r}
 const M=el.querySelector(".it")?24:16;let p=5;while(p<M){setFit(el,f,p+1);if(!okFit(el)){setFit(el,f,p);break}p++}return true}
// 11pt보다 작아져야 들어가면 12pt로 들어가지 않는 줄·카드를 다음 장으로 넘긴다
function splitSlide(el){const c=el.cloneNode(true),done=()=>{const t=c.querySelector(".ti");if(!t.textContent.endsWith("(계속)"))t.textContent+=" (계속)";el.after(c);return c};setFit(el,12,5);
 const ids=e=>[...new Set([...e.querySelectorAll(".it")].map(x=>+x.dataset.i))].sort((x,y)=>x-y),I=ids(el);
 if(I.length){if(I.length<2)return null;const cut=n=>el.querySelectorAll(`.it[data-i="${n}"]`).forEach(x=>x.remove());let at=I.length;do cut(I[--at]);while(at>1&&!okFit(el));c.querySelectorAll(".once").forEach(x=>x.remove());const g=c.querySelector(".chg");if(g)g.style.gridTemplateColumns="minmax(0,1fr)";c.querySelectorAll(".it").forEach(x=>{if(I.indexOf(+x.dataset.i)<at)x.remove()});return done()}
 const T0=[...el.querySelectorAll(".bdy table.tb")],body=t=>[...t.rows].filter(r=>!r.querySelector("th")),n=T0.reduce((b,t,i)=>body(t).length>1&&(b<0||t.offsetHeight>T0[b].offsetHeight)?i:b,-1);if(n<0)return null;
 const t2=c.querySelectorAll(".bdy table.tb")[n];c.querySelectorAll(".bdy [data-b]").forEach(x=>{if(x!=t2)x.remove()});
 const R1=body(T0[n]),R2=body(t2),sec=r=>!!r.querySelector("td.sec"),bd=el.querySelector(".bdy"),over=bd.children[0].scrollHeight-(bd.clientHeight-10);let at=R1.length,cut=0;while(at>1&&cut<over)cut+=R1[--at].offsetHeight;if(at==R1.length)at--;for(let i=at;i>0;i--)if(sec(R1[i])){at=i;break}
 if(sec(R1[at-1]))at--;if(at<1)return null;R1.slice(at).forEach(r=>r.remove());R2.slice(0,at).forEach(r=>r.remove());return done()}

/* ── 파워포인트로 옮기기 ── */
const cssHex=c=>{const m=c.match(/[\d.]+/g);return m&&!(m.length>3&&+m[3]==0)?m.slice(0,3).map(x=>(+x).toString(16).padStart(2,"0")).join("").toUpperCase():null};
const toScheme=(C,x)=>{const k=Object.keys(PPT_COL).find(k=>PPT_COL[k]==x);return k?({dk1:C.text1,lt1:C.background1,dk2:C.text2,lt2:C.background2})[k]||C[k]||x:x};
// 화면 글자를 굵기·색을 지킨 글 조각으로. 화면에서만 쓰는 갈색·파란색(제안·고침)은 둘레 글자색으로 바꾼다
function textRuns(C,el,base,col){const L=[[]],nl=()=>{if(L.at(-1).length)L.push([])};
 const walk=n=>{if(n.nodeType==3){const p=n.parentElement,k=p.closest("[data-k]"),ref=k&&k!=el?k.parentElement:p,cs=getComputedStyle(ref),ex=p.closest(".exv"),pre=!!k;n.textContent.split(pre?"\n":/\u0000/).forEach((t,i)=>{if(i)L.push([]);t=t.replace(/\s+/g," ");if(!L.at(-1).length)t=t.trimStart();if(t)L.at(-1).push({text:t,options:{...base,bold:!ex&&+cs.fontWeight>=600,italic:!!ex,color:ex?(cssHex(getComputedStyle(ex).color)||"69717F"):col||toScheme(C,cssHex(cs.color))}})});return}
  if(n.nodeType!=1||n.classList.contains("t"))return;if(n.tagName=="BR")return L.push([]);const bl=/^(DIV|P|LI)$/.test(n.tagName);if(bl)nl();n.childNodes.forEach(walk);if(bl)nl()};
 el.childNodes.forEach(walk);const P=L.filter(x=>x.some(r=>r.text.trim()));if(!P.length)return [{text:"",options:{...base}}];P.forEach((x,i)=>{x.at(-1).text=x.at(-1).text.trimEnd();if(i<P.length-1)x.at(-1).options.breakLine=true});return P.flat()}
function exportVisual(X,C,sl,b,r,no){const cs=getComputedStyle(b),bg=()=>({color:toScheme(C,cssHex(cs.backgroundColor)||"FFFFFF")}),fs=Math.round(parseFloat(cs.fontSize)*.75*10)/10;
 if(b.matches(".ar")){sl.addShape(X.ShapeType.triangle,{...r,rotate:90,fill:bg(),objectName:"화살표 "+no});return true}
 if(b.matches(".ln")){sl.addShape(X.ShapeType.line,{...r,flipV:b.dataset.f=="1",line:{color:toScheme(C,b.dataset.c.slice(1).toUpperCase()),width:2.25},objectName:"변화 선 "+no});return true}
 if(b.matches(".sh,.cd,.cl")){const rad=parseFloat(cs.borderTopLeftRadius)||0,dot=b.matches(".dot");sl.addShape(dot?X.ShapeType.ellipse:rad?X.ShapeType.roundRect:X.ShapeType.rect,{...r,...(rad&&!dot?{rectRadius:rad/96}:{}),fill:bg(),objectName:(dot?"점 ":b.matches(".sh")?"막대 ":"카드 ")+no});return true}
 if(b.matches(".sb")){const p=x=>Math.round(parseFloat(cs["padding"+x])*.75);sl.addText(textRuns(C,b,{fontSize:fs,lang:"ko-KR"}),{shape:X.ShapeType.roundRect,rectRadius:8/96,...r,margin:[p("Left"),Math.min(10,p("Right")),p("Bottom"),p("Top")],fontSize:fs,fill:bg(),align:"left",valign:"top",objectName:"내용 "+no});return true}
 if(b.matches(".tx")){const R0=textRuns(C,b,{fontSize:fs,lang:"ko-KR"});if(!R0.some(x=>x.text))return true;const one=b.getBoundingClientRect().height<parseFloat(cs.lineHeight)*1.6;sl.addText(R0,{...r,margin:0,fontSize:fs,align:{right:"right",center:"center"}[cs.textAlign]||"left",valign:"middle",wrap:!one,isTextBox:true,objectName:"글 "+no});return true}
 return false}
