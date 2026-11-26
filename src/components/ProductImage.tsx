import { useState } from 'react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
}

export function ProductImage({ src, alt, className = '', fallbackClassName = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-stone-100 via-[#f6f3ee] to-stone-200/70 text-stone-400 select-none ${fallbackClassName || className}`}
        aria-label={alt}
      >
        <svg
          className="h-8 w-8 text-stone-300"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3a2 2 0 0 0-2 2c0 .7.4 1.3 1 1.7V8l-6.5 4.2a1 1 0 0 0-.4 1.2l1 2.2a1 1 0 0 0 1.2.5L9 15.2V21h6v-5.8l2.7.9a1 1 0 0 0 1.2-.5l1-2.2a1 1 0 0 0-.4-1.2L13 8V6.7c.6-.4 1-1 1-1.7a2 2 0 0 0-2-2Z" />
        </svg>
        <span className="mt-1.5 max-w-[85%] truncate px-2 font-serif-luxury text-xs tracking-wide text-stone-500">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
