/** 접견실 전시품 명판: 한글 명칭 → 영문 명칭 제안 (2026-12-16).
 *  1) 같은 명칭이 이미 있으면 그 영문 (사람이 고친 값이 그대로 이어짐)
 *  2) 없으면 부품 용어표로 바꿈 — 긴 말부터 맞추고(예: '고정자 성형 코일' 통째로), 괄호 안은 괄호로, '(축 포함)'은 'with Shaft'
 *  3) 표에 없는 한글은 그대로 두고 unknown으로 알려 줌 → 화면에서 '확인 필요'
 *  제안일 뿐, 사람이 고친 영문은 덮어쓰지 않는다 (ShowcaseDesk). */

/** 용어표: 띄어쓰기 없이 비교. 여러 낱말 묶음(어순이 영어와 다른 것)은 통째로 넣어 둔다. */
const TERMS: Record<string, string> = {
  // 묶음 (어순·관용 표현)
  고정자성형코일: "Form-wound Stator Coil", 성형코일: "Form-wound Coil", 고압전동기: "High-voltage Motor", 저압전동기: "Low-voltage Motor",
  유도전동기: "Induction Motor", 동기전동기: "Synchronous Motor", 동기릴럭턴스전동기: "Synchronous Reluctance Motor", 동기릴럭턴스: "Synchronous Reluctance",
  영구자석전동기: "Permanent Magnet Motor", 구동모터: "Traction Motor", 견인전동기: "Traction Motor",
  절연완료: "Insulated", 절연전: "Before Insulation", 절연후: "After Insulation", 코로나방지처리: "Corona Protection", 코로나방지: "Corona Protection",
  평각동선: "Rectangular Copper Conductor", 동부스바: "Copper Busbar", 측온저항체: "RTD", 슬롯측온저항체: "Slot RTD", 보호관형: "Sheathed",
  온도센서: "Temperature Sensor", 열전대: "Thermocouple", 리드선: "Lead Wire", 리드케이블: "Lead Cable", 인출선: "Lead Cable",
  반도전성테이프: "Semi-conductive Tape", 반도전성: "Semi-conductive", 마이카테이프: "Mica Tape", 수축테이프: "Shrink Tape",
  전기강판: "Electrical Steel", 타발품: "Lamination", 자속장벽형: "Flux Barrier", 자속장벽: "Flux Barrier", 냉각구멍형: "Cooling Hole Type",
  개방슬롯: "Open Slot", 반폐슬롯: "Semi-closed Slot", 폐슬롯: "Closed Slot", 농형회전자: "Squirrel-cage Rotor", 농형: "Squirrel-cage",
  단자대: "Terminal Block", 단자함: "Terminal Box", 단자박스: "Terminal Box", 단자함일체형: "with Terminal Box", 일체형: "Integrated",
  원통롤러베어링: "Cylindrical Roller Bearing", 볼베어링: "Ball Bearing", 구름베어링: "Rolling Bearing", 슬리브베어링: "Sleeve Bearing", 미끄럼베어링: "Sleeve Bearing",
  절연부싱: "Insulating Bushing", 엔드브래킷: "End Bracket", 접속링: "Connection Ring", 지지애자: "Support Insulator", 스페이스히터: "Space Heater",
  다이얼온도계: "Dial Thermometer", 원격식: "Remote Type", 완성품: "Assembled", 엔드링: "End Ring", 도체바: "Rotor Bar", 냉각팬: "Cooling Fan",
  팬커버: "Fan Cover", 오일씰: "Oil Seal", 진공함침: "VPI", 헤어핀코일: "Hairpin Coil", 영구자석: "Permanent Magnet", 고효율: "High-efficiency",
  전기차: "EV", 다이캐스팅: "Die-cast", 절연지: "Insulation Paper", 슬롯웨지: "Slot Wedge",
  // 낱말
  고정자: "Stator", 회전자: "Rotor", 전동기: "Motor", 모터: "Motor", 발전기: "Generator", 철심: "Core", 코어: "Core", 프레임: "Frame", 조립: "Assembly",
  코일: "Coil", 권선: "Winding", 축: "Shaft", 샤프트: "Shaft", 슬롯: "Slot", 절연: "Insulation", 테이프: "Tape", 마이카: "Mica", 동선: "Copper Wire",
  부스바: "Busbar", 센서: "Sensor", 온도계: "Thermometer", 실리콘: "Silicone", 리드: "Lead", 케이블: "Cable", 전선: "Wire", 와이어: "Wire",
  고압: "High-voltage", 저압: "Low-voltage", 대형: "Large", 중형: "Medium", 소형: "Small", 냉각: "Cooling", 구멍: "Hole", 레일: "Rail",
  황동: "Brass", 구리: "Copper", 동: "Copper", 알루미늄: "Aluminum", 강: "Steel", 링: "Ring", 베어링: "Bearing", 롤러: "Roller", 원통: "Cylindrical",
  부싱: "Bushing", 테프론: "PTFE", 브래킷: "Bracket", 접속: "Connection", 애자: "Insulator", 에폭시: "Epoxy", 히터: "Heater", 시즈: "Sheath",
  폴리에스터: "Polyester", 수축: "Shrink", 단자: "Terminal", 팬: "Fan", 커버: "Cover", 하우징: "Housing", 키: "Key", 자석: "Magnet", 바: "Bar",
  주물: "Casting", 인버터: "Inverter", 엔코더: "Encoder", 인코더: "Encoder", 브레이크: "Brake", 감속기: "Gear Reducer", 기어: "Gear",
  볼트: "Bolt", 너트: "Nut", 와셔: "Washer", 가스켓: "Gasket", 패킹: "Gasket", 씰: "Seal", 그리스: "Grease", 니플: "Grease Nipple", 명판: "Nameplate",
  접지: "Grounding", 바니시: "Varnish", 함침: "Impregnation", 견본: "Sample", 시편: "Specimen", 단면: "Cross-section", 모형: "Model", 단면모형: "Cutaway Model",
  프리미엄: "Premium", 동기: "Synchronous", 릴럭턴스: "Reluctance", 유도: "Induction", 헤어핀: "Hairpin", 웨지: "Wedge", 쐐기: "Wedge",
  보호관: "Protection Tube", 방지: "Protection", 처리: "Treatment", 부품: "Part", 부속: "Accessory", 세트: "Set", 원격: "Remote",
  시제품: "Prototype", 지지: "Support", 온도: "Temperature", 개방: "Open", 반폐: "Semi-closed", 엔드: "End", 스페이스: "Space", 다이얼: "Dial",
  평각: "Rectangular", 코로나: "Corona", 자속: "Flux", 장벽: "Barrier", 성형: "Form-wound", 완료: "Completed", 전시용: "Display", 실물: "Actual",
  단상: "Single-phase", 방폭: "Explosion-proof", 방폭형: "Explosion-proof", 수냉: "Water-cooled", 공냉: "Air-cooled", 전폐형: "TEFC",
  // 이음말·끝말 (앞 낱말이 표에 없을 때만 이렇게 쪼개짐)
  와: "and", 과: "and", 및: "and", 형: "Type", 식: "Type", 용: "", 의: "",
};
const KEYS = Object.keys(TERMS).sort((a, b) => b.length - a.length);
const HANGUL = /[가-힣]/;

export type EnSuggest = { en: string; unknown: string[]; from: "same" | "terms" | "" };

/** 한 덩어리(괄호 밖이나 안)를 용어표로 바꿈. 이어진 한글 낱말은 붙여서 긴 말부터 맞춤('고정자 성형 코일' → 통째로),
 *  표에 없는 글자는 원래 띄어쓰기 단위로 모아 unknown에 넣음. 영문·숫자·모델명은 그대로. */
function words(src: string, unknown: string[]): string {
  const out: string[] = [];
  const toks = src.replace(/·/g, " 및 ").split(/[\s,/]+/).filter(Boolean);
  let i = 0;
  while (i < toks.length) {
    if (!HANGUL.test(toks[i])) { out.push(toks[i++]); continue; }
    // 한글 낱말이 이어지는 동안 붙임 (낱말 경계 위치는 기억)
    let s = "", bounds = new Set<number>();
    while (i < toks.length && HANGUL.test(toks[i]) && /^[가-힣]+$/.test(toks[i])) { s += toks[i++]; bounds.add(s.length); }
    if (!s) { // 한글+영문이 섞인 낱말(예: 3상모터) — 글자 단위로
      s = toks[i++]; bounds = new Set([s.length]);
    }
    let pos = 0, miss = "";
    const flush = () => { if (miss) { unknown.push(miss); out.push(miss); miss = ""; } };
    while (pos < s.length) {
      const rest = s.slice(pos);
      if (!HANGUL.test(rest[0])) { flush(); const m = rest.match(/^[^가-힣]+/)![0]; out.push(m); pos += m.length; continue; }
      const k = KEYS.find((x) => rest.startsWith(x));
      if (k) { flush(); if (TERMS[k]) out.push(TERMS[k]); pos += k.length; if (bounds.has(pos)) flush(); continue; }
      miss += rest[0]; pos++;
      if (bounds.has(pos)) flush();
    }
    flush();
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}

/** 앞에 붙는 말 하나 → 띄어 쓴 한 단어씩 첫 글자 크게 (and·with·for는 작게) */
const title = (s: string) => s.split(" ").map((w) => (/^(and|with|for|of)$/i.test(w) ? w.toLowerCase() : w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");

export function suggestEn(name: string, same?: Map<string, string>): EnSuggest {
  const n = name.trim().replace(/\s+/g, " ");
  const n2 = n.replace(/(\d)\s*상/g, "$1-phase"); // 3상 → 3-phase
  if (!n) return { en: "", unknown: [], from: "" };
  const hit = same?.get(n);
  if (hit) return { en: hit, unknown: [], from: "same" };
  if (!HANGUL.test(n2)) return { en: n2, unknown: [], from: "terms" };
  const unknown: string[] = [];
  const main = n2.replace(/\([^)]*\)/g, " ").trim();
  const inner = [...n2.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim()).filter(Boolean);
  let en = title(words(main, unknown));
  // '고압전동기 고정자 코일' → 'Stator Coil for High-voltage Motor' (전동기가 앞에서 꾸밀 때)
  const mm = en.match(/^((?:High-voltage |Low-voltage |Induction |Synchronous )?Motor) (.+)$/);
  if (mm) en = `${mm[2]} for ${mm[1]}`;
  const paren: string[] = [];
  for (const p of inner) {
    if (/포함$/.test(p)) { en += ` with ${title(words(p.replace(/포함$/, ""), unknown))}`; continue; } // (축 포함) → with Shaft
    const w = words(p, unknown);
    if (/^with /i.test(w)) { en += ` ${title(w)}`; continue; } // (단자함 일체형) → with Terminal Box
    const t = p.split(/\s*,\s*/).map((x) => title(words(x, []))).join(", ");
    if (t && !en.toLowerCase().includes(t.toLowerCase())) paren.push(t); // (RTD)·(리드 케이블)처럼 앞과 같으면 뺌
  }
  if (paren.length) en += ` (${paren.join("; ")})`;
  return { en: en.replace(/\s+/g, " ").trim(), unknown: [...new Set(unknown)], from: "terms" };
}
