import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { profileSchema } from "@/lib/validations";

const Register = () => {
  const [role, setRole] = useState<"elder" | "volunteer">("elder");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressStreet, setAddressStreet] = useState("");
  const [addressCity, setAddressCity] = useState("");
  const [addressZip, setAddressZip] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkExistingProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .maybeSingle();

      if (profile) {
        navigate(profile.role === "elder" ? "/elder-dashboard" : "/volunteer-dashboard");
      }
    };

    checkExistingProfile();
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess(false);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      // Validate input
      const validationResult = profileSchema.safeParse({
        full_name: fullName,
        phone,
        email: user.email!,
        address_street: addressStreet,
        address_city: addressCity,
        address_zip: addressZip,
        school_name: role === "volunteer" ? schoolName : undefined,
        role
      });

      if (!validationResult.success) {
        throw new Error(validationResult.error.errors[0].message);
      }

      const { error } = await supabase.from("profiles").insert({
        id: user.id,
        email: user.email!,
        full_name: fullName,
        role,
        phone,
        address_street: addressStreet,
        address_city: addressCity,
        address_zip: addressZip,
        school_name: role === "volunteer" ? schoolName : null,
      });

      if (error) throw error;

      setSuccess(true);
      setTimeout(() => {
        navigate(role === "elder" ? "/elder-dashboard" : "/volunteer-dashboard");
      }, 500);
    } catch (error: any) {
      setError(error.message || "Failed to create profile");
    } finally {
      setLoading(false);
    }
  };

  const isFormValid =
    fullName &&
    phone &&
    addressStreet &&
    addressCity &&
    addressZip &&
    (role === "elder" || schoolName);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 pt-safe bg-gradient-to-br from-secondary/20 to-background">
      <Card className="w-full max-w-2xl shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl">Complete Your Registration</CardTitle>
          <CardDescription className="text-base">
            Fill in all fields to continue
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {success && (
            <Alert className="mb-4 bg-green-50 text-green-900 border-green-200">
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>Profile created successfully! Redirecting...</AlertDescription>
            </Alert>
          )}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-3">
              <Label className="text-base font-semibold">I am a:</Label>
              <RadioGroup value={role} onValueChange={(v) => setRole(v as "elder" | "volunteer")}>
                <div className="flex items-center space-x-3 p-4 border rounded-lg hover:bg-secondary/50 cursor-pointer">
                  <RadioGroupItem value="elder" id="elder" />
                  <Label htmlFor="elder" className="text-base cursor-pointer flex-1">
                    Elder - I need assistance
                  </Label>
                </div>
                <div className="flex items-center space-x-3 p-4 border rounded-lg hover:bg-secondary/50 cursor-pointer">
                  <RadioGroupItem value="volunteer" id="volunteer" />
                  <Label htmlFor="volunteer" className="text-base cursor-pointer flex-1">
                    Volunteer - I want to help
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name *</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={100}
                  required
                  className="h-12 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number *</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={20}
                  placeholder="(123) 456-7890"
                  required
                  className="h-12 text-base"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="street">Street Address *</Label>
              <Input
                id="street"
                value={addressStreet}
                onChange={(e) => setAddressStreet(e.target.value)}
                maxLength={200}
                required
                className="h-12 text-base"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="city">City *</Label>
                <Input
                  id="city"
                  value={addressCity}
                  onChange={(e) => setAddressCity(e.target.value)}
                  maxLength={100}
                  required
                  className="h-12 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="zip">ZIP Code *</Label>
                <Input
                  id="zip"
                  value={addressZip}
                  onChange={(e) => setAddressZip(e.target.value)}
                  maxLength={10}
                  placeholder="12345 or 12345-6789"
                  required
                  className="h-12 text-base"
                />
              </div>
            </div>

            {role === "volunteer" && (
              <div className="space-y-2">
                <Label htmlFor="school">School Name *</Label>
                <Input
                  id="school"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  maxLength={150}
                  required
                  className="h-12 text-base"
                />
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold"
              disabled={!isFormValid || loading}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Continue
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Register;
