"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ExternalLink, Instagram, Newspaper, Settings } from "lucide-react";
import { GeneratorForm } from "@/components/generator-form";

const tickerItems = ["SKS NEWS 24x7", "सच के साथ", "TODABHIM", "RAJASTHAN", "BREAKING NEWS", "LIVE DESK"];
const facebookProfileUrl = "https://www.facebook.com/sumit.sharma.376695";
const instagramProfileUrl = "https://www.instagram.com/sumit.sharma.376695/?hl=en";

const liveStories = [
  "टोडाभीम में ग्रामीण मुद्दों पर प्रशासन की नजर",
  "राजस्थान से बड़ी खबर, ताजा अपडेट जारी",
  "SKS News 24x7 की विशेष ग्राउंड रिपोर्ट",
  "स्थानीय खबरों पर लगातार निगरानी"
];

function TickerTrack() {
  return (
    <div className="motion-ticker-track">
      {[...tickerItems, ...tickerItems, ...tickerItems].map((item, index) => (
        <span key={`${item}-${index}`} className="motion-ticker-item">
          {item}
        </span>
      ))}
    </div>
  );
}

export function NewsroomHome() {
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [storyIndex, setStoryIndex] = useState(0);
  const [facebookLatest, setFacebookLatest] = useState({
    headline: "Sumit Sharma की ताजा फेसबुक अपडेट",
    url: facebookProfileUrl,
    ok: false
  });
  const heroRef = useRef<HTMLElement | null>(null);

  const activeStories = useMemo(() => {
    const rotated = liveStories.map((_, index) => liveStories[(storyIndex + index) % liveStories.length]);
    return [facebookLatest.headline, ...rotated.slice(0, 3)];
  }, [facebookLatest.headline, storyIndex]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;

    const timer = window.setInterval(() => {
      setStoryIndex((current) => (current + 1) % liveStories.length);
    }, 4200);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadFacebookLatest() {
      try {
        const response = await fetch("/api/social/facebook-latest", { cache: "no-store" });
        const payload = await response.json();
        if (!active) return;
        setFacebookLatest({
          headline: typeof payload.headline === "string" && payload.headline.trim() ? payload.headline : "Sumit Sharma की ताजा फेसबुक अपडेट",
          url: typeof payload.url === "string" && payload.url.trim() ? payload.url : facebookProfileUrl,
          ok: Boolean(payload.ok)
        });
      } catch {
        if (!active) return;
        setFacebookLatest({
          headline: "Sumit Sharma की ताजा फेसबुक अपडेट",
          url: facebookProfileUrl,
          ok: false
        });
      }
    }

    loadFacebookLatest();
    return () => {
      active = false;
    };
  }, []);

  function onHeroPointerMove(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch") return;
    const bounds = heroRef.current?.getBoundingClientRect();
    if (!bounds) return;
    setPointer({
      x: (event.clientX - bounds.left) / bounds.width - 0.5,
      y: (event.clientY - bounds.top) / bounds.height - 0.5
    });
  }

  return (
    <main className="newsroom-shell min-h-screen overflow-x-hidden bg-[#050505] text-white" data-build-fix="local-fallback-ready">
      <div className="newsroom-ambient" aria-hidden="true" />

      <header className="broadcast-header">
        <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="motion-brand group">
            <span className="motion-brand-mark">
              <Newspaper className="size-4" />
            </span>
            <span>
              <span className="block text-sm font-black leading-none tracking-[0.16em] text-white">SKS NEWS 24x7</span>
              <span className="block pt-1 text-xs font-bold text-news-gold">सच के साथ</span>
            </span>
          </Link>

          <div className="motion-ticker" aria-label="Live news ticker">
            <TickerTrack />
          </div>

          <Link href="/admin" className="motion-admin-link">
            <Settings className="size-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
        </div>
      </header>

      <section ref={heroRef} onPointerMove={onHeroPointerMove} className="relative mx-auto grid min-h-[calc(100vh-72px)] max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
        <div
          className="hero-depth-glow"
          style={{
            transform: `translate3d(${pointer.x * 4}px, ${pointer.y * 4}px, 0)`
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-3xl">
          <div className="hero-live-chip motion-sequence motion-delay-1">
            <span className="live-dot" />
            LIVE NEWSROOM
          </div>

          <p className="motion-wordmark motion-sequence motion-delay-2">SKS News 24x7</p>
          <p className="motion-tagline motion-sequence motion-delay-3">सच के साथ</p>

          <h1 className="hero-title motion-sequence motion-delay-4">
            <span>SUMIT</span>
            <span>SHARMA</span>
          </h1>

          <p className="hero-role motion-sequence motion-delay-5">Senior Journalist</p>
          <p className="hero-copy motion-sequence motion-delay-6">
            A premium digital newsroom experience for fast Hindi breaking-news posters and videos, built around SKS News 24x7 branding.
          </p>

          <div className="motion-sequence motion-delay-7 mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#generator" className="major-cta">
              <span>Breaking News Generator</span>
              <ArrowRight className="size-5" />
            </a>
            <a href="#live-feed" className="secondary-cta">
              <span>View Live Feed</span>
              <ArrowRight className="size-4" />
            </a>
          </div>
        </div>

        <div
          className="portrait-stage motion-sequence motion-delay-6"
          style={{
            transform: `translate3d(${pointer.x * 8}px, ${pointer.y * 8}px, 0)`
          }}
        >
          <div className="portrait-frame">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sumit-sharma-portrait.webp" alt="Sumit Sharma, senior journalist" className="portrait-image" />
            <div className="portrait-lower-third">
              <span>SKS NEWS 24x7</span>
              <strong>ON GROUND</strong>
            </div>
          </div>
        </div>
      </section>

      <section id="live-feed" className="relative border-y border-white/10 bg-black/45 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div data-reveal className="editorial-heading">
            <span>Live Desk</span>
            <h2>Broadcast-ready newsroom updates</h2>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {activeStories.map((story, index) => (
              <a
                key={`${story}-${storyIndex}-${index}`}
                href={index === 0 ? facebookLatest.url : facebookProfileUrl}
                target="_blank"
                rel="noreferrer"
                className={`live-story-card ${index === 0 ? "is-new" : ""}`}
                data-reveal
              >
                <span className="live-story-kicker">
                  <span className="live-dot" />
                  {index === 0 && facebookLatest.ok ? "FB LATEST" : "LIVE"}
                </span>
                <h3>{story}</h3>
                <p>
                  {index === 0
                    ? "Facebook profile की सबसे नई उपलब्ध public update से headline sync करने की कोशिश की गई है."
                    : "SKS News 24x7 newsroom monitoring, verified updates, and fast visual publishing."}
                </p>
                <ArrowRight className="live-story-arrow size-4" />
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="relative mx-auto grid max-w-7xl gap-5 px-4 py-12 sm:px-6 lg:grid-cols-2">
        <a data-reveal href={instagramProfileUrl} target="_blank" rel="noreferrer" className="social-motion-card instagram-card">
          <Instagram className="size-6" />
          <span>
            <strong>Instagram</strong>
            <small>Visual newsroom stories and reels</small>
          </span>
          <ExternalLink className="social-arrow size-5" />
        </a>
        <a data-reveal href={facebookProfileUrl} target="_blank" rel="noreferrer" className="social-motion-card facebook-card">
          <span className="facebook-glyph">f</span>
          <span>
            <strong>Facebook</strong>
            <small>Local updates, alerts, and community reach</small>
          </span>
          <ExternalLink className="social-arrow size-5" />
        </a>
      </section>

      <section id="generator" className="generator-stage px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div data-reveal className="editorial-heading mb-8">
            <span>Production Tool</span>
            <h2>Breaking News Generator</h2>
          </div>
          <div data-reveal className="generator-motion-panel">
            <GeneratorForm />
          </div>
        </div>
      </section>
    </main>
  );
}
