-- Integration-ready schema. Apply to a reviewed, empty development project first.
-- No sample financial records, privileged auth trigger, or service-role client.
begin;
create schema if not exists finance_private;
revoke all on schema finance_private from public, anon;
grant usage on schema finance_private to authenticated;

create function finance_private.valid_configuration(config jsonb)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare typ text; kind text; bucket jsonb; item jsonb; alias text; reserved text[]; ids text[] := '{}'; normalized text;
begin
  if jsonb_typeof(config) is distinct from 'object' or (select count(*) from jsonb_object_keys(config)) <> 2 then return false; end if;
  foreach typ in array array['income','expense'] loop
    if jsonb_typeof(config->typ) is distinct from 'object' or (select count(*) from jsonb_object_keys(config->typ)) <> 2 then return false; end if;
    foreach kind in array array['categories','methods'] loop
      bucket := config->typ->kind; reserved := '{}';
      if jsonb_typeof(bucket) is distinct from 'array' then return false; end if;
      if jsonb_array_length(bucket) not between 1 and 100 or not exists(select 1 from jsonb_array_elements(bucket) v where v->'active' = 'true'::jsonb) then return false; end if;
      for item in select value from jsonb_array_elements(bucket) loop
        if jsonb_typeof(item) is distinct from 'object' or (select count(*) from jsonb_object_keys(item)) <> 4
          or jsonb_typeof(item->'id') is distinct from 'string' or length(item->>'id') not between 1 and 100
          or jsonb_typeof(item->'name') is distinct from 'string' or jsonb_typeof(item->'active') is distinct from 'boolean'
          or jsonb_typeof(item->'previousNames') is distinct from 'array' then return false; end if;
        if (item->>'id') = any(ids) then return false; end if;
        ids := array_append(ids,item->>'id');
        if jsonb_array_length(item->'previousNames') > 100 or exists(select 1 from jsonb_array_elements(item->'previousNames') v where jsonb_typeof(v) <> 'string') then return false; end if;
        -- Deduplicate names within one entry, never across entries.
        for alias in select distinct value from jsonb_array_elements_text((item->'previousNames') || jsonb_build_array(item->>'name')) loop
          if length(alias) not between 1 and 50 or alias <> btrim(alias) or alias ~ '[[:cntrl:]]' then return false; end if;
        end loop;
        for normalized in select distinct lower(value) from jsonb_array_elements_text((item->'previousNames') || jsonb_build_array(item->>'name')) loop
          if normalized = any(reserved) then return false; end if;
          reserved := array_append(reserved,normalized);
        end loop;
      end loop;
    end loop;
  end loop;
  return true;
end $$;
revoke all on function finance_private.valid_configuration(jsonb) from public, anon;
grant execute on function finance_private.valid_configuration(jsonb) to authenticated;

create table public.finance_configuration (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  configuration jsonb not null check (finance_private.valid_configuration(configuration)),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
create table public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.finance_configuration(user_id) on delete cascade,
  title text not null check (length(title) between 2 and 80 and title = btrim(title) and title !~ '[[:cntrl:]]'),
  type text not null check (type in ('income','expense')),
  amount bigint not null check (amount between 1 and 9999999999), -- integer paise, never float
  category text not null check (length(category) between 1 and 50 and category = btrim(category) and category !~ '[[:cntrl:]]'),
  date date not null check (date between date '1900-01-01' and date '2100-12-31'),
  method text not null check (length(method) between 1 and 50 and method = btrim(method) and method !~ '[[:cntrl:]]'),
  note text not null default '' check (length(note) <= 240),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Owner first: both RLS lookup and common reporting/month queries use this index.
create index finance_transactions_owner_date_idx on public.finance_transactions(user_id,date desc,id desc);
create index finance_transactions_owner_type_date_idx on public.finance_transactions(user_id,type,date desc);

alter table public.finance_configuration enable row level security;
alter table public.finance_configuration force row level security;
alter table public.finance_transactions enable row level security;
alter table public.finance_transactions force row level security;
revoke all on public.finance_configuration,public.finance_transactions from public,anon,authenticated;
grant select,insert,update on public.finance_configuration to authenticated;
grant select,insert,update,delete on public.finance_transactions to authenticated;
create policy configuration_select on public.finance_configuration for select to authenticated using ((select auth.uid())=user_id);
create policy configuration_insert on public.finance_configuration for insert to authenticated with check ((select auth.uid())=user_id);
create policy configuration_update on public.finance_configuration for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
-- No client configuration DELETE: it would cascade every transaction.
create policy transactions_select on public.finance_transactions for select to authenticated using ((select auth.uid())=user_id);
create policy transactions_insert on public.finance_transactions for insert to authenticated with check ((select auth.uid())=user_id);
create policy transactions_update on public.finance_transactions for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy transactions_delete on public.finance_transactions for delete to authenticated using ((select auth.uid())=user_id);

create function finance_private.guard_configuration()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare typ text; kind text; old_entry jsonb; new_entry jsonb; alias text;
begin
  if new.user_id is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
  if not finance_private.valid_configuration(new.configuration) then raise exception 'Invalid configuration' using errcode='23514'; end if;
  if tg_op='UPDATE' then
    if new.user_id <> old.user_id then raise exception 'Owner is immutable' using errcode='23514'; end if;
    foreach typ in array array['income','expense'] loop
      foreach kind in array array['categories','methods'] loop
        for old_entry in select value from jsonb_array_elements(old.configuration->typ->kind) loop
          select value into new_entry from jsonb_array_elements(new.configuration->typ->kind) where value->>'id'=old_entry->>'id';
          for alias in select value from jsonb_array_elements_text((old_entry->'previousNames') || jsonb_build_array(old_entry->>'name')) loop
            if new_entry is not null then
              if not ((new_entry->'previousNames') || jsonb_build_array(new_entry->>'name')) @> jsonb_build_array(alias) then
                raise exception 'Keep historical names when renaming options' using errcode='23514';
              end if;
            elsif exists(select 1 from public.finance_transactions t where t.user_id=new.user_id and t.type=typ and (case when kind='categories' then t.category else t.method end)=alias) then
              raise exception 'Option is in use; archive it instead' using errcode='23514';
            end if;
          end loop;
        end loop;
      end loop;
    end loop;
    new.revision := old.revision+1;
  else new.revision := 1;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guard_configuration before insert or update on public.finance_configuration for each row execute function finance_private.guard_configuration();

create function finance_private.guard_transaction()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare config jsonb; kind text; val text; historic boolean;
begin
  if new.user_id is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
  if tg_op='UPDATE' and (new.user_id <> old.user_id or new.id <> old.id) then raise exception 'Identity is immutable' using errcode='23514'; end if;
  -- Serialize transaction writes against configuration changes for this owner.
  select configuration into config from public.finance_configuration where user_id=new.user_id for update;
  if config is null then raise exception 'Initialize configuration first' using errcode='23514'; end if;
  foreach kind in array array['categories','methods'] loop
    val := case when kind='categories' then new.category else new.method end;
    historic := false;
    if tg_op='UPDATE' then historic := old.type=new.type and (case when kind='categories' then old.category else old.method end)=val; end if;
    if not historic and not exists(select 1 from jsonb_array_elements(config->new.type->kind) e where e->>'name'=val and e->'active'='true'::jsonb) then
      raise exception 'Choose an active option for this transaction type' using errcode='23514';
    end if;
  end loop;
  if tg_op='UPDATE' then new.revision:=old.revision+1; new.created_at:=old.created_at;
  else new.revision:=1; new.created_at:=now(); end if;
  new.updated_at:=now();
  return new;
end $$;
create trigger guard_transaction before insert or update on public.finance_transactions for each row execute function finance_private.guard_transaction();
revoke all on function finance_private.guard_configuration(),finance_private.guard_transaction() from public,anon,authenticated;

create function public.finance_summary(p_month date)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object(
  'income', coalesce(sum(amount) filter(where type='income' and date>=date_trunc('month',p_month)::date and date<(date_trunc('month',p_month)+interval '1 month')::date),0)::text,
  'expense', coalesce(sum(amount) filter(where type='expense' and date>=date_trunc('month',p_month)::date and date<(date_trunc('month',p_month)+interval '1 month')::date),0)::text,
  'balance', coalesce(sum(case when type='income' then amount else -amount end),0)::text
 ) from public.finance_transactions where user_id=(select auth.uid());
$$;
revoke all on function public.finance_summary(date) from public,anon;
grant execute on function public.finance_summary(date) to authenticated;
-- Aggregate option usage without transferring the full transaction history.
create function public.finance_usage()
returns jsonb language sql stable security invoker set search_path = '' as $$
 select coalesce(jsonb_object_agg(key,n),'{}'::jsonb) from (
  select type||':categories:'||category as key,count(*) as n from public.finance_transactions where user_id=(select auth.uid()) group by type,category
  union all
  select type||':methods:'||method as key,count(*) as n from public.finance_transactions where user_id=(select auth.uid()) group by type,method
 ) counts;
$$;
revoke all on function public.finance_usage() from public,anon;
grant execute on function public.finance_usage() to authenticated;
commit;
