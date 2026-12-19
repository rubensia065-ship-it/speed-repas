-- Alerte « nouvelle commande » dans le tableau de bord administrateur.
-- Le trigger crée une notification admin_notifications (type new_order) dès que
-- le total d'une commande est calculé par place_order, sans modifier le RPC.
-- La notification est ensuite diffusée en temps réel (Supabase Realtime) et
-- déclenche le son + le toast côté administration.

create or replace function public.notify_new_order()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.total_fcfa is not null and new.total_fcfa > 0 then
    if not exists (
      select 1
      from public.admin_notifications
      where order_id = new.id and type = 'new_order'
    ) then
      insert into public.admin_notifications (
        order_id, type, title, order_number, customer_name, driver_name,
        amount_fcfa, delivered_at, is_read, created_at
      )
      values (
        new.id,
        'new_order',
        'Nouvelle commande reçue !',
        new.order_number,
        new.customer_name,
        null,
        new.total_fcfa,
        now(),
        false,
        now()
      );
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.notify_new_order() from public;

drop trigger if exists orders_new_order_notification on public.orders;
create trigger orders_new_order_notification
  after insert or update of total_fcfa on public.orders
  for each row
  execute function public.notify_new_order();

notify pgrst, 'reload schema';
