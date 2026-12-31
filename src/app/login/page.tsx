import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import LoginForm from "./LoginForm";

export const metadata = { title: "로그인 · 근태관리통합시스템" };

/** 계정 유무. 데이터베이스에 연결하지 못한 것을 "계정 없음"으로 보여주지 않도록 따로 구분한다 */
async function accountState(): Promise<"ready" | "empty" | "down"> {
  const admin = createAdminClient();
  const [a, b] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("legacy_users").select("login_id", { count: "exact", head: true }),
  ]);
  if ((a.count ?? 0) + (b.count ?? 0) > 0) return "ready";
  const error = a.error ?? b.error;
  if (error || a.count === null || b.count === null) {
    console.error("로그인 화면: 데이터베이스 연결 실패", error?.message ?? "");
    return "down";
  }
  return "empty";
}

export default async function LoginPage() {
  await connection(); // 요청마다 계정 유무를 다시 확인
  const state = await accountState();
  return (
    <div className="login">
      <div className="card">
        <h1>근태관리통합시스템</h1>
        <p className="caption">CAPS 출입기록 · 하이웍스 근태 통합 관리</p>
        {state === "ready" ? <LoginForm /> : state === "down" ? (
          <div className="msg err">
            데이터베이스에 연결할 수 없습니다. 계정과 자료가 지워진 것은 아닙니다.
            {"\n\n"}잠시 뒤 이 화면을 새로고침하세요. 계속되면 관리자에게 알려 주세요.
          </div>
        ) : (
          <div className="msg warn">
            등록된 계정이 없습니다. 서버 PC의 프로젝트 폴더에서 관리자 계정을 먼저 만들어 주세요.
            {"\n\n"}<code>npm run add-user</code>{"\n\n"}만든 뒤 이 화면을 새로고침하세요.
          </div>
        )}
      </div>
    </div>
  );
}
