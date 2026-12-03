import Link from "next/link";
import Image from "next/image";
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
        <Image className="brand-mark" src="/papeca-hood.svg" alt="Papeca POS" width={44} height={44} priority />
        <p className="eyebrow">PAPECA POS · USAHA LEBIH TERTATA</p>
        <h1>Selamat datang kembali</h1>
        <p className="muted">Masuk untuk mengelola penjualan dan operasional bisnismu.</p>
        <LoginForm registered={registered === "1"} />
        <p className="auth-switch">Belum punya akun bisnis? <Link href="/register">Daftarkan bisnis</Link></p>
      </section>
    </main>
  );
}
