"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import type { Promotion } from "@/lib/types";

export function HeroCarousel({ promotions }: { promotions: Promotion[] }) {
  const slides = promotions.slice(0, 5);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (next: number) => {
      if (!slides.length) return;
      setIndex(((next % slides.length) + slides.length) % slides.length);
    },
    [slides.length],
  );

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  if (!slides.length) return null;

  return (
    <section
      aria-roledescription="carrousel"
      aria-label="Promotions Speed Repas"
      className="relative overflow-hidden rounded-[1.75rem] bg-ink shadow-soft sm:rounded-[2.25rem]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(event) => {
        touchX.current = event.touches[0]?.clientX ?? null;
        setPaused(true);
      }}
      onTouchEnd={(event) => {
        if (touchX.current === null) return;
        const delta = (event.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
        if (Math.abs(delta) > 42) go(index + (delta < 0 ? 1 : -1));
        touchX.current = null;
        setPaused(false);
      }}
    >
      <div className="relative h-[24rem] min-[390px]:h-[27rem] sm:h-[30rem] lg:h-[31rem]">
        {slides.map((slide, slideIndex) => (
          <div
            key={slide.id}
            aria-hidden={slideIndex !== index}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              slideIndex === index ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            {slide.image_url ? (
              <Image
                src={slide.image_url}
                alt={slide.title}
                fill
                priority={slideIndex === 0}
                sizes="(max-width: 768px) 100vw, 1280px"
                className={`object-cover transition-transform duration-[7000ms] ease-out ${
                  slideIndex === index ? "scale-105" : "scale-100"
                }`}
                style={{ objectPosition: slideIndex === 0 ? "62% center" : "center" }}
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-r from-[#17100b] via-[#1d130c]/85 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#120c08]/85 via-transparent to-transparent" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_50%,transparent_10%,rgba(18,12,8,0.35)_100%)]" />

            <div className="relative flex h-full flex-col justify-end px-5 pb-16 pt-8 sm:justify-center sm:px-9 sm:pb-16 sm:pt-10 lg:px-12">
              <div className="max-w-[31rem]">
                {slide.badge ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-cream backdrop-blur-md sm:text-[11px]">
                    <Sparkles className="size-3.5 text-amber" />
                    {slide.badge}
                  </span>
                ) : null}
                <h1 className="text-balance mt-4 font-display text-[2.15rem] font-extrabold leading-[0.98] tracking-[-0.045em] text-cream sm:text-[3.1rem] lg:text-[3.6rem]">
                  {slide.title}
                </h1>
                {slide.subtitle ? (
                  <p className="text-pretty mt-4 max-w-[25rem] text-[13.5px] leading-relaxed text-cream/75 sm:text-[15px]">
                    {slide.subtitle}
                  </p>
                ) : null}
                <div className="mt-6 flex items-center gap-3">
                  <Link
                    href={slide.cta_href || "/menu"}
                    className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-orange px-5 text-sm font-bold text-white shadow-[0_14px_30px_-12px_rgba(240,90,40,0.95)] transition duration-300 hover:bg-orange-deep hover:shadow-[0_18px_34px_-12px_rgba(240,90,40,0.95)]"
                  >
                    {slide.cta_label || "Commander"}
                    <span className="grid size-6 place-items-center rounded-full bg-white/20 transition-transform duration-300 group-hover:translate-x-0.5">
                      <ArrowRight className="size-3.5" />
                    </span>
                  </Link>
                  <Link
                    href="/menu"
                    className="hidden h-12 items-center rounded-full border border-white/25 px-5 text-sm font-semibold text-cream/90 transition hover:border-white/50 hover:bg-white/10 sm:inline-flex"
                  >
                    Explorer la carte
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ))}

        {slides.length > 1 ? (
          <>
            <div className="absolute bottom-3.5 left-4 z-10 flex items-center sm:bottom-5 sm:left-9 lg:left-12">
              {slides.map((slide, dotIndex) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => go(dotIndex)}
                  aria-label={`Afficher la promotion ${dotIndex + 1}`}
                  aria-current={dotIndex === index}
                  className="grid h-9 place-items-center px-1"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-300 ${
                      dotIndex === index
                        ? "w-7 bg-amber"
                        : "w-1.5 bg-white/45 hover:bg-white/75"
                    }`}
                  />
                </button>
              ))}
            </div>
            <div className="absolute bottom-4 right-4 z-10 hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => go(index - 1)}
                aria-label="Promotion précédente"
                className="grid size-9 place-items-center rounded-full border border-white/20 bg-black/20 text-cream backdrop-blur transition hover:bg-white/15"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => go(index + 1)}
                aria-label="Promotion suivante"
                className="grid size-9 place-items-center rounded-full border border-white/20 bg-black/20 text-cream backdrop-blur transition hover:bg-white/15"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
