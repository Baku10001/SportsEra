"use client";

import { ArrowRight, Loader2, LockKeyhole, Mail } from "lucide-react";
import { useActionState } from "react";

import { loginAction, type LoginState } from "@/actions/auth";

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    loginAction,
    {}
  );

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={next} />

      {state?.error && (
        <div className="alert alert-error" role="alert">
          {state.error}
        </div>
      )}

      <div>
        <label className="field-label" htmlFor="email">
          Email address
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@astra.arena"
            className="field-input pl-10"
          />
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="password">
          Password
        </label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="field-input pl-10"
          />
        </div>
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" /> Signing in…
          </>
        ) : (
          <>
            Sign in to dashboard <ArrowRight className="size-4" />
          </>
        )}
      </button>
    </form>
  );
}
