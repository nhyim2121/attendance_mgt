/** 직원별 근태 탭 (2026-12-13): [직원별 근태 | 잔업·수당 계산]. 달·직원은 그대로 넘긴다. 수당 탭은 시급이 들어 있어 관리자만 */
import Link from "next/link";

export default function PersonTabs({ on, month, emp, admin }: { on: "person" | "pay"; month?: string; emp?: string; admin: boolean }) {
  if (!admin) return null;
  const q = new URLSearchParams();
  if (month) q.set("month", month);
  if (emp) q.set("emp", emp);
  const qs = q.size ? `?${q}` : "";
  return (
    <nav className="ux-seg" role="tablist" aria-label="직원별 근태 보기">
      <Link href={`/person${qs}`} role="tab" aria-selected={on === "person"} className={on === "person" ? "on" : ""}>직원별 근태</Link>
      <Link href={`/pay${qs}`} role="tab" aria-selected={on === "pay"} className={on === "pay" ? "on" : ""}>잔업·수당 계산</Link>
    </nav>
  );
}
