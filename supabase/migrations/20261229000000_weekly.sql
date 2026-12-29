-- 주간 정리 (collector/weekly.ts): 월요일~일요일(UTC) 한 주에 한 줄. 이름·문구를 그때 것으로 얼려 둔다
create table weekly (
  week date primary key,                      -- 그 주의 월요일
  data jsonb not null,                        -- { issues: [...], sports: [...] } (lib/weekly.ts Week)
  closed boolean not null default false,      -- true면 더 고치지 않는다
  created_at timestamptz not null default now()
);
alter table weekly enable row level security;
grant all on weekly to service_role;
