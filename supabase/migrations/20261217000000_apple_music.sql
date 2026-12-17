-- 애플 뮤직 "가장 많이 재생된 곡" 차트 (Apple 공식 공개 피드). 트렌드 콘텐츠 출처
insert into sources (id) values ('apple-music') on conflict (id) do nothing;
