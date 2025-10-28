-- Add explicit denial policies for anonymous users to protect sensitive data

-- Deny anonymous access to profiles table (contains PII: names, emails, phone, addresses)
CREATE POLICY "Deny anonymous access to profiles"
ON public.profiles
FOR SELECT
TO anon
USING (false);

-- Deny anonymous access to tasks table (contains locations/addresses of elderly users)
CREATE POLICY "Deny anonymous access to tasks"
ON public.tasks
FOR SELECT
TO anon
USING (false);

-- Deny anonymous access to chat_messages table (contains private conversations)
CREATE POLICY "Deny anonymous access to chat_messages"
ON public.chat_messages
FOR SELECT
TO anon
USING (false);