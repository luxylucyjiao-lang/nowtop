-- 인터넷 주소 ".xxx"와 영화 "XXX"가 점을 지운 이름이 같아서 한 이슈로 섞였다. 나눈다 (앞으로는 collector/normalize.ts 가 구분한다)
update keywords set slug = 'dot-xxx' where slug = 'xxx' and text = '.xxx';
update topics set slug = 'dot-xxx', is_sensitive = true where slug = 'xxx' and name = '.xxx';
-- 이 이슈에 묶인 "Beeg"(위키백과의 동음이의 문서, 성인 사이트 이름)도 숨긴다
update keywords set is_sensitive = true where slug = 'beeg' and topic_id = (select id from topics where slug = 'dot-xxx');
-- 2002년 영화는 자기 이슈로
insert into topics (slug, name, category, series_checked)
  select 'xxx-2002-film', 'XXX (2002 film)', 'entertainment', true
  where exists (select 1 from keywords where slug = 'xxx-2002-film')
  on conflict (slug) do nothing;
insert into topic_localizations (topic_id, locale, title)
  select t.id, v.locale, v.title from topics t, (values ('en', 'XXX (2002 film)'), ('ko', '트리플 엑스 (2002년 영화)')) as v(locale, title)
  where t.slug = 'xxx-2002-film' on conflict (topic_id, locale) do nothing;
update keywords set topic_id = (select id from topics where slug = 'xxx-2002-film'), category = 'entertainment' where slug = 'xxx-2002-film';
update topics set last_seen_at = now() where slug = 'xxx-2002-film';
-- 2017년 영화의 정식 이름
update topics set name = 'XXX: Return of Xander Cage' where slug = 'triple-x-2017-film';
update topic_localizations set title = 'XXX: Return of Xander Cage' where locale = 'en' and topic_id = (select id from topics where slug = 'triple-x-2017-film');
update topic_localizations set title = '트리플 엑스 리턴즈' where locale = 'ko' and topic_id = (select id from topics where slug = 'triple-x-2017-film');
-- 세 편을 영화 시리즈로 잇는다. 그 밖의 잘못된 연결은 collector/ai/series.ts dropWrongLinks 가 끊는다
update topics set parent_id = (select id from topics where slug = 'xxx-film-series')
  where slug in ('xxx-2002-film', 'triple-x-2017-film', 'xxx-state-of-the-union')
  and exists (select 1 from topics where slug = 'xxx-film-series' and parent_id is null and category in ('entertainment', 'games'));
