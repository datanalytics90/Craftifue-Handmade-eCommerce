import Link from 'next/link';
import { aiChoice, aiReady } from '@/lib/assistant';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { markAnswer } from '../../actions';

export default async function AssistantAdmin({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireAdmin();
  const open = (await searchParams).show === 'unanswered';
  const s = await getSettings();
  const rows = await query<{ id: string; question: string; answer: string; mode: string; answered: boolean; correct: boolean | null; createdAt: Date }>(
    `select * from "AiQuestion" ${open ? 'where not answered' : ''} order by "createdAt" desc limit 200`);
  return (
    <>
      <h1>Shopping assistant</h1>
      <p>Assistant: <b>{s.aiAssistantEnabled === 'true' ? 'on' : 'off'}</b>. Answers come from <b>{aiReady() ? `${aiChoice(s.aiModel).model} (up to ${s.aiDailyLimit} a day, then the free finder)` : 'the free finder (add GEMINI_API_KEY, OPENAI_API_KEY or ANTHROPIC_API_KEY in Vercel for AI answers)'}</b>. Change this in <Link href="/admin/settings">Settings</Link>.</p>
      <p>Answers use your products (material, size, care), FAQ and the shipping and returns page. Fill those in to get better answers.</p>
      <p className="bar"><Link href="/admin/assistant">All</Link><Link href="/admin/assistant?show=unanswered">Unanswered</Link></p>
      <div className="scroll"><table>
        <thead><tr><th>Question</th><th>Answer</th><th>Asked</th><th>Correct?</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>
            <td className="pre">{r.question}</td>
            <td className="pre">{r.answer}<br /><small>{r.mode === 'ai' ? 'AI' : 'Free finder'}{!r.answered && ', needs your help'}</small></td>
            <td>{r.createdAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
            <td><form action={markAnswer} className="bar"><input type="hidden" name="id" value={r.id} />
              <button name="correct" value="true" className={`pill small${r.correct === true ? ' pill-ink' : ''}`}>Yes</button>
              <button name="correct" value="false" className={`pill small${r.correct === false ? ' pill-ink' : ''}`}>No</button></form></td>
          </tr>
        ))}</tbody>
      </table></div>
      {!rows.length && <p>No questions yet.</p>}
    </>
  );
}
