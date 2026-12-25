-- 수사·재판·의혹이 든 짧은 문구를 한 번 비운다. 순위에 있는 이슈는 다음 수집에서 다시 만들고 확인한다 (collector/ai/accuse.ts)
-- (고 조석래 회장의 사망과 관련해 의료진을 수사하는데 이름 옆에 "경찰 수사 진행"이라고 쓴 일)
create temp table accusing on commit drop as
  select distinct topic_id from topic_localizations
  where (locale = 'ko' and tagline ~ '수사|체포|기소|재판|혐의|의혹|구속|구형|선고|징역|유죄|피의|입건|압수수색|고소|고발|소송|사기|횡령|성폭|성추행|폭행|살인|살해|마약|음주운전|탄핵|징계|스캔들|논란|불륜')
     or (locale = 'en' and tagline ~* '\m(investigat|arrest|charged|indict|trial\M|alleg|accus|convict|sentenc|guilty|prison|jail|lawsuit|sued\M|sues\M|fraud|assault|murder|homicide|abuse|probe|scandal|suspect|detain|impeach|controvers|raid(ed|s)?\M|cheating)');
delete from topic_localizations where topic_id in (select topic_id from accusing) and locale not in ('en', 'ko');
update topic_localizations set tagline = null where topic_id in (select topic_id from accusing) and locale in ('en', 'ko');
