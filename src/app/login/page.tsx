import Link from "next/link";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string }>;
}) {
  const { registered } = await searchParams;
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand-mark">P</div>
        <p className="eyebrow">PAPECA · USAHA LEBIH TERTATA</p>
        <h1>Selamat datang kembali</h1>
        <p className="muted">Masuk untuk mengelola penjualan dan operasional bisnismu.</p>
        <LoginForm registered={registered === "1"} />
        <p className="auth-switch">Belum punya akun bisnis? <Link href="/register">Daftarkan bisnis</Link></p>
      </section>
    </main>
  );
}
