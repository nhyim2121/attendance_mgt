-- 인사 정보 (2026-12-04 인사관리 재구성): 직무·근무지·고용형태·직군·학력·병역·주소·비상연락망·퇴직 사유 등.
-- 개인 정보가 섞여 있어 민감 정보 표(관리자만)에 둔다. 칸 목록은 src/lib/인사노무/hrPeople.ts PROFILE_FIELDS.
alter table public.emp_private add column if not exists profile jsonb not null default '{}'::jsonb;
comment on column public.emp_private.profile is '인사 정보 (직무·근무지·고용형태·직군·학력·병역·주소·비상연락망 등)';
