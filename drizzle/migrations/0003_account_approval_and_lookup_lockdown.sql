alter table public.profiles add column if not exists approved boolean not null default false;
update public.profiles set approved = true;

create or replace function public.is_approved(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.approved from public.profiles p where p.id = _user_id), false)
     and (_user_id = auth.uid() or auth.uid() is null
          or exists (select 1 from public.profiles me where me.id = auth.uid() and me.approved))
$$;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
                 where r.user_id = _user_id and r.role = _role and p.approved)
     and (_user_id = auth.uid() or auth.uid() is null or public.is_approved(auth.uid()))
$$;

create or replace function public.user_department(_user_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select department_id from public.profiles
  where id = _user_id and (_user_id = auth.uid() or auth.uid() is null or public.is_approved(auth.uid()))
$$;

create or replace function public.allocation_department(_allocation_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select c.department_id from public.course_allocations a join public.courses c on c.id = a.course_id
  where a.id = _allocation_id and (auth.uid() is null or public.is_approved(auth.uid()))
$$;

create or replace function public.can_view_profile(_target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    _target = auth.uid()
    or (public.is_approved(auth.uid()) and (
      public.can_view_all(auth.uid())
      or (public.user_department(_target) is not null and public.user_department(_target) = public.user_department(auth.uid()))
      or exists (select 1 from public.departments d where d.id = public.user_department(auth.uid()) and d.hod_id = _target)
      or exists (select 1 from public.leave_requests l where l.user_id = auth.uid() and l.reviewer_id = _target)
      or exists (select 1 from public.appraisals a where a.faculty_id = auth.uid() and a.reviewer_id = _target)
      or exists (select 1 from public.course_allocations ca join public.courses c on c.id = ca.course_id
                 where ca.faculty_id = _target and c.department_id is not null and c.department_id = public.user_department(auth.uid()))))
  )
$$;

create or replace function public.can_view_department(_dept uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.is_approved(auth.uid()) and (
    public.can_view_all(auth.uid())
    or _dept = public.user_department(auth.uid())
    or exists (select 1 from public.departments d where d.id = _dept and d.hod_id = auth.uid())
    or exists (select 1 from public.course_allocations ca join public.courses c on c.id = ca.course_id
               where ca.faculty_id = auth.uid() and c.department_id = _dept)
  )
$$;

create or replace function public.can_view_course(_course uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.is_approved(auth.uid()) and (
    public.can_view_all(auth.uid())
    or exists (select 1 from public.courses c where c.id = _course and c.department_id is not null and c.department_id = public.user_department(auth.uid()))
    or exists (select 1 from public.course_allocations ca where ca.course_id = _course and ca.faculty_id = auth.uid())
  )
$$;

create or replace function public.can_view_allocation(_allocation_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.is_approved(auth.uid()) and (
    public.can_view_all(auth.uid())
    or exists (select 1 from public.course_allocations ca join public.courses c on c.id = ca.course_id
               where ca.id = _allocation_id and (
                 ca.faculty_id = auth.uid()
                 or (c.department_id is not null and c.department_id = public.user_department(auth.uid()))))
  )
$$;

create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    new.department_id := old.department_id;
    new.status := old.status;
    new.employee_code := old.employee_code;
    new.designation := old.designation;
    new.email := old.email;
    new.joining_date := old.joining_date;
    new.approved := old.approved;
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare _role public.app_role; _first boolean; _name text;
begin
  _first := not exists (select 1 from public.user_roles where role = 'admin');
  _name := coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), split_part(coalesce(new.email, ''), '@', 1));
  insert into public.profiles(id, full_name, email, approved) values (new.id, _name, coalesce(new.email, ''), _first);
  if _first then _role := 'admin'; else _role := 'faculty'; end if;
  insert into public.user_roles(user_id, role) values (new.id, _role);
  insert into public.leave_balances(user_id, leave_type, year, allotted)
  select new.id, t, extract(year from now())::int,
         case t when 'casual' then 12 when 'sick' then 10 when 'earned' then 15 else 5 end
  from unnest(enum_range(null::public.leave_type)) as t;
  if _first then
    insert into public.notifications(user_id, title, body, link)
    values (new.id, 'Welcome to FacultyHub', 'Your account is ready. Complete your profile to get started.', '/settings');
  else
    insert into public.notifications(user_id, title, body, link)
    select ur.user_id, 'New registration awaiting approval', _name || ' (' || coalesce(new.email, '') || ') signed up and needs approval.', '/faculty'
    from public.user_roles ur join public.profiles p on p.id = ur.user_id where ur.role = 'admin' and p.approved;
  end if;
  return new;
end $$;

create or replace function public.apply_leave(_type leave_type, _start date, _end date, _reason text, _attachment text DEFAULT NULL::text)
returns uuid language plpgsql security definer set search_path = public as $function$
declare _uid uuid := auth.uid(); _days numeric; _allotted numeric; _used numeric; _pending numeric; _id uuid; _dept uuid; _name text; _year int;
begin
  if _uid is null then raise exception 'Not authenticated'; end if;
  if not public.is_approved(_uid) then raise exception 'Your account is awaiting administrator approval'; end if;
  if _start is null or _end is null or _end < _start then raise exception 'End date must be on or after the start date'; end if;
  if length(coalesce(trim(_reason), '')) < 3 then raise exception 'Please provide a reason'; end if;
  if extract(year from _start) <> extract(year from _end) then raise exception 'Leave cannot span two calendar years'; end if;
  _days := (_end - _start) + 1;
  _year := extract(year from _start)::int;
  select allotted, used into _allotted, _used from public.leave_balances where user_id = _uid and leave_type = _type and year = _year;
  if not found then raise exception 'No % leave balance is set up for %', _type, _year; end if;
  select coalesce(sum(days), 0) into _pending from public.leave_requests
   where user_id = _uid and leave_type = _type and status = 'pending' and extract(year from start_date) = _year;
  if _allotted - _used - _pending < _days then
    raise exception 'Insufficient % leave balance (% day(s) available)', _type, (_allotted - _used - _pending);
  end if;
  if exists (select 1 from public.leave_requests where user_id = _uid and status in ('pending','approved')
             and daterange(start_date, end_date, '[]') && daterange(_start, _end, '[]')) then
    raise exception 'These dates overlap an existing leave request';
  end if;
  select department_id, full_name into _dept, _name from public.profiles where id = _uid;
  insert into public.leave_requests(user_id, department_id, leave_type, start_date, end_date, days, reason, attachment_path)
  values (_uid, _dept, _type, _start, _end, _days, trim(_reason), _attachment) returning id into _id;

  insert into public.notifications(user_id, title, body, link)
  select distinct ur.user_id, 'New leave request', _name || ' requested ' || _days || ' day(s) of ' || _type || ' leave', '/approvals'
  from public.user_roles ur join public.profiles p on p.id = ur.user_id
  where ur.user_id <> _uid and p.approved and (
    (ur.role = 'hod' and p.department_id = _dept)
    or (ur.role = 'admin' and (_dept is null or public.has_role(_uid, 'hod') or not exists (
        select 1 from public.user_roles r2 join public.profiles p2 on p2.id = r2.user_id where r2.role = 'hod' and p2.department_id = _dept and r2.user_id <> _uid)))
  );
  return _id;
end $function$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosecdef loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;