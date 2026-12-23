-- 제목 확인(collector/ai/label.ts)을 마친 이슈 번호. 검색어가 다른 이슈로 옮겨지면 값이 달라져 다시 확인한다
alter table keywords add column if not exists label_checked bigint;
