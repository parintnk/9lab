"use client";
import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { changePasswordAction, type PasswordState } from "./actions";

export function PasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePasswordAction, null);
  useEffect(() => { if (state?.ok) toast.add({ title: "Password changed", description: "Other devices were signed out.", type: "success" }); }, [state]);
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>Change password</CardTitle>
        <CardDescription>Signed in as {email}. Other devices are signed out when you change it.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="current">Current password</FieldLabel>
              <Input id="current" name="current" type="password" autoComplete="current-password" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="next">New password (12+ characters)</FieldLabel>
              <Input id="next" name="next" type="password" autoComplete="new-password" minLength={12} required />
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm">Repeat new password</FieldLabel>
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={12} required />
            </Field>
            {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
            <Button type="submit" disabled={pending} className="self-start">
              {pending && <Spinner data-icon="inline-start" />}
              Update password
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
