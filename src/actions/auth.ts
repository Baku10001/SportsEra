"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { redirect } from "next/navigation";

import { createSession, destroySession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { safeNextPath } from "@/lib/utils";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
  next: z.string().optional(),
});

export type LoginState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

const attempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 12;
}

export async function loginAction(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0])] = issue.message;
    }
    return { fieldErrors };
  }

  const email = parsed.data.email.toLowerCase();
  if (!checkRateLimit(email)) {
    return { error: "Too many attempts. Try again in a few minutes." };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  // Keep the failure generic to avoid account enumeration.
  if (!user || !user.active) {
    return { error: "Invalid email or password." };
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    return { error: "Invalid email or password." };
  }

  attempts.delete(email);
  await createSession({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  const fallback = user.role === "SCOREKEEPER" ? "/admin/matches" : "/admin";
  redirect(safeNextPath(parsed.data.next, fallback));
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
