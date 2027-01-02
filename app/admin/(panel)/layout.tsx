import { requireAdmin } from '@/lib/auth';
import Shell from './Shell';

export default async function Panel({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return <Shell name={admin.name}>{children}</Shell>;
}
