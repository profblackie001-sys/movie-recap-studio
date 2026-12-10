import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Clapperboard, Loader2, LockKeyhole, Mail } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { POST_AUTH_PATH, useAuth } from "@/lib/auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign In — Recap Studio" },
      { name: "description", content: "Sign in or create an account to use Movie Recap Studio." },
      { property: "og:title", content: "Sign In — Recap Studio" },
      { property: "og:description", content: "Sign in or create an account to use Movie Recap Studio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

type AuthView = "signin" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [view, setView] = useState<AuthView>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) void navigate({ to: POST_AUTH_PATH, replace: true });
  }, [authLoading, navigate, user]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      if (view === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) throw resetError;
        setMessage("If an account exists for this email, a password reset link is on its way.");
      } else if (view === "signup") {
        const { data, error: signupError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (signupError) throw signupError;
        if (data.session) {
          await navigate({ to: POST_AUTH_PATH, replace: true });
        } else {
          setMessage("Check your email to confirm your account, then return here to sign in.");
        }
      } else {
        const { error: signinError } = await supabase.auth.signInWithPassword({ email, password });
        if (signinError) throw signinError;
        await navigate({ to: POST_AUTH_PATH, replace: true });
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Couldn't complete that request.");
    } finally {
      setBusy(false);
    }
  };

  const signInWith = async (provider: "google" | "lovable") => {
    setError("");
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
      if (!result.redirected) await navigate({ to: POST_AUTH_PATH, replace: true });
    } catch (providerError) {
      setError(providerError instanceof Error ? providerError.message : "Couldn't start sign in.");
      setBusy(false);
    }
  };

  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Checking your account…
      </main>
    );
  }

  const heading = view === "signup" ? "Create your account" : view === "forgot" ? "Reset your password" : "Welcome back";

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl sm:p-8">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Clapperboard className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-lg font-bold">Recap Studio</p>
            <p className="text-xs text-muted-foreground">Your movie recap workspace</p>
          </div>
        </div>

        <h1 className="font-display text-2xl font-bold">{heading}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {view === "signup" ? "Create an account to save and access your recaps." : view === "forgot" ? "Enter your account email and we’ll send a reset link." : "Sign in to continue to your projects and studio."}
        </p>

        {view !== "forgot" && (
          <div className="mt-6 grid grid-cols-2 rounded-md border border-border p-1">
            <Button type="button" variant={view === "signin" ? "secondary" : "ghost"} onClick={() => { setView("signin"); setMessage(""); setError(""); }}>
              Sign in
            </Button>
            <Button type="button" variant={view === "signup" ? "secondary" : "ghost"} onClick={() => { setView("signup"); setMessage(""); setError(""); }}>
              Create account
            </Button>
          </div>
        )}

        <form className="mt-5 space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">Email address</label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          </div>
          {view !== "forgot" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium">Password</label>
                {view === "signin" && <Button type="button" size="sm" variant="link" className="h-auto p-0" onClick={() => { setView("forgot"); setMessage(""); setError(""); }}>Forgot password?</Button>}
              </div>
              <Input id="password" type="password" autoComplete={view === "signup" ? "new-password" : "current-password"} required value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {message && <p role="status" className="text-sm text-primary">{message}</p>}
          <Button className="w-full" type="submit" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : view === "forgot" ? <Mail className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}
            {busy ? "Please wait…" : view === "signup" ? "Create account" : view === "forgot" ? "Send reset link" : "Sign in"}
          </Button>
        </form>

        {view === "forgot" ? (
          <Button className="mt-3 w-full" type="button" variant="ghost" onClick={() => { setView("signin"); setMessage(""); setError(""); }}>
            Back to sign in
          </Button>
        ) : (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>or continue with</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="button" variant="outline" className="h-10 w-full border-google-border bg-google-background text-google-foreground hover:bg-google-background/90" disabled={busy} onClick={() => void signInWith("google")}>
                <GoogleIcon /> Continue with Google
              </Button>
              <Button type="button" variant="outline" className="h-10 w-full" disabled={busy} onClick={() => void signInWith("lovable")}>
                <LovableMark /> Continue with Lovable
              </Button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}