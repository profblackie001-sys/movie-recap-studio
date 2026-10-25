import { Film } from "lucide-react";

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** Typographic generated poster (no external poster API needed). */
export function Poster({
  title,
  year,
  src,
  className = "",
}: {
  title: string;
  year?: number | undefined;
  src?: string | undefined;
  className?: string;
}) {
  const h = hash(title) % 360;
  if (src) {
    return (
      <img
        src={src}
        alt={`${title} poster`}
        loading="lazy"
        className={`aspect-[2/3] rounded-lg border border-border object-cover ${className}`}
      />
    );
  }
  return (
    <div
      className={`relative flex aspect-[2/3] flex-col justify-between overflow-hidden rounded-lg border border-border p-3 ${className}`}
      style={{
        background: `radial-gradient(120% 80% at 20% 0%, oklch(0.45 0.12 ${h}) 0%, transparent 60%), linear-gradient(180deg, oklch(0.28 0.06 ${h}) 0%, oklch(0.12 0.02 ${h}) 100%)`,
      }}
    >
      <Film className="h-4 w-4 opacity-60" />
      <div>
        <div className="font-display text-lg font-bold leading-tight tracking-tight line-clamp-4 break-words hyphens-auto">{title}</div>
        {year ? <div className="mt-1 font-mono text-xs opacity-70">{year}</div> : null}
      </div>
    </div>
  );
}
