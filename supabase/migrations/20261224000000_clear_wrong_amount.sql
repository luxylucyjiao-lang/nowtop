-- 금액을 잘못 옮긴 설명 두 개를 한 번 비운다 (앞으로는 collector/ai/numbers.ts 가 막는다)
-- 최태원: 뉴스는 9440억 원인데 9조 4400억 원으로, 영화 King: 뉴스는 60크로르 루피인데 60억 원으로 썼다
delete from topic_localizations where topic_id in (select id from topics where slug in ('choi-tae-won', 'king-2027-film')) and locale not in ('en', 'ko');
update topic_localizations set summary = null, tagline = '' where topic_id in (select id from topics where slug in ('choi-tae-won', 'king-2027-film'));
-- 가족·출연작의 소식을 본인의 별세로 쓴 문구를 지운다 (앞으로는 collector/ai/death.ts 가 막는다)
delete from topic_localizations where topic_id in (select id from topics where slug in ('scott-eastwood', 'chang-chia-hsuan', 'space-cowboys-film')) and locale not in ('en', 'ko');
update topic_localizations set summary = null, tagline = '' where topic_id in (select id from topics where slug in ('scott-eastwood', 'chang-chia-hsuan', 'space-cowboys-film'));
-- 영어 자리에 한국어로 저장된 문구는 다시 만든다
update topic_localizations set tagline = null where locale = 'en' and tagline ~ '[가-힣]' and title !~ '[가-힣]';
