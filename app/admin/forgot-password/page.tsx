import Link from 'next/link';
import { forgotPassword } from '../../account-actions';
import AccountForm from '../../components/AccountForm';

export default function Forgot() {
  return (
    <main id="main" className="login">
      <img src="/brand/logo.png" alt="Craftifue" width={200} />
      <h1>Reset admin password</h1>
      <AccountForm action={forgotPassword.bind(null, 'admin')} fields={['email']} submit="Send reset link" />
      <Link href="/admin/login">Back to sign in</Link>
    </main>
  );
}
