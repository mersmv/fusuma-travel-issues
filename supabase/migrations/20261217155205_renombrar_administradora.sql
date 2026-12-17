alter table public.profiles drop constraint profiles_check;

do $$
declare
  admin_id uuid;
begin
  select id into admin_id from public.profiles
    where codigo='nora' and rol='administrador' and nombre='Mercedes Sierra';
  if admin_id is not null then
    update auth.users set email='mercedes@nomadia.example.com', updated_at=now()
      where id=admin_id and email='nora@nomadia.example.com';
    if not found then raise exception 'Cuenta de administración inesperada'; end if;

    update auth.identities
      set identity_data=jsonb_set(identity_data,'{email}',to_jsonb('mercedes@nomadia.example.com'::text)), updated_at=now()
      where user_id=admin_id and provider='email' and identity_data->>'email'='nora@nomadia.example.com';
    if not found then raise exception 'Identidad de administración inesperada'; end if;

    update public.profiles set codigo='mercedes' where id=admin_id;
  end if;
end $$;

alter table public.profiles add constraint profiles_check check (
  (rol='administrador' and codigo='mercedes') or
  (rol='responsable' and codigo in ('lucia','marc','irene','dani'))
);
