/** 2026 에쓰엔 송년회 초대장 · 참석 조사 — 구글 시트에 붙은 앱스 스크립트.
 *  통합관리 사이트(01 총무관리 › 일반행정 › 사내 행사)에서 복사한 그대로 붙여 넣으세요. KEY·마감은 사이트가 채워 줍니다.
 *  - 링크(웹 앱 주소)를 열면 초대장 + 답하기 화면 (로그인 없음)
 *  - 답은 이 시트의 '응답' 탭에 한 줄씩 (같은 소속·이름으로 다시 보내면 그 줄을 고침)
 *  - 사이트는 ?mode=data&key=KEY 로 답을 읽어 감 (KEY를 모르면 읽을 수 없음) */
const KEY = "__KEY__";
const DEADLINE = new Date("__DEADLINE__:00+09:00");
const COLS = ["보낸 때", "소속", "부서", "이름", "참석", "가족 수", "가족 이름(관계)", "남길 말"];

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.mode === "data") {
    const out = p.key === KEY
      ? { ok: true, deadline: DEADLINE.toISOString(), rows: readRows_() }
      : { ok: false, error: "열쇠(KEY)가 맞지 않습니다" };
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  }
  const t = HtmlService.createTemplateFromFile("Index");
  t.closed = isClosed_();
  return t.evaluate()
    .setTitle("2026 에쓰엔 송년회 초대장")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function isClosed_() { return new Date().getTime() > DEADLINE.getTime(); }

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSpreadsheetTimeZone() !== "Asia/Seoul") ss.setSpreadsheetTimeZone("Asia/Seoul");
  let sh = ss.getSheetByName("응답");
  if (!sh) {
    sh = ss.insertSheet("응답");
    sh.appendRow(COLS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COLS.length).setFontWeight("bold").setBackground("#f3e6ea");
  }
  return sh;
}

const norm_ = (s) => String(s || "").replace(/\s+/g, "");

function readRows_() {
  const v = sheet_().getDataRange().getValues();
  v.shift();
  return v.filter((r) => r[3]).map((r) => ({
    t: r[0] instanceof Date ? Utilities.formatDate(r[0], "Asia/Seoul", "yyyy-MM-dd HH:mm") : String(r[0]).replace(/^'/, ""),
    g: String(r[1]), d: String(r[2]), n: String(r[3]), a: String(r[4]),
    k: Number(r[5]) || 0, c: String(r[6] || ""), m: String(r[7] || ""),
  }));
}

/** 초대장 화면에서 부름: r = { g 소속, d 부서, n 이름, a 참석|불참, c [[이름, 관계]...], m 남길 말 } */
function submit(r) {
  if (isClosed_()) throw new Error("마감되었습니다. 마감 후에는 불참으로 처리됩니다.");
  const g = String(r.g || "").trim(), n = String(r.n || "").trim(), a = r.a === "불참" ? "불참" : "참석";
  if (!n || !g) throw new Error("이름과 소속을 넣어 주세요.");
  const comps = a === "참석" && Array.isArray(r.c) ? r.c.slice(0, 10) : [];
  // 보낸 때는 한국 시각 글자로 (시트 시간대와 상관없이 그대로 보이게)
  const row = ["'" + Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm"), g, g === "본사" ? String(r.d || "") : "", n, a, comps.length,
    comps.map((c) => (String(c[0] || "").trim() || "이름 없음") + "(" + String(c[1] || "") + ")").join(", "),
    String(r.m || "").slice(0, 300)];
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = sheet_();
    const v = sh.getDataRange().getValues();
    let at = -1;
    for (let i = 1; i < v.length; i++) if (norm_(v[i][1]) === norm_(g) && norm_(v[i][3]) === norm_(n)) at = i + 1;
    if (at > 0) sh.getRange(at, 1, 1, row.length).setValues([row]);
    else sh.appendRow(row);
    return { again: at > 0 };
  } finally {
    lock.releaseLock();
  }
}
