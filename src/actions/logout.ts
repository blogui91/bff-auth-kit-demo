"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";

export async function logoutAction(): Promise<void> {
  await auth.logout();

  redirect("/login?notice=logged-out");
}
