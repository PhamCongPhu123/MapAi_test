-- Apply to the Supabase PostgreSQL database used by the MapAI API.
create table if not exists public.trip_plans (
    user_id text not null references public."Users"("Id") on delete cascade,
    id uuid not null,
    revision integer not null check (revision > 0),
    mutation_id uuid not null,
    deleted boolean not null default false,
    plan jsonb,
    primary key (user_id, id),
    check ((deleted and plan is null) or (not deleted and plan is not null))
);

alter table public.trip_plans enable row level security;

-- Browser access goes through the authenticated MapAI API and its server role.
revoke all on public.trip_plans from public, anon, authenticated;
