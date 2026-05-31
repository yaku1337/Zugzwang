import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Anmelden – Schach gegen die KI" },
      {
        name: "description",
        content: "Melde dich an, um gegen eine sprechende KI Schach zu spielen.",
      },
    ],
  }),
  component: LoginPage,
});

type Mode = "signin" | "signup";

function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/", replace: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate({ to: "/", replace: true });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (error) toast.error(error.message);
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      setLoading(false);
      if (error) return toast.error(error.message);
      toast.success("Konto erstellt — bitte E-Mail bestätigen, dann anmelden.");
    }
  }

  async function handleGoogle() {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setLoading(false);
      toast.error(result.error.message ?? "Google-Login fehlgeschlagen");
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-6">
      {/* atmospheric backdrop */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage: "radial-gradient(#e5c76b 0.5px, transparent 0.5px)",
          backgroundSize: "32px 32px",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 h-[60vh]"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 0%, rgba(197,160,89,0.10) 0%, transparent 70%)",
        }}
      />

      <div
        className="relative w-full max-w-[380px] rounded-3xl border border-white/5 bg-card p-8"
        style={{ boxShadow: "0 32px 64px -12px rgba(0,0,0,0.8)" }}
      >
        {/* Header */}
        <div className="mb-8 text-center">
          <div
            className="mx-auto mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl"
            style={{
              background: "linear-gradient(to top right, #c5a059, #f3d9a2)",
              boxShadow: "0 8px 24px -8px rgba(197,160,89,0.45)",
            }}
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current text-black">
              <path d="M19 22H5V20H19V22M13 2V3.18C16.4 3.66 19 6.63 19 10.22V13H21V15H19V17H17V15H15V13H17V10.22C17 7.91 15.21 6 13 6H11C8.79 6 7 7.91 7 10.22V13H9V15H7V17H5V15H3V13H5V10.22C5 6.63 7.6 3.66 11 3.18V2H13Z" />
            </svg>
          </div>
          <h1 className="font-display mb-2 text-2xl font-semibold tracking-tight text-foreground">
            Schach gegen die KI
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Trete gegen den Großmeister-Code an. Melde dich an für personalisiertes Training.
          </p>
        </div>

        {/* Google */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm font-medium text-zinc-200 transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-60"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          Mit Google fortfahren
        </button>

        {/* Divider */}
        <div className="relative my-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-zinc-800" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-card px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-600">
              Oder
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 flex rounded-xl bg-zinc-900/50 p-1">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition-all ${
                mode === m
                  ? "bg-zinc-800 text-white shadow-sm"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {m === "signin" ? "Anmelden" : "Registrieren"}
            </button>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 ml-1 block text-[10px] font-semibold uppercase tracking-widest text-zinc-500"
            >
              E-Mail
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@beispiel.de"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-white placeholder:text-zinc-700 transition-all focus:border-[#c5a059]/50 focus:outline-none focus:ring-1 focus:ring-[#c5a059]/50"
            />
          </div>
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 ml-1 block text-[10px] font-semibold uppercase tracking-widest text-zinc-500"
            >
              Passwort
            </label>
            <input
              id="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              minLength={mode === "signup" ? 6 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-white placeholder:text-zinc-700 transition-all focus:border-[#c5a059]/50 focus:outline-none focus:ring-1 focus:ring-[#c5a059]/50"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-xl py-4 text-sm font-bold text-black transition-all active:translate-y-0.5 disabled:opacity-60"
            style={{
              background: "linear-gradient(to bottom, #e5c76b, #c5a059)",
              boxShadow: "0 4px 12px rgba(197,160,89,0.3)",
            }}
          >
            {loading ? "Bitte warten…" : mode === "signin" ? "Einloggen" : "Konto erstellen"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link
            to="/"
            className="text-xs font-medium text-zinc-500 transition-colors hover:text-[#c5a059]"
          >
            Zurück zur Startseite
          </Link>
        </div>
      </div>
    </div>
  );
}
