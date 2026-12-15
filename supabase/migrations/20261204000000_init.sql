-- nowtop 초기 테이블 설계
-- 읽기: 누구나(anon) 가능 / 쓰기: service_role 키(수집기)만 가능

-- 소스 ---------------------------------------------------------------
create table sources (
  id text primary key,                       -- google-trends, wikipedia, baidu, youtube, google-news
  enabled boolean not null default true
);

insert into sources (id) values
  ('google-trends'), ('wikipedia'), ('baidu'), ('youtube'), ('google-news');

-- 카테고리 -----------------------------------------------------------
create table categories (
  slug text primary key,
  name_en text not null,
  name_ko text not null,
  sort int not null
);

insert into categories (slug, name_en, name_ko, sort) values
  ('politics-society', 'Politics & Society', '정치·사회', 1),
  ('business', 'Business & Economy', '경제·비즈니스', 2),
  ('sports', 'Sports', '스포츠', 3),
  ('entertainment', 'Entertainment', '연예·방송', 4),
  ('music', 'Music', '음악', 5),
  ('games', 'Games', '게임', 6),
  ('tech-science', 'Tech & Science', 'IT·과학', 7),
  ('shopping', 'Shopping', '쇼핑', 8),
  ('lifestyle', 'Lifestyle', '라이프', 9),
  ('weather-disaster', 'Weather & Disasters', '날씨·재난', 10),
  ('other', 'Other', '기타', 11);

-- 키워드 사전 --------------------------------------------------------
create table keywords (
  id bigint generated always as identity primary key,
  slug text not null unique,                 -- 정규화된 키워드 (URL에 사용)
  text text not null,                        -- 처음 수집된 원문 표기
  lang text,                                 -- 원문 언어 추정 (en, ko, ja, zh ...)
  category text references categories (slug),
  is_sensitive boolean not null default false,
  ai_status text not null default 'pending'
    check (ai_status in ('pending', 'done', 'failed')),
  ai_attempts int not null default 0,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  appearance_count int not null default 0    -- 순위 목록에 등장한 횟수
);

create index keywords_last_seen_idx on keywords (last_seen_at desc);
create index keywords_category_idx on keywords (category);
create index keywords_ai_pending_idx on keywords (ai_status) where ai_status <> 'done';

-- 키워드 번역·설명 (언어별) -----------------------------------------
create table keyword_localizations (
  keyword_id bigint not null references keywords (id) on delete cascade,
  locale text not null,                      -- en, ko (추후 ja, zh ...)
  title text not null,                       -- 해당 언어로 번역된 키워드
  summary text,                              -- "왜 떴는지" 2~3줄
  model text,                                -- 생성에 사용한 AI 모델
  generated_at timestamptz not null default now(),
  primary key (keyword_id, locale)
);

-- 수집 실행 기록 -----------------------------------------------------
create table collection_runs (
  id bigint generated always as identity primary key,
  source_id text not null references sources (id),
  scope text,                                -- 국가 코드 또는 null(소스 전체)
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running'
    check (status in ('running', 'ok', 'failed', 'skipped')),
  item_count int not null default 0,
  error text
);

create index collection_runs_started_idx on collection_runs (started_at desc);

-- 순위 목록 (소스 × 지역 × 시각) -------------------------------------
create table snapshots (
  id bigint generated always as identity primary key,
  source_id text not null references sources (id),
  scope text not null,                       -- 국가 코드 (KR, US, CN ...)
  collected_at timestamptz not null,
  list_size int not null,
  run_id bigint references collection_runs (id),
  unique (source_id, scope, collected_at)
);

create index snapshots_scope_time_idx on snapshots (scope, collected_at desc);
create index snapshots_source_time_idx on snapshots (source_id, collected_at desc);

create table snapshot_items (
  snapshot_id bigint not null references snapshots (id) on delete cascade,
  rank int not null,
  keyword_id bigint not null references keywords (id),
  raw_title text not null,                   -- 소스에 표시된 원래 제목
  traffic text,                              -- 예: '200K+' (소스가 주는 경우만)
  url text,                                  -- 원본 링크 (유튜브 영상, 위키 문서 등)
  extra jsonb not null default '{}'::jsonb,
  primary key (snapshot_id, rank)
);

create index snapshot_items_keyword_idx on snapshot_items (keyword_id);

-- 관련 뉴스 (제목·출처·링크만, 본문 저장 금지) ----------------------
create table news_links (
  id bigint generated always as identity primary key,
  keyword_id bigint not null references keywords (id) on delete cascade,
  title text not null,
  publisher text,
  url text not null,
  published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  unique (keyword_id, url)
);

-- 전 세계 종합 순위 (수집마다 미리 계산) ----------------------------
create table global_rankings (
  computed_at timestamptz not null,
  rank int not null,
  keyword_id bigint not null references keywords (id),
  score numeric not null,
  country_count int not null,
  source_count int not null,
  primary key (computed_at, rank)
);

create index global_rankings_keyword_idx on global_rankings (keyword_id);

-- 목록 1개를 통째로 저장하는 함수 (하나의 트랜잭션: 실패하면 전부 취소) --
-- p_items: [{ rank, slug, text, lang, rawTitle, traffic, url, extra, news: [{title, publisher, url, publishedAt}] }]
create or replace function ingest_snapshot(
  p_source_id text,
  p_scope text,
  p_collected_at timestamptz,
  p_run_id bigint,
  p_items jsonb
) returns bigint
language plpgsql
set search_path = public
as $$
declare
  v_snapshot_id bigint;
  v_item jsonb;
  v_keyword_id bigint;
  v_news jsonb;
begin
  insert into snapshots (source_id, scope, collected_at, list_size, run_id)
  values (p_source_id, p_scope, p_collected_at, jsonb_array_length(p_items), p_run_id)
  returning id into v_snapshot_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into keywords (slug, text, lang, first_seen_at, last_seen_at, appearance_count)
    values (v_item->>'slug', v_item->>'text', v_item->>'lang', p_collected_at, p_collected_at, 1)
    on conflict (slug) do update
      set last_seen_at = greatest(keywords.last_seen_at, excluded.last_seen_at),
          appearance_count = keywords.appearance_count + 1
    returning id into v_keyword_id;

    insert into snapshot_items (snapshot_id, rank, keyword_id, raw_title, traffic, url, extra)
    values (
      v_snapshot_id,
      (v_item->>'rank')::int,
      v_keyword_id,
      v_item->>'rawTitle',
      v_item->>'traffic',
      v_item->>'url',
      coalesce(v_item->'extra', '{}'::jsonb)
    );

    for v_news in select * from jsonb_array_elements(coalesce(v_item->'news', '[]'::jsonb)) loop
      insert into news_links (keyword_id, title, publisher, url, published_at)
      values (
        v_keyword_id,
        v_news->>'title',
        v_news->>'publisher',
        v_news->>'url',
        (v_news->>'publishedAt')::timestamptz
      )
      on conflict (keyword_id, url) do nothing;
    end loop;
  end loop;

  return v_snapshot_id;
end;
$$;

revoke execute on function ingest_snapshot(text, text, timestamptz, bigint, jsonb) from public, anon, authenticated;
grant execute on function ingest_snapshot(text, text, timestamptz, bigint, jsonb) to service_role;

-- 수집기(service_role) 쓰기 권한
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- 보안: 읽기 전용 공개 ------------------------------------------------
-- collection_runs(오류 기록)는 공개하지 않는다: RLS만 켜고 정책 없음
alter table collection_runs enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'sources', 'categories', 'keywords', 'keyword_localizations',
    'snapshots', 'snapshot_items', 'news_links', 'global_rankings'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "public read" on %I for select to anon, authenticated using (true)', t);
    execute format('grant select on %I to anon, authenticated', t);
  end loop;
end;
$$;
