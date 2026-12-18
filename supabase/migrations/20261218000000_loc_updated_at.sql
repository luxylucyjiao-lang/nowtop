-- 이슈 설명(topic_localizations)이 바뀐 시각. 수집기가 데이터 파일(lib/bundle.ts)을 만들 때
-- 바뀐 이슈의 설명만 다시 읽어 Supabase 전송량을 줄인다 (2026-12 무료 전송량 초과 대책).
-- 문구 수정·번역 삭제처럼 generated_at 이 안 바뀌는 경우도 잡으려고 트리거로 기록한다
alter table topics add column if not exists loc_updated_at timestamptz not null default now();

create or replace function touch_topic_loc() returns trigger
language plpgsql as $$
begin
  update topics set loc_updated_at = now() where id = coalesce(new.topic_id, old.topic_id);
  return null;
end $$;

drop trigger if exists topic_localizations_touch on topic_localizations;
create trigger topic_localizations_touch
  after insert or update or delete on topic_localizations
  for each row execute function touch_topic_loc();
