-- 총무 › 문서관리: 문서 수발 대장을 세 대장으로 나눔 (2026-12-21)
--   doc = 공문서 수발대장, post = 우편물 관리대장, fax = 팩스 관리대장
-- 번호는 대장마다 따로 (2026-공문-수신-001, 2026-우편-발신-001, 2026-팩스-수신-001).
alter table public.ga_mail add column if not exists book text not null default 'doc';
alter table public.ga_mail drop constraint if exists ga_mail_book_check;
alter table public.ga_mail add constraint ga_mail_book_check check (book in ('doc', 'post', 'fax'));
alter table public.ga_mail add column if not exists pages integer;   -- 팩스 매수
-- 예전 줄은 종류로 나눔
update public.ga_mail set book = 'fax' where kind = '팩스' and book = 'doc';
update public.ga_mail set book = 'post' where kind in ('우편', '등기', '택배') and book = 'doc';
alter table public.ga_mail drop constraint if exists ga_mail_dir_year_seq_key;
alter table public.ga_mail drop constraint if exists ga_mail_book_dir_year_seq_key;
alter table public.ga_mail add constraint ga_mail_book_dir_year_seq_key unique (book, dir, year, seq);
create index if not exists ga_mail_book_idx on public.ga_mail (book, year);
