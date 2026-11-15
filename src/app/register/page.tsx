import Link from "next/link";
import { RegisterForm } from "@/components/register-form";

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <section className="auth-card auth-card-wide">
        <div className="brand-mark">P</div>
        <p className="eyebrow">MULAI DENGAN PAPECA</p>
        <h1>Daftarkan bisnis</h1>
        <p className="muted">Buat ruang kerja bisnis dan akun owner dalam satu langkah.</p>
        <RegisterForm />
        <p className="auth-switch">Sudah punya akun? <Link href="/login">Masuk</Link></p>
      </section>
    </main>
  );
}
