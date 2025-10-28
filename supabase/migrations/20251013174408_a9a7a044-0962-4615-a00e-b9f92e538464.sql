-- Allow elders to delete their own open tasks
CREATE POLICY "Elders can delete their own open tasks"
ON public.tasks
FOR DELETE
USING (
  elder_id = auth.uid() 
  AND status = 'open'
  AND has_role(auth.uid(), 'elder'::app_role)
);