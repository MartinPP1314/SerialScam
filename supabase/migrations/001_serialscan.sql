-- Ejecutar una vez como propietario de la base, en un proyecto propio.
begin;
create sequence public.change_no;
create sequence public.serial_blocks;
create table public.categories (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id uuid not null, name text not null check(length(btrim(name)) between 1 and 90),
 prefix text not null check(prefix ~ '^[A-Z0-9]{1,10}$'),
 icon text not null check(icon in ('laptop','pc','monitor','printer','tablet','phone','router','switch','camera','box')),
 active integer not null check(active in (0,1)),
 created_at timestamptz not null, updated_at timestamptz not null,
 sync_status text not null default 'synced' check(sync_status='synced'),
 edit_id uuid not null, rev bigint not null,primary key(owner_id,id)
);
create table public.destination_devices (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id uuid not null, name text not null check(length(btrim(name)) between 1 and 90),
 description text not null check(length(description)<=500), active integer not null check(active in (0,1)),
 created_at timestamptz not null, updated_at timestamptz not null,
 sync_status text not null default 'synced' check(sync_status='synced'),
 edit_id uuid not null, rev bigint not null,primary key(owner_id,id)
);
create table public.registrations (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id uuid not null,category_id uuid not null,destination_device_id uuid,
 brand text not null check(length(brand)<=100),model text not null check(length(model)<=100),
 barcode text not null check(length(barcode) between 1 and 4096),
 barcode_format text not null check(length(barcode_format) between 1 and 60),
 generated_serial text not null unique check(generated_serial ~ '^[A-Z0-9_.-]{1,100}$'),
 image_url text check(length(image_url)<=1500000 and image_url like 'data:image/jpeg;base64,%'),
 observations text not null check(length(observations)<=2000),
 status text not null check(status in ('Registrado','En uso','En reparación','De baja')),
 sync_status text not null default 'synced' check(sync_status='synced'),
 created_at timestamptz not null, updated_at timestamptz not null,deleted_at timestamptz,
 edit_id uuid not null,rev bigint not null,
 primary key(owner_id,id),
 foreign key(owner_id,category_id) references public.categories(owner_id,id),
 foreign key(owner_id,destination_device_id) references public.destination_devices(owner_id,id)
);
create index barcode_idx on public.registrations(owner_id,barcode);
create index history_idx on public.registrations(owner_id,deleted_at,created_at desc);
create index categories_idx on public.registrations(owner_id,category_id);
create index destination_idx on public.registrations(owner_id,destination_device_id);
create table public.serial_sequences (
 id bigint primary key, owner_id uuid not null references auth.users(id) on delete cascade,
 category_id uuid, year integer not null,first_number bigint not null unique, last_number bigint not null unique,
 check(last_number-first_number=999),
 foreign key(owner_id,category_id) references public.categories(owner_id,id)
);
create table public.settings (
 id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 serial_format text not null default 'P-Y-N' check(serial_format in ('P-Y-N','Y-P-N','P_N_Y','P.Y.N')),
 serial_length int not null default 6 check(serial_length between 4 and 12),
 sound_enabled boolean not null default false, vibration_enabled boolean not null default true,
 automatic_save boolean not null default true,save_photographs boolean not null default false,
 dark_mode boolean not null default false,auto_sync boolean not null default true
);
-- Cada llamada entrega un bloque nuevo. Una respuesta perdida deja un hueco seguro.
create function public.reserve_serials(p_year integer)
returns table(first_number bigint,last_number bigint)
language plpgsql security definer set search_path='' as $$
declare block_no bigint;
begin
 if auth.uid() is null or p_year not between 2000 and 9999 then raise exception 'invalid request'; end if;
 block_no:=nextval('public.serial_blocks');
 return query insert into public.serial_sequences as s(id,owner_id,year,first_number,last_number)
 values(block_no,auth.uid(),p_year,block_no*1000-999,block_no*1000) returning s.first_number,s.last_number;
end $$;
revoke all on function public.reserve_serials(integer) from public,anon;
grant execute on function public.reserve_serials(integer) to authenticated;
revoke all on sequence public.serial_blocks,public.change_no from public,anon,authenticated;
-- Serialize revision assignment through commit for each account, even for different rows.
create function public.stamp_change() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text,0));
 if tg_op='UPDATE' then
  if old.owner_id<>new.owner_id or old.id<>new.id or old.created_at<>new.created_at then raise exception 'immutable key'; end if;
  if tg_table_name='registrations' then
   if old.category_id<>new.category_id or old.barcode<>new.barcode or old.barcode_format<>new.barcode_format or old.generated_serial<>new.generated_serial then raise exception 'immutable registration'; end if;
  end if;
 end if;
 new.rev:=nextval('public.change_no');
 return new;
end $$;
revoke all on function public.stamp_change() from public,anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['categories','destination_devices','registrations'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update on public.%I to authenticated',t);
  execute format('create policy own_data on public.%I for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id)',t);
  execute format('create trigger set_revision before insert or update on public.%I for each row execute function public.stamp_change()',t);
  execute format('create index on public.%I(owner_id,rev)',t);
 end loop;
end $$;
alter table public.serial_sequences enable row level security;
alter table public.settings enable row level security;
revoke all on public.serial_sequences,public.settings from public,anon,authenticated;
grant select on public.serial_sequences to authenticated;
grant select,insert,update on public.settings to authenticated;
create policy own_blocks on public.serial_sequences for select to authenticated using ((select auth.uid())=owner_id);
create policy own_settings on public.settings for all to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table public.registrations;
 end if;
end $$;
commit;
