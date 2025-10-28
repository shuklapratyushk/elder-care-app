import { Home, ListTodo, User, MessageCircle } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

interface NavigationProps {
  role: "elder" | "volunteer";
}

export const Navigation = ({ role }: NavigationProps) => {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    {
      icon: Home,
      label: "Home",
      path: role === "elder" ? "/elder-dashboard" : "/volunteer-dashboard",
    },
    {
      icon: ListTodo,
      label: "Tasks",
      path: role === "elder" ? "/elder-tasks" : "/volunteer-tasks",
    },
    {
      icon: User,
      label: "Profile",
      path: "/profile",
    },
    {
      icon: MessageCircle,
      label: "Assistant",
      path: "/assistant",
    },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border shadow-lg z-50">
      <div className="flex justify-around items-center h-20 max-w-lg mx-auto px-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center justify-center gap-1 px-4 py-2 rounded-lg transition-all ${
                isActive
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-primary hover:bg-secondary/50"
              }`}
            >
              <Icon className="h-6 w-6" />
              <span className="text-xs font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
