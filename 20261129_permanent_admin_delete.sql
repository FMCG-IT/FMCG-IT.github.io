begin;
-- Keep existing manager authorization and approval flow. Remove dependent rows
-- in the same transaction as the parent; direct deletes get the same cleanup.
create or replace function desk_private.cleanup_deleted_item() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='tickets' then
  delete from desk_private.updates where ticket=old.id;
  delete from desk_private.employee_intake where ticket=old.id;
 elsif tg_table_name='work_tasks' then
  delete from desk_private.work_requests where task=old.id;
  delete from desk_private.work_completed where task=old.id;
 end if;
 return old;
end;$$;
revoke all on function desk_private.cleanup_deleted_item() from public,anon,authenticated;
drop trigger if exists desk_cleanup_ticket on desk_private.tickets;
create trigger desk_cleanup_ticket before delete on desk_private.tickets
 for each row execute function desk_private.cleanup_deleted_item();
drop trigger if exists desk_cleanup_work on desk_private.work_tasks;
create trigger desk_cleanup_work before delete on desk_private.work_tasks
 for each row execute function desk_private.cleanup_deleted_item();
-- Ticket events/notifications and project history/notifications/reminder reads
-- already use ON DELETE CASCADE. Approved delete receipts remain intentionally
-- available to requesters; they contain the result, not the deleted item.
do $$ begin
 if to_regprocedure('desk_private.desk_regular_work_before_permanent_delete(jsonb)') is null then
  alter function public.desk_regular_work_write(jsonb) rename to desk_regular_work_before_permanent_delete;
  alter function public.desk_regular_work_before_permanent_delete(jsonb) set schema desk_private;
 end if;
end;$$;
revoke all on function desk_private.desk_regular_work_before_permanent_delete(jsonb) from public,anon,authenticated;
create or replace function public.desk_regular_work_write(p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare actor desk_private.officers; req desk_private.work_requests; target uuid;
begin
 actor:=desk_private.member();
 if actor.manager=1 and p->>'action'='delete' then
  target:=(p->>'task')::uuid;
 elsif actor.manager=1 and p->>'action'='approve' then
  select * into req from desk_private.work_requests where id=(p->>'request')::uuid;
  if req.kind='delete' then
   target:=req.task;
   perform 1 from desk_private.work_tasks where id=target for update;
   select * into req from desk_private.work_requests where id=req.id for update;
   if req.status is distinct from 'Pending' then raise exception 'Request has already been reviewed';end if;
  end if;
 end if;
 if target is not null then
  delete from desk_private.work_tasks where id=target;
  if not found then raise exception 'Task not found';end if;
  return;
 end if;
 perform desk_private.desk_regular_work_before_permanent_delete(p);
end;$$;
revoke all on function public.desk_regular_work_write(jsonb) from public,anon,authenticated;
grant execute on function public.desk_regular_work_write(jsonb) to authenticated;
commit;
