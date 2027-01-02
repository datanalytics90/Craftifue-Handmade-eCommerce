import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentAdmin } from '@/lib/auth';
import LoginForm from './LoginForm';

export default async function Login() {
  if (await currentAdmin()) redirect('/admin');
  return (
    <main id="main" className="login">
      <img src="/brand/logo.png" alt="Craftifue" width={200} />
      <h1>Admin sign in</h1>
      <LoginForm />
      <Link href="/admin/forgot-password">Forgot password?</Link>
    </main>
  );
}
