"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  hasUsableWinningImageDimensions,
  winningImageCandidates,
} from "@/lib/winning-product-image";
import { THUMBNAIL_SIZES, thumbnailAttempts } from "@/lib/thumbnail-url";

interface ProductImageProps {
  candidates: Array<string | null | undefined>;
  alt: string;
  className?: string;
  placeholder: ReactNode;
  loading?: "eager" | "lazy";
  /** Above-the-fold card: eager + high fetch priority (overrides loading). */
  priority?: boolean;
  /** List cards hide themselves when every candidate fails in the browser. */
  onAllCandidatesFailed?: () => void;
}

/**
 * Plain <img> on purpose (candidate fallback chain + 0x0 detection are
 * easier to control than next/image), but each candidate is first tried
 * through the Next optimizer (/_next/image 320w/480w srcset, AVIF/WebP;
 * next.config allows any https host for the hundreds of Sheet hosts),
 * then as the untouched original, then the next candidate. Candidate
 * state is keyed by the candidate list, so a failed image for one
 * product cannot blank the next product when React reuses a card
 * during filtering/pagination.
 */
export function ProductImage({
  candidates,
  alt,
  className,
  placeholder,
  loading = "lazy",
  priority = false,
  onAllCandidatesFailed,
}: ProductImageProps) {
  const urls = useMemo(() => winningImageCandidates(...candidates), [candidates]);
  return (
    <ProductImageInner
      key={urls.join("\n") || "no-image"}
      urls={urls}
      alt={alt}
      className={className}
      placeholder={placeholder}
      loading={priority ? "eager" : loading}
      priority={priority}
      onAllCandidatesFailed={onAllCandidatesFailed}
    />
  );
}

function ProductImageInner({
  urls,
  alt,
  className,
  placeholder,
  loading,
  priority,
  onAllCandidatesFailed,
}: {
  urls: string[];
  alt: string;
  className?: string;
  placeholder: ReactNode;
  loading: "eager" | "lazy";
  priority: boolean;
  onAllCandidatesFailed?: () => void;
}) {
  // Expand candidates into load attempts: optimized + original per
  // candidate, preserving candidate order. onAllCandidatesFailed only
  // fires after the last attempt (the last original) fails.
  const attempts = useMemo(() => urls.flatMap((url) => thumbnailAttempts(url)), [urls]);
  const [index, setIndex] = useState(0);
  const [loadedIndex, setLoadedIndex] = useState(-1);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const attempt = attempts[index];
  const src = attempt?.src;

  const advanceFrom = (failedIndex: number) => {
    if (failedIndex >= attempts.length - 1) onAllCandidatesFailed?.();
    setIndex((current) => (current === failedIndex ? current + 1 : current));
  };

  useEffect(() => {
    if (attempts.length === 0) onAllCandidatesFailed?.();
    // Only the initial empty-candidate state matters; parent hides the card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempts.length]);

  // Some dead CDNs return HTTP 200 with an empty body. That can produce a
  // 0x0 "loaded" image rather than an error event, and slow hosts may hang
  // indefinitely. Start the timeout only when the card is near the viewport
  // so lazy images below the fold are not discarded before loading begins.
  useEffect(() => {
    if (!src || loadedIndex === index) return;
    const image = imageRef.current;
    if (!image) return;

    let timeout: ReturnType<typeof setTimeout> | undefined;
    let observer: IntersectionObserver | undefined;
    const startTimeout = () => {
      if (timeout) return;
      timeout = setTimeout(() => advanceFrom(index), 9000);
    };

    if (loading === "eager" || typeof IntersectionObserver === "undefined") {
      startTimeout();
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            startTimeout();
            observer?.disconnect();
          }
        },
        { rootMargin: "200px" }
      );
      observer.observe(image);
    }

    return () => {
      if (timeout) clearTimeout(timeout);
      observer?.disconnect();
    };
    // advanceFrom is intentionally index-scoped; including it would reset
    // the timer on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, loadedIndex, loading, src]);

  if (!src) return <>{placeholder}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={src}
      ref={imageRef}
      src={src}
      srcSet={attempt?.srcSet}
      sizes={attempt?.srcSet ? THUMBNAIL_SIZES : undefined}
      alt={alt}
      className={className}
      loading={loading}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={(event) => {
        const image = event.currentTarget;
        if (hasUsableWinningImageDimensions(image.naturalWidth, image.naturalHeight)) {
          setLoadedIndex(index);
        } else {
          advanceFrom(index);
        }
      }}
      onError={() => advanceFrom(index)}
    />
  );
}
