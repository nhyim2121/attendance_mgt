// 출력할 때 입히는 시안. 내용(V)은 하나이고, 시안마다 색·표지·장 구성만 다르다.
// n 대표색, r 강조색, bg 바탕, s 표 머리, tn 옅은 칸, sb 흐름 칸, bx 글상자, cl 묶음 칸, pk 문제점 칸, b1 지난해 막대
const DS={
A:{t:"공문 보고서",d:"선과 표만. 흑백으로 뽑기 좋음",n:"#111111",r:"#111111",bg:"#ffffff",s:"#eeeeee",tn:"#eeeeee",sb:"#ffffff",bx:"#ffffff",cl:"#eeeeee",pk:"#eeeeee",b1:"#bbbbbb"},
B:{t:"숫자 대시보드",d:"큰 숫자와 막대로 짧게 보고",n:"#0c3994",r:"#c8211f",bg:"#eef1f6",s:"#eef1f6",tn:"#e6ecfa",sb:"#ffffff",bx:"#ffffff",cl:"#dfe5f1",pk:"#fdeceb",b1:"#b9c4d9"},
C:{t:"원인→결과 흐름",d:"왜 필요한 계획인지 화살표로",n:"#0f6b5c",r:"#c8211f",bg:"#ffffff",s:"#eef6f4",tn:"#d5eae5",sb:"#eef6f4",bx:"#eef6f4",cl:"#eef6f4",pk:"#fdeceb",b1:"#b5cfc9"},
D:{t:"연간 로드맵",d:"1~12월 위에 과제를 놓음",n:"#143d2b",r:"#a3341f",bg:"#ffffff",s:"#eef4f0",tn:"#cfe6d8",sb:"#eef4f0",bx:"#eef4f0",cl:"#eef4f0",pk:"#faeae6",b1:"#b9cdc1"},
E:{t:"한 장에 한 문장",d:"큰 문장이 결론, 표는 근거",n:"#1b2333",r:"#c8211f",bg:"#ffffff",s:"#f1f3f6",tn:"#e4e8ee",sb:"#f1f3f6",bx:"#f1f3f6",cl:"#f1f3f6",pk:"#fdeceb",b1:"#c3c9d3"},
F:{t:"분기 진행 보드",d:"분기마다 성과를 채워 쓰기",n:"#5b2a86",r:"#c8211f",bg:"#f4f4f1",s:"#ebe9f0",tn:"#eee8f4",sb:"#ffffff",bx:"#ffffff",cl:"#e6e6e0",pk:"#fdeceb",b1:"#cfc3da"},
M:{t:"C·D·F 합본",d:"흐름 + 로드맵 + 진행 보드",n:"#0c3994",r:"#c8211f",bg:"#eef1f6",s:"#eef1f6",tn:"#e6ecfa",sb:"#ffffff",bx:"#ffffff",cl:"#dfe5f1",pk:"#fdeceb",b1:"#b9c4d9"},
W:{t:"A4 표 문서",d:"세로 문서. 인쇄·PDF 전용"}};
var design=(()=>{try{const d=localStorage.getItem("plan2027-design");return DS[d]?d:"M"}catch{return"M"}})();
const dsn=()=>design=="W"?"M":design;
const syncPpt=()=>{const d=DS[dsn()],x=c=>c.slice(1).toUpperCase();Object.assign(PPT_COL,{dk2:x(d.n),lt2:x(d.bg=="#ffffff"?d.s:d.bg),accent1:x(d.n),accent2:x(d.r),accent6:x(d.tn),hlink:x(d.n)})};
const setDesign=d=>{design=d;try{localStorage.setItem("plan2027-design",d)}catch{}syncPpt();draw()};
const withDesign=(d,f)=>{const o=design;design=d;syncPpt();try{return f()}finally{design=o;syncPpt()}};
syncPpt();
document.head.insertAdjacentHTML("beforeend",`<style>
${Object.entries(DS).filter(([k])=>k!="W").map(([k,d])=>`.sl.d${k}{${["n","r","bg","s","tn","sb","bx","cl","pk","b1"].map(x=>`--${x}:${d[x]}`).join(";")}}`).join("")}
.sl [data-m]{position:absolute;display:block}
.sl .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.sl .cards .cd{padding:var(--pd,8px) 18px}.sl .big{font-size:26pt;font-weight:700;line-height:1.25;color:var(--n)}
.sl .big.red{color:var(--r)}.sl .bar{display:flex;align-items:center;gap:8px;height:27px}.sl .bar .tx{white-space:nowrap}.sl .bar .sh{height:18px;flex:none}
.sl .pg2{position:relative;height:12px;margin:4px 0 5px}.sl .pg2 .sh{position:absolute;left:0;top:0;height:12px}
.sl .rows .cd{display:grid;grid-template-columns:200px 1.2fr 1.2fr 1fr .9fr;gap:0 18px;padding:var(--pd,8px) 18px;margin-bottom:12px}
.sl .bd3{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:14px;align-items:start}.sl .bd3 .cl .cd{display:block}.sl .bd3.cb .cl .cd{display:grid}.sl .v3{font-size:18pt;font-weight:700}
.sl .cl.it{align-self:stretch}.sl .qline{padding:0 6px 7px}.sl .fl .sb{padding-right:14px!important}
.sl.dA .bx{border:1px solid #555;border-radius:0}.sl.dA .bx.key{color:#111;background:#fff}.sl.dA th,.sl.dA td,.sl.dA tr:last-child td{border:1px solid #555}.sl.dA th{text-align:center}.sl.dA .ti{justify-content:center;font-size:24pt}
.sl.dE .ti{top:60px;height:104px;font-size:30pt;line-height:1.25;align-items:flex-end}.sl.dE .bdy{top:184px;height:486px}.sl.dE .lb2{position:absolute;left:48px;top:32px;width:1184px;color:var(--r);font-weight:700}
.sl.dE table{background:none}.sl.dE th,.sl.dE td,.sl.dE tr:last-child td{border-bottom:0;border-top:1px solid #1b2333}.sl.dE th{background:none}
.sl.cv{--fs:14pt;--pd:9px}.sl.cv .cvt{position:absolute;font-weight:700;line-height:1.25;color:var(--n)}.sl.cv .cvs,.sl.cv table{position:absolute}.sl.cv .hw{height:84px}
.sl .mon{position:absolute;left:48px;width:1184px;display:grid;grid-template-columns:repeat(6,1fr);gap:10px}.sl .mon .sb{background:var(--tn);padding:12px 14px;min-height:84px}
.sl .qmon{position:absolute;left:48px;width:1184px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.sl.cv .cl .cd{grid-template-columns:46px 1fr;gap:0 8px;padding:17px 13px}
.sl .st{position:absolute;left:765px;width:467px;height:192px}.sl .st .tx{position:absolute;left:28px;width:410px}.sl .st .n{top:54px;font-size:40pt;font-weight:700;color:var(--n);line-height:1.2}.sl .st .a{top:24px;font-size:15pt}.sl .st .b{top:134px;font-size:15pt;color:#5f6877}
/* 화면 */
.go{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 0 0}.go button{border:1px solid var(--l);background:#fff;color:#1b2333;border-radius:8px;padding:10px 18px;font:700 16px Paperlogy,"Malgun Gothic";cursor:pointer}.go button.on{background:#0c3994;border-color:#0c3994;color:#fff}.go .save{background:#c8211f;border-color:#c8211f;color:#fff}.go .sp{flex:1}.go button:focus-visible,.pk:focus-visible{outline:3px solid #7ea2ee}.go button:disabled{opacity:.6}
.picks{max-width:1500px;margin:0 auto 18px;padding:0 20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(212px,1fr));gap:12px}.picks:empty{display:none}
.pk{border:2px solid var(--l);background:#fff;border-radius:10px;padding:8px;text-align:left;font:14px/1.45 Paperlogy,"Malgun Gothic";color:#1b2333;cursor:pointer}.pk:hover{border-color:#7ea2ee}.pk[aria-pressed=true]{border-color:#0c3994;box-shadow:0 0 0 2px #0c3994}
.pk .im{display:block;height:108px;overflow:hidden;margin-bottom:7px;pointer-events:none;background:#e9edf3}.pk .im>*{margin:0 auto;box-shadow:none}.pk>b{display:block;font-size:15px}.pk[aria-pressed=true]>b::after{content:" (적용됨)";color:#0c3994}
body.out .row.ppt,body.out .row.a4{grid-template-columns:auto;justify-content:center}body.out .tip{position:static;color:var(--r);font-weight:700}body.out .tip:empty{display:none}
body.out [data-k]{color:inherit!important;cursor:pointer}body.out [data-k]:empty::before{content:none!important}body.out main [data-k]:hover{background:#fff6d8;color:#1b2333!important}body.out .pg .t{display:none}
body.write .row{max-width:1500px;grid-template-columns:minmax(0,1fr) 290px}body.write .pg{width:auto;height:auto;overflow:visible;padding:22px 26px}body.write .pg table{font-size:15px}body.write .pg .ft{display:none}body.write .cover table{width:90%;margin-top:14px;text-align:left}
@media(max-width:1150px){body.write .row{grid-template-columns:1fr}}
@media print{.picks,body.out .tip{display:none!important}}
</style>`);

/* ── 시안별 장 구성에 쓰는 조각 ── */
// B: 숫자 카드
const vCards=a=>`<div class="cards">${a.cmp.map((_,i)=>{const m=cm(a,i),M=m.same?Math.max(m.u[0],m.v[0])||1:1,w=n=>m.same?Math.max(3,Math.round(n/M*150)):3;return `<div class="cd it" data-b data-i="${Math.floor(i/3)}">${tx("lab",m.N)}${tx("big"+(m.col==RED?" red":""),exw(m.ex&&m.same,m.d))}<div class="bar">${sh(`width:${w(m.u?.[0])}px;background:var(--b1)`)}${tx("","2025년 "+m.A)}</div><div class="bar">${sh(`width:${w(m.v?.[0])}px;background:${m.col}`)}${tx("","2026년 "+m.B)}</div>${tx("sub","원인: "+m.Y)}</div>`}).join("")}</div>`;
const lb=(t,x,c="")=>tx("",`<div class="tn ${c}">${t}</div><div>${x}</div>`);
// B: 업무마다 한 줄 카드
const vRows=a=>`<div class="rows">${dutyOf(a).map((x,i)=>{const r=stRow(a,x);return `<div class="cd it" data-b data-i="${i}">${tx("",r[0])}${lb("실적",r[1])}${tx("",`<div class="tn red">문제점</div><div>${r[2]}</div><div>원인: ${r[3]}</div>`)}${lb("개선 방향",r[4])}${lb("2027년 목표",r[5])}</div>`}).join("")}</div>`;
// C: 분기 계획 → 성과 → 다음 분기
const vQFlow=(a,Q)=>`<div><div class="fl" style="margin-bottom:5px">${tx("hd","과제")}${Q.map(q=>`${tx("hd",q+1+"분기 계획")}<i></i>${tx("hd",q+1+"분기 성과")}`).join("<i></i>")}</div>${a.task.map((t,i)=>{const k=`${a.id}.t${i}.`;return `<div class="fl it" data-i="${i}">${tx("lab",T(k+0,t[0]))}${Q.map(q=>{const x=TK[a.id][i]?.[3]?.[q]||[],mk=k+"m"+q,md=ms(a,i,q);return val(k+"q"+q,t[3][q])?`${sb("",`<div><b>${T(k+"q"+q,t[3][q])}</b></div><div>${T(k+"d"+q,x[0]||"")}</div><div>목표: ${T(k+"o"+q,x[1]||"")}</div>${val(mk,md)?`<div class="red">◆ ${T(mk,md)}</div>`:""}`)}${AR()}${sb("gp",`<div>${T(k+"r"+q,"")}</div><div><b>달성률</b> ${T(k+"p"+q,"")}</div><div>미달 사유·보완: ${T(k+"c"+q,"")}</div>`)}`:`${sb("",'<span class="nop2">계획 없음</span>')}${AR()}${sb("gp","")}`}).join(AR())}</div>`}).join("")}${qLine(a,Q)}</div>`;
const qLine=(a,Q)=>{const L=Q.filter(q=>val(`${a.id}.qs${q}`,""));return L.length?`<div class="once">${tx("",L.map(q=>`<div><b>${q+1}분기 종합</b> ${T(`${a.id}.qs${q}`,"")}</div>`).join(""))}</div>`:""};
// F: 늘어난 것 / 줄어든 것 / 그 밖
const vCmpBoard=a=>{const G=[["늘어난 항목",[]],["줄어든 항목",[]],["같거나 비교 전",[]]];a.cmp.forEach((_,i)=>{const m=cm(a,i),d=m.same?m.v[0]-m.u[0]:0;G[d>0?0:d<0?1:2][1].push([m,i])});return `<div class="bd3 cb">${G.filter(g=>g[1].length).map(g=>`<div class="cl" data-b><div class="ch2">${tx("",g[0])}${tx("",g[1].length+"개")}</div>${g[1].map(([m,i])=>`<div class="cd it" data-b data-i="${i}"><div>${tx("tn",m.N)}${tx("v3",`${m.A||"-"} → ${m.B||"-"}`)}</div><div>${m.same?tx("lab"+(m.col==RED?" red":""),exw(m.ex,m.d)):""}${tx("",`원인: ${m.Y}`)}</div></div>`).join("")}</div>`).join("")}</div>`};
// F: 업무가 칸, 실적부터 목표까지가 카드
const vStBoard=a=>`<div class="bd3">${dutyOf(a).map((x,i)=>{const r=stRow(a,x);return `<div class="cl it" data-b data-i="${i}"><div class="qline">${tx("",r[0])}</div>${[["실적",r[1]],["문제점",r[2],"red"],["원인",r[3]],["바꿀 점",r[4]],["2027년 목표",r[5]]].map(c=>`<div class="cd" data-b>${lb(...c)}</div>`).join("")}</div>`}).join("")}</div>`;

/* ── E: 큰 문장. 비워 두면 쓴 내용에서 자동으로 만든다 ── */
const jong=s=>{const c=String(s).trim().charCodeAt(String(s).trim().length-1)-0xAC00;return c>=0&&c<11172?c%28:0},eun=s=>s+(jong(s)?"은":"는"),ro=s=>s+([0,8].includes(jong(s))?"로":"으로");
const HLN={cmp:"2025·2026년 비교",st:"업무별 실적과 문제점",goal:"목표와 KPI",task:"중점 과제",q0:"상반기 계획과 성과",q1:"하반기 계획과 성과",bud:"예산과 리스크"};
function hlAuto(a,s){const t0=a.task[0],q=(i,n)=>val(`${a.id}.t${i}.q${n}`,a.task[i][3][n]);
 if(s=="cmp"){const m=a.cmp.map((_,i)=>[cm(a,i),i]).find(x=>x[0].same&&x[0].u[0]!=x[0].v[0]);if(!m)return "2025년과 2026년 숫자를 비교했습니다.";const c=a.cmp[m[1]];return `${eun(val(m[0].k+"n",c[0]))} ${val(m[0].k+"a",c[1])}에서 ${ro(val(m[0].k+"b",c[3]))} ${m[0].v[0]>m[0].u[0]?"늘었습니다":"줄었습니다"}.`}
 if(s=="st"){for(const x of dutyOf(a)){const z=ST[x.i]||[[],"",[],""],p=val(x.k+".s1",z[2].length?val(`${a.id}.d${z[2][0]}`,a.did[z[2][0]][0]):z[3]);if(p)return String(p).split("\n")[0]}return "업무마다 실적과 문제점을 정리했습니다."}
 if(s=="goal")return `2027년에는 ${String(val(a.id+".g0.0",a.goal[0][0])).replace(/[.]$/,"")}.`;
 if(s=="task")return `중점 과제는 ${a.task.map((t,i)=>val(`${a.id}.t${i}.0`,t[0])).filter(Boolean).join(", ")}입니다.`;
 if(s=="q0"||s=="q1"){const o=s=="q0"?0:2,L=a.task.map((t,i)=>[val(`${a.id}.t${i}.0`,t[0]),[o,o+1].filter(n=>q(i,n)).map(n=>`${n+1}분기 ${q(i,n)}`)]).find(x=>x[1].length);return L?`${L[0]}: ${L[1].join(", ")}`:`${o?"하반기":"상반기"}에 정해진 과제가 없습니다.`}
 const b=tot(a)[1],n=a.bud.filter((_,i)=>noAmt(a,i)).length;return b==null?"2027년 예산은 견적을 받아 정합니다.":`2027년 예산은 ${won(b)}만원입니다.${n&&!exOn?` 미정 항목이 ${n}개 있습니다.`:""}`}
const hl=(a,s)=>T(`${a.id}.hl.${s}`,hlAuto(a,s));

/* ── 시안별 분야 슬라이드 ── */
function areaSlides(a){const d=dsn(),s=(key,t,k,html,rows)=>({sec:a.n,title:`${a.n}: ${t}`,...(d=="E"?{tih:hl(a,key),lab:`${a.n} / ${HLN[key]}`}:{}),tip:HELP[k](a)+rowTools(a,rows),html:pCols([1],html)}),who=`<div class="once" style="margin-bottom:14px">${pWho(a)}</div>`;
 const cmpT=()=>s("cmp","2025년과 2026년 비교","cmp",pWho(a)+B.cmp(a),["cmp"]),stT=()=>s("st","업무별 실적과 문제점","st",B.st(a),["st"]),flow=()=>s("st","업무별 실적에서 목표까지","flow",vFlow(a),["st"]),road=()=>s("road","2027년 로드맵","road",vRoad(a),["task"]),half=(f,t)=>[["상반기",[0,1]],["하반기",[2,3]]].map((h,i)=>s("q"+i,`${h[0]} ${t}`,"qtr",f(a,h[1]),["task"]));
 const mid=[s("goal","2027년 목표와 KPI","goal",B.goal(a),["goal"]),s("task","중점 과제","task",B.task(a),["task"])],end=s("bud","예산과 리스크","bud",pH("예산 (단위: 만원)")+B.bud(a)+pH("리스크")+B.risk(a),["bud","risk"]);
 const chg=sl=>s("cmp","2025년에서 2026년으로 무엇이 달라졌나","cmp",vChange(a,sl),["cmp"]);
 return({A:()=>[cmpT(),stT(),...mid,...half(B.qtr,"계획과 성과"),end],
 B:()=>[s("cmp","2025년과 2026년 한눈에 보기","cmp",who+vCards(a),["cmp"]),s("st","업무별 현황","st",vRows(a),["st"]),...mid,...half((a,q)=>vBoard(a,q,1,1),"계획과 달성률"),end],
 C:()=>[chg(false),flow(),...mid,...half(vQFlow,"계획에서 성과까지"),end],
 D:()=>[chg(true),stT(),...mid,road(),...half(B.qtr,"계획과 성과"),end],
 E:()=>[cmpT(),stT(),...mid,...half(B.qtr,"계획과 성과"),end],
 F:()=>[s("cmp","2025년과 2026년 비교","cmp",who+vCmpBoard(a),["cmp"]),s("st","업무별 현황","st",vStBoard(a),["st"]),...mid,...half((a,q)=>vBoard(a,q,0,1),"진행 보드"),end],
 M:()=>[chg(true),flow(),...mid,road(),...half(vBoard,"진행 보드"),end]})[d]()}

/* ── 시안별 표지. data-m은 파워포인트 바탕(마스터)에 들어간다 ── */
const CM=["정보통신 선임","외부감사","작업환경측정","감사보고서","ISO 27001 심사","대기측정","건강검진","비품 실사","대기측정","소방점검","AEO 평가","2028년 계획"];
function coverHtml(){const d=dsn(),px=(x,y,w,h2)=>`left:${x}px;top:${y}px;width:${w}px;${h2?`height:${h2}px;`:""}`,D0="2027년 1월 ○일",S0="담당 ○○○ / 차장 ○○○ / 대표이사 ○○○",G0="제2공장 전환, 외부감사 대응, 반복 업무 자동화";
 const logo=(x,y)=>`<img data-m src="${PLAN_LOGO}" alt="회사 로고" style="${px(x,y,237,44)}">`,box=(x,y,w,h2,st="background:#fff;border-radius:14px")=>`<i data-m style="${px(x,y,w,h2)}${st}"></i>`,ttl=(x,y,w,h2,pt,br="<br>",st="")=>`<div class="cvt" style="${px(x,y,w,h2)}font-size:${pt}pt;${st}">2027년 관리팀${br}사업계획서</div>`,slo=(x,y,w,pt,st="")=>`<div class="cvs tx" data-b style="${px(x,y,w)}font-size:${pt}pt;${st}">${T("c.slogan",G0)}</div>`;
 const meta=(x,y,w)=>pTable([1,3.8],null,[["작성 부서","주식회사 에쓰엔 관리팀"],["작성일",T("c.day",D0)],["결재",T("c.sign",S0)]].map(r=>[{h:r[0],c:"sec"},r[1]])).replace("<table",`<table style="${px(x,y,w)}"`);
 const steps=(y,st="")=>`<div class="cvf" style="top:${y}px">${[["","2025·2026년 비교"],["pr","문제점과 원인"],["","개선 과제"],["gl","2027년 목표"]].map(x=>sb(...x)).join(AR())}</div>`;
 const qmon=y=>`<div class="qmon" style="top:${y}px">${[0,1,2,3].map(q=>`<div class="cl" data-b><div class="ch2">${tx("",q+1+"분기")}</div>${[0,1,2].map(j=>{const m=q*3+j;return `<div class="cd" data-b>${tx("tn",m+1+"월")}${tx("",T("c.m"+m,CM[m]))}</div>`}).join("")}</div>`).join("")}</div>`;
 const H=A.find(a=>a.id=="hr"),st=(y,a,n,b)=>`<div class="cd st" data-b style="top:${y}px">${tx("a",a)}${tx("n",n)}${tx("b",b)}</div>`,row=i=>{const c=H.cmp[i];return c?[T(`hr.c${i}.n`,c[0]),T(`hr.c${i}.b`,c[3],c[4]),"2025년 "+T(`hr.c${i}.a`,c[1],c[2])]:["","",""]};
 const sign=()=>{const L=String(val("c.sign",S0)).split("/").map(x=>x.trim().split(/\s+/));return pTable(L.map(()=>1),L.map(x=>h(x[0]||"")),[L.map(x=>({h:h(x.slice(1).join(" ")),c:"mid hw"}))]).replace("<table",`<table style="${px(340,370,600)}"`)};
 return `<article class="sl cv d${d}">${({
 A:()=>box(40,36,1200,648,"border:2px solid #111")+ttl(140,120,1000,100,48," ","text-align:center;justify-content:center")+slo(140,250,1000,18,"text-align:center")+sign()+`<div class="tx" data-b style="position:absolute;${px(340,540,600)}text-align:center;font-size:18pt">${T("c.day",D0)}</div>`+logo(522,606),
 B:()=>box(48,48,691,624)+logo(91,91)+ttl(91,202,614,144,44)+slo(91,362,600,18)+meta(91,478,604)+st(48,...row(0))+st(264,...row(4))+st(480,"관리 업무 분야",A.length+"개",A[0].n+"부터 "+A.at(-1).n+"까지"),
 C:()=>logo(48,52)+ttl(48,190,760,150,48)+slo(48,356,760,18)+meta(700,206,532)+steps(520),
 D:()=>logo(48,48)+ttl(48,140,600,150,46)+slo(48,304,600,16)+meta(700,156,532)+`<div class="mon" style="top:420px">${CM.map((m,i)=>sb("",`<div class="tn">${i+1}월</div><div>${T("c.m"+i,m)}</div>`)).join("")}</div>`,
 E:()=>logo(48,48)+ttl(48,150,1184,44,22," ")+slo(48,212,1184,50,"font-weight:700;line-height:1.3;min-height:260px")+meta(48,540,700),
 F:()=>logo(48,44)+ttl(48,112,600,140,40)+slo(48,262,600,16)+meta(700,120,532)+qmon(330),
 M:()=>box(48,40,1184,270)+logo(84,66)+ttl(84,124,560,134,40)+slo(84,264,560,16)+meta(660,112,536)+steps(330)+qmon(408)})[d]()}</article>`}

/* ── 시안 고르기 줄 ── */
let pkKey="",pkHtml="";
// 미리보기 그림: 종합은 표지, 분야는 그 시안다운 장
const i0=k=>cur=="sum"||cur=="all"?0:{A:1,B:0,C:1,D:4,E:0,F:4,M:5}[k];
function drawPicks(){const el=document.getElementById("pk");if(view!="out"){el.innerHTML="";return}
 const key=[cur,exOn,JSON.stringify(V)].join("|");if(key!=pkKey){pkKey=key;pkHtml=Object.entries(DS).map(([k,d])=>{let im;if(k=="W"){const p=(cur=="sum"||cur=="all"?sumPages():areaPages(A.find(a=>a.id==cur)))[0];im=`<article class="pg ${p[2]||""}" style="zoom:.16">${p[2]?p[0]:`<div class="bd">${p[0]}</div>`}</article>`}
  else im=withDesign(k,()=>{const{box,out}=layoutSlides(slidesOf(cur).slice(i0(k),i0(k)+1),exOn),e=out[0].el;e.style.zoom=.15;const t=e.outerHTML;box.remove();return t});
  return `<button class="pk" data-pk="${k}"><span class="im" inert>${im}</span><b>${k=="W"||k=="M"?"":k+". "}${d.t}</b>${d.d}</button>`}).join("")}
 if(el.dataset.key!=key||!el.innerHTML){el.innerHTML=pkHtml;el.dataset.key=key}
 el.querySelectorAll(".pk").forEach(b=>b.setAttribute("aria-pressed",b.dataset.pk==design))}
document.addEventListener("click",e=>{const p=e.target.closest(".pk");if(p)return setDesign(p.dataset.pk);
 // 출력 화면에서 글자를 누르면 쓰기 화면의 그 칸으로 간다
 const k=view=="out"&&e.target.closest("#m [data-k]")?.dataset.k;if(!k)return;const u=k.match(/^u(\d+)\./),id=u?DUTY[u[1]][0]:k.split(".")[0];cur=!/^\w+\.w$/.test(k)&&A.some(a=>a.id==id)?id:"sum";setView("write");draw();try{history.replaceState(null,"","#"+cur)}catch{}
 const t=document.querySelector(`#m [data-k="${k}"]`);if(t){t.scrollIntoView({block:"center"});t.focus({preventScroll:true})}});
