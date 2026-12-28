export type GdgRole = "member" | "core" | "lead" | "admin" | "superadmin";

export function canAccessTeamTasks(role: string) {
  return role === "core" || role === "lead" || role === "superadmin";
}

export function canAccessTaskWorkspace(role: string) {
  return (
    role === "core" ||
    role === "lead" ||
    role === "admin" ||
    role === "superadmin"
  );
}

export function canAccessPersonalTodos(role: string) {
  return (
    role === "core" ||
    role === "lead" ||
    role === "admin" ||
    role === "superadmin"
  );
}

export function canAccessPersonalProductivity(role: string) {
  return role === "core" || role === "lead" || role === "superadmin";
}

export function canReceiveTaskNotifications(role: string) {
  return (
    role === "core" ||
    role === "lead" ||
    role === "admin" ||
    role === "superadmin"
  );
}

export function canBeAssignedTeamTasks(role: string) {
  return (
    role === "core" ||
    role === "lead" ||
    role === "admin" ||
    role === "superadmin"
  );
}
