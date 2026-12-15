-- 이슈 이름 옆에 붙는 "왜 떴는지" 짧은 문구 (예: "티저 예고편 공개", "8주년 이벤트")
-- 근거가 없으면 비워 둔다. 기존 권한(공개 읽기, 수집기 쓰기)이 그대로 적용된다.
alter table topic_localizations add column if not exists tagline text;
