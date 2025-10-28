-- Fix RLS policy to allow volunteers to claim open tasks
DROP POLICY IF EXISTS "Volunteers can update accepted tasks" ON public.tasks;

-- Allow volunteers to claim open tasks (set themselves as volunteer_id)
CREATE POLICY "Volunteers can claim open tasks" 
ON public.tasks 
FOR UPDATE 
USING (status = 'open' AND volunteer_id IS NULL)
WITH CHECK (status = 'accepted' AND volunteer_id = auth.uid());

-- Allow volunteers to update their accepted tasks
CREATE POLICY "Volunteers can update their tasks" 
ON public.tasks 
FOR UPDATE 
USING (volunteer_id = auth.uid());