"use client";

import { LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";

import type { ButtonProps } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(buttonStyles({ variant, size, className }), "disabled:opacity-70")}
      {...props}
    >
      {pending ? (
        <>
          <LoaderCircle className="size-4 animate-spin" />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
