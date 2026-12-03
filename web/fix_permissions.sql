-- Run this once in Supabase > SQL Editor if you see "permission denied for table ...".
-- It lets signed-in users reach the tables; row level security still limits
-- each user to their own rows.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.school_profile, public.school_classes, public.class_students,
  public.subject_scores, public.class_attendance, public.student_photos,
  public.lesson_timetables, public.generated_reports, public.published_results
  to authenticated;
