
-- 德翔机械客户开发系统 Supabase 数据库结构
-- 使用方法：
-- 1. 打开 Supabase 项目
-- 2. 进入 SQL Editor
-- 3. 粘贴并运行本文件
-- 4. 如果提示 supabase_realtime publication 已存在该表，可以忽略最后一段 realtime 提示

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.org_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,

  company text not null,
  industry text not null default '待判断',
  region text,
  address text,
  product text,
  possible_demand text,

  phone text,
  contact text,
  source text default '企查查/爱企查',

  status text not null default '未联系',
  wechat_status text not null default '未加',
  level text not null default 'B',
  tags text[] not null default '{}',

  next_follow_date date,
  notes text,

  lng numeric,
  lat numeric,

  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_org_id on public.customers(org_id);
create index if not exists idx_customers_status on public.customers(status);
create index if not exists idx_customers_level on public.customers(level);
create index if not exists idx_customers_industry on public.customers(industry);
create index if not exists idx_customers_next_follow_date on public.customers(next_follow_date);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_org_member(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_members m
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.create_organization(org_name text)
returns table(org_id uuid, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  new_invite_code text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.organizations(name, created_by)
  values (nullif(trim(org_name), ''), auth.uid())
  returning id, organizations.invite_code into new_org_id, new_invite_code;

  insert into public.org_members(org_id, user_id, role)
  values (new_org_id, auth.uid(), 'owner');

  return query select new_org_id, new_invite_code;
end;
$$;

create or replace function public.join_organization(join_code text)
returns table(org_id uuid, org_name text)
language plpgsql
security definer
set search_path = public
as $$
declare
  target_org record;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select id, name into target_org
  from public.organizations
  where upper(invite_code) = upper(trim(join_code))
  limit 1;

  if target_org.id is null then
    raise exception '邀请码不存在';
  end if;

  insert into public.org_members(org_id, user_id, role)
  values (target_org.id, auth.uid(), 'member')
  on conflict (org_id, user_id) do nothing;

  return query select target_org.id, target_org.name;
end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

drop trigger if exists customers_set_updated_at on public.customers;

create trigger customers_set_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.org_members enable row level security;
alter table public.customers enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
using (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "organizations_select_member" on public.organizations;
create policy "organizations_select_member"
on public.organizations for select
using (public.is_org_member(id));

drop policy if exists "org_members_select_self_or_same_org" on public.org_members;
create policy "org_members_select_self_or_same_org"
on public.org_members for select
using (user_id = auth.uid() or public.is_org_member(org_id));

drop policy if exists "customers_select_member" on public.customers;
create policy "customers_select_member"
on public.customers for select
using (public.is_org_member(org_id));

drop policy if exists "customers_insert_member" on public.customers;
create policy "customers_insert_member"
on public.customers for insert
with check (public.is_org_member(org_id));

drop policy if exists "customers_update_member" on public.customers;
create policy "customers_update_member"
on public.customers for update
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

drop policy if exists "customers_delete_member" on public.customers;
create policy "customers_delete_member"
on public.customers for delete
using (public.is_org_member(org_id));

-- 可选：开启 customers 实时协作。
-- 如果运行时报“already member of publication”，说明已经开启，可以忽略。
do $$
begin
  alter publication supabase_realtime add table public.customers;
exception
  when duplicate_object then null;
  when others then null;
end $$;
