"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { registerTenantAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await registerTenantAction({
        tenantName: form.get("tenantName"),
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password"),
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.push("/login?registered=1");
    });
  }

  return (
    <form className="stack-form" onSubmit={submit}>
      <label className="auth-field">Nama bisnis<Input name="tenantName" placeholder="Contoh: Kedai Nusantara" minLength={2} maxLength={160} required /></label>
      <label className="auth-field">Nama owner<Input name="name" autoComplete="name" minLength={2} maxLength={120} required /></label>
      <label className="auth-field">Email login<Input name="email" type="email" autoComplete="email" required /></label>
      <label className="auth-field">Kata sandi<Input name="password" type="password" autoComplete="new-password" minLength={8} required /><small>Minimal 8 karakter.</small></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button className="button-full" disabled={pending}>{pending ? "Mendaftarkan..." : "Buat akun bisnis"}</Button>
    </form>
  );
}
