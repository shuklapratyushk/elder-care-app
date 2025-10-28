-- Allow users to see profiles of people they have tasks with
DROP POLICY IF EXISTS "Users can view profiles of task participants" ON public.profiles;

CREATE POLICY "Users can view profiles of task participants"
ON public.profiles
FOR SELECT
USING (
  auth.uid() = id OR
  EXISTS (
    SELECT 1 FROM public.tasks
    WHERE (tasks.elder_id = auth.uid() AND tasks.volunteer_id = profiles.id)
       OR (tasks.volunteer_id = auth.uid() AND tasks.elder_id = profiles.id)
  )
);