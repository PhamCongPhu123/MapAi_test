create table if not exists public.user_passports (
    user_id text primary key references public."Users"("Id") on delete cascade,
    stamps jsonb not null default '[]'::jsonb check (jsonb_typeof(stamps) = 'array'),
    badges jsonb not null default '[]'::jsonb check (jsonb_typeof(badges) = 'array'),
    updated_at timestamptz not null default now()
);

alter table public.user_passports enable row level security;
revoke all on public.user_passports from public, anon, authenticated;
