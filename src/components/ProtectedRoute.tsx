import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireProfile?: boolean;
}

export const ProtectedRoute = ({ children, requireProfile = false }: ProtectedRouteProps) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [hasProfile, setHasProfile] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
          navigate("/auth");
          return;
        }

        if (requireProfile) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", session.user.id)
            .maybeSingle();

          if (!profile) {
            navigate("/register");
            return;
          }

          // Check if all required fields are filled
          const requiredFields = [
            profile.full_name,
            profile.phone,
            profile.address_street,
            profile.address_city,
            profile.address_zip,
            profile.email
          ];

          // For volunteers, school_name is also required
          if (profile.role === "volunteer") {
            requiredFields.push(profile.school_name);
          }

          const allFieldsFilled = requiredFields.every(field => field && field.trim() !== "");
          
          if (!allFieldsFilled) {
            navigate("/register");
            return;
          }
          
          setHasProfile(true);
        }
        
        setLoading(false);
      } catch (error) {
        console.error("Auth check error:", error);
        navigate("/auth");
      }
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, requireProfile]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (requireProfile && !hasProfile) {
    return null;
  }

  return <>{children}</>;
};
