"use client"

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { proxyImageUrl } from '@/lib/image-proxy'

interface YouTubeImageProps {
  src: string
  alt: string
  width?: number
  height?: number
  className?: string
  fallback?: string
}

export function YouTubeImage({
  src,
  alt,
  width = 320,
  height = 240,
  className = "",
  fallback = "/placeholder.svg"
}: YouTubeImageProps) {
  // Fallback chain: Cloudflare cache proxy -> original URL -> placeholder.
  // When NEXT_PUBLIC_IMAGE_PROXY_URL is unset, proxyImageUrl returns src,
  // so stage 0 is already the original and behavior is unchanged.
  const [stage, setStage] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    setStage(0)
    setIsLoading(true)
  }, [src])

  const proxied = proxyImageUrl(src || fallback, width * 2)
  const imageSrc = stage === 0 ? proxied : stage === 1 ? (src || fallback) : fallback

  return (
    <div className={`relative ${className}`} style={{ width, height }}>
      {isLoading && (
        <div className="absolute inset-0 bg-muted animate-pulse rounded" />
      )}
      <Image
        src={imageSrc}
        alt={alt}
        width={width}
        height={height}
        className={`${className} ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-200`}
        onLoad={() => setIsLoading(false)}
        onError={() => {
          if (stage === 0 && proxied !== src) {
            setStage(1) // proxy failed: retry original
          } else {
            setStage(2)
            setIsLoading(false)
          }
        }}
        unoptimized
      />
    </div>
  )
}
