"use client";

import { useMemo, useState, type ReactNode } from "react";
import { winningImageCandidates } from "@/lib/winning-product-image";

interface ProductImageProps {
  candidates: Array<string | null | undefined>;
  alt: string;
  className?: string;
  placeholder: ReactNode;
  loading?: "eager" | "lazy";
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
    />
  );
}

function ProductImageInner({
  urls,
  alt,
  className,
  placeholder,
  loading,
}: {
  urls: string[];
  alt: string;
  className?: string;
  placeholder: ReactNode;
  loading: "eager" | "lazy";
}) {
  const [index, setIndex] = useState(0);
  const src = urls[index];
  if (!src) return <>{placeholder}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setIndex((current) => current + 1)}
    />
  );
}
