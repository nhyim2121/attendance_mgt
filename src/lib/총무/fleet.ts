/** 01 총무관리 › 차량관리 › 법인차량 대장 (/ga/car/fleet, 2026-12-17 시안 'F 서류 점검표 + C 차 한 대' 적용).
 *  위 = 차 × 서류 점검표(보험·검사 상태 포함), 아래 = 고른 차 한 대(서류함·기본·보험·검사·정비).
 *  자료 = 차량관리 홈과 같은 대장 4개 + 차량 줄 첨부(ga_files 'lg:<id>/<칸>'). 서버 전용. */
import "server-only";
import type { Row } from "@/lib/대장/logic";
import { loadBooks } from "@/lib/대장/store";
import { loadFiles, type GaFile } from "@/lib/총무/mail";
import { todayKst } from "@/lib/time";
import { buildCarHome, type CarCard, type CarFix, type CarHomeData, type CarPay } from "./car";
import { kindOfRef } from "./fleetDocs";

export interface FleetDoc { id: number; kind: string; name: string; mime: string; size: number; at: string }
export interface DocCheck { need: number; have: number; miss: string[]; polNeed: number[]; regOld: boolean }
export interface FleetCar extends CarCard {
  vtype: string; seats: string; vin: string; firstReg: string; price: number;
  docs: FleetDoc[]; pays: CarPay[]; fixes: CarFix[]; check: DocCheck;
}
export interface FleetData { today: string; cars: FleetCar[]; years: number[]; hrefs: CarHomeData["hrefs"] }

const num = (s?: string) => Number(String(s ?? "").replace(/[^\d.-]/g, "")) || 0;
const pk = (p: string) => p.replace(/\s+/g, "");

export async function loadFleet(): Promise<FleetData> {
  const rows = await loadBooks(["vehicles", "vehpay", "vehfix", "drivelog"]);
  const files = await loadFiles("lg:");
  return buildFleet(rows, files, todayKst());
}

/** 꼭 있어야 할 서류: 등록증(검사 만기가 살아 있는 것) · 견적서나 계약서 · 대금 영수증 · 보험료를 낸 해마다 보험증권 */
export function checkDocs(c: Pick<CarCard, "inspEnd">, docs: FleetDoc[], pays: CarPay[], today: string): DocCheck {
  const has = (k: string) => docs.some((d) => d.kind === k);
  const regOld = !c.inspEnd || c.inspEnd < today;
  const polNeed = [...new Set(pays.map((p) => +p.day.slice(0, 4)))].sort();
  const items: [boolean, string][] = [
    [has("reg") && !regOld, has("reg") ? "새 자동차등록증 (검사 만기 확인)" : "자동차등록증"],
    [has("est") || has("con"), "견적서·계약서"],
    [has("rcp"), "대금 영수증"],
    ...polNeed.map((y): [boolean, string] => [has(`pol-${y}`), `${y}년 보험증권`]),
  ];
  const miss = items.filter(([ok]) => !ok).map(([, t]) => t);
  return { need: items.length, have: items.length - miss.length, miss, polNeed, regOld };
}

export function buildFleet(rows: Row[], files: Map<string, GaFile[]>, today: string): FleetData {
  const home = buildCarHome(rows, today);
  const vrow = new Map(rows.filter((r) => r.book === "vehicles").map((r) => [r.id, r.data]));
  const byCar = new Map<number, FleetDoc[]>();
  for (const [ref, list] of files) {
    const m = ref.match(/^lg:(\d+)(\/|$)/);
    if (!m || !vrow.has(+m[1])) continue;
    const kind = kindOfRef(ref);
    for (const f of list) (byCar.get(+m[1]) ?? byCar.set(+m[1], []).get(+m[1])!).push({ id: f.id, kind, name: f.fileName, mime: f.mime, size: f.size, at: f.createdAt.slice(0, 10) });
  }
  const cars: FleetCar[] = home.cars.map((c) => {
    const d = vrow.get(c.id) ?? {};
    const docs = (byCar.get(c.id) ?? []).sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, "ko"));
    const pays = home.pays.filter((p) => pk(p.plate) === pk(c.plate));
    const fixes = home.fixes.filter((f) => pk(f.plate) === pk(c.plate));
    return {
      ...c, vtype: d.vtype ?? "", seats: d.seats ?? "", vin: d.vin ?? "", firstReg: d.firstReg ?? "", price: num(d.price),
      docs, pays, fixes, check: checkDocs(c, docs, pays, today),
    };
  });
  // 보험증권 칸: 가장 이른 해(납부·증권) ~ 올해
  const ys = cars.flatMap((c) => [...c.check.polNeed, ...c.docs.filter((x) => x.kind.startsWith("pol-")).map((x) => +x.kind.slice(4))]);
  const thisY = +today.slice(0, 4);
  const y0 = Math.min(thisY, ...ys);
  const years = Array.from({ length: thisY - y0 + 1 }, (_, i) => y0 + i);
  return { today, cars, years, hrefs: home.hrefs };
}
