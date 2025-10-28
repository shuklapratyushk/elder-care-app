import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Navigation } from "@/components/Navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Calendar, Clock, MapPin, User, Phone } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { format } from "date-fns";
import { formatDuration } from "@/lib/timeUtils";

const ElderTasks = () => {
  const [profile, setProfile] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
    
    const channel = supabase
      .channel('elder-tasks-changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'tasks'
      }, () => {
        loadData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [profileResult, tasksResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).single(),
        supabase
          .from("tasks")
          .select("id, elder_id, volunteer_id, task_date, task_time, duration, status, created_at, accepted_at, completed_at, title, description, verified_at, location")
          .eq("elder_id", user.id)
          .eq("status", "verified")
          .order("verified_at", { ascending: false })
      ]);

      if (profileResult.data) setProfile(profileResult.data);
      
      if (tasksResult.data) {
        // Fetch volunteer info securely for each task
        const tasksWithVolunteerInfo = await Promise.all(
          tasksResult.data.map(async (task) => {
            if (task.volunteer_id) {
              const { data: volunteerInfo } = await supabase.rpc(
                'get_task_participant_profile',
                { participant_id: task.volunteer_id }
              );
              return {
                ...task,
                volunteer: volunteerInfo?.[0] || null
              };
            }
            return { ...task, volunteer: null };
          })
        );
        setTasks(tasksWithVolunteerInfo);
      }
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <ProtectedRoute requireProfile>
      <div className="min-h-screen bg-gradient-to-br from-secondary/20 to-background pb-24 pt-safe">
        <div className="max-w-2xl mx-auto p-4 space-y-6">
          <div className="pt-6">
            <h1 className="text-3xl font-bold text-foreground">Task History</h1>
            <p className="text-muted-foreground mt-2">
              Your completed and verified tasks
            </p>
          </div>

          {tasks.length === 0 ? (
            <Card className="shadow-lg">
              <CardContent className="py-12 text-center text-muted-foreground">
                No completed tasks yet. Check back after your first task is verified!
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {tasks.map((task) => (
                <Card key={task.id} className="shadow-md border-primary/30">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      {task.title}
                      <Badge className="bg-primary">
                        ✓ {formatDuration(task.duration)}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">{task.description}</p>
                    
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2 font-medium">
                        <User className="h-4 w-4 text-muted-foreground" />
                        Volunteer: {task.volunteer?.full_name || 'Unknown'}
                      </div>
                      {task.volunteer?.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-muted-foreground" />
                          {task.volunteer.phone}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        {format(new Date(task.task_date), "MMM dd, yyyy")}
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        {task.task_time}
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        {task.location}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <Navigation role="elder" />
      </div>
    </ProtectedRoute>
  );
};

export default ElderTasks;
