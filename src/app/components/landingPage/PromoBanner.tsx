
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8089/api/v1";

// Advertisement interface
type PromoSlide = {
  id: number | string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  badgeText?: string;
  altText?: string;
  sponsored?: boolean;
  targetUrl: string;
  buttonText: string;
  openInNewTab: boolean;
  displayOrder?: number;
};

// Backend advertisement response
type AdvertisementResponse = {
  status: string;
  message: string;
  count: number;
  data: PromoSlide[];
};

export default function PromoBanner() {
  const [slides, setSlides] = useState<PromoSlide[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // Fetch advertisements from Product Service
  useEffect(() => {
    let cancelled = false;

    const fetchAds = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/ads`, {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
          cache: "no-store",
        });

        console.log("Advertisement API status:", response.status);

        if (!response.ok) {
          throw new Error(
            `Advertisement API failed with status ${response.status}`
          );
        }

        const result: AdvertisementResponse = await response.json();

        console.log("Advertisement API response:", result);

        // Read advertisements from result.data
        const advertisements = Array.isArray(result.data)
          ? result.data
          : [];

        const validAds = advertisements
          .filter(
            (ad) =>
              ad.id !== null &&
              ad.id !== undefined &&
              Boolean(ad.imageUrl) &&
              Boolean(ad.targetUrl)
          )
          .sort(
            (a, b) =>
              (a.displayOrder ?? 0) - (b.displayOrder ?? 0)
          )
          .map((ad) => ({
            id: ad.id,
            imageUrl: ad.imageUrl,
            title: ad.title,
            subtitle: ad.subtitle,
            badgeText: ad.badgeText,
            altText: ad.altText,
            sponsored: Boolean(ad.sponsored),
            targetUrl: ad.targetUrl,
            buttonText: ad.buttonText || "Explore now",
            openInNewTab: ad.openInNewTab ?? false,
            displayOrder: ad.displayOrder ?? 0,
          }));

        if (!cancelled) {
          setSlides(validAds);
          // keep the visitor's place across the 30 s refresh unless that slide is gone
          setIndex((previous) => (previous < validAds.length ? previous : 0));

          console.log(
            `Successfully loaded ${validAds.length} advertisements`
          );
        }
      } catch (error) {
        console.error("Advertisement API error:", error);

        if (!cancelled) {
          setSlides([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    // Initial API request
    fetchAds();

    // Refresh advertisements every 30 seconds
    const refreshTimer = setInterval(fetchAds, 30000);

    return () => {
      cancelled = true;
      clearInterval(refreshTimer);
    };
  }, []);

  // Automatic advertisement slider
  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = setInterval(() => {
      setIndex((previous) => (previous + 1) % slides.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [slides.length]);

  // Record an impression the first time each ad is actually shown in this page view (tab visible only).
  const seenAds = useRef<Set<string>>(new Set());
  useEffect(() => {
    const shown = slides[index];
    if (!shown || document.visibilityState !== "visible") return;
    const key = String(shown.id);
    if (seenAds.current.has(key)) return;
    seenAds.current.add(key);
    fetch(`${API_BASE_URL}/ads/impressions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [shown.id] }),
      keepalive: true,
    }).catch(() => seenAds.current.delete(key));
  }, [slides, index]);

  // Record advertisement click
  const handleAdClick = (adId: number | string) => {
    fetch(`${API_BASE_URL}/ads/${adId}/click`, {
      method: "POST",
      keepalive: true,
    }).catch((error) => {
      console.error("Advertisement click tracking error:", error);
    });
  };

  // Loading state
  if (loading) {
    return (
      <section
        aria-label="Loading promotions"
        className="h-44 animate-pulse rounded-2xl bg-gray-200 sm:h-56 lg:h-64"
      />
    );
  }

  // Do not display a banner when no active advertisements exist
  if (slides.length === 0) {
    return null;
  }

  const slide = slides[index];

  if (!slide) return null;

  const isExternal = /^https?:\/\//i.test(slide.targetUrl);

  return (
    <section
      aria-label="Promotions"
      className="relative h-44 overflow-hidden rounded-2xl bg-primary-900 sm:h-56 lg:h-64"
    >
      {/* Advertisement image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={slide.imageUrl}
        alt={slide.altText || slide.title || "TiaMeds promotion"}
        className="absolute inset-0 h-full w-full object-cover opacity-60"
        onError={(event) => {
          console.error(
            "Advertisement image failed to load:",
            slide.imageUrl
          );
          event.currentTarget.style.display = "none";
        }}
      />

      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-r from-primary-1000/90 via-primary-900/60 to-transparent" />

      {/* Advertisement content */}
      <div className="relative flex h-full max-w-xl flex-col justify-center gap-2 px-6 sm:px-10">

        {slide.sponsored && (
          <span className="w-fit rounded bg-black/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
            Sponsored
          </span>
        )}

        {/* Badge */}
        {slide.badgeText && (
          <span className="w-fit rounded-full bg-orange-500 px-3 py-1 text-xs font-semibold text-white">
            {slide.badgeText}
          </span>
        )}

        {/* Advertisement title */}
        {slide.title && (
          <h1 className="text-2xl font-bold text-white sm:text-4xl">
            {slide.title}
          </h1>
        )}

        {/* Advertisement subtitle */}
        {slide.subtitle && (
          <p className="text-sm text-white/85 sm:text-base">
            {slide.subtitle}
          </p>
        )}

        {/* Advertisement action button */}
        {isExternal ? (
          <a
            href={slide.targetUrl}
            target={slide.openInNewTab ? "_blank" : "_self"}
            rel={
              slide.openInNewTab
                ? "noopener noreferrer"
                : undefined
            }
            onClick={() => handleAdClick(slide.id)}
            className="mt-2 w-fit rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-primary-900 hover:bg-primary-50"
          >
            {slide.buttonText}
          </a>
        ) : (
          <Link
            href={slide.targetUrl}
            target={slide.openInNewTab ? "_blank" : undefined}
            onClick={() => handleAdClick(slide.id)}
            className="mt-2 w-fit rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-primary-900 hover:bg-primary-50"
          >
            {slide.buttonText}
          </Link>
        )}
      </div>

      {/* Advertisement slider indicators */}
      {slides.length > 1 && (
        <div className="absolute bottom-3 right-4 flex gap-1.5">
          {slides.map((ad, i) => (
            <button
              key={ad.id}
              type="button"
              aria-label={`Show advertisement ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => setIndex(i)}
              className={`h-2 rounded-full transition-all ${
                i === index
                  ? "w-6 bg-white"
                  : "w-2 bg-white/50"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
