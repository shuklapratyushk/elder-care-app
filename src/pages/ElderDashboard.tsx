import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Loader2, Plus, CheckCircle2, User, Phone, MapPin, Calendar, Clock, AlertCircle, Trash2 } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { taskSchema } from "@/lib/validations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatDuration, hoursMinutesToDecimal } from "@/lib/timeUtils";
import logo from "@/assets/eldaid-logo.png";

const ElderDashboard = () => {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [activeTasks, setActiveTasks] = useState<any[]>([]);
  const [pendingApprovalTasks, setPendingApprovalTasks] = useState<any[]>([]);

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [taskDate, setTaskDate] = useState("");
  const [taskTime, setTaskTime] = useState("");
  const [location, setLocation] = useState("");
  const [durationHours, setDurationHours] = useState(0);
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    loadProfile();

    const channel = supabase
      .channel("tasks-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
        },
        () => {
          loadProfile();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadProfile = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const [profileResult, activeResult, pendingResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("tasks")
          .select(
            "id, elder_id, volunteer_id, task_date, task_time, duration, status, created_at, accepted_at, completed_at, title, description, verified_at, location",
          )
          .eq("elder_id", user.id)
          .in("status", ["open", "accepted"])
          .order("created_at", { ascending: false }),
        supabase
          .from("tasks")
          .select(
            "id, elder_id, volunteer_id, task_date, task_time, duration, status, created_at, accepted_at, completed_at, title, description, verified_at, location",
          )
          .eq("elder_id", user.id)
          .eq("status", "completed")
          .order("created_at", { ascending: false }),
      ]);

      if (profileResult.error) {
        if (import.meta.env.DEV) {
          console.error("Profile error:", profileResult.error);
        }
        setLoading(false);
        return;
      }

      if (profileResult.data) {
        setProfile(profileResult.data);
      }

      if (activeResult.data) {
        // Fetch volunteer info securely for active tasks
        const activeTasksWithVolunteerInfo = await Promise.all(
          activeResult.data.map(async (task) => {
            if (task.volunteer_id) {
              const { data: volunteerInfo } = await supabase.rpc("get_task_participant_profile", {
                participant_id: task.volunteer_id,
              });
              return {
                ...task,
                volunteer: volunteerInfo?.[0] || null,
              };
            }
            return { ...task, volunteer: null };
          }),
        );
        setActiveTasks(activeTasksWithVolunteerInfo);
      }

      if (pendingResult.data) {
        // Fetch volunteer info securely for pending tasks
        const pendingTasksWithVolunteerInfo = await Promise.all(
          pendingResult.data.map(async (task) => {
            if (task.volunteer_id) {
              const { data: volunteerInfo } = await supabase.rpc("get_task_participant_profile", {
                participant_id: task.volunteer_id,
              });
              return {
                ...task,
                volunteer: volunteerInfo?.[0] || null,
              };
            }
            return { ...task, volunteer: null };
          }),
        );
        setPendingApprovalTasks(pendingTasksWithVolunteerInfo);
      }
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error loading profile:", error);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const totalDuration = hoursMinutesToDecimal(durationHours, durationMinutes);

      // Validate input
      const validationResult = taskSchema.safeParse({
        title,
        description,
        location,
        duration: totalDuration,
        task_date: taskDate,
        task_time: taskTime,
      });

      if (!validationResult.success) {
        throw new Error(validationResult.error.errors[0].message);
      }

      const { error } = await supabase.from("tasks").insert({
        elder_id: user.id,
        title,
        description,
        task_date: taskDate,
        task_time: taskTime,
        location,
        duration: totalDuration,
        status: "open",
      });

      if (error) throw error;

      setShowForm(false);
      setTitle("");
      setDescription("");
      setTaskDate("");
      setTaskTime("");
      setLocation("");
      setDurationHours(0);
      setDurationMinutes(10);
      loadProfile();
    } catch (error: any) {
      setFormError(error.message || "Error creating task");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from("tasks")
        .delete()
        .eq("id", taskId)
        .eq("status", "open");

      if (error) throw error;
      loadProfile();
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error deleting task:", error);
      }
    }
  };

  const handleVerifyTask = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from("tasks")
        .update({
          status: "verified",
          verified_at: new Date().toISOString(),
        })
        .eq("id", taskId);

      if (error) throw error;
      loadProfile();
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Error verifying task:", error);
      }
      alert("Unable to verify task. Please try again.");
    }
  };

  const hasActiveTask = activeTasks.length > 0 || pendingApprovalTasks.length > 0;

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
            <h1 className="text-3xl font-bold text-foreground">Welcome, {profile?.full_name?.split(" ")[0]}!</h1>
            <p className="text-muted-foreground mt-2">Manage your assistance requests</p>
          </div>

          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Quick Stats</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center p-4 bg-secondary/50 rounded-lg">
                <div className="text-3xl font-bold text-primary">{profile?.total_completed_requests || 0}</div>
                <div className="text-sm text-muted-foreground mt-1">Completed Requests</div>
              </div>
            </CardContent>
          </Card>

          {activeTasks.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">Current Tasks</h2>
              {activeTasks.map((task) => (
                <Card key={task.id} className="shadow-md">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      {task.title}
                      <Badge variant={task.status === "accepted" ? "secondary" : "default"}>{task.status}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">{task.description}</p>

                    <div className="space-y-2 text-sm">
                      {task.volunteer ? (
                        <>
                          <div className="flex items-center gap-2 font-medium">
                            <User className="h-4 w-4 text-muted-foreground" />
                            Volunteer: {task.volunteer.full_name}
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-muted-foreground" />
                            {task.volunteer.phone}
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center gap-2 italic text-muted-foreground">
                          <User className="h-4 w-4" />
                          Waiting for volunteer...
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        {format(new Date(task.task_date), "MMM dd, yyyy")}
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        {task.task_time} ({formatDuration(task.duration)})
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        {task.location}
                      </div>
                    </div>

                    {task.status === "open" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteTask(task.id)}
                        className="w-full mt-3 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete Request
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {pendingApprovalTasks.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">Awaiting Your Approval</h2>
              {pendingApprovalTasks.map((task) => (
                <Card key={task.id} className="shadow-lg border-primary">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      {task.title}
                      <Badge>Completed</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-muted-foreground">{task.description}</p>

                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2 font-medium">
                        <User className="h-4 w-4 text-muted-foreground" />
                        Volunteer: {task.volunteer?.full_name || "Not assigned"}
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
                        {task.task_time} ({formatDuration(task.duration)})
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        {task.location}
                      </div>
                    </div>

                    <Button onClick={() => handleVerifyTask(task.id)} className="w-full h-12 text-base font-semibold">
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Approve Completion
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {!hasActiveTask && !showForm && (
            <Button
              onClick={() => setShowForm(true)}
              className="w-full h-14 text-lg font-semibold"
              size="lg"
            >
              <Plus className="mr-2 h-5 w-5" />
              Create New Request
            </Button>
          )}

          {showForm && (
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle>New Assistance Request</CardTitle>
                <CardDescription>Fill in the details of the help you need</CardDescription>
              </CardHeader>
              <CardContent>
                {formError && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Task Title*</Label>
                    <Input
                      id="title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Grocery shopping"
                      maxLength={200}
                      required
                      className="h-12 text-base"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description*</Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what help you need..."
                      maxLength={2000}
                      required
                      className="min-h-24 text-base"
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="date">Date*</Label>
                      <Input
                        id="date"
                        type="date"
                        value={taskDate}
                        onChange={(e) => setTaskDate(e.target.value)}
                        required
                        className="h-12 text-base"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="time">Time*</Label>
                      <Input
                        id="time"
                        type="time"
                        value={taskTime}
                        onChange={(e) => setTaskTime(e.target.value)}
                        required
                        className="h-12 text-base"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="location">Location*</Label>
                    <Input
                      id="location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Where should the volunteer meet you?"
                      maxLength={300}
                      required
                      className="h-12 text-base"
                    />
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label>Estimated Duration *</Label>
                      <span className="text-lg font-semibold text-primary">
                        {formatDuration(hoursMinutesToDecimal(durationHours, durationMinutes))}
                      </span>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Hours</span>
                          <span className="font-medium">{durationHours}h</span>
                        </div>
                        <Slider
                          value={[durationHours]}
                          onValueChange={(value) => setDurationHours(value[0])}
                          min={0}
                          max={5}
                          step={1}
                          className="w-full"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Minutes</span>
                          <span className="font-medium">{durationMinutes}m</span>
                        </div>
                        <Slider
                          value={[durationMinutes]}
                          onValueChange={(value) => setDurationMinutes(value[0])}
                          min={0}
                          max={50}
                          step={10}
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowForm(false)}
                      className="flex-1 h-12 text-base"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={
                        submitting || !title || !description || !taskDate || !taskTime || !location || (durationHours === 0 && durationMinutes === 0)
                      }
                      className="flex-1 h-12 text-base"
                    >
                      {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Submit Request
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </div>

        <Navigation role="elder" />
      </div>
    </ProtectedRoute>
  );
};

export default ElderDashboard;
