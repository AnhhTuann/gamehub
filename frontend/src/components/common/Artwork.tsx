import { useId, useState } from 'react';
import { Gamepad2 } from 'lucide-react';

// Original GameHub scenery. Kept distinct from any game's official artwork.
export function Horizon({ seed = 0 }: { seed?: number }) {
  const id = useId();
  const hue = ['--purple', '--pink', '--cyan'][seed % 3];
  return (
    <svg
      aria-hidden="true"
      className="w-full h-full"
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="var(--deep)" />
          <stop offset=".53" stopColor={`var(${hue})`} />
          <stop offset=".8" stopColor="var(--pink)" />
        </linearGradient>
        <path
          id={id + 'pine'}
          d="M0 0l-8 22h4l-11 18h7l-14 21h19v12h6V61h19L8 40h7L4 22h4Z"
        />
      </defs>
      <path fill={`url(#${id})`} d="M0 0h640v360H0z" />
      <g fill="var(--foreground)">
        {Array.from({ length: 45 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 157 + seed) % 640}
            cy={8 + ((i * i * 7) % 118)}
            r={i % 4 === 0 ? 1.6 : 0.75}
          />
        ))}
        <path d="M108 68l2 8 8 2-8 2-2 8-2-8-8-2 8-2zM534 42l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" />
        <circle cx={245 + (seed % 145)} cy="147" r="82" />
      </g>
      <path
        fill="var(--purple)"
        opacity=".68"
        d="M0 152h176l-18 5H0zm151 14h154l-36 4H131zm148-37h185l-15 4H279zm111 12h230v6H390z"
      />
      <path
        fill="var(--comment)"
        d="M0 201l74-57 49 32 42-14 77 55 62-34 39 14 133-79 81 59 83-43v150H0z"
      />
      <path
        fill="var(--surface)"
        d="M0 171l92 21 61 41 83 13 26-21 38 5 71-29 55-5 114-38 100 42v100H0z"
      />
      <g fill="var(--dracula-bg)">
        <path d="M392 219v-47h11v-38h-4l13-39 13 39h-4v22h16v-43h-6l19-55 19 55h-6v63h13v-32h-4l13-34 13 34h-5v63z" />
        <path d="M450 67V34l26 6-26 9" fill="var(--pink)" />
        <path
          d="M447 121h6v13h-6zm-37 19h4v8h-4zm73 12h4v8h-4zm-38 10h9v16h-9z"
          fill="var(--cyan)"
        />
        <path d="M0 200l153 55 70 5 121-28 45-45 55-3 104 22 92-25v179H0z" />
      </g>
      <path
        fill="var(--comment)"
        d="M311 261h75l-48 11 80 9-112 20 76 19H99l180-29 100-10-59-10 43-7z"
      />
      <g fill="var(--deep)">
        <path d="M0 233l162 56 199 44 169-66 110-66v159H0z" />
        {Array.from({ length: 22 }, (_, i) => {
          const x = i * 31;
          const y = 126 + Math.sin((i / 21) * Math.PI) * 150 + ((i * 73) % 66);
          return (
            <use
              key={i}
              href={'#' + id + 'pine'}
              transform={`translate(${x} ${y}) scale(${(365 - y) / 66})`}
            />
          );
        })}
      </g>
    </svg>
  );
}

// Low-detail geometric placeholders keep missing covers distinct from the hero.
function Placeholder({ seed }: { seed: number }) {
  const id = useId();
  const hue = ['--purple', '--cyan', '--pink', '--orange'][seed % 4];
  const color = 'var(' + hue + ')';
  const offset = seed % 80;
  return (
    <svg
      aria-hidden
      className="size-full"
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="var(--deep)" />
          <stop offset=".75" stopColor={color} stopOpacity=".55" />
          <stop offset="1" stopColor="var(--surface)" />
        </linearGradient>
      </defs>
      <path fill="var(--deep)" d="M0 0h320v180H0z" />
      <path fill={'url(#' + id + ')'} d="M0 0h320v180H0z" />
      <path
        d="M30 36h5m-2-3v6M238 28h6m-3-3v6M75 21h2m122 24h2m90 27h3M61 70h4"
        stroke="var(--foreground)"
      />
      {seed % 3 === 0 ? (
        <g transform={`translate(${120 + offset} 78) rotate(-22)`}>
          <circle r="43" fill={color} />
          <path
            d="M-40-16Q-2 36 42 1A43 43 0 0 1-40-16"
            fill="var(--surface)"
            opacity=".5"
          />
          <ellipse
            rx="84"
            ry="11"
            stroke="var(--foreground)"
            strokeWidth="3"
            fill="none"
          />
          <circle cx="77" cy="-33" r="6" fill={color} />
        </g>
      ) : (
        <>
          <circle cx={100 + offset} cy="86" r="45" fill={color} />
          {seed % 3 === 1 ? (
            <g fill="var(--dracula-bg)">
              {Array.from({ length: 16 }, (_, i) => {
                const y = 53 + ((seed + i * 37) % 64);
                return (
                  <g key={i}>
                    <rect x={20 * i} y={y} width="19" height="120" />
                    <path
                      d={`M${20 * i + 4} ${y + 6}h4m2 0h3m-10 5h4`}
                      stroke={color}
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </g>
          ) : (
            <path
              fill="var(--surface)"
              d="M0 85l42-19 59 55 45-20 24 8 65-56 85 45v82H0Z"
            />
          )}
        </>
      )}
      <path fill="var(--deep)" d="M0 113l61 13 46 11 71-9 65 6 77-29v75H0z" />
    </svg>
  );
}

export function Artwork({
  url,
  title,
  priority = false,
  identity,
}: {
  url?: string | null;
  title: string;
  priority?: boolean;
  identity: string;
}) {
  const [failed, setFailed] = useState('');
  const seed = Array.from(identity).reduce(
    (sum, c) => (Math.imul(sum, 31) + c.charCodeAt(0)) >>> 0,
    0,
  );
  return (
    <div className="relative w-full h-full bg-theme-secondary">
      {url?.startsWith('https://') && failed !== url ? (
        <img
          src={url}
          alt={title}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(url)}
          className="size-full object-contain"
        />
      ) : (
        <>
          <Placeholder seed={seed} />
          <span className="absolute bottom-3 left-4 flex items-center gap-1.5 text-xs font-medium bg-[var(--deep)] text-[var(--foreground)] rounded-md px-2 py-1">
            <Gamepad2 size={16} aria-hidden />
            Cover unavailable
          </span>
        </>
      )}
    </div>
  );
}
