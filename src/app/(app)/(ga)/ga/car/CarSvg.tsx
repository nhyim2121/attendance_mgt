/** 차 그림 (차량관리 홈·법인차량 대장 함께 씀) */
import type { CarKind } from "@/lib/총무/car";

export default function CarSvg({ kind, hex }: { kind: CarKind; hex: string }) {
  const body = {
    sedan: "M14 58 L30 40 Q38 32 52 31 L110 31 Q124 31 134 40 L152 52 Q168 54 170 62 L170 70 L10 70 L10 62 Q10 58 14 58Z",
    van: "M12 66 L12 30 Q12 20 24 20 L120 20 Q134 20 144 32 L164 50 Q170 54 170 62 L170 70 L12 70Z",
    truck: "M10 70 L10 34 L96 34 L96 70Z M100 70 L100 26 L138 26 Q146 26 152 36 L166 52 Q170 56 170 62 L170 70Z",
    suv: "M12 60 L26 34 Q32 26 46 26 L118 26 Q130 26 138 34 L156 50 Q170 52 170 60 L170 70 L12 70Z",
  }[kind];
  const win = kind === "truck" ? "M108 32 L136 32 Q142 32 146 38 L156 50 L108 50Z" : kind === "van" ? "M100 26 L122 26 Q132 26 140 36 L152 48 L100 48Z M30 26 L90 26 L90 46 L30 46Z" : "M40 36 L84 36 L84 50 L30 50Z M90 36 L118 36 Q126 36 132 42 L140 50 L90 50Z";
  return (
    <svg viewBox="0 0 180 90" aria-hidden>
      <ellipse cx="90" cy="80" rx="78" ry="5" fill="#0c399412" />
      <path d={body} fill={hex} stroke="#17213a55" strokeWidth="1.5" />
      <path d={win} fill="#cfe0ff" opacity=".9" />
      <circle cx="44" cy="70" r="12" fill="#17213a" /><circle cx="44" cy="70" r="5" fill="#cfd6e2" />
      <circle cx="140" cy="70" r="12" fill="#17213a" /><circle cx="140" cy="70" r="5" fill="#cfd6e2" />
    </svg>
  );
}
