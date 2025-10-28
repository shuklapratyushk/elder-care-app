-- Rename chat_messages table to ai_chat_messages for clarity
-- This table is for AI assistant conversations only, not inter-user messaging
ALTER TABLE public.chat_messages RENAME TO ai_chat_messages;

-- Update RLS policy names to reflect the table rename
DROP POLICY IF EXISTS "Users can view their own messages" ON public.ai_chat_messages;
DROP POLICY IF EXISTS "Users can insert their own messages" ON public.ai_chat_messages;
DROP POLICY IF EXISTS "Deny anonymous access to chat_messages" ON public.ai_chat_messages;

CREATE POLICY "Users can view their own AI chat messages"
ON public.ai_chat_messages
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own AI chat messages"
ON public.ai_chat_messages
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Deny anonymous access to AI chat messages"
ON public.ai_chat_messages
FOR SELECT
TO anon
USING (false);

-- Add comment to clarify table purpose
COMMENT ON TABLE public.ai_chat_messages IS 'Stores chat history for AI assistant conversations. Each user has their own isolated chat history. Not for inter-user messaging.';

-- Add database constraint to ensure task assignment consistency
-- This prevents race conditions at the database level
ALTER TABLE public.tasks 
ADD CONSTRAINT check_volunteer_assignment 
CHECK (
  (status = 'open' AND volunteer_id IS NULL) OR
  (status IN ('accepted', 'completed', 'verified') AND volunteer_id IS NOT NULL)
);