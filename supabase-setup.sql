/* ============================================================
 *  茶道生活 · 收藏数数据库脚本（可重复执行，不会报 already exists）
 *
 *  怎么用：
 *  1. Supabase 后台 → 左侧 SQL Editor（SQL 编辑器）→ New query
 *  2. 把本文件全部内容复制进去 → 点 Run，看到 Success 即可
 *  3. 本脚本会：补全缺失列、开启权限、创建 +1/-1 函数
 *
 *  说明：
 *  - quotes_stats 表：每句话一行，text 是句子内容（唯一），count 是收藏数
 *  - 收藏动作走 increment_quote_count（+1），取消收藏走 decrement_quote_count（-1）
 *  - 只开放「读取」给所有人；写入只能通过函数，避免别人直接改数字
 * ============================================================ */

-- 1) 建表（如果已经存在就跳过）
create table if not exists public.quotes_stats (
  id         bigint generated always as identity primary key,
  text       text not null unique,
  count      integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 兼容早期手动建的表：补齐缺失的时间列（解决 updated_at does not exist）
alter table public.quotes_stats add column if not exists created_at timestamptz not null default now();
alter table public.quotes_stats add column if not exists updated_at timestamptz not null default now();

-- 兼容旧表：count 为空补 0、默认值改为 0、设为非空
update public.quotes_stats set count = 0 where count is null;
alter table public.quotes_stats alter column count set default 0;
alter table public.quotes_stats alter column count set not null;

-- 2) 开启行级安全（RLS）
alter table public.quotes_stats enable row level security;

-- 3) 所有人都可以读取收藏数
drop policy if exists "Allow public read" on public.quotes_stats;
create policy "Allow public read"
  on public.quotes_stats
  for select
  to anon, authenticated
  using (true);

-- 4) 收藏 +1 函数（不存在就插入，存在就 +1；不依赖 updated_at，兼容旧表）
create or replace function public.increment_quote_count(p_text text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  insert into public.quotes_stats (text, count)
  values (p_text, 1)
  on conflict (text) do update
    set count = public.quotes_stats.count + 1
  returning count into new_count;

  return new_count;
end;
$$;

grant execute on function public.increment_quote_count(text) to anon, authenticated;

-- 5) 取消收藏 -1 函数（最低为 0；没有该行时返回 0）
create or replace function public.decrement_quote_count(p_text text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  update public.quotes_stats
     set count = greatest(count - 1, 0)
   where text = p_text
  returning count into new_count;

  if not found then
    return 0;
  end if;
  return new_count;
end;
$$;

grant execute on function public.decrement_quote_count(text) to anon, authenticated;

-- 6) 关闭旧的公开直写策略，统一由上面的函数写入（更安全）
drop policy if exists "Allow public insert" on public.quotes_stats;
drop policy if exists "Allow public update" on public.quotes_stats;

/* ============================================================
 *  验证（可选）：
 *  select public.increment_quote_count('测试句子');  -- 应返回 1
 *  select public.decrement_quote_count('测试句子');  -- 应返回 0
 *  测试后可在 Table Editor 里删除「测试句子」这一行。
 * ============================================================ */
-- （注：内容由AI生成）
