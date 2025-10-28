import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Navigation } from "@/components/Navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Calendar, Clock, MapPin, User, Phone } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { format } from "date-fns";
import { formatDuration } from "@/lib/timeUtils";

const VolunteerTasks = () => {
  const [profile, setProfile] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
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
          .eq("volunteer_id", user.id)
          .order("created_at", { ascending: false })
      ]);

      if (profileResult.data) setProfile(profileResult.data);
      
      if (tasksResult.data) {
        // Fetch elder info securely for each task
        const tasksWithElderInfo = await Promise.all(
          tasksResult.data.map(async (task) => {
            const { data: elderInfo } = await supabase.rpc(
              'get_task_participant_profile',
              { participant_id: task.elder_id }
            );
            return {
              ...task,
              elder: elderInfo?.[0] || null
            };
          })
        );
        setTasks(tasksWithElderInfo);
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case "accepted": return "secondary";
      case "completed": return "outline";
      case "verified": return "default";
      default: return "default";
    }
  };

  const verifiedTasks = tasks.filter(t => t.status === "verified");
  const inProgressTasks = tasks.filter(t => t.status !== "verified");

  return (
    <ProtectedRoute requireProfile>
      <div className="min-h-screen bg-gradient-to-br from-secondary/20 to-background pb-24 pt-safe">
        <div className="max-w-2xl mx-auto p-4 space-y-6">
          <div className="pt-6">
            <h1 className="text-3xl font-bold text-foreground">Task History</h1>
            <p className="text-muted-foreground mt-2">
              Your community service record
            </p>
          </div>

          {tasks.length === 0 ? (
            <Card className="shadow-lg">
              <CardContent className="py-12 text-center text-muted-foreground">
                No tasks yet. Accept a task from the home page to get started!
              </CardContent>
            </Card>
          ) : (
            <>
              {inProgressTasks.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">In Progress</h2>
                  {inProgressTasks.map((task) => (
                    <Card key={task.id} className="shadow-md">
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between text-base">
                          {task.title}
                          <Badge variant={getStatusColor(task.status)}>
                            {task.status}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <p className="text-sm text-muted-foreground">{task.description}</p>
                        
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2 font-medium">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span>Elder: {task.elder?.full_name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-muted-foreground" />
                            <span>{task.elder?.phone}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span>{format(new Date(task.task_date), "MMM dd, yyyy")}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span>{task.task_time} ({formatDuration(task.duration)})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <span>{task.location}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {verifiedTasks.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">Verified Tasks</h2>
                  {verifiedTasks.map((task) => (
                    <Card key={task.id} className="shadow-md border-primary/30">
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between text-base">
                          {task.title}
                          <Badge className="bg-primary">
                            ✓ {formatDuration(task.duration)}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2 font-medium">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span>Elder: {task.elder?.full_name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-muted-foreground" />
                            <span>{task.elder?.phone}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span>{format(new Date(task.task_date), "MMM dd, yyyy")}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <span>{task.location}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <Navigation role="volunteer" />
      </div>
    </ProtectedRoute>
  );
};

export default VolunteerTasks;
