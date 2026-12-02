-- 잔업·수당 계산용 통상시급 (직원마다 다름). 직원 민감 정보 표에 두어 관리자만 본다.
alter table public.emp_private add column if not exists hourly integer;
comment on column public.emp_private.hourly is '통상시급 (원) — 잔업시간 및 수당계산서';
