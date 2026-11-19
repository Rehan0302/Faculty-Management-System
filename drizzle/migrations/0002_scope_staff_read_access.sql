create or replace function public.can_view_profile(_target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    _target = auth.uid()
    or public.can_view_all(auth.uid())
    or (public.user_department(_target) is not null and public.user_department(_target) = public.user_department(auth.uid()))
    or exists (select 1 from public.departments d where d.id = public.user_department(auth.uid()) and d.hod_id = _target)
    or exists (select 1 from public.leave_requests l where l.user_id = auth.uid() and l.reviewer_id = _target)
    or exists (select 1 from public.appraisals a where a.faculty_id = auth.uid() and a.reviewer_id = _target)
    or exists (select 1 from public.course_allocations ca join public.courses c on c.id = ca.course_id
               where ca.faculty_id = _target and c.department_id is not null and c.department_id = public.user_department(auth.uid()))
  )
$$;

create or replace function public.can_view_department(_dept uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.can_view_all(auth.uid())
    or _dept = public.user_department(auth.uid())
    or exists (select 1 from public.departments d where d.id = _dept and d.hod_id = auth.uid())
    or exists (select 1 from public.course_allocations ca join public.courses c on c.id = ca.course_id
               where ca.faculty_id = auth.uid() and c.department_id = _dept)
  )
$$;

create or replace function public.can_view_course(_course uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.can_view_all(auth.uid())
    or exists (select 1 from public.courses c where c.id = _course and c.department_id is not null and c.department_id = public.user_department(auth.uid()))
    or exists (select 1 from public.course_allocations ca where ca.course_id = _course and ca.faculty_id = auth.uid())
  )
$$;

create or replace function public.can_view_allocation(_allocation_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.can_view_all(auth.uid())
    or exists (select 1 from public.course_allocations ca join public.courses c on c.id = ca.course_id
               where ca.id = _allocation_id and (
                 ca.faculty_id = auth.uid()
                 or (c.department_id is not null and c.department_id = public.user_department(auth.uid()))))
  )
$$;

create or replace function public.can_view_avatar(_name text)
returns boolean language plpgsql stable security definer set search_path = public, storage as $$
declare _owner text := (storage.foldername(_name))[1];
begin
  if auth.uid() is null or _owner is null then return false; end if;
  if _owner = auth.uid()::text then return true; end if;
  if _owner !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  return public.can_view_profile(_owner::uuid);
end $$;

revoke execute on function public.can_view_profile(uuid) from public, anon;
revoke execute on function public.can_view_department(uuid) from public, anon;
revoke execute on function public.can_view_course(uuid) from public, anon;
revoke execute on function public.can_view_allocation(uuid) from public, anon;
revoke execute on function public.can_view_avatar(text) from public, anon;
grant execute on function public.can_view_profile(uuid) to authenticated;
grant execute on function public.can_view_department(uuid) to authenticated;
grant execute on function public.can_view_course(uuid) to authenticated;
grant execute on function public.can_view_allocation(uuid) to authenticated;
grant execute on function public.can_view_avatar(text) to authenticated;

drop policy if exists "Staff can view directory" on public.profiles;
create policy "View related staff profiles" on public.profiles for select to authenticated
  using (public.can_view_profile(id));

drop policy if exists "Staff can view roles" on public.user_roles;
create policy "View roles of related staff" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.can_view_profile(user_id));

drop policy if exists "Staff can view departments" on public.departments;
create policy "View related departments" on public.departments for select to authenticated
  using (public.can_view_department(id));

drop policy if exists "Staff can view courses" on public.courses;
create policy "View department or allocated courses" on public.courses for select to authenticated
  using (public.can_view_course(id));

drop policy if exists "Staff can view allocations" on public.course_allocations;
create policy "View own or department allocations" on public.course_allocations for select to authenticated
  using (faculty_id = auth.uid() or public.can_view_allocation(id));

drop policy if exists "Staff can view timetable" on public.timetable_slots;
create policy "View own or department timetable" on public.timetable_slots for select to authenticated
  using (public.can_view_allocation(allocation_id));

drop policy if exists "Staff can view avatars" on storage.objects;
create policy "View avatars of related staff" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid()::text) or public.can_view_avatar(name)));