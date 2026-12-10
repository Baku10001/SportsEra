"use client";

import type { ButtonProps } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";

export function ConfirmSubmit({
  message,
  children,
  ...props
}: ButtonProps & { pendingLabel?: string; message: string }) {
  return (
    <SubmitButton
      {...props}
      onClick={(event) => {
        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      {children}
    </SubmitButton>
  );
}
