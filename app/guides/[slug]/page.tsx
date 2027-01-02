import Link from 'next/link';
import { notFound } from 'next/navigation';
import { guides, youtubeId } from '@/lib/extras';
import { clip, page } from '@/lib/seo';
import Shell from '../../components/Shell';

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 60;
export const generateStaticParams = async () => (await guides()).map((g) => ({ slug: g.slug }));
const find = async (slug: string) => (await guides()).find((g) => g.slug === slug);

export async function generateMetadata({ params }: Props) {
  const g = await find((await params).slug);
  return g ? page(g.title, clip(`How to make it with the ${g.product}: ${g.steps.replace(/\s+/g, ' ')}`), `/guides/${g.slug}`) : {};
}

export default async function GuidePage({ params }: Props) {
  const g = await find((await params).slug);
  if (!g) notFound();
  const video = youtubeId(g.videoUrl);
  const steps = g.steps.split('\n').map((x) => x.trim()).filter(Boolean);
  return (
    <Shell crumbs={[[g.product, `/product/${g.slug}`], [g.title]]}>
      <div className="page-head"><h1>{g.title}</h1></div>
      <div className="section tight prose">
        {video && <iframe className="video" src={`https://www.youtube-nocookie.com/embed/${video}`} title={g.title} allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />}
        {steps.length > 0 && <ol className="steps-list">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
        <Link className="pill pill-ink" href={`/product/${g.slug}`}>See the {g.product}</Link>
      </div>
    </Shell>
  );
}
