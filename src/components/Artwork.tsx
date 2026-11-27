import { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface ArtworkProps {
  src?: string | null;
  alt: string;
  className?: string;
  rounded?: string;
}

export function Artwork({ src, alt, className = 'w-full h-full', rounded = 'rounded-lg' }: ArtworkProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} ${rounded} bg-gradient-to-br from-[#1f1f1f] via-[#151515] to-[#0c0c0c] border border-[#292929] flex items-center justify-center text-[#A1A1AA] shrink-0 overflow-hidden`}
        aria-label={alt}
      >
        <Disc3 className="w-1/3 h-1/3 opacity-60" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} ${rounded} object-cover shrink-0 bg-[#191919]`}
    />
  );
}
