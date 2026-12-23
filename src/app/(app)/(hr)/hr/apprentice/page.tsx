/** 일학습병행(도제) (2026-12-23): 따로 두지 않고 일일 현황의 [일학습병행(도제)] 칸에서 대시보드·일정·근태를 함께 본다. 예전 주소는 그리로 보낸다. */
import { redirect } from "next/navigation";

export default function ApprenticePage() {
  redirect("/daily?tab=doje");
}
