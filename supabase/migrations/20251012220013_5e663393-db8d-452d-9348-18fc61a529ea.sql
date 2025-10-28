-- Create a function to get limited profile info for task participants
CREATE OR REPLACE FUNCTION public.get_task_participant_profile(participant_id uuid)
RETURNS TABLE (
  id uuid,
  full_name text,
  phone text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.full_name, p.phone
  FROM public.profiles p
  WHERE p.id = participant_id
    AND EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE (
        (t.elder_id = auth.uid() AND t.volunteer_id = participant_id) OR
        (t.volunteer_id = auth.uid() AND t.elder_id = participant_id)
      )
    );
$$;

-- Drop the overly permissive RLS policy
DROP POLICY IF EXISTS "Users can view profiles of task participants" ON public.profiles;

-- Create a more restrictive policy that only allows viewing own profile
-- Task participant info will be accessed through the security definer function
CREATE POLICY "Users can only view their own full profile"
ON public.profiles
FOR SELECT
USING (auth.uid() = id);

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION public.get_task_participant_profile(uuid) TO authenticated;