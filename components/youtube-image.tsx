"use client"

import { useState } from 'react'
import Image from 'next/image'
import { needsImageProxy, proxyImageUrl } from '@/lib/image-proxy'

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
  className = "",
  fallback = "/placeholder.svg"
}: YouTubeImageProps) {
  const [stage, setStage] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const proxied = needsImageProxy(src)
  const imageSrc = stage >= 2 || !src ? fallback : stage === 1 || !proxied ? src : proxyImageUrl(src)

  return (
    <div className={`relative ${className}`}>
      {isLoading && <div className="absolute inset-0 bg-muted animate-pulse rounded" />}
      <Image
        src={imageSrc}
        alt={alt}
        width={320}
        height={240}
        className={`${className} ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-200`}
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setStage((value) => Math.min(value + 1, 2))
          setIsLoading(false)
        }}
        unoptimized={proxied}
      />
    </div>
  )
}
