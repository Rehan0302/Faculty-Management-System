
drop policy if exists "Avatar images are publicly readable" on storage.objects;
create policy "Staff can view avatars" on storage.objects for select to authenticated using (bucket_id = 'avatars');

create or replace function public.review_leave(_id uuid, _decision public.leave_status, _comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _req public.leave_requests%rowtype;
begin
  if _uid is null then raise exception 'Not authenticated'; end if;
  if _decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected'; end if;
  select * into _req from public.leave_requests where id = _id for update;
  if not found then raise exception 'Leave request not found'; end if;
  if _req.status <> 'pending' then raise exception 'This request has already been %', _req.status; end if;
  if _req.user_id = _uid then raise exception 'You cannot review your own leave request'; end if;
  if not (public.can_view_all(_uid) or public.is_hod_of(_uid, _req.department_id)) then
    raise exception 'You are not allowed to review this request';
  end if;
  update public.leave_requests set status = _decision, reviewer_id = _uid, reviewer_comment = nullif(trim(coalesce(_comment, '')), ''), reviewed_at = now()
   where id = _id;
  if _decision = 'approved' then
    update public.leave_balances set used = used + _req.days
     where user_id = _req.user_id and leave_type = _req.leave_type and year = extract(year from _req.start_date)::int;
  end if;
  insert into public.notifications(user_id, title, body, link)
  values (_req.user_id, 'Leave ' || _decision,
          'Your ' || _req.leave_type || ' leave from ' || to_char(_req.start_date, 'DD Mon') || ' to ' || to_char(_req.end_date, 'DD Mon YYYY') || ' was ' || _decision || '.',
          '/leaves');
end $$;
revoke execute on function public.review_leave(uuid, public.leave_status, text) from public, anon;
grant execute on function public.review_leave(uuid, public.leave_status, text) to authenticated;

-- HOD leave: also notify principals
create or replace function public.notify_principal_on_hod_leave() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.has_role(new.user_id, 'hod') then
    insert into public.notifications(user_id, title, body, link)
    select ur.user_id, 'HOD leave request', p.full_name || ' (HOD) requested ' || new.days || ' day(s) of leave', '/approvals'
    from public.user_roles ur, public.profiles p
    where ur.role = 'principal' and p.id = new.user_id and ur.user_id <> new.user_id;
  end if;
  return null;
end $$;
create trigger leave_notify_principal after insert on public.leave_requests for each row execute function public.notify_principal_on_hod_leave();
