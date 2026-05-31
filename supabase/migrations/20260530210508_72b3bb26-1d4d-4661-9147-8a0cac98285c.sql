
-- touch_updated_at: not SECURITY DEFINER, fix search_path
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- handle_new_user must remain SECURITY DEFINER (trigger inserts into profiles),
-- but revoke execute so end-users cannot call it directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
