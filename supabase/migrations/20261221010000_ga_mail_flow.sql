-- 공문서 수발대장 E안 (2026-12-21): 받은 공문의 처리 흐름 접수 → 담당 → 처리 → 완료
--   stage: 접수 / 담당 / 처리 / 완료 (받은 공문만, 비면 status로 짐작: 완료면 완료, 아니면 처리)
--   status(처리 중/완료)는 stage에 맞춰 같이 바꿈 → 홈·대시보드의 '처리 중'은 그대로
alter table public.ga_mail add column if not exists stage text;
alter table public.ga_mail drop constraint if exists ga_mail_stage_check;
alter table public.ga_mail add constraint ga_mail_stage_check check (stage is null or stage in ('접수', '담당', '처리', '완료'));
alter table public.ga_mail add column if not exists owner text not null default '';        -- 담당: '공사팀 김과장'
alter table public.ga_mail add column if not exists need_reply boolean not null default true; -- 회신 필요 / 참고만
alter table public.ga_mail add column if not exists assigned_on date;  -- 담당 정한 날
alter table public.ga_mail add column if not exists started_on date;   -- 처리 시작한 날
alter table public.ga_mail add column if not exists done_on date;      -- 완료한 날
