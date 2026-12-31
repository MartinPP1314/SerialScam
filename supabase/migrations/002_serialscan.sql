begin;
alter table public.categories drop constraint categories_icon_check;
alter table public.categories add constraint categories_icon_check check(icon in ('laptop','pc','monitor','printer','tablet','phone','router','switch','camera','box','projector','tv','smartphone'));
alter table public.registrations add column manufacturer_serial text
  check (manufacturer_serial is null or length(btrim(manufacturer_serial)) between 1 and 100);
create unique index manufacturer_per_owner on public.registrations(owner_id,upper(btrim(manufacturer_serial)))
  where manufacturer_serial is not null;
commit;
