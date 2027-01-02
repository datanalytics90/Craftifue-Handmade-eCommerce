import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { benefits, custom, feature, hero, intro } from '@/lib/content';
import { photos } from '@/lib/photos';
import { liveBanners } from '@/lib/banners';
import Arrow from './components/Arrow';
import Header from './components/Header';
import Marquee from './components/Marquee';
import Icon from './components/Icon';
import Products from './components/Products';
import { Picks } from './components/Extras';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  const banners = await liveBanners();
  const top = banners.find((b) => b.placement === 'HERO');
  const strip = banners.filter((b) => b.placement !== 'HERO');
  return (
    <main id="main">
      <section className="hero">
        <img className="cover" src={top?.image ?? photos.hero} alt="" fetchPriority="high" />
        <Header tone="light" />
        <div className="hero-title">
          <h1>{(top?.title ?? hero.headline).split(' ').map((word, i) => <Fragment key={i}><span className="word" style={{ animationDelay: `${0.15 + i * 0.12}s` }}>{word}</span>{' '}</Fragment>)}</h1>
          <div className="hero-actions">
            <Link className="pill pill-cream" href={top?.href ?? hero.cta.href}>{top?.ctaLabel || hero.cta.label}<Arrow /></Link>
            <Link className="play" href={hero.story.href} aria-label={hero.story.label}>
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor" /></svg>
            </Link>
          </div>
        </div>
        <div className="hero-card">
          <img src={photos.heroCard} alt="" />
          <div><span className="tag">{hero.card.tag}</span><p>{hero.card.title}</p></div>
        </div>
        <div className="hero-aside"><p>{hero.aside.title}</p><span>{hero.aside.text}</span></div>
      </section>

      <Marquee />

      <ul className="benefits">
        {benefits.map((b) => <li key={b.text}><Icon name={b.icon} /><span>{b.text}</span></li>)}
      </ul>

      <section className="section intro">
        <div className="intro-side">
          <span className="tag">{intro.tag}</span>
          <p>{intro.text}</p>
          {intro.proof && <p className="proof"><b>{intro.proof.value}</b>{intro.proof.label}</p>}
        </div>
        <h2>{intro.headline}</h2>
        <div className="intro-tiles">
          <img src={photos.tileA} alt="" loading="lazy" />
          <img src={photos.tileB} alt="" loading="lazy" />
        </div>
        <figure className="intro-feature">
          <img src={photos.introFeature} alt="" loading="lazy" />
          <figcaption>{intro.card}</figcaption>
        </figure>
      </section>

      <Products />

      {strip.length > 0 && (
        <section className="section banners">
          {strip.map((b) => <Link key={b.id} href={b.href}><img src={b.image} alt="" loading="lazy" /><b>{b.title}</b>{b.subtitle && <span>{b.subtitle}</span>}</Link>)}
        </section>
      )}

      <Picks />

      <section className="feature">
        <img className="cover" src={photos.feature} alt="" loading="lazy" />
        <div className="feature-copy">
          {feature.proof.map((p) => <p key={p.label} className="proof"><b>{p.value}</b>{p.label}</p>)}
          <h2>{feature.headline}</h2>
        </div>
        <div className="feature-side">
          {feature.side.map((s, i) => (
            <Link key={s.title} href={s.href}>
              <img src={i === 0 ? photos.sideA : photos.sideB} alt="" loading="lazy" />
              <span>{s.title}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section custom">
        <div className="custom-media">
          <p>{custom.aside}</p>
          <img className="custom-top" src={photos.customA} alt="" loading="lazy" />
          <div className="custom-bottom">
            <img src={photos.customB} alt="" loading="lazy" />
            <div><b>{custom.card.title}</b><span>{custom.card.text}</span></div>
          </div>
        </div>
        <div className="custom-copy">
          <span className="tag">{custom.tag}</span>
          <h2>{custom.headline}</h2>
          <p>{custom.text}</p>
          <Link className="pill pill-ink" href={custom.cta.href}>{custom.cta.label}<Arrow /></Link>
        </div>
      </section>
    </main>
  );
}
