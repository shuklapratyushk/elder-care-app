-- Create user role enum
CREATE TYPE user_role AS ENUM ('elder', 'volunteer');

-- Create task status enum
CREATE TYPE task_status AS ENUM ('open', 'accepted', 'completed', 'verified');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL,
  phone TEXT NOT NULL,
  address_street TEXT NOT NULL,
  address_city TEXT NOT NULL,
  address_zip TEXT NOT NULL,
  school_name TEXT,
  total_tasks_completed INTEGER DEFAULT 0,
  total_verified_hours DECIMAL(5,1) DEFAULT 0,
  total_tasks_created INTEGER DEFAULT 0,
  total_completed_requests INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create tasks table
CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  elder_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  volunteer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  task_date DATE NOT NULL,
  task_time TIME NOT NULL,
  location TEXT NOT NULL,
  duration DECIMAL(3,1) NOT NULL CHECK (duration >= 0.5 AND duration <= 6),
  status task_status DEFAULT 'open',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  accepted_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  verified_at TIMESTAMP WITH TIME ZONE
);

-- Create chat messages table
CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_user BOOLEAN NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Tasks policies
CREATE POLICY "Volunteers can view open tasks"
  ON public.tasks FOR SELECT
  USING (
    status = 'open' OR 
    volunteer_id = auth.uid() OR 
    elder_id = auth.uid()
  );

CREATE POLICY "Elders can create tasks"
  ON public.tasks FOR INSERT
  WITH CHECK (elder_id = auth.uid());

CREATE POLICY "Elders can update their own tasks"
  ON public.tasks FOR UPDATE
  USING (elder_id = auth.uid());

CREATE POLICY "Volunteers can update accepted tasks"
  ON public.tasks FOR UPDATE
  USING (volunteer_id = auth.uid());

-- Chat messages policies
CREATE POLICY "Users can view their own messages"
  ON public.chat_messages FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own messages"
  ON public.chat_messages FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Function to update volunteer stats on task verification
CREATE OR REPLACE FUNCTION update_volunteer_stats()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update elder stats on task creation
CREATE OR REPLACE FUNCTION update_elder_stats()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Triggers
CREATE TRIGGER on_task_verified
  AFTER UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_volunteer_stats();

CREATE TRIGGER on_task_created_or_verified
  AFTER INSERT OR UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_elder_stats();

-- Enable realtime for tasks
ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;