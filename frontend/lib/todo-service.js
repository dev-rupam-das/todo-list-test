import { cookies } from "next/headers";

function emptyUserStats() {
  return {
    total: 0,
    completed: 0,
    pending: 0,
    personal: 0,
    global: 0,
    completionRate: 0,
  };
}

function emptyAdminStats() {
  return {
    totalUsers: 0,
    activeUsers: 0,
    totalTodos: 0,
    personalTodos: 0,
    globalTodos: 0,
    completionRate: 0,
  };
}

export async function getUserDashboardData() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("todo-session")?.value;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

    const res = await fetch(`${apiUrl}/dashboard/user`, {
      headers: {
        Cookie: `todo-session=${token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) throw new Error("Failed to fetch user dashboard");
    const json = await res.json();
    return json.success ? json.data : { stats: emptyUserStats(), recentPersonalTodos: [], recentGlobalTodos: [] };
  } catch (err) {
    console.error(err);
    return { stats: emptyUserStats(), recentPersonalTodos: [], recentGlobalTodos: [] };
  }
}

export async function getAdminDashboardData() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("todo-session")?.value;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

    const res = await fetch(`${apiUrl}/dashboard/admin`, {
      headers: {
        Cookie: `todo-session=${token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) throw new Error("Failed to fetch admin dashboard");
    const json = await res.json();
    return json.success ? json.data : { stats: emptyAdminStats(), recentTodos: [], recentUsers: [] };
  } catch (err) {
    console.error(err);
    return { stats: emptyAdminStats(), recentTodos: [], recentUsers: [] };
  }
}
