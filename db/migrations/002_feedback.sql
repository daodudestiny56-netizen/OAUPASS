-- Tester reviews collected from the /review page.
create table feedback (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete set null,
  name text,
  tester_role text not null check (tester_role in ('student','vendor','driver_tmc','other')),
  rating_overall smallint not null check (rating_overall between 1 and 5),
  rating_ease smallint not null check (rating_ease between 1 and 5),
  rating_speed smallint not null check (rating_speed between 1 and 5),
  rating_trust smallint not null check (rating_trust between 1 and 5),
  would_use text not null check (would_use in ('yes','maybe','no')),
  liked text,
  improve text,
  device text check (device in ('android','iphone','laptop','other')),
  contact text,                                   -- optional, only for follow-up; never shown publicly
  quote_ok boolean not null default false,        -- tester agrees we may quote them
  approved boolean not null default false,        -- admin approves before anything is shown publicly
  created_at timestamptz not null default now()
);
create index feedback_created_idx on feedback (created_at desc);
create index feedback_public_idx on feedback (created_at desc) where approved and quote_ok;
