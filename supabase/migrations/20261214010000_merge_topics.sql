-- 같은 이슈로 판단된 topic들을 하나로 합치는 함수 (하나의 트랜잭션)
-- p_groups: [{ "keep": 12, "merge": [15, 18] }]  → 15, 18번을 12번으로 합치고 15, 18번은 삭제
create or replace function merge_topics(p_groups jsonb)
returns int
language plpgsql
set search_path = public
as $$
declare
  v_group jsonb;
  v_keep bigint;
  v_merge bigint[];
  v_count int := 0;
begin
  for v_group in select * from jsonb_array_elements(p_groups) loop
    v_keep := (v_group->>'keep')::bigint;
    select array_agg(x::bigint) into v_merge
      from jsonb_array_elements_text(v_group->'merge') as x
      where x::bigint <> v_keep;
    if v_merge is null or not exists (select 1 from topics where id = v_keep) then
      continue;
    end if;

    update keywords set topic_id = v_keep where topic_id = any (v_merge);
    update global_rankings set topic_id = v_keep where topic_id = any (v_merge);
    update topics t
      set first_seen_at = least(t.first_seen_at, m.first_seen),
          last_seen_at = greatest(t.last_seen_at, m.last_seen),
          is_sensitive = t.is_sensitive or m.sensitive
      from (
        select min(first_seen_at) as first_seen, max(last_seen_at) as last_seen, bool_or(is_sensitive) as sensitive
        from topics where id = any (v_merge)
      ) m
      where t.id = v_keep;
    delete from topics where id = any (v_merge);  -- 번역·설명은 cascade로 함께 삭제

    v_count := v_count + coalesce(array_length(v_merge, 1), 0);
  end loop;
  return v_count;
end;
$$;

revoke execute on function merge_topics(jsonb) from public, anon, authenticated;
grant execute on function merge_topics(jsonb) to service_role;
