/** Photo beside the form, so account pages are not a lone column on an empty screen. */
export default function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="section tight">
      <div className="auth">
        <img src="/photos/mandalakit.webp" alt="" />
        <div className="account"><h1>{title}</h1>{children}</div>
      </div>
    </div>
  );
}
