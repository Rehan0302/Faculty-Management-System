
create type public.app_role as enum ('admin','hod','faculty','principal');
create type public.leave_type as enum ('casual','sick','earned','duty');
create type public.leave_status as enum ('pending','approved','rejected','cancelled');
create type public.faculty_status as enum ('active','on_leave','inactive');
create type public.appraisal_status as enum ('draft','submitted','reviewed');

-- ============ TABLES ============
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text not null unique,
  description text,
  hod_id uuid,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text,
  employee_code text unique,
  designation text default 'Assistant Professor',
  department_id uuid references public.departments(id) on delete set null,
  qualification text,
  specialization text,
  joining_date date,
  status public.faculty_status not null default 'active',
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.departments add constraint departments_hod_id_fkey foreign key (hod_id) references public.profiles(id) on delete set null;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.leave_balances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  leave_type public.leave_type not null,
  year int not null,
  allotted numeric(5,1) not null default 0 check (allotted >= 0),
  used numeric(5,1) not null default 0 check (used >= 0),
  unique (user_id, leave_type, year)
);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  leave_type public.leave_type not null,
  start_date date not null,
  end_date date not null,
  days numeric(5,1) not null,
  reason text not null,
  status public.leave_status not null default 'pending',
  reviewer_id uuid references public.profiles(id) on delete set null,
  reviewer_comment text,
  reviewed_at timestamptz,
  attachment_path text,
  created_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  department_id uuid references public.departments(id) on delete set null,
  credits int not null default 3 check (credits between 0 and 10),
  semester int not null default 1 check (semester between 1 and 10),
  hours_per_week int not null default 3 check (hours_per_week between 0 and 40),
  course_type text not null default 'Theory',
  created_at timestamptz not null default now()
);

create table public.course_allocations (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  academic_year text not null,
  section text not null default 'A',
  hours_per_week int not null default 3 check (hours_per_week between 0 and 40),
  created_at timestamptz not null default now(),
  unique (course_id, faculty_id, academic_year, section)
);

create table public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  allocation_id uuid not null references public.course_allocations(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 6),
  start_time time not null,
  end_time time not null,
  room text,
  created_at timestamptz not null default now()
);

create table public.appraisals (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  academic_year text not null,
  teaching_score numeric(5,1) not null default 0 check (teaching_score between 0 and 100),
  research_score numeric(5,1) not null default 0 check (research_score between 0 and 100),
  service_score numeric(5,1) not null default 0 check (service_score between 0 and 100),
  overall_score numeric(5,1) generated always as (round(teaching_score * 0.5 + research_score * 0.3 + service_score * 0.2, 1)) stored,
  self_assessment text,
  remarks text,
  status public.appraisal_status not null default 'draft',
  reviewer_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (faculty_id, academic_year)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

create index on public.leave_requests (user_id);
create index on public.leave_requests (department_id, status);
create index on public.notifications (user_id, read);
create index on public.audit_logs (created_at desc);
create index on public.course_allocations (faculty_id);
create index on public.profiles (department_id);

-- ============ GRANTS ============
grant select, insert, update, delete on public.departments to authenticated;
grant select, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_roles to authenticated;
grant select, insert, update, delete on public.leave_balances to authenticated;
grant select on public.leave_requests to authenticated;
grant select, insert, update, delete on public.courses to authenticated;
grant select, insert, update, delete on public.course_allocations to authenticated;
grant select, insert, update, delete on public.timetable_slots to authenticated;
grant select, insert, update, delete on public.appraisals to authenticated;
grant select, update, delete on public.notifications to authenticated;
grant select on public.audit_logs to authenticated;
grant all on public.departments, public.profiles, public.user_roles, public.leave_balances, public.leave_requests,
  public.courses, public.course_allocations, public.timetable_slots, public.appraisals, public.notifications, public.audit_logs to service_role;

-- ============ HELPER FUNCTIONS ============
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.user_department(_user_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select department_id from public.profiles where id = _user_id
$$;

create or replace function public.can_view_all(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_user_id, 'admin') or public.has_role(_user_id, 'principal')
$$;

create or replace function public.is_hod_of(_user_id uuid, _dept uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select _dept is not null and public.has_role(_user_id, 'hod') and public.user_department(_user_id) = _dept
$$;

create or replace function public.allocation_department(_allocation_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select c.department_id from public.course_allocations a join public.courses c on c.id = a.course_id where a.id = _allocation_id
$$;

-- ============ RLS ============
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.leave_balances enable row level security;
alter table public.leave_requests enable row level security;
alter table public.courses enable row level security;
alter table public.course_allocations enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.appraisals enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- departments
create policy "Staff can view departments" on public.departments for select to authenticated using (true);
create policy "Admins insert departments" on public.departments for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update departments" on public.departments for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete departments" on public.departments for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- profiles
create policy "Staff can view directory" on public.profiles for select to authenticated using (true);
create policy "Users update own profile, admins any" on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'admin'))
  with check (id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Admins delete profiles" on public.profiles for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- user_roles
create policy "Staff can view roles" on public.user_roles for select to authenticated using (true);
create policy "Admins assign roles" on public.user_roles for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update roles" on public.user_roles for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins remove roles" on public.user_roles for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- leave_balances
create policy "View own, department or all balances" on public.leave_balances for select to authenticated
  using (user_id = auth.uid() or public.can_view_all(auth.uid()) or public.is_hod_of(auth.uid(), public.user_department(user_id)));
create policy "Admins insert balances" on public.leave_balances for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update balances" on public.leave_balances for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete balances" on public.leave_balances for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- leave_requests (writes only through secure functions)
create policy "View own, department or all leave" on public.leave_requests for select to authenticated
  using (user_id = auth.uid() or public.can_view_all(auth.uid()) or public.is_hod_of(auth.uid(), department_id));

-- courses
create policy "Staff can view courses" on public.courses for select to authenticated using (true);
create policy "Admins or HOD insert courses" on public.courses for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), department_id));
create policy "Admins or HOD update courses" on public.courses for update to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), department_id))
  with check (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), department_id));
create policy "Admins or HOD delete courses" on public.courses for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), department_id));

-- course_allocations
create policy "Staff can view allocations" on public.course_allocations for select to authenticated using (true);
create policy "Admins or HOD insert allocations" on public.course_allocations for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), (select c.department_id from public.courses c where c.id = course_id)));
create policy "Admins or HOD update allocations" on public.course_allocations for update to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), public.allocation_department(id)))
  with check (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), (select c.department_id from public.courses c where c.id = course_id)));
create policy "Admins or HOD delete allocations" on public.course_allocations for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), public.allocation_department(id)));

-- timetable_slots
create policy "Staff can view timetable" on public.timetable_slots for select to authenticated using (true);
create policy "Admins or HOD insert slots" on public.timetable_slots for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), public.allocation_department(allocation_id)));
create policy "Admins or HOD update slots" on public.timetable_slots for update to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), public.allocation_department(allocation_id)))
  with check (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), public.allocation_department(allocation_id)));
create policy "Admins or HOD delete slots" on public.timetable_slots for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.is_hod_of(auth.uid(), public.allocation_department(allocation_id)));

-- appraisals
create policy "View own, department or all appraisals" on public.appraisals for select to authenticated
  using (faculty_id = auth.uid() or public.can_view_all(auth.uid()) or public.is_hod_of(auth.uid(), public.user_department(faculty_id)));
create policy "Admins or HOD create appraisals" on public.appraisals for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') or (faculty_id <> auth.uid() and public.is_hod_of(auth.uid(), public.user_department(faculty_id))));
create policy "Reviewers update appraisals" on public.appraisals for update to authenticated
  using (public.can_view_all(auth.uid()) or (faculty_id <> auth.uid() and public.is_hod_of(auth.uid(), public.user_department(faculty_id))))
  with check (public.can_view_all(auth.uid()) or (faculty_id <> auth.uid() and public.is_hod_of(auth.uid(), public.user_department(faculty_id))));
create policy "Admins delete appraisals" on public.appraisals for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- notifications
create policy "Users view own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "Users update own notifications" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Users delete own notifications" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- audit_logs
create policy "Admins and principal view audit log" on public.audit_logs for select to authenticated using (public.can_view_all(auth.uid()));

-- ============ TRIGGERS ============
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;

create or replace function public.protect_profile_fields() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    new.department_id := old.department_id;
    new.status := old.status;
    new.employee_code := old.employee_code;
    new.designation := old.designation;
    new.email := old.email;
    new.joining_date := old.joining_date;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_protect before update on public.profiles for each row execute function public.protect_profile_fields();
create trigger appraisals_touch before update on public.appraisals for each row execute function public.touch_updated_at();

-- keep at least one administrator
create or replace function public.guard_last_admin() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    if (select count(*) from public.user_roles where role = 'admin' and id <> old.id) = 0
       and exists (select 1 from public.profiles where id = old.user_id) then
      raise exception 'At least one administrator is required';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger user_roles_guard before update or delete on public.user_roles for each row execute function public.guard_last_admin();

-- timetable validation
create or replace function public.validate_timetable_slot() returns trigger language plpgsql security definer set search_path = public as $$
declare _faculty uuid;
begin
  if new.end_time <= new.start_time then raise exception 'End time must be after start time'; end if;
  select faculty_id into _faculty from public.course_allocations where id = new.allocation_id;
  if exists (
    select 1 from public.timetable_slots s join public.course_allocations a on a.id = s.allocation_id
    where s.id <> new.id and s.day_of_week = new.day_of_week and a.faculty_id = _faculty
      and s.start_time < new.end_time and new.start_time < s.end_time
  ) then raise exception 'This faculty member already has a class at that time'; end if;
  if new.room is not null and length(trim(new.room)) > 0 and exists (
    select 1 from public.timetable_slots s
    where s.id <> new.id and s.day_of_week = new.day_of_week and lower(s.room) = lower(new.room)
      and s.start_time < new.end_time and new.start_time < s.end_time
  ) then raise exception 'Room % is already booked at that time', new.room; end if;
  return new;
end $$;
create trigger timetable_validate before insert or update on public.timetable_slots for each row execute function public.validate_timetable_slot();

-- audit
create or replace function public.audit_trigger() returns trigger language plpgsql security definer set search_path = public as $$
declare _id text; _details jsonb; _actor uuid := auth.uid();
begin
  if _actor is not null and not exists (select 1 from public.profiles where id = _actor) then _actor := null; end if;
  if tg_op = 'DELETE' then
    _id := old.id::text; _details := to_jsonb(old);
  elsif tg_op = 'UPDATE' then
    _id := new.id::text; _details := jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new));
  else
    _id := new.id::text; _details := to_jsonb(new);
  end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id, details) values (_actor, tg_op, tg_table_name, _id, _details);
  return null;
end $$;
create trigger audit_departments after insert or update or delete on public.departments for each row execute function public.audit_trigger();
create trigger audit_profiles after insert or update or delete on public.profiles for each row execute function public.audit_trigger();
create trigger audit_user_roles after insert or update or delete on public.user_roles for each row execute function public.audit_trigger();
create trigger audit_leave_requests after insert or update or delete on public.leave_requests for each row execute function public.audit_trigger();
create trigger audit_leave_balances after insert or update or delete on public.leave_balances for each row execute function public.audit_trigger();
create trigger audit_courses after insert or update or delete on public.courses for each row execute function public.audit_trigger();
create trigger audit_allocations after insert or update or delete on public.course_allocations for each row execute function public.audit_trigger();
create trigger audit_timetable after insert or update or delete on public.timetable_slots for each row execute function public.audit_trigger();
create trigger audit_appraisals after insert or update or delete on public.appraisals for each row execute function public.audit_trigger();

-- notifications from allocations & appraisals
create or replace function public.notify_allocation() returns trigger language plpgsql security definer set search_path = public as $$
declare _course text;
begin
  select code || ' · ' || name into _course from public.courses where id = new.course_id;
  insert into public.notifications(user_id, title, body, link)
  values (new.faculty_id, 'New course allocated', _course || ' (Section ' || new.section || ', ' || new.academic_year || ')', '/courses');
  return null;
end $$;
create trigger allocation_notify after insert on public.course_allocations for each row execute function public.notify_allocation();

create or replace function public.notify_appraisal() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications(user_id, title, body, link)
    values (new.faculty_id, 'Appraisal created', 'An appraisal record for ' || new.academic_year || ' has been created.', '/appraisals');
  elsif new.status is distinct from old.status and new.status = 'reviewed' then
    insert into public.notifications(user_id, title, body, link)
    values (new.faculty_id, 'Appraisal reviewed', 'Your ' || new.academic_year || ' appraisal has been reviewed. Overall score: ' || new.overall_score, '/appraisals');
  end if;
  return null;
end $$;
create trigger appraisal_notify after insert or update on public.appraisals for each row execute function public.notify_appraisal();

-- new user signup
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare _role public.app_role;
begin
  insert into public.profiles(id, full_name, email)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), split_part(coalesce(new.email, ''), '@', 1)),
          coalesce(new.email, ''));
  if not exists (select 1 from public.user_roles where role = 'admin') then _role := 'admin'; else _role := 'faculty'; end if;
  insert into public.user_roles(user_id, role) values (new.id, _role);
  insert into public.leave_balances(user_id, leave_type, year, allotted)
  select new.id, t, extract(year from now())::int,
         case t when 'casual' then 12 when 'sick' then 10 when 'earned' then 15 else 5 end
  from unnest(enum_range(null::public.leave_type)) as t;
  insert into public.notifications(user_id, title, body, link)
  values (new.id, 'Welcome to FacultyHub', 'Your account is ready. Complete your profile to get started.', '/settings');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ============ SECURE ACTIONS (RPC) ============
create or replace function public.apply_leave(_type public.leave_type, _start date, _end date, _reason text, _attachment text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _days numeric; _allotted numeric; _used numeric; _pending numeric; _id uuid; _dept uuid; _name text; _year int;
begin
  if _uid is null then raise exception 'Not authenticated'; end if;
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
  where ur.user_id <> _uid and (
    (ur.role = 'hod' and p.department_id = _dept)
    or (ur.role = 'admin' and (_dept is null or public.has_role(_uid, 'hod') or not exists (
        select 1 from public.user_roles r2 join public.profiles p2 on p2.id = r2.user_id where r2.role = 'hod' and p2.department_id = _dept and r2.user_id <> _uid)))
  );
  return _id;
end $$;

create or replace function public.review_leave(_id uuid, _decision public.leave_status, _comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _req public.leave_requests%rowtype;
begin
  if _uid is null then raise exception 'Not authenticated'; end if;
  if _decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected'; end if;
  select * into _req from public.leave_requests where id = _id for update;
  if not found then raise exception 'Leave request not found'; end if;
  if _req.status <> 'pending' then raise exception 'This request has already been %', _req.status; end if;
  if not (public.can_view_all(_uid) or (public.is_hod_of(_uid, _req.department_id) and _req.user_id <> _uid)) then
    raise exception 'You are not allowed to review this request';
  end if;
  if _req.user_id = _uid and not public.has_role(_uid, 'principal') and (select count(*) from public.user_roles where role = 'admin') > 1 then
    raise exception 'You cannot review your own leave request';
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

create or replace function public.cancel_leave(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.leave_requests set status = 'cancelled' where id = _id and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Only your own pending requests can be cancelled'; end if;
end $$;

create or replace function public.submit_self_assessment(_id uuid, _text text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.appraisals set self_assessment = _text, status = case when status = 'draft' then 'submitted'::public.appraisal_status else status end
   where id = _id and faculty_id = auth.uid() and status <> 'reviewed';
  if not found then raise exception 'You can only update your own appraisal before it is reviewed'; end if;
end $$;

create or replace function public.init_leave_balances(_year int)
returns int language plpgsql security definer set search_path = public as $$
declare _n int;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Administrators only'; end if;
  insert into public.leave_balances(user_id, leave_type, year, allotted)
  select p.id, t, _year, case t when 'casual' then 12 when 'sick' then 10 when 'earned' then 15 else 5 end
  from public.profiles p cross join unnest(enum_range(null::public.leave_type)) as t
  on conflict (user_id, leave_type, year) do nothing;
  get diagnostics _n = row_count;
  return _n;
end $$;

revoke execute on function public.apply_leave(public.leave_type, date, date, text, text) from public, anon;
revoke execute on function public.review_leave(uuid, public.leave_status, text) from public, anon;
revoke execute on function public.cancel_leave(uuid) from public, anon;
revoke execute on function public.submit_self_assessment(uuid, text) from public, anon;
revoke execute on function public.init_leave_balances(int) from public, anon;
grant execute on function public.apply_leave(public.leave_type, date, date, text, text) to authenticated;
grant execute on function public.review_leave(uuid, public.leave_status, text) to authenticated;
grant execute on function public.cancel_leave(uuid) to authenticated;
grant execute on function public.submit_self_assessment(uuid, text) to authenticated;
grant execute on function public.init_leave_balances(int) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.audit_trigger() from public, anon, authenticated;

-- realtime notifications
alter publication supabase_realtime add table public.notifications;

-- ============ STORAGE POLICIES ============
create policy "Avatar images are publicly readable" on storage.objects for select using (bucket_id = 'avatars');
create policy "Users upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users update own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users upload own documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Owners and reviewers read documents" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.can_view_all(auth.uid())
    or public.is_hod_of(auth.uid(), public.user_department(((storage.foldername(name))[1])::uuid))
  ));
create policy "Users delete own documents" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============ SAMPLE DATA ============
insert into public.departments (name, code, description) values
  ('Computer Science & Engineering', 'CSE', 'Software, systems, AI and data science.'),
  ('Electronics & Communication', 'ECE', 'Circuits, signals, embedded systems and communication.'),
  ('Mechanical Engineering', 'ME', 'Design, thermal sciences and manufacturing.'),
  ('Mathematics', 'MATH', 'Pure and applied mathematics.'),
  ('Physics', 'PHY', 'Applied and engineering physics.');

insert into public.courses (code, name, department_id, credits, semester, hours_per_week, course_type)
select v.code, v.name, d.id, v.credits, v.semester, v.hours, v.ctype
from (values
  ('CS101', 'Programming Fundamentals', 'CSE', 4, 1, 4, 'Theory'),
  ('CS201', 'Data Structures', 'CSE', 4, 3, 4, 'Theory'),
  ('CS202L', 'Data Structures Lab', 'CSE', 2, 3, 3, 'Lab'),
  ('CS301', 'Database Systems', 'CSE', 3, 5, 3, 'Theory'),
  ('CS402', 'Machine Learning', 'CSE', 3, 7, 3, 'Theory'),
  ('EC201', 'Digital Electronics', 'ECE', 3, 3, 3, 'Theory'),
  ('EC302', 'Signals & Systems', 'ECE', 4, 5, 4, 'Theory'),
  ('ME201', 'Thermodynamics', 'ME', 4, 3, 4, 'Theory'),
  ('ME305', 'Machine Design', 'ME', 3, 5, 3, 'Theory'),
  ('MA101', 'Engineering Mathematics I', 'MATH', 4, 1, 4, 'Theory'),
  ('MA201', 'Probability & Statistics', 'MATH', 3, 3, 3, 'Theory'),
  ('PH101', 'Engineering Physics', 'PHY', 3, 1, 3, 'Theory')
) as v(code, name, dept, credits, semester, hours, ctype)
join public.departments d on d.code = v.dept;
