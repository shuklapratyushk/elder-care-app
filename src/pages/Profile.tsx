import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Edit2, Save, CheckCircle2, AlertCircle, LogOut } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { profileSchema } from "@/lib/validations";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { formatDuration } from "@/lib/timeUtils";
import logo from "@/assets/eldaid-logo.png";

const Profile = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState("");
  
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressStreet, setAddressStreet] = useState("");
  const [addressCity, setAddressCity] = useState("");
  const [addressZip, setAddressZip] = useState("");
  const [schoolName, setSchoolName] = useState("");

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Logged out successfully");
    navigate("/auth");
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      
      setProfile(data);
      setFullName(data.full_name);
      setPhone(data.phone);
      setAddressStreet(data.address_street);
      setAddressCity(data.address_city);
      setAddressZip(data.address_zip);
      setSchoolName(data.school_name || "");
    } catch (error) {
      console.error("Error loading profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    setError("");
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Validate input
      const validationResult = profileSchema.safeParse({
        full_name: fullName,
        phone,
        email: profile.email,
        address_street: addressStreet,
        address_city: addressCity,
        address_zip: addressZip,
        school_name: profile.role === "volunteer" ? schoolName : undefined,
        role: profile.role
      });

      if (!validationResult.success) {
        throw new Error(validationResult.error.errors[0].message);
      }

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName,
          phone,
          address_street: addressStreet,
          address_city: addressCity,
          address_zip: addressZip,
          school_name: profile.role === "volunteer" ? schoolName : null,
        })
        .eq("id", user.id);

      if (updateError) throw updateError;

      setSaveSuccess(true);
      setEditing(false);
      loadProfile();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error: any) {
      setError(error.message || "Error updating profile");
    } finally {
      setSaving(false);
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
          <div className="pt-6 flex items-start justify-between">
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-foreground">Your Profile</h1>
              <p className="text-muted-foreground mt-2">
                View and edit your personal information
              </p>
            </div>
            <img src={logo} alt="EldAid Logo" className="w-16 h-16 object-contain ml-4" />
          </div>

          {saveSuccess && (
            <Alert className="bg-green-50 text-green-900 border-green-200">
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>Profile updated successfully!</AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Card className="shadow-lg">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Personal Information</CardTitle>
                {!editing && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(true)}
                  >
                    <Edit2 className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  {editing ? (
                    <Input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      maxLength={100}
                      className="h-12 text-base"
                    />
                  ) : (
                    <div className="text-lg">{profile?.full_name}</div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Role</Label>
                  <div className="text-lg capitalize">{profile?.role}</div>
                </div>

                <div className="space-y-2">
                  <Label>Email</Label>
                  <div className="text-lg">{profile?.email}</div>
                </div>

                <div className="space-y-2">
                  <Label>Phone</Label>
                  {editing ? (
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      maxLength={20}
                      placeholder="(123) 456-7890"
                      className="h-12 text-base"
                    />
                  ) : (
                    <div className="text-lg">{profile?.phone}</div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Address</Label>
                  {editing ? (
                    <div className="space-y-2">
                      <Input
                        value={addressStreet}
                        onChange={(e) => setAddressStreet(e.target.value)}
                        placeholder="Street"
                        maxLength={200}
                        className="h-12 text-base"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={addressCity}
                          onChange={(e) => setAddressCity(e.target.value)}
                          placeholder="City"
                          maxLength={100}
                          className="h-12 text-base"
                        />
                        <Input
                          value={addressZip}
                          onChange={(e) => setAddressZip(e.target.value)}
                          placeholder="ZIP"
                          maxLength={10}
                          className="h-12 text-base"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="text-lg">
                      {profile?.address_street}
                      <br />
                      {profile?.address_city}, {profile?.address_zip}
                    </div>
                  )}
                </div>

                {profile?.role === "volunteer" && (
                  <div className="space-y-2">
                    <Label>School</Label>
                    {editing ? (
                      <Input
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        maxLength={150}
                        className="h-12 text-base"
                      />
                    ) : (
                      <div className="text-lg">{profile?.school_name}</div>
                    )}
                  </div>
                )}
              </div>

              {editing && (
                <div className="flex gap-3 pt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditing(false);
                      loadProfile();
                    }}
                    className="flex-1 h-12 text-base"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex-1 h-12 text-base"
                  >
                    {saving ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="mr-2 h-4 w-4" />
                    )}
                    Save Changes
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {profile?.role === "volunteer" ? (
                  <>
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
                  </>
                ) : (
                  <div className="col-span-2 text-center p-4 bg-secondary/50 rounded-lg">
                    <div className="text-3xl font-bold text-primary">
                      {profile?.total_completed_requests || 0}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      Completed Requests
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-center pb-4">
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>

        <Navigation role={profile?.role} />
      </div>
    </ProtectedRoute>
  );
};

export default Profile;
