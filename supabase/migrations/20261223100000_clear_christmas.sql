-- "Christmas"는 넓은 낱말인데 인도의 학교 지침 이야기가 설명으로 남아 있어 한 번 비운다 (앞으로는 collector/ai/label.ts 가 비운다)
delete from topic_localizations where topic_id = (select id from topics where slug = 'christmas') and locale not in ('en', 'ko');
update topic_localizations set summary = null, tagline = '' where topic_id = (select id from topics where slug = 'christmas');
