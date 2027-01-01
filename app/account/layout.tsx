// Per visitor, so never cached. Set on the layout, as the admin pages do.
export const dynamic = 'force-dynamic';
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
