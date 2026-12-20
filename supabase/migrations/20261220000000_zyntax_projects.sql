create table if not exists public.zyntax_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  revision integer not null default 1 check (revision > 0),
  definition jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.zyntax_projects enable row level security;

create policy "owners read projects" on public.zyntax_projects
  for select to authenticated using (auth.uid() = owner_id);
create policy "owners create projects" on public.zyntax_projects
  for insert to authenticated with check (auth.uid() = owner_id);
create policy "owners update projects" on public.zyntax_projects
  for update to authenticated using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
create policy "owners delete projects" on public.zyntax_projects
  for delete to authenticated using (auth.uid() = owner_id);
