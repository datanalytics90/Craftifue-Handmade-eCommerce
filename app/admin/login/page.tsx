import LoginForm from './LoginForm';

export default function Login() {
  return (
    <main id="main" className="login">
      <img src="/brand/logo.png" alt="Craftifue" width={200} />
      <h1>Admin sign in</h1>
      <LoginForm />
    </main>
  );
}
