/** 직원별 시트 엑셀·ZIP 내려받기. 주소의 필터(월·부서·직원)는 화면과 같다. */
import type { NextRequest } from "next/server";
import { currentUser } from "@/lib/auth";
import { buildWorkbook, buildZip, safeSheetName } from "@/lib/인사노무/splitter";
import { addLedgerSheet } from "@/lib/인사노무/payExcel";
import { personMonth } from "@/lib/인사노무/personMonth";
import { monthCats } from "@/lib/인사노무/overtimePay";
import { ruleFor } from "@/lib/config";
import { sheetData, summaryRows } from "../../(app)/(hr)/sheets/compute";

export async function GET(req: NextRequest) {
  if (!(await currentUser())) return new Response("로그인이 필요합니다.", { status: 401 });
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const d = await sheetData(sp);
  if (d.empty) return new Response("선택한 조건에 맞는 기록이 없습니다.", { status: 404 });

  // 근무 확인부(한 달 전체와 같은 모양)를 맨 앞 시트로: 한 달을 고른 직원별 저장
  const month = /^\d{4}-\d{2}$/.test(String(sp.month ?? "")) ? String(sp.month) : "";
  const pm = month && (sp.kind === "one" || sp.kind === "zip") ? await personMonth(month) : null;
  const first = (emp: string): Parameters<typeof buildWorkbook>[0]["first"] => {
    if (!pm) return undefined;
    const { mine, me, ledger, close } = pm.build(emp);
    const dept = [me?.dept || mine[0]?.dept, me?.rank].filter(Boolean).join(" ");
    const cats = monthCats(pm.build(emp).rows, ruleFor(pm.rule, emp), pm.holidays); // 수당 기준 칸 (화면·인쇄와 같음)
    return (wb, used) => addLedgerSheet(wb, safeSheetName("근무 확인부", used), { emp, dept, month, rows: ledger(), close, cats });
  };

  let body: Buffer, name: string, type: string;
  const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (sp.kind === "one") {
    // 근태 기입 화면: 직원 한 명의 그 달 시트 하나
    const emp = String(sp.emp ?? "");
    if (!d.emps.includes(emp)) return new Response("그 직원의 기록이 없습니다.", { status: 404 });
    body = await buildWorkbook({
      records: d.f!.records.filter((r) => r.emp === emp), days: d.days, employees: [emp], rule: d.rule, label: d.label, includeRaw: false, first: first(emp),
    });
    [name, type] = [`${d.label} ${emp} 근태.xlsx`, XLSX];
  } else if (sp.kind === "zip") {
    body = await buildZip(d.f!.records, d.days, d.emps, d.rule, d.label, first);
    [name, type] = [`${d.label} 직원별 근태.zip`, "application/zip"];
  } else {
    body = await buildWorkbook({
      records: d.f!.records, days: d.days, employees: d.emps, rule: d.rule, summary: summaryRows(d.summary), label: d.label,
    });
    [name, type] = [`${d.label} 근태현황.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
  }
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="export"; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}
