-- raas paisa | Canonical, cumulative Supabase schema
-- Schema-Version: 1.4.0
-- Schema-Revision: 5
-- Recorded: 2026-12-07
-- SINGLE SOURCE OF TRUTH: maintain this file; append versioned steps, never edit applied steps.
-- Paste this ENTIRE file into Supabase SQL Editor and Run as the postgres project administrator.
-- Intended for a fresh Supabase project on first use. Back up and review before every upgrade.
-- Re-running the identical file skips applied steps without rewriting user records.
-- Older files, edited applied steps and unversioned existing app tables FAIL CLOSED.
-- No demo data, auth-user changes, service keys, destructive reset, or external commands.
-- Auth providers, SMTP, redirect URLs and server environment variables are separate setup.
-- Schema version is independent of the application version.
-- See supabase/README.md for upgrade rules and the legacy-migration boundary.

begin;
set local lock_timeout = '10s';
set local statement_timeout = '60s';
-- Prevent two copies of this installer from changing the schema concurrently.
select pg_advisory_xact_lock(742019831406001::bigint);
do $raas_preflight$
begin
  if to_regclass('auth.users') is null or to_regprocedure('auth.uid()') is null
    or not exists(select 1 from pg_roles where rolname='anon')
    or not exists(select 1 from pg_roles where rolname='authenticated') then
    raise exception 'Supabase Auth prerequisites are missing. Run this in a Supabase project, not an empty generic PostgreSQL database.';
  end if;
end
$raas_preflight$;

create schema if not exists finance_private;
revoke all on schema finance_private from public, anon;
grant usage on schema finance_private to authenticated;
create table if not exists finance_private.schema_versions (
  revision integer primary key check (revision > 0),
  version text not null unique check (version ~ '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'),
  checksum text not null check (checksum ~ '^[0-9a-f]{64}$'),
  applied_at timestamptz not null default clock_timestamp()
);
comment on table finance_private.schema_versions is 'Administrator-only raas paisa schema step history. Canonical source: supabase/schema.sql.';
alter table finance_private.schema_versions enable row level security;
alter table finance_private.schema_versions force row level security;
revoke all on finance_private.schema_versions from public, anon, authenticated;
-- No API policies or grants: only the database administrator may manage this ledger.

do $raas_file_version$
begin
  if exists(select 1 from finance_private.schema_versions where revision > 5) then
    raise exception 'Database schema is newer than this file (1.4.0 / revision 5). Use the latest schema.sql; downgrades are not supported.';
  end if;
end
$raas_file_version$;

-- BEGIN SCHEMA STEP 1 VERSION 1.0.0
-- Immutable once applied. Payload SHA-256: ed19f02a2b3e59e7470ff8d0ba5f52436348fcb5f86ac917ce7b8d45f7b84f15
do $raas_step_1$
declare
  expected_checksum constant text := 'ed19f02a2b3e59e7470ff8d0ba5f52436348fcb5f86ac917ce7b8d45f7b84f15';
  actual_checksum text;
  installed finance_private.schema_versions%rowtype;
  migration_sql constant text := $raas_sql_1$create schema if not exists finance_private;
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
$raas_sql_1$;
begin
  actual_checksum := encode(sha256(convert_to(migration_sql, 'UTF8')), 'hex');
  if actual_checksum <> expected_checksum then
    raise exception 'Schema step 1 payload checksum mismatch. Do not edit applied steps; append a new versioned step.';
  end if;
  select * into installed from finance_private.schema_versions where revision = 1;
  if found then
    if installed.version <> '1.0.0' or installed.checksum <> actual_checksum then
      raise exception 'Applied schema step 1 differs from this file. Stop and review schema history; do not reset or overwrite the version ledger.';
    end if;
    raise notice 'raas paisa schema 1.0.0 already applied; skipping step 1.';
  else
    if exists(select 1 from finance_private.schema_versions) then
      raise exception 'Schema history is incomplete or out of order. Review before applying.';
    end if;
    if to_regclass('public.finance_configuration') is not null or to_regclass('public.finance_transactions') is not null
      or to_regprocedure('public.finance_summary(date)') is not null or to_regprocedure('public.finance_usage()') is not null
      or to_regprocedure('finance_private.valid_configuration(jsonb)') is not null then
      raise exception 'Unversioned raas paisa objects already exist (possibly the earlier migration). No data was changed. Back up and obtain a reviewed adoption migration; do not drop tables or insert a ledger row to bypass this check.';
    end if;
    execute migration_sql;
    insert into finance_private.schema_versions(revision,version,checksum) values(1,'1.0.0',actual_checksum);
    raise notice 'Applied raas paisa schema 1.0.0 (revision 1).';
  end if;
end
$raas_step_1$;
-- END SCHEMA STEP 1

-- BEGIN SCHEMA STEP 2 VERSION 1.1.0
-- Immutable once applied. Payload SHA-256: 007a039c7032d35ba4fed04ac6dcd94c38cb20e5576686b86b0782442d2ee10c
do $raas_step_2$
declare
 expected_checksum constant text := '007a039c7032d35ba4fed04ac6dcd94c38cb20e5576686b86b0782442d2ee10c';
 actual_checksum text;
 installed finance_private.schema_versions%rowtype;
 migration_sql constant text := $raas_sql_2$-- Additive account taxonomy compatibility. Existing accounts remain v1 until explicit opt-in.
alter table public.finance_configuration add column contract_version integer not null default 1 check(contract_version in(1,2));
alter table public.finance_transactions
 add column contract_version integer not null default 1 check(contract_version in(1,2)),
 add column category_id text check(length(category_id) between 1 and 100),
 add column subcategory_id uuid,
 add column subcategory_label text check(length(subcategory_label) between 1 and 50 and subcategory_label=btrim(subcategory_label) and subcategory_label !~ '[[:cntrl:]]');
alter table public.finance_transactions add constraint finance_taxonomy_pair check(
 (subcategory_id is null)=(subcategory_label is null) and (subcategory_id is null or category_id is not null)
 and (type='expense' or (category_id is null and subcategory_id is null and subcategory_label is null))
 and (contract_version=2 or (category_id is null and subcategory_id is null and subcategory_label is null)));
create index finance_transactions_owner_parent_child_date_idx on public.finance_transactions(user_id,category_id,subcategory_id,date);

create function finance_private.valid_account_configuration(config jsonb, contract integer)
returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare base jsonb; parent jsonb; child jsonb; children jsonb; names text[]; ids text[]; n text; total integer:=0;
begin
 if octet_length(config::text)>65536 then return false; end if;
 if contract=1 then return finance_private.valid_configuration(config); end if;
 if contract<>2 then return false; end if;
 base:=jsonb_set(config,'{expense,categories}',(select coalesce(jsonb_agg(value-'subcategories'),'[]'::jsonb) from jsonb_array_elements(config->'expense'->'categories')));
 if not finance_private.valid_configuration(base) then return false; end if;
 select array_agg(e->>'id') into ids from jsonb_each(base) t cross join lateral jsonb_each(t.value) k cross join lateral jsonb_array_elements(k.value) e;
 for parent in select value from jsonb_array_elements(config->'expense'->'categories') loop
  if (select count(*) from jsonb_object_keys(parent))<>5 then return false; end if;
  children:=parent->'subcategories'; names:='{}';
  if jsonb_typeof(children) is distinct from 'array' or jsonb_array_length(children)>50 then return false; end if;
  total:=total+jsonb_array_length(children); if total>1000 then return false; end if;
  for child in select value from jsonb_array_elements(children) loop
   if jsonb_typeof(child) is distinct from 'object' or (select count(*) from jsonb_object_keys(child))<>4
    or jsonb_typeof(child->'id') is distinct from 'string' or (child->>'id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or jsonb_typeof(child->'active') is distinct from 'boolean' or jsonb_typeof(child->'name') is distinct from 'string'
    or jsonb_typeof(child->'previousNames') is distinct from 'array' then return false; end if;
   if (child->>'id')=any(ids) then return false; end if; ids:=array_append(ids,child->>'id');
   if jsonb_array_length(child->'previousNames')>100 or exists(select 1 from jsonb_array_elements(child->'previousNames') v where jsonb_typeof(v)<>'string') then return false; end if;
   for n in select distinct value from jsonb_array_elements_text((child->'previousNames')||jsonb_build_array(child->>'name')) loop
    if length(n) not between 1 and 50 or n<>btrim(n) or n ~ '[[:cntrl:]]' then return false; end if;
   end loop;
   for n in select distinct lower(value) from jsonb_array_elements_text((child->'previousNames')||jsonb_build_array(child->>'name')) loop
    if n=any(names) then return false; end if; names:=array_append(names,n);
   end loop;
  end loop;
 end loop;
 return true;
exception when others then return false;
end $$;
revoke all on function finance_private.valid_account_configuration(jsonb,integer) from public,anon;
grant execute on function finance_private.valid_account_configuration(jsonb,integer) to authenticated;
alter table public.finance_configuration drop constraint finance_configuration_configuration_check;
alter table public.finance_configuration add constraint finance_account_configuration_check check(finance_private.valid_account_configuration(configuration,contract_version));

create or replace function finance_private.guard_configuration()
returns trigger language plpgsql security invoker set search_path='' as $$
declare typ text; kind text; old_entry jsonb; new_entry jsonb; alias text; old_child jsonb; new_child jsonb;
begin
 if new.user_id is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
 if not finance_private.valid_account_configuration(new.configuration,new.contract_version) then raise exception 'Invalid account configuration' using errcode='23514'; end if;
 if tg_op='UPDATE' then
  if new.user_id<>old.user_id then raise exception 'Owner is immutable' using errcode='23514'; end if;
  if old.contract_version=2 and new.contract_version<>2 then raise exception 'UPGRADE_REQUIRED' using errcode='P7001'; end if;
  foreach typ in array array['income','expense'] loop
   foreach kind in array array['categories','methods'] loop
    for old_entry in select value from jsonb_array_elements(old.configuration->typ->kind) loop
     select value into new_entry from jsonb_array_elements(new.configuration->typ->kind) where value->>'id'=old_entry->>'id';
     for alias in select value from jsonb_array_elements_text((old_entry->'previousNames')||jsonb_build_array(old_entry->>'name')) loop
      if new_entry is not null then
       if not ((new_entry->'previousNames')||jsonb_build_array(new_entry->>'name')) @> jsonb_build_array(alias) then raise exception 'Keep historical names' using errcode='23514'; end if;
      elsif exists(select 1 from public.finance_transactions t where t.user_id=new.user_id and t.type=typ and (case when kind='categories' then t.category else t.method end)=alias) then
       raise exception 'Option is used; archive instead' using errcode='23514';
      end if;
     end loop;
     if typ='expense' and kind='categories' and old.contract_version=2 then
      if new_entry is null and (jsonb_array_length(old_entry->'subcategories')>0 or exists(select 1 from public.finance_transactions where user_id=new.user_id and category_id=old_entry->>'id')) then raise exception 'Parent retains children or uses' using errcode='23514'; end if;
      for old_child in select value from jsonb_array_elements(old_entry->'subcategories') loop
       select value into new_child from jsonb_array_elements(new_entry->'subcategories') where value->>'id'=old_child->>'id';
       if new_child is null then
        if exists(select 1 from jsonb_array_elements(new.configuration->'expense'->'categories') p cross join lateral jsonb_array_elements(p->'subcategories') c where c->>'id'=old_child->>'id') then raise exception 'Child parent is immutable' using errcode='23514'; end if;
        if exists(select 1 from public.finance_transactions where user_id=new.user_id and subcategory_id=(old_child->>'id')::uuid) then raise exception 'Child is used; archive instead' using errcode='23514'; end if;
       else
        for alias in select value from jsonb_array_elements_text((old_child->'previousNames')||jsonb_build_array(old_child->>'name')) loop
         if not ((new_child->'previousNames')||jsonb_build_array(new_child->>'name')) @> jsonb_build_array(alias) then raise exception 'Keep historical child names' using errcode='23514'; end if;
        end loop;
       end if;
      end loop;
     end if;
    end loop;
   end loop;
  end loop;
  new.revision:=old.revision+1;
 else new.revision:=1; end if;
 new.updated_at:=now(); return new;
end $$;

create or replace function finance_private.guard_transaction()
returns trigger language plpgsql security invoker set search_path='' as $$
declare config jsonb; version integer; kind text; val text; historic boolean; parent jsonb; child jsonb; same_parent boolean; same_child boolean;
begin
 if new.user_id is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
 if tg_op='UPDATE' and (new.user_id<>old.user_id or new.id<>old.id) then raise exception 'Immutable identity' using errcode='23514'; end if;
 select configuration,contract_version into config,version from public.finance_configuration where user_id=new.user_id for update;
 if config is null then raise exception 'Initialize configuration first' using errcode='23514'; end if;
 if new.contract_version<>version then raise exception 'UPGRADE_REQUIRED' using errcode='P7001'; end if;
 foreach kind in array array['categories','methods'] loop
  val:=case when kind='categories' then new.category else new.method end; historic:=false;
  if tg_op='UPDATE' then historic:=old.type=new.type and (case when kind='categories' then old.category else old.method end)=val; end if;
  if not historic and not exists(select 1 from jsonb_array_elements(config->new.type->kind) e where e->>'name'=val and e->'active'='true'::jsonb) then raise exception 'Choose active option' using errcode='23514'; end if;
 end loop;
 if version=2 and new.type='expense' then
  same_parent:=false; same_child:=false;
  if tg_op='UPDATE' then
   same_parent:=old.type='expense' and old.category=new.category and (old.category_id is not distinct from new.category_id or old.contract_version=1);
   same_child:=same_parent and old.subcategory_id is not distinct from new.subcategory_id and old.subcategory_label is not distinct from new.subcategory_label;
  end if;
  select value into parent from jsonb_array_elements(config->'expense'->'categories') where value->>'id'=new.category_id;
  if new.category_id is null then
   if not same_parent then raise exception 'Choose expense parent' using errcode='23514'; end if;
  elsif parent is null or (not same_parent and (parent->'active'<>'true'::jsonb or parent->>'name'<>new.category))
   or not exists(select 1 from jsonb_array_elements_text((parent->'previousNames')||jsonb_build_array(parent->>'name')) n where lower(n)=lower(new.category)) then
   raise exception 'Parent identity mismatch' using errcode='23514';
  end if;
  if new.subcategory_id is not null then
   select value into child from jsonb_array_elements(parent->'subcategories') where value->>'id'=new.subcategory_id::text;
   if child is null or (not same_child and (parent->'active'<>'true'::jsonb or child->'active'<>'true'::jsonb or new.subcategory_label<>child->>'name')) then raise exception 'Child membership or label mismatch' using errcode='23514'; end if;
  end if;
 end if;
 if tg_op='UPDATE' then new.revision:=old.revision+1; new.created_at:=old.created_at;
 else new.revision:=1; new.created_at:=now(); end if;
 new.updated_at:=now(); return new;
end $$;

-- Account opt-in backfills only a unique current/historical label match. No child is guessed.
create function finance_private.upgrade_account_taxonomy()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.contract_version=1 and new.contract_version=2 then
  update public.finance_transactions t set contract_version=2,
   category_id=case when t.type='expense' then (select min(p->>'id') from jsonb_array_elements(new.configuration->'expense'->'categories') p where exists(select 1 from jsonb_array_elements_text((p->'previousNames')||jsonb_build_array(p->>'name')) n where lower(n)=lower(t.category)) having count(*)=1) else null end,
   subcategory_id=null,subcategory_label=null
  where t.user_id=new.user_id;
 end if;
 return new;
end $$;
create trigger upgrade_account_taxonomy after update of contract_version on public.finance_configuration for each row execute function finance_private.upgrade_account_taxonomy();
revoke all on function finance_private.upgrade_account_taxonomy() from public,anon,authenticated;

create or replace function public.finance_usage()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_object_agg(key,n),'{}'::jsonb) from (
  select type||':categories:'||category key,count(*) n from public.finance_transactions where user_id=(select auth.uid()) group by type,category
  union all select type||':methods:'||method,count(*) from public.finance_transactions where user_id=(select auth.uid()) group by type,method
  union all select 'parent:'||category_id,count(*) from public.finance_transactions where user_id=(select auth.uid()) and category_id is not null group by category_id
  union all select 'subcategory:'||subcategory_id::text,count(*) from public.finance_transactions where user_id=(select auth.uid()) and subcategory_id is not null group by subcategory_id
 ) counts;
$$;
create function public.finance_taxonomy_breakdown(p_month date)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if p_month is null or p_month<date '1900-01-01' or p_month>date '2100-12-31' then raise exception 'Invalid month' using errcode='23514'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('categoryId',category_id,'subcategoryId',subcategory_id,'amount',amount,'count',n) order by category_id,subcategory_id),'[]'::jsonb) from(
  select category_id,subcategory_id,sum(amount)::text amount,count(*) n from public.finance_transactions
  where user_id=(select auth.uid()) and type='expense' and date>=date_trunc('month',p_month)::date and date<(date_trunc('month',p_month)+interval '1 month')::date
  group by category_id,subcategory_id
 ) totals);
end $$;
revoke all on function public.finance_taxonomy_breakdown(date) from public,anon;
grant execute on function public.finance_taxonomy_breakdown(date) to authenticated;
$raas_sql_2$;
begin
 actual_checksum := encode(sha256(convert_to(migration_sql, 'UTF8')), 'hex');
 if actual_checksum <> expected_checksum then raise exception 'Schema step 2 payload checksum mismatch'; end if;
 select * into installed from finance_private.schema_versions where revision = 2;
 if found then
  if installed.version <> '1.1.0' or installed.checksum <> actual_checksum then raise exception 'Applied schema step 2 differs from this file'; end if;
 else
  if (select count(*) from finance_private.schema_versions)<>1 then raise exception 'Incomplete schema history'; end if;
  execute migration_sql;
  insert into finance_private.schema_versions(revision,version,checksum) values(2,'1.1.0',actual_checksum);
 end if;
end
$raas_step_2$;
-- END SCHEMA STEP 2

-- BEGIN SCHEMA STEP 3 VERSION 1.2.0
-- Immutable once applied. Payload SHA-256: fe8de8d07f3375978dd09eaf2f9f155b4f4f24dfb8eec7cadd748713f2c457ea
do $raas_step_3$
declare
 expected_checksum constant text := 'fe8de8d07f3375978dd09eaf2f9f155b4f4f24dfb8eec7cadd748713f2c457ea';
 actual_checksum text;
 installed finance_private.schema_versions%rowtype;
 migration_sql constant text := $raas_sql_3$-- P7 account budgets: independent owner/month limits, never demo data or spending records.
create table public.finance_budgets(
 id uuid primary key,
 user_id uuid not null default auth.uid() references public.finance_configuration(user_id) on delete cascade,
 month date not null check(month between date '1900-01-01' and date '2100-12-01' and extract(day from month)=1),
 limit_paise bigint not null check(limit_paise between 1 and 9999999999),
 revision integer not null default 1 check(revision between 1 and 2147483646),
 updated_at timestamptz not null default now(),
 unique(user_id,month),unique(user_id,id)
);
create table public.finance_budget_allocations(
 user_id uuid not null default auth.uid(),
 budget_id uuid not null,
 category_id text not null check(length(category_id) between 1 and 100),
 category_label text not null check(length(category_label) between 1 and 50 and category_label=btrim(category_label) and category_label !~ '[[:cntrl:]]'),
 limit_paise bigint not null check(limit_paise between 0 and 9999999999),
 primary key(user_id,budget_id,category_id),
 foreign key(user_id,budget_id) references public.finance_budgets(user_id,id) on delete cascade
);
create index finance_budget_allocations_owner_parent_idx on public.finance_budget_allocations(user_id,category_id);
alter table public.finance_budgets enable row level security;
alter table public.finance_budgets force row level security;
alter table public.finance_budget_allocations enable row level security;
alter table public.finance_budget_allocations force row level security;
revoke all on public.finance_budgets,public.finance_budget_allocations from public,anon,authenticated;
grant select,insert,update,delete on public.finance_budgets,public.finance_budget_allocations to authenticated;
create policy budgets_owner on public.finance_budgets to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy allocations_owner on public.finance_budget_allocations to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);

create function finance_private.guard_budget()
returns trigger language plpgsql security invoker set search_path='' as $$
declare owner uuid; version integer;
begin
 owner:=case when tg_op='DELETE' then old.user_id else new.user_id end;
 select contract_version into version from public.finance_configuration where user_id=owner for update;
 if tg_op='DELETE' then return old; end if;
 if owner is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
 if version is distinct from 2 then raise exception 'UPGRADE_REQUIRED' using errcode='P7001'; end if;
 if tg_op='UPDATE' then
  if new.id<>old.id or new.user_id<>old.user_id or new.month<>old.month then raise exception 'Budget identity is immutable' using errcode='23514'; end if;
  new.revision:=old.revision+1;
 else new.revision:=1; end if;
 new.updated_at:=now(); return new;
end $$;
create trigger guard_budget before insert or update or delete on public.finance_budgets for each row execute function finance_private.guard_budget();
create function finance_private.guard_budget_allocation()
returns trigger language plpgsql security invoker set search_path='' as $$
declare owner uuid; bid uuid; config jsonb; parent jsonb; version integer;
begin
 owner:=case when tg_op='DELETE' then old.user_id else new.user_id end;
 bid:=case when tg_op='DELETE' then old.budget_id else new.budget_id end;
 select configuration,contract_version into config,version from public.finance_configuration where user_id=owner for update;
 perform 1 from public.finance_budgets where user_id=owner and id=bid for update;
 if tg_op='DELETE' then return old; end if;
 if owner is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
 if version is distinct from 2 then raise exception 'UPGRADE_REQUIRED' using errcode='P7001'; end if;
 if tg_op='UPDATE' and (new.user_id<>old.user_id or new.budget_id<>old.budget_id or new.category_id<>old.category_id) then raise exception 'Allocation identity is immutable' using errcode='23514'; end if;
 select value into parent from jsonb_array_elements(config->'expense'->'categories') where value->>'id'=new.category_id;
 if parent is null or (tg_op='INSERT' and parent->'active'<>'true'::jsonb and not exists(select 1 from public.finance_budget_allocations where user_id=owner and budget_id=bid and category_id=new.category_id)) then raise exception 'Archived or missing parent' using errcode='P7003'; end if;
 if tg_op='UPDATE' then new.category_label:=old.category_label;
 else new.category_label:=parent->>'name'; end if;
 return new;
end $$;
create trigger guard_budget_allocation before insert or update or delete on public.finance_budget_allocations for each row execute function finance_private.guard_budget_allocation();
-- Every allocation edit invalidates a parent's optimistic revision, including direct Data API edits.
create function finance_private.bump_allocation_budget()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='DELETE' then
  update public.finance_budgets set updated_at=now() where user_id=old.user_id and id=old.budget_id; return old;
 end if;
 update public.finance_budgets set updated_at=now() where user_id=new.user_id and id=new.budget_id; return new;
end $$;
create trigger bump_allocation_budget after insert or update or delete on public.finance_budget_allocations for each row execute function finance_private.bump_allocation_budget();
-- Cross-row integrity is checked at transaction end, so no client can persist a partial over-allocation.
create function finance_private.check_budget_sum()
returns trigger language plpgsql security invoker set search_path='' as $$
declare owner uuid; bid uuid; cap bigint; total numeric; n integer;
begin
 if tg_table_name='finance_budgets' then
  owner:=new.user_id; bid:=new.id;
 elsif tg_op='DELETE' then owner:=old.user_id; bid:=old.budget_id;
 else owner:=new.user_id; bid:=new.budget_id; end if;
 select limit_paise into cap from public.finance_budgets where user_id=owner and id=bid;
 if not found then return null; end if;
 select coalesce(sum(limit_paise),0),count(*) into total,n from public.finance_budget_allocations where user_id=owner and budget_id=bid;
 if total>cap or n>100 then raise exception 'Allocations exceed budget or capacity' using errcode='23514'; end if;
 return null;
end $$;
create constraint trigger check_budget_sum after insert or update on public.finance_budgets deferrable initially deferred for each row execute function finance_private.check_budget_sum();
create constraint trigger check_allocation_sum after insert or update or delete on public.finance_budget_allocations deferrable initially deferred for each row execute function finance_private.check_budget_sum();

create function finance_private.guard_budget_category_reference()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.finance_budget_allocations a where a.user_id=old.user_id and not exists(select 1 from jsonb_array_elements(new.configuration->'expense'->'categories') p where p->>'id'=a.category_id)) then
  raise exception 'Parent referenced by budget; archive instead' using errcode='P7003';
 end if; return new;
end $$;
create trigger guard_budget_category_reference before update on public.finance_configuration for each row execute function finance_private.guard_budget_category_reference();
revoke all on function finance_private.guard_budget(),finance_private.guard_budget_allocation(),finance_private.bump_allocation_budget(),finance_private.check_budget_sum(),finance_private.guard_budget_category_reference() from public,anon,authenticated;

-- Preserve all prior usage keys; budget references are separate from transaction counts.
alter function public.finance_usage() rename to finance_taxonomy_usage;
revoke all on function public.finance_taxonomy_usage() from public,anon;
grant execute on function public.finance_taxonomy_usage() to authenticated;
create function public.finance_usage()
returns jsonb language sql stable security invoker set search_path='' as $$
 select public.finance_taxonomy_usage() || coalesce((select jsonb_object_agg('budgetparent:'||category_id,n) from(select category_id,count(*) n from public.finance_budget_allocations where user_id=(select auth.uid()) group by category_id) refs),'{}'::jsonb);
$$;
revoke all on function public.finance_usage() from public,anon;
grant execute on function public.finance_usage() to authenticated;

create function public.finance_budget_month(p_month date)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare config public.finance_configuration%rowtype; plan public.finance_budgets%rowtype; budget jsonb; spending jsonb;
begin
 if p_month is null or p_month<date '1900-01-01' or p_month>date '2100-12-01' or extract(day from p_month)<>1 then raise exception 'Invalid month' using errcode='23514'; end if;
 select * into config from public.finance_configuration where user_id=(select auth.uid());
 if not found then raise exception 'Not found' using errcode='P7004'; end if;
 if config.contract_version<>2 then raise exception 'UPGRADE_REQUIRED' using errcode='P7001'; end if;
 select * into plan from public.finance_budgets where user_id=config.user_id and month=p_month;
 budget:=null;
 if found then
  budget:=jsonb_build_object('id',plan.id,'month',to_char(plan.month,'YYYY-MM'),'limitPaise',plan.limit_paise::text,'revision',plan.revision,'updatedAt',plan.updated_at,
   'allocations',(select coalesce(jsonb_agg(jsonb_build_object('categoryId',a.category_id,'categoryLabel',a.category_label,'limitPaise',a.limit_paise::text) order by a.category_id),'[]'::jsonb) from public.finance_budget_allocations a where a.user_id=config.user_id and a.budget_id=plan.id));
 end if;
 select jsonb_build_object('spentPaise',coalesce(sum(total),0)::text,'categories',coalesce(jsonb_agg(jsonb_build_object('categoryId',category_id,'spentPaise',total::text) order by category_id),'[]'::jsonb)) into spending from(
  select category_id,sum(amount) total from public.finance_transactions where user_id=config.user_id and type='expense' and date>=p_month and date<(p_month+interval '1 month')::date group by category_id
 ) totals;
 return jsonb_build_object('contractVersion',2,'month',to_char(p_month,'YYYY-MM'),'configurationRevision',config.revision,'parents',(select jsonb_agg(jsonb_build_object('id',p->>'id','name',p->>'name','active',p->'active')) from jsonb_array_elements(config.configuration->'expense'->'categories') p),'budget',budget,'spending',spending);
end $$;
revoke all on function public.finance_budget_month(date) from public,anon;
grant execute on function public.finance_budget_month(date) to authenticated;

create function public.finance_budget_copy_preview(p_month date)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('source',public.finance_budget_month((p_month-interval '1 month')::date),'target',public.finance_budget_month(p_month));
$$;
revoke all on function public.finance_budget_copy_preview(date) from public,anon;
grant execute on function public.finance_budget_copy_preview(date) to authenticated;

create function public.finance_write_budget(p_operation text,p_id uuid,p_month date,p_revision integer,p_limit bigint,p_allocations jsonb,p_configuration_revision integer,p_confirm_past boolean,p_source_id uuid,p_source_revision integer,p_replace boolean,p_ack_excluded boolean)
returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare config public.finance_configuration%rowtype; target public.finance_budgets%rowtype; source public.finance_budgets%rowtype; selected_month date; cap bigint; entries jsonb; entry jsonb; excluded integer; today date; current_month date;
begin
 if p_operation is null or p_operation not in('create','update','delete','copy') or p_id is null then raise exception 'Invalid operation' using errcode='23514'; end if;
 -- Same owner lock ordering for category references, all budget rows and allocation mutations.
 select * into config from public.finance_configuration where user_id=(select auth.uid()) for update;
 if not found then raise exception 'Not found' using errcode='P7004'; end if;
 if config.contract_version<>2 then raise exception 'UPGRADE_REQUIRED' using errcode='P7001'; end if;
 if p_configuration_revision is distinct from config.revision then raise exception 'Configuration changed' using errcode='P7002'; end if;
 if p_operation in('update','delete') then
  select * into target from public.finance_budgets where user_id=config.user_id and id=p_id for update;
  if not found then raise exception 'Not found' using errcode='P7004'; end if;
  selected_month:=target.month;
 else
  selected_month:=p_month;
  select * into target from public.finance_budgets where user_id=config.user_id and month=selected_month for update;
 end if;
 if selected_month is null or selected_month<date '1900-01-01' or selected_month>date '2100-12-01' or extract(day from selected_month)<>1 then raise exception 'Invalid month' using errcode='23514'; end if;
 if p_operation='create' then
  if target.id is not null or p_revision is distinct from 0 then raise exception 'Budget exists or changed' using errcode='P7002'; end if;
 elsif target.id is null then
  if p_operation<>'copy' or p_revision is distinct from 0 then raise exception 'Budget changed' using errcode='P7002'; end if;
 elsif p_revision is distinct from target.revision or target.id<>p_id then raise exception 'Budget changed' using errcode='P7002';
 end if;
 today:=(clock_timestamp() at time zone 'Asia/Kolkata')::date; current_month:=date_trunc('month',today)::date;
 if selected_month<current_month and p_confirm_past is distinct from true then raise exception 'Confirm past-month edit' using errcode='23514'; end if;
 if p_operation='delete' then
  delete from public.finance_budgets where user_id=config.user_id and id=p_id; return jsonb_build_object('ok',true);
 end if;
 cap:=p_limit; entries:=p_allocations;
 if p_operation='copy' then
  select * into source from public.finance_budgets where user_id=config.user_id and month=(selected_month-interval '1 month')::date for update;
  if not found then raise exception 'Source not found' using errcode='P7004'; end if;
  if p_source_id is distinct from source.id or p_source_revision is distinct from source.revision then raise exception 'Source changed' using errcode='P7002'; end if;
  if target.id is not null and p_replace is distinct from true then raise exception 'Confirm replacement' using errcode='23514'; end if;
  select count(*) into excluded from public.finance_budget_allocations a where a.user_id=config.user_id and a.budget_id=source.id and not exists(select 1 from jsonb_array_elements(config.configuration->'expense'->'categories') c where c->>'id'=a.category_id and c->'active'='true'::jsonb);
  if excluded>0 and p_ack_excluded is distinct from true then raise exception 'Acknowledge excluded archived categories' using errcode='23514'; end if;
  cap:=source.limit_paise;
  select coalesce(jsonb_agg(jsonb_build_object('categoryId',a.category_id,'limitPaise',a.limit_paise)),'[]'::jsonb) into entries from public.finance_budget_allocations a where a.user_id=config.user_id and a.budget_id=source.id and exists(select 1 from jsonb_array_elements(config.configuration->'expense'->'categories') c where c->>'id'=a.category_id and c->'active'='true'::jsonb);
 end if;
 if cap is null or cap not between 1 and 9999999999 or jsonb_typeof(entries) is distinct from 'array' then raise exception 'Invalid budget' using errcode='23514'; end if;
 if jsonb_array_length(entries)>100 or octet_length(entries::text)>65536 then raise exception 'Allocation capacity exceeded' using errcode='23514'; end if;
 for entry in select value from jsonb_array_elements(entries) loop
  if jsonb_typeof(entry) is distinct from 'object' or (select count(*) from jsonb_object_keys(entry))<>2 or jsonb_typeof(entry->'categoryId') is distinct from 'string' or length(entry->>'categoryId') not between 1 and 100 or jsonb_typeof(entry->'limitPaise') is distinct from 'number' or (entry->>'limitPaise') !~ '^(0|[1-9][0-9]{0,9})$' then raise exception 'Invalid allocation' using errcode='23514'; end if;
 end loop;
 if (select count(distinct e->>'categoryId') from jsonb_array_elements(entries) e)<>jsonb_array_length(entries) or (select coalesce(sum((e->>'limitPaise')::bigint),0) from jsonb_array_elements(entries) e)>cap then raise exception 'Duplicate or excessive allocations' using errcode='23514'; end if;
 if target.id is null then
  insert into public.finance_budgets(id,user_id,month,limit_paise) values(p_id,config.user_id,selected_month,cap);
 else update public.finance_budgets set limit_paise=cap where user_id=config.user_id and id=p_id; end if;
 delete from public.finance_budget_allocations a where a.user_id=config.user_id and a.budget_id=p_id and not exists(select 1 from jsonb_array_elements(entries) e where e->>'categoryId'=a.category_id);
 for entry in select value from jsonb_array_elements(entries) loop
  insert into public.finance_budget_allocations(user_id,budget_id,category_id,category_label,limit_paise) values(config.user_id,p_id,entry->>'categoryId','Validated by trigger',(entry->>'limitPaise')::bigint)
  on conflict(user_id,budget_id,category_id) do update set limit_paise=excluded.limit_paise;
 end loop;
 return jsonb_build_object('ok',true,'id',p_id);
end $$;
revoke all on function public.finance_write_budget(text,uuid,date,integer,bigint,jsonb,integer,boolean,uuid,integer,boolean,boolean) from public,anon;
grant execute on function public.finance_write_budget(text,uuid,date,integer,bigint,jsonb,integer,boolean,uuid,integer,boolean,boolean) to authenticated;
$raas_sql_3$;
begin
 actual_checksum := encode(sha256(convert_to(migration_sql, 'UTF8')), 'hex');
 if actual_checksum <> expected_checksum then raise exception 'Schema step 3 payload checksum mismatch'; end if;
 select * into installed from finance_private.schema_versions where revision = 3;
 if found then
  if installed.version <> '1.2.0' or installed.checksum <> actual_checksum then raise exception 'Applied schema step 3 differs from this file'; end if;
 else
  if (select count(*) from finance_private.schema_versions)<>2 then raise exception 'Incomplete schema history'; end if;
  execute migration_sql;
  insert into finance_private.schema_versions(revision,version,checksum) values(3,'1.2.0',actual_checksum);
 end if;
end
$raas_step_3$;
-- END SCHEMA STEP 3

-- BEGIN SCHEMA STEP 4 VERSION 1.3.0
-- Immutable once applied. Payload SHA-256: 298458deb0774ca61f5b2f286f0b8f202d9646dcc545e112e4afe96272b9285b
do $raas_step_4$
declare
 expected_checksum constant text := '298458deb0774ca61f5b2f286f0b8f202d9646dcc545e112e4afe96272b9285b';
 actual_checksum text;
 installed finance_private.schema_versions%rowtype;
 migration_sql constant text := $raas_sql_4$-- P7 account wealth ledger. Manual INR balances only; never transactions or demo storage.
create table public.finance_wealth_items(
 id uuid primary key,
 user_id uuid not null default auth.uid() references public.finance_configuration(user_id) on delete cascade,
 kind text not null check(kind in ('asset','liability')),
 item_group text not null,
 name text not null check(length(name) between 1 and 80 and name=btrim(name) and name !~ '[[:cntrl:]]'),
 currency text not null default 'INR' check(currency='INR'),
 archived boolean not null default false,
 closed_on date check(closed_on between date '1900-01-01' and date '2100-12-31'),
 close_operation_id uuid,
 revision integer not null default 1 check(revision between 1 and 2147483646),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,id),unique(user_id,close_operation_id),
 check((closed_on is null)=(close_operation_id is null)),
 check((kind='asset' and item_group in ('cash_bank','investment','property','other_asset')) or (kind='liability' and item_group in ('credit_card','home_loan','personal_loan','vehicle_loan','other_liability')))
);
create table public.finance_wealth_observations(
 id uuid primary key,
 user_id uuid not null default auth.uid(),
 observation_id uuid not null, item_id uuid not null,
 valuation_date date not null check(valuation_date between date '1900-01-01' and date '2100-12-31'),
 amount_paise bigint not null check(amount_paise between 0 and 9999999999999),
 revision integer not null check(revision between 1 and 2147483646),
 note text not null default '' check(length(note)<=240),
 created_at timestamptz not null default now(),
 foreign key(user_id,item_id) references public.finance_wealth_items(user_id,id) on delete cascade,
 unique(user_id,item_id,valuation_date,revision), unique(user_id,observation_id,revision)
);
create index finance_wealth_observations_owner_item_date_idx on public.finance_wealth_observations(user_id,item_id,valuation_date desc,revision desc);
create index finance_wealth_items_owner_id_idx on public.finance_wealth_items(user_id,id);
alter table public.finance_wealth_items enable row level security;
alter table public.finance_wealth_items force row level security;
alter table public.finance_wealth_observations enable row level security;
alter table public.finance_wealth_observations force row level security;
revoke all on public.finance_wealth_items,public.finance_wealth_observations from public,anon,authenticated;
grant select,insert,update on public.finance_wealth_items to authenticated;
grant select,insert on public.finance_wealth_observations to authenticated;
create policy wealth_items_owner on public.finance_wealth_items to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy wealth_observations_owner on public.finance_wealth_observations to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);

create function finance_private.guard_wealth_item()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.user_id is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
 perform 1 from public.finance_configuration where user_id=new.user_id for update;
 if not found then raise exception 'Initialize configuration first' using errcode='23514'; end if;
 if tg_op='UPDATE' then
  if new.id<>old.id or new.user_id<>old.user_id or new.kind<>old.kind or new.item_group<>old.item_group or new.currency<>old.currency then raise exception 'Wealth identity/classification is immutable' using errcode='23514'; end if;
  if old.closed_on is not null and (new.closed_on is distinct from old.closed_on or new.close_operation_id is distinct from old.close_operation_id) then raise exception 'Closed items cannot reopen' using errcode='23514'; end if;
  new.revision:=old.revision+1;new.created_at:=old.created_at;
 else
  if (select count(*) from public.finance_wealth_items where user_id=new.user_id)>=100 then raise exception 'Wealth item capacity exceeded' using errcode='23514'; end if;
  new.revision:=1;new.created_at:=now();
 end if;
 if new.closed_on>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Future closure' using errcode='23514'; end if;
 new.updated_at:=now();return new;
end $$;
create trigger guard_wealth_item before insert or update on public.finance_wealth_items for each row execute function finance_private.guard_wealth_item();
create function finance_private.guard_wealth_observation()
returns trigger language plpgsql security invoker set search_path='' as $$
declare item public.finance_wealth_items%rowtype; prior public.finance_wealth_observations%rowtype;
begin
 if tg_op<>'INSERT' then raise exception 'Wealth history is append-only' using errcode='23514'; end if;
 if new.user_id is distinct from (select auth.uid()) then raise exception 'Owner mismatch' using errcode='42501'; end if;
 perform 1 from public.finance_configuration where user_id=new.user_id for update;
 select * into item from public.finance_wealth_items where user_id=new.user_id and id=new.item_id for update;
 if not found then raise exception 'Not found' using errcode='P7104'; end if;
 if (select count(*) from public.finance_wealth_observations where user_id=new.user_id)>=50000 then raise exception 'Wealth observation capacity exceeded' using errcode='23514'; end if;
 if new.valuation_date>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Future valuation' using errcode='23514'; end if;
 if item.closed_on is not null and (new.valuation_date>item.closed_on or (new.valuation_date=item.closed_on and new.amount_paise<>0)) then raise exception 'Closed valuation is protected' using errcode='23514'; end if;
 select * into prior from public.finance_wealth_observations where user_id=new.user_id and item_id=new.item_id and valuation_date=new.valuation_date order by revision desc limit 1;
 if found then
  if new.observation_id<>prior.observation_id or new.revision<>prior.revision+1 then raise exception 'Observation changed' using errcode='P7102'; end if;
 elsif new.revision<>1 or exists(select 1 from public.finance_wealth_observations where user_id=new.user_id and observation_id=new.observation_id) then raise exception 'Logical observation identity is immutable' using errcode='23514'; end if;
 new.created_at:=now();return new;
end $$;
create trigger guard_wealth_observation before insert or update or delete on public.finance_wealth_observations for each row execute function finance_private.guard_wealth_observation();
create function finance_private.bump_wealth_item()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 -- Initial atomic creation stays revision 1; every later valuation invalidates item metadata/closure drafts.
 if exists(select 1 from public.finance_wealth_observations where user_id=new.user_id and item_id=new.item_id and id<>new.id) then
  update public.finance_wealth_items set updated_at=now() where user_id=new.user_id and id=new.item_id;
 end if;return new;
end $$;
create trigger bump_wealth_item after insert on public.finance_wealth_observations for each row execute function finance_private.bump_wealth_item();
create function finance_private.check_wealth_lifecycle()
returns trigger language plpgsql security invoker set search_path='' as $$
declare item public.finance_wealth_items%rowtype; latest public.finance_wealth_observations%rowtype; owner uuid; target uuid;
begin
 owner:=new.user_id;if tg_table_name='finance_wealth_items' then target:=new.id;else target:=new.item_id;end if;
 select * into item from public.finance_wealth_items where user_id=owner and id=target;
 if not found then return null; end if;
 select * into latest from public.finance_wealth_observations where user_id=owner and item_id=target order by valuation_date desc,revision desc limit 1;
 if not found or (item.closed_on is not null and (latest.valuation_date<>item.closed_on or latest.amount_paise<>0)) then raise exception 'An initial valuation and explicit closing zero are required' using errcode='23514'; end if;
 return null;
end $$;
create constraint trigger check_wealth_item_lifecycle after insert or update on public.finance_wealth_items deferrable initially deferred for each row execute function finance_private.check_wealth_lifecycle();
create constraint trigger check_wealth_observation_lifecycle after insert on public.finance_wealth_observations deferrable initially deferred for each row execute function finance_private.check_wealth_lifecycle();
revoke all on function finance_private.guard_wealth_item(),finance_private.guard_wealth_observation(),finance_private.bump_wealth_item(),finance_private.check_wealth_lifecycle() from public,anon,authenticated;

create function public.finance_write_wealth(p_operation text,p_item_id uuid,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare owner uuid:=(select auth.uid());item public.finance_wealth_items%rowtype;prior public.finance_wealth_observations%rowtype;keys text[]; day date; amount bigint; obs uuid; rid uuid; latest date;
begin
 if owner is null then raise exception 'Not authenticated' using errcode='42501'; end if;
 perform 1 from public.finance_configuration where user_id=owner for update;
 if not found then raise exception 'Not found' using errcode='P7104'; end if;
 if p_operation is null or p_operation not in ('create','metadata','observe','close') or p_item_id is null or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>65536 then raise exception 'Invalid wealth operation' using errcode='23514'; end if;
 keys:=case p_operation when 'create' then array['contractVersion','id','initialObservationId','initialRevisionId','kind','group','name','balancePaise','valuationDate','note'] when 'metadata' then array['contractVersion','revision','name','archived'] when 'observe' then array['contractVersion','id','observationId','itemRevision','expectedObservationRevision','valuationDate','balancePaise','note'] else array['contractVersion','id','observationId','observationRevisionId','revision','closedOn','expectedObservationRevision'] end;
 if (select count(*) from jsonb_object_keys(p_payload))<>cardinality(keys) or exists(select 1 from jsonb_object_keys(p_payload) k where not k=any(keys)) then raise exception 'Invalid wealth fields' using errcode='23514'; end if;
 if p_payload->'contractVersion' is distinct from '1'::jsonb then raise exception 'UPGRADE_REQUIRED' using errcode='P7101'; end if;
 if p_operation='create' then
  if p_payload->>'id' is distinct from p_item_id::text then raise exception 'Identity mismatch' using errcode='23514'; end if;
  if jsonb_typeof(p_payload->'kind') is distinct from 'string' or jsonb_typeof(p_payload->'group') is distinct from 'string' then raise exception 'Invalid classification' using errcode='23514'; end if;
 else
  select * into item from public.finance_wealth_items where user_id=owner and id=p_item_id for update;
  if not found then raise exception 'Not found' using errcode='P7104'; end if;
  if jsonb_typeof(p_payload->case when p_operation='observe' then 'itemRevision' else 'revision' end) is distinct from 'number' or (p_payload->>case when p_operation='observe' then 'itemRevision' else 'revision' end)!~'^[1-9][0-9]{0,9}$' then raise exception 'Invalid revision' using errcode='23514'; end if;
  if (p_payload->>case when p_operation='observe' then 'itemRevision' else 'revision' end)::bigint<>item.revision then raise exception 'Wealth item changed' using errcode='P7102'; end if;
 end if;
 if p_operation in ('create','metadata') then
  if jsonb_typeof(p_payload->'name') is distinct from 'string' or length(p_payload->>'name') not between 1 and 80 or p_payload->>'name'<>btrim(p_payload->>'name') or p_payload->>'name'~'[[:cntrl:]]' then raise exception 'Invalid name' using errcode='23514'; end if;
 end if;
 if p_operation='metadata' then
  if jsonb_typeof(p_payload->'archived') is distinct from 'boolean' then raise exception 'Invalid archive flag' using errcode='23514'; end if;
  update public.finance_wealth_items set name=p_payload->>'name',archived=(p_payload->>'archived')::boolean where user_id=owner and id=p_item_id;
  return jsonb_build_object('ok',true,'itemId',p_item_id);
 end if;
 if p_operation='close' then
  if item.closed_on is not null then raise exception 'Item already closed' using errcode='P7102'; end if;
  if jsonb_typeof(p_payload->'closedOn') is distinct from 'string' or p_payload->>'closedOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Invalid close date' using errcode='23514'; end if;
  day:=(p_payload->>'closedOn')::date;amount:=0;rid:=(p_payload->>'observationRevisionId')::uuid;
  select max(valuation_date) into latest from public.finance_wealth_observations where user_id=owner and item_id=p_item_id;
  if day<latest then raise exception 'Closure precedes latest valuation' using errcode='23514'; end if;
 else
  if jsonb_typeof(p_payload->'valuationDate') is distinct from 'string' or p_payload->>'valuationDate'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_typeof(p_payload->'balancePaise') is distinct from 'number' or p_payload->>'balancePaise'!~'^(0|[1-9][0-9]{0,12})$' or jsonb_typeof(p_payload->'note') is distinct from 'string' or length(p_payload->>'note')>240 then raise exception 'Invalid valuation' using errcode='23514'; end if;
  day:=(p_payload->>'valuationDate')::date;amount:=(p_payload->>'balancePaise')::bigint;
  rid:=(p_payload->>case when p_operation='create' then 'initialRevisionId' else 'id' end)::uuid;
 end if;
 if day is null or day<date '1900-01-01' or day>date '2100-12-31' or day>(now() at time zone 'Asia/Kolkata')::date or rid is null then raise exception 'Invalid valuation date/identity' using errcode='23514'; end if;
 obs:=(p_payload->>case when p_operation='create' then 'initialObservationId' else 'observationId' end)::uuid;
 if obs is null then raise exception 'Invalid observation identity' using errcode='23514'; end if;
 if p_operation='create' then
  insert into public.finance_wealth_items(id,user_id,kind,item_group,name) values(p_item_id,owner,p_payload->>'kind',p_payload->>'group',p_payload->>'name');
 else
  select * into prior from public.finance_wealth_observations where user_id=owner and item_id=p_item_id and valuation_date=day order by revision desc limit 1;
  if jsonb_typeof(p_payload->'expectedObservationRevision') is distinct from 'number' or p_payload->>'expectedObservationRevision'!~'^(0|[1-9][0-9]{0,9})$' then raise exception 'Invalid expected revision' using errcode='23514'; end if;
  if (p_payload->>'expectedObservationRevision')::bigint<>coalesce(prior.revision,0) or (prior.id is not null and obs<>prior.observation_id) then raise exception 'Observation changed' using errcode='P7102'; end if;
 end if;
 insert into public.finance_wealth_observations(id,user_id,observation_id,item_id,valuation_date,amount_paise,revision,note) values(rid,owner,obs,p_item_id,day,amount,coalesce(prior.revision,0)+1,case when p_operation='close' then 'Explicit zero-balance closure' else p_payload->>'note' end);
 if p_operation='close' then update public.finance_wealth_items set closed_on=day,close_operation_id=(p_payload->>'id')::uuid where user_id=owner and id=p_item_id; end if;
 return jsonb_build_object('ok',true,'itemId',p_item_id,'observationId',obs,'observationRevisionId',rid);
end $$;
revoke all on function public.finance_write_wealth(text,uuid,jsonb) from public,anon;
grant execute on function public.finance_write_wealth(text,uuid,jsonb) to authenticated;

create function public.finance_wealth_snapshot(p_as_of date,p_limit integer default 25,p_after uuid default null,p_include_archived boolean default false)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if p_as_of is null or p_as_of<date '1900-01-01' or p_as_of>date '2100-12-31' or p_as_of>(now() at time zone 'Asia/Kolkata')::date or p_limit is null or p_limit not between 1 and 100 or p_include_archived is null then raise exception 'Invalid wealth query' using errcode='23514'; end if;
 with valued as (
  select i.*,o.valuation_date,o.amount_paise,o.observation_id,o.id observation_revision_id,o.revision observation_revision,
   case when o.id is null then null else (p_as_of-o.valuation_date) end age_days
  from public.finance_wealth_items i left join lateral(select * from public.finance_wealth_observations o where o.user_id=i.user_id and o.item_id=i.id and o.valuation_date<=p_as_of order by o.valuation_date desc,o.revision desc limit 1)o on true where i.user_id=(select auth.uid())
 ),page as(select * from valued where (p_include_archived or not archived) and (p_after is null or id>p_after) order by id limit p_limit+1),visible as(select * from page order by id limit p_limit)
 select jsonb_build_object('contractVersion',1,'asOf',p_as_of,'totals',(select jsonb_build_object('assetsPaise',coalesce(sum(amount_paise)filter(where kind='asset'),0)::text,'liabilitiesPaise',coalesce(sum(amount_paise)filter(where kind='liability'),0)::text,'netWorthPaise',coalesce(sum(case when kind='asset' then amount_paise else -amount_paise end),0)::text,'archivedAssetsPaise',coalesce(sum(amount_paise)filter(where kind='asset' and archived),0)::text,'archivedLiabilitiesPaise',coalesce(sum(amount_paise)filter(where kind='liability' and archived),0)::text,'itemCount',count(*),'knownCount',count(amount_paise),'staleCount',count(*)filter(where age_days>35),'incomplete',count(*)filter(where amount_paise is null)>0) from valued),'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'group',item_group,'name',name,'currency',currency,'archived',archived,'closedOn',closed_on,'closeOperationId',close_operation_id,'revision',revision,'createdAt',created_at,'updatedAt',updated_at,'valuePaise',amount_paise::text,'valuationDate',valuation_date,'observationId',observation_id,'observationRevisionId',observation_revision_id,'observationRevision',observation_revision,'ageDays',age_days,'stale',coalesce(age_days>35,false)) order by id)from visible),'[]'::jsonb),'nextCursor',case when (select count(*)from page)>p_limit then(select id from visible order by id desc limit 1)else null end)into result;
 return result;
end $$;
revoke all on function public.finance_wealth_snapshot(date,integer,uuid,boolean) from public,anon;
grant execute on function public.finance_wealth_snapshot(date,integer,uuid,boolean) to authenticated;
create function public.finance_wealth_history(p_item_id uuid,p_limit integer default 25,p_before_date date default null,p_before_revision integer default null)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; item public.finance_wealth_items%rowtype;
begin
 if p_item_id is null or p_limit is null or p_limit not between 1 and 100 or (p_before_date is null)<>(p_before_revision is null) or (p_before_revision is not null and p_before_revision not between 1 and 2147483646) or (p_before_date is not null and p_before_date not between date '1900-01-01' and date '2100-12-31') then raise exception 'Invalid history cursor' using errcode='23514'; end if;
 select * into item from public.finance_wealth_items where user_id=(select auth.uid()) and id=p_item_id;
 if not found then raise exception 'Not found' using errcode='P7104'; end if;
 with all_rows as(select o.*,max(revision)over(partition by observation_id) latest_revision from public.finance_wealth_observations o where user_id=item.user_id and item_id=p_item_id),page as(select * from all_rows where p_before_date is null or (valuation_date,revision)<(p_before_date,p_before_revision) order by valuation_date desc,revision desc limit p_limit+1),visible as(select * from page order by valuation_date desc,revision desc limit p_limit)
 select jsonb_build_object('contractVersion',1,'itemId',p_item_id,'itemRevision',item.revision,'closedOn',item.closed_on,'closeOperationId',item.close_operation_id,'totalRevisions',(select count(*)from all_rows),'totalDates',(select count(distinct observation_id)from all_rows),'rows',coalesce((select jsonb_agg(jsonb_build_object('id',id,'observationId',observation_id,'itemId',item_id,'valuationDate',valuation_date,'amountPaise',amount_paise::text,'revision',revision,'note',note,'createdAt',created_at,'currentRevision',revision=latest_revision)order by valuation_date desc,revision desc)from visible),'[]'::jsonb),'nextCursor',case when(select count(*)from page)>p_limit then(select valuation_date::text||':'||revision::text from visible order by valuation_date,revision limit 1)else null end)into result;
 return result;
end $$;
revoke all on function public.finance_wealth_history(uuid,integer,date,integer) from public,anon;
grant execute on function public.finance_wealth_history(uuid,integer,date,integer) to authenticated;
create function public.finance_wealth_trend(p_end_month date,p_count integer default 12)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare day date; points jsonb:='[]'::jsonb; n integer;
begin
 if p_end_month is null or p_end_month<date '1900-01-01' or p_end_month>=date_trunc('month',now() at time zone 'Asia/Kolkata')::date or p_end_month>date '2100-12-01' or extract(day from p_end_month)<>1 or p_count is null or p_count not between 1 and 24 then raise exception 'Choose 1-24 completed months' using errcode='23514'; end if;
 for n in reverse p_count-1..0 loop
  day:=(p_end_month-make_interval(months=>n)+interval '1 month'-interval '1 day')::date;
  if day>=date '1900-01-01' then points:=points||jsonb_build_array(jsonb_build_object('asOf',day,'totals',public.finance_wealth_snapshot(day,1,null,true)->'totals'));end if;
 end loop;
 return jsonb_build_object('contractVersion',1,'points',points);
end $$;
revoke all on function public.finance_wealth_trend(date,integer) from public,anon;
grant execute on function public.finance_wealth_trend(date,integer) to authenticated;
$raas_sql_4$;
begin
 actual_checksum := encode(sha256(convert_to(migration_sql, 'UTF8')), 'hex');
 if actual_checksum <> expected_checksum then raise exception 'Schema step 4 payload checksum mismatch'; end if;
 select * into installed from finance_private.schema_versions where revision = 4;
 if found then
  if installed.version <> '1.3.0' or installed.checksum <> actual_checksum then raise exception 'Applied schema step 4 differs from this file'; end if;
 else
  if (select count(*) from finance_private.schema_versions)<>3 then raise exception 'Incomplete schema history'; end if;
  execute migration_sql;
  insert into finance_private.schema_versions(revision,version,checksum) values(4,'1.3.0',actual_checksum);
 end if;
end
$raas_step_4$;
-- END SCHEMA STEP 4

-- BEGIN SCHEMA STEP 5 VERSION 1.4.0
-- Immutable once applied. Payload SHA-256: 43fc99c743e26bebfac329e19dc6105ffa5b42a3ee57266a8fee62fe732bdda3
do $raas_step_5$
declare
 expected_checksum constant text := '43fc99c743e26bebfac329e19dc6105ffa5b42a3ee57266a8fee62fe732bdda3';
 actual_checksum text;
 installed finance_private.schema_versions%rowtype;
 migration_sql constant text := $raas_sql_5$-- Account-only interest-free personal loans. No transaction/net-worth side effects.
create table public.finance_loans (
 id uuid primary key,
 user_id uuid not null default auth.uid() references public.finance_configuration(user_id) on delete cascade,
 direction text not null check(direction in ('lent','borrowed')),
 person text not null check(length(person) between 1 and 80 and person=btrim(person) and person !~ '[[:cntrl:]]'),
 relationship text not null check(relationship in ('friend','family','other')),
 amount_paise bigint not null check(amount_paise between 1 and 9999999999),
 loan_date date not null check(loan_date between date '1900-01-01' and date '2100-12-31'),
 due_date date check(due_date between loan_date and date '2100-12-31'),
 note text not null default '' check(length(note)<=240),
 revision integer not null default 1 check(revision between 1 and 2147483646),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(user_id,id)
);
create table public.finance_loan_repayments (
 id uuid primary key,
 user_id uuid not null default auth.uid(),
 loan_id uuid not null,
 amount_paise bigint not null check(amount_paise between 1 and 9999999999),
 repayment_date date not null check(repayment_date between date '1900-01-01' and date '2100-12-31'),
 note text not null default '' check(length(note)<=240),
 created_at timestamptz not null default now(),
 voided_at timestamptz,
 void_reason text check(length(btrim(void_reason)) between 2 and 240),
 check((voided_at is null)=(void_reason is null)),
 foreign key(user_id,loan_id) references public.finance_loans(user_id,id) on delete cascade
);
create index finance_loan_repayments_owner_loan_date_idx on public.finance_loan_repayments(user_id,loan_id,repayment_date desc,created_at desc,id desc);
alter table public.finance_loans enable row level security;
alter table public.finance_loans force row level security;
alter table public.finance_loan_repayments enable row level security;
alter table public.finance_loan_repayments force row level security;
revoke all on public.finance_loans,public.finance_loan_repayments from public,anon,authenticated;
grant select on public.finance_loans,public.finance_loan_repayments to authenticated;
create policy loans_owner_read on public.finance_loans for select to authenticated using((select auth.uid())=user_id);
create policy repayments_owner_read on public.finance_loan_repayments for select to authenticated using((select auth.uid())=user_id);
-- API roles cannot insert/update/delete these tables directly. Writes use the constrained RPC below.
create view public.finance_loan_overview with(security_invoker=true) as
 select l.*,coalesce((select sum(r.amount_paise) from public.finance_loan_repayments r where r.user_id=l.user_id and r.loan_id=l.id and r.voided_at is null),0)::bigint repaid_paise
 from public.finance_loans l;
revoke all on public.finance_loan_overview from public,anon,authenticated;
grant select on public.finance_loan_overview to authenticated;
create function finance_private.personal_loan_json(l public.finance_loan_overview)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',l.id,'direction',l.direction,'person',l.person,'relationship',l.relationship,
 'amountPaise',l.amount_paise::text,'repaidPaise',l.repaid_paise::text,'outstandingPaise',(l.amount_paise-l.repaid_paise)::text,
 'loanDate',l.loan_date,'dueDate',l.due_date,'note',l.note,'revision',l.revision,'createdAt',l.created_at,'updatedAt',l.updated_at,
 'status',case when l.amount_paise=l.repaid_paise then 'settled' when l.due_date<(now() at time zone 'Asia/Kolkata')::date then 'overdue' else 'open' end);
$$;
revoke all on function finance_private.personal_loan_json(public.finance_loan_overview) from public,anon;
grant execute on function finance_private.personal_loan_json(public.finance_loan_overview) to authenticated;
create function public.finance_loans_list(p_direction text default 'all',p_status text default 'all',p_search text default '',p_limit integer default 25,p_after uuid default null)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null then raise exception 'Not authenticated' using errcode='42501'; end if;
 if p_direction is null or p_direction not in('all','lent','borrowed') or p_status is null or p_status not in('all','open','settled','overdue') or p_search is null or length(p_search)>80 or p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid loan query' using errcode='23514'; end if;
 with owned as materialized(select * from public.finance_loan_overview where user_id=(select auth.uid())),
 filtered as(select * from owned where (p_direction='all' or direction=p_direction) and (p_search='' or position(lower(btrim(p_search)) in lower(person))>0)
 and (p_status='all' or (p_status='settled' and amount_paise=repaid_paise) or (p_status='overdue' and amount_paise>repaid_paise and due_date<(now() at time zone 'Asia/Kolkata')::date) or (p_status='open' and amount_paise>repaid_paise and (due_date is null or due_date>=(now() at time zone 'Asia/Kolkata')::date)))),
 page as(select * from filtered where p_after is null or id>p_after order by id limit p_limit+1),
 visible as(select * from page order by id limit p_limit)
 select jsonb_build_object('contractVersion',1,'asOf',(now() at time zone 'Asia/Kolkata')::date,
 'items',coalesce((select jsonb_agg(finance_private.personal_loan_json(v) order by v.id) from visible v),'[]'::jsonb),
 'count',(select count(*) from filtered),'nextCursor',case when (select count(*) from page)>p_limit then(select id from visible order by id desc limit 1)else null end,
 'totals',(select jsonb_build_object('lentOutstanding',coalesce(sum(amount_paise-repaid_paise)filter(where direction='lent'),0)::text,
 'borrowedOutstanding',coalesce(sum(amount_paise-repaid_paise)filter(where direction='borrowed'),0)::text,
 'lentOverdue',coalesce(sum(amount_paise-repaid_paise)filter(where direction='lent' and due_date<(now() at time zone 'Asia/Kolkata')::date),0)::text,
 'borrowedOverdue',coalesce(sum(amount_paise-repaid_paise)filter(where direction='borrowed' and due_date<(now() at time zone 'Asia/Kolkata')::date),0)::text)from owned))into result;
 return result;
end $$;
create function public.finance_loan_detail(p_loan_id uuid,p_page integer default 1)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare l public.finance_loan_overview%rowtype;result jsonb;
begin
 if auth.uid() is null then raise exception 'Not authenticated' using errcode='42501';end if;
 if p_page is null or p_page not between 1 and 40 then raise exception 'Invalid history page' using errcode='23514';end if;
 select * into l from public.finance_loan_overview where user_id=(select auth.uid()) and id=p_loan_id;
 if not found then raise exception 'Loan not found' using errcode='P7204';end if;
 select jsonb_build_object('contractVersion',1,'loan',finance_private.personal_loan_json(l),'page',p_page,
 'repaymentCount',(select count(*) from public.finance_loan_repayments where user_id=l.user_id and loan_id=l.id),
 'repayments',coalesce((select jsonb_agg(jsonb_build_object('id',id,'amountPaise',amount_paise::text,'date',repayment_date,'note',note,'createdAt',created_at,'voidedAt',voided_at,'voidReason',void_reason)order by repayment_date desc,created_at desc,id desc)
 from(select * from public.finance_loan_repayments where user_id=l.user_id and loan_id=l.id order by repayment_date desc,created_at desc,id desc limit 25 offset (p_page-1)*25)r),'[]'::jsonb))into result;
 return result;
end $$;
revoke all on function public.finance_loans_list(text,text,text,integer,uuid),public.finance_loan_detail(uuid,integer) from public,anon;
grant execute on function public.finance_loans_list(text,text,text,integer,uuid),public.finance_loan_detail(uuid,integer) to authenticated;
-- This is the sole client write capability: auth.uid owner, empty search_path, exact fields,
-- owner/config then loan lock order, CAS revision, bounded positive integer paise. No owner parameter.
create function public.finance_write_loan(p_operation text,p_loan_id uuid,p_payload jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare owner uuid:=(select auth.uid());l public.finance_loans%rowtype;keys text[];amount bigint;paid bigint;day date;due date;today date;repayment uuid;earliest date;
begin
 if owner is null then raise exception 'Not authenticated' using errcode='42501';end if;
 if p_operation is null or p_operation not in('create','update','repay','void','delete') or p_loan_id is null or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>8192 then raise exception 'Invalid loan operation' using errcode='23514';end if;
 if p_payload->'contractVersion' is distinct from '1'::jsonb then raise exception 'UPGRADE_REQUIRED' using errcode='P7201';end if;
 keys:=case p_operation when 'create' then array['contractVersion','id','direction','person','relationship','amountPaise','loanDate','dueDate','note']
 when 'update' then array['contractVersion','revision','person','relationship','amountPaise','loanDate','dueDate','note']
 when 'repay' then array['contractVersion','revision','id','amountPaise','date','note']
 when 'void' then array['contractVersion','revision','repaymentId','reason'] else array['contractVersion','revision']end;
 if (select count(*)from jsonb_object_keys(p_payload))<>cardinality(keys) or exists(select 1 from jsonb_object_keys(p_payload)k where not k=any(keys)) then raise exception 'Invalid loan fields' using errcode='23514';end if;
 perform 1 from public.finance_configuration where user_id=owner for update;
 if not found then raise exception 'Initialize account configuration first' using errcode='23514';end if;
 today:=(clock_timestamp() at time zone 'Asia/Kolkata')::date;
 if p_operation='create' then
  if p_payload->>'id' is distinct from p_loan_id::text or jsonb_typeof(p_payload->'direction') is distinct from 'string' or p_payload->>'direction' not in('lent','borrowed') then raise exception 'Invalid loan identity/direction' using errcode='23514';end if;
  if (select count(*)from public.finance_loans where user_id=owner)>=500 then raise exception 'Loan capacity reached' using errcode='23514';end if;
 else
  select * into l from public.finance_loans where user_id=owner and id=p_loan_id for update;
  if not found then raise exception 'Loan not found' using errcode='P7204';end if;
  if jsonb_typeof(p_payload->'revision') is distinct from 'number' or (p_payload->>'revision')!~'^[1-9][0-9]{0,9}$' then raise exception 'Invalid revision' using errcode='23514';end if;
  if (p_payload->>'revision')::bigint<>l.revision then raise exception 'Loan changed; review saved state' using errcode='P7202';end if;
 end if;
 if p_operation in('create','update','repay') then
  if jsonb_typeof(p_payload->'amountPaise') is distinct from 'number' or (p_payload->>'amountPaise')!~'^[1-9][0-9]{0,9}$' or (p_payload->>'amountPaise')::bigint>9999999999 then raise exception 'Invalid loan amount' using errcode='23514';end if;
  amount:=(p_payload->>'amountPaise')::bigint;
  if jsonb_typeof(p_payload->'note') is distinct from 'string' or length(p_payload->>'note')>240 then raise exception 'Invalid note' using errcode='23514';end if;
 end if;
 if p_operation in('create','update') then
  if jsonb_typeof(p_payload->'person') is distinct from 'string' or length(p_payload->>'person')not between 1 and 80 or p_payload->>'person'<>btrim(p_payload->>'person') or p_payload->>'person'~'[[:cntrl:]]' or jsonb_typeof(p_payload->'relationship') is distinct from 'string' or p_payload->>'relationship'not in('friend','family','other')then raise exception 'Invalid person/relationship' using errcode='23514';end if;
  if jsonb_typeof(p_payload->'loanDate') is distinct from 'string' or (p_payload->>'loanDate')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Invalid loan date' using errcode='23514';end if;
  day:=(p_payload->>'loanDate')::date;
  if day not between date '1900-01-01' and least(today,date '2100-12-31')then raise exception 'Invalid/future loan date' using errcode='23514';end if;
  if p_payload->'dueDate'='null'::jsonb then due:=null;
  else
   if jsonb_typeof(p_payload->'dueDate') is distinct from 'string' or (p_payload->>'dueDate')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'then raise exception 'Invalid due date' using errcode='23514';end if;
   due:=(p_payload->>'dueDate')::date;
   if due<day or due>date '2100-12-31' then raise exception 'Due date precedes loan' using errcode='23514';end if;
  end if;
  if p_operation='create' then
   insert into public.finance_loans(id,user_id,direction,person,relationship,amount_paise,loan_date,due_date,note)values(p_loan_id,owner,p_payload->>'direction',p_payload->>'person',p_payload->>'relationship',amount,day,due,p_payload->>'note');
   return jsonb_build_object('ok',true,'id',p_loan_id);
  end if;
 end if;
 select coalesce(sum(amount_paise)filter(where voided_at is null),0),min(repayment_date) into paid,earliest from public.finance_loan_repayments where user_id=owner and loan_id=p_loan_id;
 if p_operation='update' then
  if amount<paid or day>earliest then raise exception 'Cannot reduce below repayments or move date after history' using errcode='23514';end if;
  update public.finance_loans set person=p_payload->>'person',relationship=p_payload->>'relationship',amount_paise=amount,loan_date=day,due_date=due,note=p_payload->>'note',revision=revision+1,updated_at=now()where user_id=owner and id=p_loan_id;
 elsif p_operation='repay' then
  if amount>l.amount_paise-paid then raise exception 'Repayment exceeds outstanding' using errcode='23514';end if;
  if (select count(*)from public.finance_loan_repayments where user_id=owner and loan_id=p_loan_id)>=1000 then raise exception 'Repayment history capacity reached' using errcode='23514';end if;
  if jsonb_typeof(p_payload->'date') is distinct from 'string' or (p_payload->>'date')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_typeof(p_payload->'id') is distinct from 'string' then raise exception 'Invalid repayment date/id' using errcode='23514';end if;
  day:=(p_payload->>'date')::date;repayment:=(p_payload->>'id')::uuid;
  if day<l.loan_date or day>least(today,date '2100-12-31')or repayment is null then raise exception 'Invalid repayment date/id' using errcode='23514';end if;
  insert into public.finance_loan_repayments(id,user_id,loan_id,amount_paise,repayment_date,note)values(repayment,owner,p_loan_id,amount,day,p_payload->>'note');
  update public.finance_loans set revision=revision+1,updated_at=now()where user_id=owner and id=p_loan_id;
 elsif p_operation='void' then
  if jsonb_typeof(p_payload->'repaymentId')is distinct from 'string' or jsonb_typeof(p_payload->'reason')is distinct from 'string' or length(btrim(p_payload->>'reason'))not between 2 and 240 then raise exception 'Invalid void fields' using errcode='23514';end if;
  repayment:=(p_payload->>'repaymentId')::uuid;
  update public.finance_loan_repayments set voided_at=now(),void_reason=p_payload->>'reason'where user_id=owner and loan_id=p_loan_id and id=repayment and voided_at is null;
  if not found then raise exception 'Repayment not found or already voided' using errcode='P7204';end if;
  update public.finance_loans set revision=revision+1,updated_at=now()where user_id=owner and id=p_loan_id;
 elsif p_operation='delete' then
  if exists(select 1 from public.finance_loan_repayments where user_id=owner and loan_id=p_loan_id)then raise exception 'Repayment history must be retained' using errcode='23514';end if;
  delete from public.finance_loans where user_id=owner and id=p_loan_id;
 end if;
 return jsonb_build_object('ok',true,'id',p_loan_id);
end $$;
revoke all on function public.finance_write_loan(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.finance_write_loan(text,uuid,jsonb) to authenticated;
$raas_sql_5$;
begin
 actual_checksum := encode(sha256(convert_to(migration_sql, 'UTF8')), 'hex');
 if actual_checksum <> expected_checksum then raise exception 'Schema step 5 payload checksum mismatch'; end if;
 select * into installed from finance_private.schema_versions where revision = 5;
 if found then
  if installed.version <> '1.4.0' or installed.checksum <> actual_checksum then raise exception 'Applied schema step 5 differs from this file'; end if;
 else
  if (select count(*) from finance_private.schema_versions)<>4 then raise exception 'Incomplete schema history'; end if;
  execute migration_sql;
  insert into finance_private.schema_versions(revision,version,checksum) values(5,'1.4.0',actual_checksum);
 end if;
end
$raas_step_5$;
-- END SCHEMA STEP 5

-- Append future complete versioned steps ABOVE this final verification/commit.
-- Increase Schema-Version / Schema-Revision and the maximum revision guard together.
do $raas_verify$
begin
  if (select count(*) from finance_private.schema_versions) <> 5
    or not exists(select 1 from finance_private.schema_versions where revision=5 and version='1.4.0') then
    raise exception 'Expected schema 1.4.0 / revision 5 was not fully installed. Transaction rolled back.';
  end if;
end
$raas_verify$;
commit;

-- SQL Editor result: installed schema version. Run separately later to inspect it too.
select version as schema_version, revision, applied_at
from finance_private.schema_versions order by revision desc limit 1;
