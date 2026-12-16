-- 유튜브 음악 카테고리 인기 영상 (같은 YouTube Data API)
insert into sources (id) values ('youtube-music') on conflict (id) do nothing;
