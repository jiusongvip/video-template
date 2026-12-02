import { useForm } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { toast } from 'sonner';
import { z } from 'zod';

import { authClient, signOut } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';
import { m } from '@/paraglide/messages.js';
import { usePublicConfig } from '@/hooks/use-public-config';
import { TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

import { FeatureGate } from './-feature-gate';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8),
    confirmPassword: z.string().min(8),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: m['common.sign.password_mismatch'](),
  });

/** A readable message for a better-auth change-password error. */
function changePasswordError(error: {
  code?: string;
  status?: number;
  message?: string;
}) {
  if (error.status === 429) return m['settings.security.too_many_attempts']();
  switch (error.code) {
    case 'INVALID_PASSWORD':
      return m['settings.security.wrong_current_password']();
    case 'PASSWORD_TOO_SHORT':
      return m['settings.security.password_too_short']();
    case 'PASSWORD_TOO_LONG':
      return m['settings.security.password_too_long']();
    case 'CREDENTIAL_ACCOUNT_NOT_FOUND':
      return m['settings.security.no_password_hint']();
    default:
      return error.message || m['settings.security.change_failed']();
  }
}

function SecurityPage() {
  // Accounts that only ever signed in with Google/GitHub have no password to
  // change; they set one through the forgot-password email instead.
  const accounts = useQuery({
    queryKey: ['auth-accounts'],
    queryFn: async () => {
      const { data, error } = await authClient.listAccounts();
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const hasPassword = accounts.data?.some(
    (account) => account.providerId === 'credential'
  );

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">{m['settings.security.title']()}</h1>
        <p className="text-muted-foreground">
          {m['settings.security.description']()}
        </p>
      </div>

      {/* Form-width card: full width on narrow screens, capped on wide ones. */}
      <div className="max-w-2xl">
        {accounts.isPending ? (
          <div className="text-muted-foreground">
            {m['settings.profile.loading']()}
          </div>
        ) : hasPassword || accounts.isError ? (
          <ChangePasswordForm />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>{m['settings.security.password']()}</CardTitle>
              <CardDescription>
                {m['settings.security.no_password_hint']()}
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Link
                href="/forgot-password"
                className="text-primary text-sm underline-offset-4 hover:underline"
              >
                {m['settings.security.set_password_link']()}
              </Link>
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
}

function ChangePasswordForm() {
  const passwordResetEnabled =
    usePublicConfig().data?.password_reset_enabled === 'true';

  const form = useForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
    validators: { onSubmit: passwordSchema },
    onSubmit: async ({ value, formApi }) => {
      const { error } = await authClient.changePassword({
        currentPassword: value.currentPassword,
        newPassword: value.newPassword,
        // A new password signs out every other device; this one signs out
        // below, so everyone signs in again with the new password.
        revokeOtherSessions: true,
      });
      if (error) {
        toast.error(changePasswordError(error));
        return;
      }
      formApi.reset();
      toast.success(m['settings.security.password_changed']());
      // Once the session clears, the settings layout sends the browser to
      // sign-in (and back here after). Navigating first would race it: sign-in
      // still sees the old session and bounces home.
      await signOut().catch(() => {});
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>{m['settings.security.password']()}</CardTitle>
          <CardDescription>
            {m['settings.security.password_description']()}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pb-2">
          <form.Field name="currentPassword">
            {(field) => (
              <TextField
                field={field}
                label={m['settings.security.current_password']()}
                type="password"
                autoComplete="current-password"
                required
                labelAction={
                  passwordResetEnabled ? (
                    <Link
                      href="/forgot-password"
                      className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4"
                    >
                      {m['common.sign.forgot_password']()}
                    </Link>
                  ) : null
                }
              />
            )}
          </form.Field>
          <form.Field name="newPassword">
            {(field) => (
              <TextField
                field={field}
                label={m['settings.security.new_password']()}
                type="password"
                autoComplete="new-password"
                required
              />
            )}
          </form.Field>
          <form.Field name="confirmPassword">
            {(field) => (
              <TextField
                field={field}
                label={m['settings.security.confirm_password']()}
                type="password"
                autoComplete="new-password"
                required
              />
            )}
          </form.Field>
        </CardContent>
        <CardFooter>
          <form.Subscribe selector={(s) => s.isSubmitting}>
            {(isSubmitting) => (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? m['settings.profile.saving']()
                  : m['settings.security.change_password']()}
              </Button>
            )}
          </form.Subscribe>
        </CardFooter>
      </Card>
    </form>
  );
}

export const Route = createFileRoute('/settings/security')({
  component: () => (
    <FeatureGate feature="security">
      <SecurityPage />
    </FeatureGate>
  ),
});
