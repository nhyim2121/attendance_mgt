/** 기술자·자격증 관리 위쪽 탭 (인사관리 안 묶음) */
import Link from "next/link";

const TABS: [string, string][] = [
  ["/hr/tech", "홈"],
  ["/hr/tech/certs", "자격증 현황"],
  ["/hr/tech/roles", "선임 현황"],
  ["/hr/tech/grade", "업종별 기술자"],
  ["/hr/qual", "정비적격심사 등급"],
  ["/hr/b/licenses", "자격증·선임 대장"],
];

export default function TechTabs({ at }: { at: string }) {
  return (
    <nav className="tk-tabs noprint" aria-label="기술자·자격증 관리">
      {TABS.map(([href, label]) => <Link key={href} href={href} className={href === at ? "on" : undefined} aria-current={href === at ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}

export const dot = (d: string) => (d ? d.replaceAll("-", ".") : "");
/** 오늘부터 며칠 남았나 (지났으면 음수) */
export function dday(d: string, today: string): number | null {
  if (!d) return null;
  return Math.round((Date.parse(d) - Date.parse(today)) / 86400000);
}
export const ddayText = (n: number | null) => (n === null ? "" : n < 0 ? `${-n}일 지남` : n === 0 ? "D-day" : `D-${n}`);
export const ddayCls = (n: number | null) => (n === null ? "" : n < 0 ? "bad" : n <= 30 ? "bad" : n <= 90 ? "warn" : "");
