"use client";

import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api/authApi";

export default function LogoutButton({ className, children = "Logout" }) {
  const router = useRouter();

  async function handleLogout() {
    await authApi.logout();

    router.push("/login");
    router.refresh();
  }

  return (
    <button type="button" className={className} onClick={handleLogout}>
      {children}
    </button>
  );
}
