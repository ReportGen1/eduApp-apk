-- =====================================================================
-- School Manager - database setup for a NEW Supabase project.
-- Supabase Dashboard > SQL Editor > New query > paste all > Run.
-- Safe to run more than once.
-- =====================================================================

-- ---------- tables ----------
create table if not exists public.school_profile (
  id uuid primary key default gen_random_uuid(),
  website_id text not null,
  owner_user_id uuid not null,
  school_name text default '',
  school_address text default '',
  school_logo text default '',
  report_settings jsonb default '{}'::jsonb,
  subjects jsonb default '[]'::jsonb,
  updated_at timestamptz default now(),
  unique (website_id, owner_user_id)
);

create table if not exists public.school_classes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  website_id text not null,
  class_name text not null,
  class_key text not null,
  created_at timestamptz default now(),
  unique (user_id, website_id, class_key)
);

create table if not exists public.class_students (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  website_id text not null,
  class_name text not null,
  session text not null,
  admission_no text default '',
  student_name text not null,
  gender text,
  house text,
  match_key text not null,
  sort_order integer default 0,
  updated_at timestamptz default now(),
  unique (owner_user_id, website_id, class_name, session, match_key)
);

create table if not exists public.subject_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  website_id text not null,
  class_name text not null,
  session text not null default '',
  term text not null default '',
  subject text not null,
  admission_no text default '',
  student_name text,
  match_key text not null,
  first_ca numeric,
  second_ca numeric,
  exams numeric,
  extras jsonb,
  updated_at timestamptz default now(),
  unique (user_id, website_id, class_name, session, term, subject, match_key)
);

create table if not exists public.class_attendance (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  website_id text not null,
  class_name text not null,
  session text not null,
  term text not null,
  admission_no text default '',
  student_name text,
  match_key text not null,
  days_present numeric,
  days_opened numeric,
  marks jsonb,
  updated_at timestamptz default now(),
  unique (owner_user_id, website_id, class_name, session, term, match_key)
);

create table if not exists public.student_photos (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  website_id text not null,
  photo_key text not null,
  photo_path text,
  photo_data text,
  updated_by uuid,
  updated_at timestamptz default now(),
  unique (owner_user_id, website_id, photo_key)
);

create table if not exists public.lesson_timetables (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  website_id text not null,
  class_name text not null,
  data jsonb,
  updated_at timestamptz default now(),
  unique (owner_user_id, website_id, class_name)
);

-- Information about every report that has been generated (no limits/allowance)
create table if not exists public.generated_reports (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  website_id text not null,
  admission_no text not null default '',
  student_name text not null default '',
  class_name text not null default '',
  session text not null default '',
  term text not null default '',
  average numeric,
  generated_at timestamptz default now(),
  unique (owner_user_id, website_id, admission_no, student_name, session, term)
);

create table if not exists public.published_results (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  website_id text not null,
  school_name text, school_address text, school_logo_url text,
  admission_no text not null default '',
  student_name text not null,
  gender text, class_name text,
  session text not null, term text not null,
  average numeric, position integer, class_size integer,
  attendance text, teacher_comment text, principal_comment text,
  subjects jsonb default '[]'::jsonb,
  extra jsonb,
  pin text not null,
  published_at timestamptz default now(),
  updated_at timestamptz default now()
);
create unique index if not exists published_results_uq on public.published_results
  (owner_user_id, website_id, lower(btrim(admission_no)), lower(btrim(student_name)),
   lower(btrim(session)), lower(btrim(term)));

-- ---------- row level security: each owner sees only their own rows ----------
do $$
declare t text;
begin
  for t in select unnest(array['school_profile','class_students','class_attendance','student_photos',
                               'lesson_timetables','generated_reports','published_results']) loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner all" on public.%I', t);
    execute format('create policy "owner all" on public.%I for all to authenticated
                    using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid())', t);
  end loop;
  for t in select unnest(array['school_classes','subject_scores']) loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner all" on public.%I', t);
    execute format('create policy "owner all" on public.%I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------- publish a result (called by the app, returns the PIN) ----------
create or replace function public.publish_student_result(
  p_website_id text, p_school_name text, p_school_address text, p_school_logo_url text,
  p_admission_no text, p_student_name text, p_gender text, p_class_name text,
  p_session text, p_term text, p_average numeric, p_position integer, p_class_size integer,
  p_attendance text, p_teacher_comment text, p_principal_comment text, p_subjects jsonb,
  p_extra jsonb default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_pin text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id, pin into v_id, v_pin from published_results
   where owner_user_id = auth.uid() and website_id = p_website_id
     and lower(btrim(admission_no)) = lower(btrim(coalesce(p_admission_no,'')))
     and lower(btrim(student_name)) = lower(btrim(p_student_name))
     and lower(btrim(session)) = lower(btrim(p_session))
     and lower(btrim(term)) = lower(btrim(p_term));
  if v_id is null then
    v_pin := lpad((floor(random()*100000000))::bigint::text, 8, '0');
    insert into published_results(owner_user_id, website_id, school_name, school_address, school_logo_url,
      admission_no, student_name, gender, class_name, session, term, average, position, class_size,
      attendance, teacher_comment, principal_comment, subjects, extra, pin)
    values (auth.uid(), p_website_id, p_school_name, p_school_address, p_school_logo_url,
      coalesce(p_admission_no,''), p_student_name, p_gender, p_class_name, p_session, p_term, p_average,
      p_position, p_class_size, p_attendance, p_teacher_comment, p_principal_comment,
      coalesce(p_subjects,'[]'::jsonb), p_extra, v_pin);
  else
    update published_results set school_name=p_school_name, school_address=p_school_address,
      school_logo_url=p_school_logo_url, gender=p_gender, class_name=p_class_name, average=p_average,
      position=p_position, class_size=p_class_size, attendance=p_attendance,
      teacher_comment=p_teacher_comment, principal_comment=p_principal_comment,
      subjects=coalesce(p_subjects,'[]'::jsonb), extra=p_extra, updated_at=now()
     where id = v_id;
  end if;
  return jsonb_build_object('success', true, 'pin', v_pin);
end $$;
revoke all on function public.publish_student_result(text,text,text,text,text,text,text,text,text,text,numeric,integer,integer,text,text,text,jsonb,jsonb) from public, anon;
grant execute on function public.publish_student_result(text,text,text,text,text,text,text,text,text,text,numeric,integer,integer,text,text,text,jsonb,jsonb) to authenticated;

-- ---------- public result checker ----------
create or replace function public.verify_result_access(
  p_website_id text, p_student_name text, p_pin text, p_admission_no text,
  p_session text, p_term text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r published_results%rowtype;
begin
  select * into r from published_results
   where website_id = p_website_id and pin = btrim(p_pin)
     and lower(btrim(session)) = lower(btrim(p_session))
     and lower(btrim(term)) = lower(btrim(p_term))
     and regexp_replace(lower(btrim(student_name)),'\s+',' ','g') = regexp_replace(lower(btrim(p_student_name)),'\s+',' ','g')
     and (p_admission_no is null or btrim(p_admission_no) = '' or lower(btrim(admission_no)) = lower(btrim(p_admission_no)))
   order by published_at desc limit 1;
  if not found then
    return jsonb_build_object('success', false, 'message', 'No result matched these details. Check the name, PIN, session and term.');
  end if;
  return jsonb_build_object('success', true, 'message', 'Result verified successfully.',
    'school', jsonb_build_object('name', r.school_name, 'address', r.school_address, 'logo_url', r.school_logo_url),
    'student', jsonb_build_object('name', r.student_name, 'admission_no', r.admission_no, 'gender', r.gender,
                                  'class_name', r.class_name, 'session', r.session, 'term', r.term),
    'result', jsonb_build_object('session', r.session, 'term', r.term, 'average', r.average, 'position', r.position,
                                 'class_size', r.class_size, 'attendance', r.attendance,
                                 'teacher_comment', r.teacher_comment, 'principal_comment', r.principal_comment),
    'session', r.session, 'term', r.term,
    'subjects', r.subjects, 'extra', r.extra);
end $$;
grant execute on function public.verify_result_access(text,text,text,text,text,text) to anon, authenticated;

-- ---------- storage ----------
insert into storage.buckets (id, name, public) values ('school-logos','school-logos',true)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('student-photos','student-photos',false)
  on conflict (id) do nothing;

drop policy if exists "logos read" on storage.objects;
create policy "logos read" on storage.objects for select using (bucket_id = 'school-logos');
drop policy if exists "logos write" on storage.objects;
create policy "logos write" on storage.objects for all to authenticated
  using (bucket_id = 'school-logos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'school-logos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos own" on storage.objects;
create policy "photos own" on storage.objects for all to authenticated
  using (bucket_id = 'student-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'student-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- table privileges (needed on newer Supabase projects) ----------
-- It lets signed-in users reach the tables; row level security still limits
-- each user to their own rows.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.school_profile, public.school_classes, public.class_students,
  public.subject_scores, public.class_attendance, public.student_photos,
  public.lesson_timetables, public.generated_reports, public.published_results
  to authenticated;
