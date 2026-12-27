"use server";

import { revalidatePath } from "next/cache";
import { sendDemoCommand } from "@/demo-service";

// Controles del servicio simulado. No los copies a tu proyecto.

export async function toggleOutageAction(formData: FormData): Promise<void> {
  await sendDemoCommand("outage", { on: formData.get("on") === "true" });
  revalidatePath("/");
}

export async function revokeSessionsAction(): Promise<void> {
  await sendDemoCommand("revoke");
  revalidatePath("/");
}

export async function resetDemoAction(): Promise<void> {
  await sendDemoCommand("reset");
  revalidatePath("/");
}
