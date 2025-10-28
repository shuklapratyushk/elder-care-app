-- Fix critical security vulnerabilities: Role storage and profile exposure

-- 1. Create app_role enum with elder and volunteer roles
CREATE TYPE public.app_role AS ENUM ('elder', 'volunteer');

-- 2. Create user_roles table for secure role management
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role public.app_role NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Enable RLS on user_roles table
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. Migrate existing role data from profiles to user_roles
INSERT INTO public.user_roles (user_id, role)
SELECT id, role::text::public.app_role
FROM public.profiles
WHERE role IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

-- 4. Create security definer function to check roles (prevents RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- 5. Create function to get user's role (single role per user)
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- 6. Drop existing UPDATE policy that allows role changes
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- 7. Create new UPDATE policy that prevents role changes
CREATE POLICY "Users can update their own profile except role"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (
  auth.uid() = id AND
  -- Prevent role column changes by checking it hasn't changed
  role = (SELECT role FROM public.profiles WHERE id = auth.uid())
);

-- 8. Update tasks RLS policies to use has_role function
DROP POLICY IF EXISTS "Elders can create tasks" ON public.tasks;
CREATE POLICY "Elders can create tasks"
ON public.tasks
FOR INSERT
TO authenticated
WITH CHECK (
  elder_id = auth.uid() AND
  public.has_role(auth.uid(), 'elder')
);

DROP POLICY IF EXISTS "Elders can update their own tasks" ON public.tasks;
CREATE POLICY "Elders can update their own tasks"
ON public.tasks
FOR UPDATE
TO authenticated
USING (
  elder_id = auth.uid() AND
  public.has_role(auth.uid(), 'elder')
);

-- 9. Add RLS policies for user_roles table (read-only for users)
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Prevent users from modifying roles (only system can do this via SECURITY DEFINER functions)
CREATE POLICY "Prevent user role modifications"
ON public.user_roles
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);

-- 10. Create trigger function to sync profile.role with user_roles on insert
CREATE OR REPLACE FUNCTION public.sync_profile_role_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- When a profile is created, also create corresponding user_role entry
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, NEW.role::text::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Create trigger to sync roles on profile insert
DROP TRIGGER IF EXISTS sync_profile_role_trigger ON public.profiles;
CREATE TRIGGER sync_profile_role_trigger
AFTER INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.sync_profile_role_on_insert();

-- 11. Fix database functions to use proper search_path (CASCADE to drop triggers)
DROP FUNCTION IF EXISTS public.update_volunteer_stats() CASCADE;
CREATE OR REPLACE FUNCTION public.update_volunteer_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'verified' AND OLD.status != 'verified' THEN
    UPDATE public.profiles
    SET 
      total_tasks_completed = total_tasks_completed + 1,
      total_verified_hours = total_verified_hours + NEW.duration
    WHERE id = NEW.volunteer_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.update_elder_stats() CASCADE;
CREATE OR REPLACE FUNCTION public.update_elder_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles
    SET total_tasks_created = total_tasks_created + 1
    WHERE id = NEW.elder_id;
  ELSIF NEW.status = 'verified' AND OLD.status != 'verified' THEN
    UPDATE public.profiles
    SET total_completed_requests = total_completed_requests + 1
    WHERE id = NEW.elder_id;
  END IF;
  RETURN NEW;
END;
$$;

-- Recreate the triggers that were dropped with CASCADE
CREATE TRIGGER on_task_verified
  AFTER UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_volunteer_stats();

CREATE TRIGGER on_task_created_or_verified
  AFTER INSERT OR UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_elder_stats();