-- Adds subcategories, so spending can be opened from simple to detailed.
-- Must match supabase/functions/scan-receipt/categories.ts.
update public.categories set name = 'Groceries' where id = 'food' and user_id is null;

insert into public.categories (id, parent_id, name) values
  ('food_delivery', null, 'Food delivery'),
  ('eating_out', null, 'Eating out'),
  ('vegetables', 'food', 'Vegetables'),
  ('fruit', 'food', 'Fruit'),
  ('meat', 'food', 'Meat'),
  ('fish', 'food', 'Fish'),
  ('dairy_eggs', 'food', 'Dairy and eggs'),
  ('bread', 'food', 'Bread'),
  ('pantry', 'food', 'Pantry'),
  ('ready_meals', 'food', 'Ready meals'),
  ('sweets', 'food', 'Sweets'),
  ('snacks', 'food', 'Snacks and crisps'),
  ('drinks', 'food', 'Drinks'),
  ('alcohol', 'food', 'Alcohol'),
  ('fuel', 'transport', 'Fuel and charging'),
  ('tickets_taxi', 'transport', 'Tickets and taxi'),
  ('parking_fines', 'transport', 'Parking and fines'),
  ('vehicle_costs', 'transport', 'Car costs'),
  ('medicine', 'health', 'Medicine'),
  ('care_services', 'health', 'Doctor and care'),
  ('household', 'shopping', 'Household'),
  ('personal_care', 'shopping', 'Personal care'),
  ('clothing', 'shopping', 'Clothing'),
  ('electronics', 'shopping', 'Electronics'),
  ('home_garden', 'shopping', 'Home and garden'),
  ('events', 'leisure', 'Events'),
  ('hobbies_books', 'leisure', 'Hobbies and books'),
  ('tobacco', 'other', 'Tobacco'),
  ('services_fees', 'other', 'Services and fees');

-- Two levels at most, and a subcategory belongs to a built-in category or to the same person.
create function private.check_category_parent() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if not exists (
    select 1 from public.categories p
    where p.id = new.parent_id and p.parent_id is null and p.id <> new.id
      and (p.user_id is null or p.user_id = new.user_id)
  ) or exists (select 1 from public.categories c where c.parent_id = new.id) then
    raise exception 'bad_parent_category' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function private.check_category_parent() from public, anon, authenticated;
create trigger check_category_parent before insert or update of parent_id, user_id on public.categories
  for each row execute function private.check_category_parent();
