"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm({ registered }: { registered: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      redirect: false,
    });
    setBusy(false);
    if (result?.error) {
      setError("Email atau kata sandi tidak sesuai, atau akun sedang nonaktif.");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <form className="stack-form" onSubmit={submit}>
      {registered && <p className="form-success" role="status">Bisnis berhasil didaftarkan. Silakan masuk dengan akun owner Anda.</p>}
      <label className="auth-field">Email<Input name="email" type="email" autoComplete="email" required /></label>
      <label className="auth-field">Kata sandi<Input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button className="button-full" disabled={busy}>{busy ? "Memeriksa..." : "Masuk ke Papeca POS"}</Button>
    </form>
  );
}
