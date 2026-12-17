-- 시리즈 묶기: 이슈(topic)가 속한 상위 시리즈 (예: "Avengers: Doomsday" → "Avengers")
-- 한 단계만 쓴다 (시리즈의 상위는 두지 않는다). series_checked: AI가 시리즈 여부를 이미 확인했는지
alter table topics
  add column if not exists parent_id bigint references topics(id) on delete set null,
  add column if not exists series_checked boolean not null default false;
create index if not exists topics_parent_id_idx on topics (parent_id);
