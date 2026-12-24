"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  hasUsableWinningImageDimensions,
  winningImageCandidates,
} from "@/lib/winning-product-image";

interface ProductImageProps {
  candidates: Array<string | null | undefined>;
  alt: string;
  className?: string;
  placeholder: ReactNode;
  loading?: "eager" | "lazy";
  /** List cards hide themselves when every candidate fails in the browser. */
  onAllCandidatesFailed?: () => void;
}

/**
 * Plain <img> on purpose: Sheet thumbnails span hundreds of hosts, so
 * next/image remotePatterns would need an ever-growing allowlist. The app
 * already runs images.unoptimized. Candidate state is keyed by the candidate
 * list, so a failed image for one product cannot blank the next product when
 * React reuses a card during filtering/pagination.
 */
export function ProductImage({
  candidates,
  alt,
  className,
  placeholder,
  loading = "lazy",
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
      loading={loading}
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
  onAllCandidatesFailed,
}: {
  urls: string[];
  alt: string;
  className?: string;
  placeholder: ReactNode;
  loading: "eager" | "lazy";
  onAllCandidatesFailed?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [loadedIndex, setLoadedIndex] = useState(-1);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const src = urls[index];

  const advanceFrom = (failedIndex: number) => {
    if (failedIndex >= urls.length - 1) onAllCandidatesFailed?.();
    setIndex((current) => (current === failedIndex ? current + 1 : current));
  };

  useEffect(() => {
    if (urls.length === 0) onAllCandidatesFailed?.();
    // Only the initial empty-candidate state matters; parent hides the card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urls.length]);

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
      alt={alt}
      className={className}
      loading={loading}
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
