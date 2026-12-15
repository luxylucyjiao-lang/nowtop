-- 이슈(topic) 묶음: 표기가 다른 키워드·영상 제목을 하나의 이슈로 묶고, 번역·설명은 이슈 단위로 저장한다.
-- 예) "Doom Vs Magneto | AVENGERS DOOMSDAY ...", "Avengers: Doomsday | New TV Spot" → 이슈 "Avengers: Doomsday"

create table topics (
  id bigint generated always as identity primary key,
  slug text not null unique,                 -- 영어 대표 이름의 정규화 (URL에 사용)
  name text not null,                        -- 영어 대표 이름
  category text references categories (slug),
  is_sensitive boolean not null default false,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table topic_localizations (
  topic_id bigint not null references topics (id) on delete cascade,
  locale text not null,                      -- en, ko (추후 ja, zh ...)
  title text not null,                       -- 그 언어로 쓴 이슈 이름
  summary text,                              -- 무엇인지·왜 떴는지 1~2문장
  model text,
  generated_at timestamptz not null default now(),
  primary key (topic_id, locale)
);

alter table keywords add column topic_id bigint references topics (id) on delete set null;
create index keywords_topic_idx on keywords (topic_id);

alter table global_rankings add column topic_id bigint references topics (id) on delete set null;

-- 키워드 단위 번역 테이블은 이슈 단위로 대체 (아직 비어 있음)
drop table keyword_localizations;

-- AI 결과를 한 번에 반영하는 함수 (하나의 트랜잭션)
-- p_items: [{ keywordId, topicSlug, topicName, category, sensitive, locales: { en: {title, summary}, ko: {...} } }]
-- p_failed: 이번에 처리 실패한 keyword id 목록 (3번 실패하면 'failed'로 표시)
create or replace function apply_ai_results(p_model text, p_items jsonb, p_failed bigint[] default '{}')
returns int
language plpgsql
set search_path = public
as $$
declare
  v_item jsonb;
  v_topic_id bigint;
  v_loc record;
  v_count int := 0;
begin
  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into topics (slug, name, category, is_sensitive)
    values (
      v_item->>'topicSlug',
      v_item->>'topicName',
      v_item->>'category',
      coalesce((v_item->>'sensitive')::boolean, false)
    )
    on conflict (slug) do update
      set last_seen_at = now(),
          category = coalesce(topics.category, excluded.category),
          is_sensitive = topics.is_sensitive or excluded.is_sensitive
    returning id into v_topic_id;

    update keywords
      set topic_id = v_topic_id,
          category = v_item->>'category',
          is_sensitive = coalesce((v_item->>'sensitive')::boolean, false),
          ai_status = 'done',
          ai_attempts = ai_attempts + 1
      where id = (v_item->>'keywordId')::bigint;

    -- 이슈 설명은 처음 만든 것을 유지 (이미 있으면 건너뜀)
    for v_loc in select key, value from jsonb_each(coalesce(v_item->'locales', '{}'::jsonb)) loop
      insert into topic_localizations (topic_id, locale, title, summary, model)
      values (v_topic_id, v_loc.key, v_loc.value->>'title', nullif(v_loc.value->>'summary', ''), p_model)
      on conflict (topic_id, locale) do nothing;
    end loop;

    v_count := v_count + 1;
  end loop;

  update keywords
    set ai_attempts = ai_attempts + 1,
        ai_status = case when ai_attempts + 1 >= 3 then 'failed' else ai_status end
    where id = any (p_failed);

  return v_count;
end;
$$;

revoke execute on function apply_ai_results(text, jsonb, bigint[]) from public, anon, authenticated;
grant execute on function apply_ai_results(text, jsonb, bigint[]) to service_role;

-- 권한: 공개 읽기 + 수집기 쓰기
alter table topics enable row level security;
alter table topic_localizations enable row level security;
create policy "public read" on topics for select to anon, authenticated using (true);
create policy "public read" on topic_localizations for select to anon, authenticated using (true);
grant select on topics, topic_localizations to anon, authenticated;
grant all on topics, topic_localizations to service_role;
grant usage, select on all sequences in schema public to service_role;
