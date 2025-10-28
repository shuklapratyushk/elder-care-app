import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Navigation } from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Calendar, Clock, MapPin, User, Phone } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { format } from "date-fns";
import { formatDuration } from "@/lib/timeUtils";
import logo from "@/assets/eldaid-logo.png";

const VolunteerDashboard = () => {
  const [profile, setProfile] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptedTask, setAcceptedTask] = useState<any>(null);

  useEffect(() => {
    loadData();
    
    const channel = supabase
      .channel('tasks-changes')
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

      const [profileResult, tasksResult, acceptedResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).single(),
        supabase.from("tasks").select("id, elder_id, volunteer_id, task_date, task_time, duration, status, created_at, accepted_at, completed_at, title, description, verified_at, location").eq("status", "open"),
        supabase.from("tasks").select("id, elder_id, volunteer_id, task_date, task_time, duration, status, created_at, accepted_at, completed_at, title, description, verified_at, location").eq("volunteer_id", user.id).in("status", ["accepted", "completed"]).maybeSingle()
      ]);

      if (profileResult.data) setProfile(profileResult.data);
      
      if (tasksResult.data) {
        // Fetch elder info securely for available tasks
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
      
      if (acceptedResult.data) {
        // Fetch elder info securely for accepted task
        const { data: elderInfo } = await supabase.rpc(
          'get_task_participant_profile',
          { participant_id: acceptedResult.data.elder_id }
        );
        setAcceptedTask({
          ...acceptedResult.data,
          elder: elderInfo?.[0] || null
        });
      }
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error loading data:", error);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptTask = async (taskId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Use optimistic locking to prevent race conditions
      const { data, error } = await supabase
        .from("tasks")
        .update({ 
          volunteer_id: user.id, 
          status: "accepted",
          accepted_at: new Date().toISOString()
        })
        .eq("id", taskId)
        .eq("status", "open")  // Only update if still open
        .is("volunteer_id", null)  // Only if unassigned
        .select()
        .single();

      if (error) throw error;
      
      if (!data) {
        alert("This task was just claimed by another volunteer. Please choose a different task.");
        loadData();
        return;
      }
      
      loadData();
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error accepting task:", error);
      }
      alert("Unable to accept task. Please try again.");
    }
  };

  const handleCompleteTask = async () => {
    if (!acceptedTask) return;

    try {
      const { error } = await supabase
        .from("tasks")
        .update({ 
          status: "completed",
          completed_at: new Date().toISOString()
        })
        .eq("id", acceptedTask.id);

      if (error) throw error;
      loadData();
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error completing task:", error);
      }
      alert("Unable to complete task. Please try again.");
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
          <div className="pt-6 flex flex-col items-center">
            <img src={logo} alt="EldAid Logo" className="w-24 h-24 object-contain mb-4" />
            <h1 className="text-3xl font-bold text-foreground">
              Welcome, {profile?.full_name?.split(" ")[0]}!
            </h1>
            <p className="text-muted-foreground mt-2">
              Make a difference in your community today
            </p>
          </div>

          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Your Stats</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="text-center p-4 bg-secondary/50 rounded-lg">
                <div className="text-3xl font-bold text-primary">
                  {profile?.total_tasks_completed || 0}
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  Tasks Completed
                </div>
              </div>
              <div className="text-center p-4 bg-secondary/50 rounded-lg">
                <div className="text-3xl font-bold text-primary">
                  {formatDuration(profile?.total_verified_hours || 0)}
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  Verified Time
                </div>
              </div>
            </CardContent>
          </Card>

          {acceptedTask && (
            <Card className="shadow-lg border-primary">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Your Active Task
                  <Badge variant={acceptedTask.status === "completed" ? "secondary" : "default"}>
                    {acceptedTask.status}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <h3 className="text-xl font-semibold">{acceptedTask.title}</h3>
                <p className="text-muted-foreground">{acceptedTask.description}</p>
                
                <div className="space-y-2 pt-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <User className="h-4 w-4 text-muted-foreground" />
                    Elder: {acceptedTask.elder?.full_name || 'Unknown'}
                  </div>
                  {acceptedTask.elder?.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      {acceptedTask.elder.phone}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>{format(new Date(acceptedTask.task_date), "MMM dd, yyyy")}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span>{acceptedTask.task_time} ({formatDuration(acceptedTask.duration)})</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span>{acceptedTask.location}</span>
                  </div>
                </div>

                {acceptedTask.status === "accepted" && (
                  <Button onClick={handleCompleteTask} className="w-full h-12 text-base font-semibold">
                    Mark as Completed
                  </Button>
                )}
                
                {acceptedTask.status === "completed" && (
                  <div className="text-center p-4 bg-secondary/50 rounded-lg">
                    <p className="text-sm text-muted-foreground">
                      Waiting for elder to verify your work...
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {!acceptedTask && (
            <>
              <div>
                <h2 className="text-xl font-bold mb-4">Available Tasks</h2>
                {tasks.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center text-muted-foreground">
                      No tasks available right now. Check back soon!
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    {tasks.map((task) => (
                      <Card key={task.id} className="shadow-md hover:shadow-lg transition-shadow">
                        <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                          {task.title}
                          <Badge variant="outline">{formatDuration(task.duration)}</Badge>
                        </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <p className="text-sm">{task.description}</p>
                          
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
                              <span>{task.task_time}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4 text-muted-foreground" />
                              <span>{task.location}</span>
                            </div>
                          </div>

                          <Button 
                            onClick={() => handleAcceptTask(task.id)}
                            className="w-full h-12 text-base font-semibold"
                          >
                            Accept Task
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <Navigation role="volunteer" />
      </div>
    </ProtectedRoute>
  );
};

export default VolunteerDashboard;
