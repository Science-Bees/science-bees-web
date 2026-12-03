import { useEffect, useRef, useState } from 'react';

function Flower({ x, y, color, size = 1, className = '' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className={`meadow-flower ${className}`}>
        <path d="M0 0 C2 -12 -3 -23 0 -37" fill="none" stroke="#398653" strokeWidth="4" strokeLinecap="round" />
        <path d="M0 -12 C-11 -20 -17 -16 -12 -10 C-8 -7 -3 -8 0 -12Z" fill="#63a95e" />
        <path d="M0 -20 C10 -27 16 -24 12 -18 C8 -15 4 -16 0 -20Z" fill="#75b965" />
        <g transform="translate(0 -39)">
          <circle cy="-9" r="7" fill={color} />
          <circle cx="9" cy="-3" r="7" fill={color} />
          <circle cx="6" cy="7" r="7" fill={color} />
          <circle cx="-6" cy="7" r="7" fill={color} />
          <circle cx="-9" cy="-3" r="7" fill={color} />
          <circle r="5" fill="#f8c64e" />
        </g>
      </g>
    </g>
  );
}

function Bee({ className = '' }) {
  return (
    <g className={`meadow-bee-flight ${className}`}>
      <ellipse className="meadow-bee-wing" cx="-4" cy="-9" rx="6" ry="4" fill="#fff" fillOpacity="0.8" />
      <ellipse className="meadow-bee-wing meadow-bee-wing-back" cx="4" cy="-10" rx="5" ry="3.5" fill="#fff" fillOpacity="0.72" />
      <ellipse cx="-1" cy="0" rx="11" ry="7.5" fill="#ffc847" />
      <path d="M-6 -6.5V6.5M1 -7V7" stroke="#64452b" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="10" cy="-1" r="6" fill="#ffc847" />
      <circle cx="12" cy="-3" r="1" fill="#342d2a" />
      <path d="M-12 0l-5-2v4z" fill="#64452b" />
      <circle cx="-16" cy="7" r="2" fill="#e69d37" />
    </g>
  );
}

export default function BeeMeadow() {
  const sceneRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => setIsPlaying(entry.isIntersecting),
      { threshold: 0.3 },
    );
    observer.observe(scene);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={sceneRef}
      className={`bee-meadow${isPlaying ? ' is-playing' : ''}`}
      role="img"
      aria-label="Bees gather nectar from a flower meadow and bring it to their honeycomb hive and nursery."
    >
      <svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="meadow-sky" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#b9e8ff" />
            <stop offset="1" stopColor="#e4f7ff" />
          </linearGradient>
          <linearGradient id="meadow-hive" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#f4c76a" />
            <stop offset="1" stopColor="#d99032" />
          </linearGradient>
          <clipPath id="meadow-clip">
            <rect width="1200" height="300" rx="26" />
          </clipPath>
        </defs>

        <g clipPath="url(#meadow-clip)">
          <rect width="1200" height="300" fill="url(#meadow-sky)" />
          <circle cx="1080" cy="55" r="30" fill="#ffdc72" />
          <circle cx="1080" cy="55" r="43" fill="#ffdc72" fillOpacity="0.17" />

          <g className="meadow-cloud meadow-cloud-one">
            <ellipse cx="365" cy="61" rx="37" ry="15" />
            <circle cx="344" cy="55" r="17" />
            <circle cx="366" cy="48" r="22" />
            <circle cx="390" cy="58" r="15" />
          </g>
          <g className="meadow-cloud meadow-cloud-two">
            <ellipse cx="913" cy="93" rx="33" ry="12" />
            <circle cx="896" cy="88" r="14" />
            <circle cx="915" cy="82" r="18" />
            <circle cx="935" cy="91" r="13" />
          </g>

          <path d="M0 219 C154 186 246 205 360 218 C506 234 638 197 785 211 C923 225 1060 192 1200 212V300H0Z" fill="#b3dc89" />
          <path d="M0 243 C180 222 292 252 462 238 C660 222 796 252 967 235 C1065 225 1133 231 1200 236V300H0Z" fill="#8ccc68" />

          <g className="meadow-tree">
            <path d="M126 249C139 210 141 167 131 129C126 107 111 92 94 78L108 65C133 83 152 103 162 127C174 101 195 82 223 70L233 85C208 101 189 121 177 147C169 176 174 212 188 249Z" fill="#8a603e" />
            <path d="M157 135C249 111 316 98 403 111L405 124C312 118 243 133 164 152Z" fill="#8a603e" />
            <g className="meadow-tree-canopy">
              <circle cx="81" cy="82" r="51" fill="#4d9c55" />
              <circle cx="129" cy="59" r="59" fill="#63ae5d" />
              <circle cx="177" cy="76" r="51" fill="#4d9c55" />
              <circle cx="105" cy="105" r="42" fill="#72b965" />
              <circle cx="160" cy="108" r="39" fill="#78bd69" />
              <circle cx="68" cy="70" r="5" fill="#91ce74" />
              <circle cx="137" cy="37" r="6" fill="#91ce74" />
              <circle cx="190" cy="70" r="5" fill="#91ce74" />
            </g>
          </g>

          <g className="meadow-hive" transform="translate(625 115)">
            <ellipse className="meadow-hive-glow" cx="0" cy="61" rx="107" ry="92" fill="#ffcf54" />
            <path d="M-62 2C-58-20-34-36 0-38C34-36 58-20 62 2L58 89C37 108-37 108-58 89Z" fill="url(#meadow-hive)" stroke="#ad712f" strokeWidth="4" />
            <path d="M-63 7C-39 17 39 17 63 7M-61 25C-37 35 37 35 61 25M-60 43C-36 53 36 53 60 43M-59 61C-35 71 35 71 59 61M-58 79C-34 89 34 89 58 79" fill="none" stroke="#bf7c30" strokeWidth="5" strokeLinecap="round" />
            <path d="M-31-31C-22-47 22-47 31-31" fill="none" stroke="#8c5c37" strokeWidth="7" strokeLinecap="round" />
            <rect x="-40" y="31" width="80" height="48" rx="12" fill="#fff0bd" stroke="#bd833d" strokeWidth="3" />
            <g fill="#f1bf54" stroke="#d99a37" strokeWidth="1.5">
              <path d="M-34 42l8-5 8 5v9l-8 5-8-5z" />
              <path d="M-18 42l8-5 8 5v9l-8 5-8-5z" />
              <path d="M-2 42l8-5 8 5v9l-8 5-8-5z" />
              <path d="M14 42l8-5 8 5v9l-8 5-8-5z" />
              <path d="M-26 57l8-5 8 5v9l-8 5-8-5z" />
              <path d="M-10 57l8-5 8 5v9l-8 5-8-5z" />
              <path d="M6 57l8-5 8 5v9l-8 5-8-5z" />
              <path d="M22 57l8-5 8 5v9l-8 5-8-5z" />
            </g>
            <path className="meadow-larva" d="M-23 45c3-4 8-3 9 1s-1 6-5 6" fill="none" stroke="#fff9df" strokeWidth="3" strokeLinecap="round" />
            <path className="meadow-larva meadow-larva-two" d="M4 61c3-4 8-3 9 1s-1 6-5 6" fill="none" stroke="#fff9df" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="0" cy="92" rx="12" ry="7" fill="#69432b" />
            <path className="meadow-honey-drop" d="M0 99c-5 7-6 10 0 13 6-3 5-6 0-13Z" fill="#ffb629" />
          </g>

          <path className="meadow-flight-trail meadow-trail-one" d="M340 188C418 92 515 91 610 150" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="5 11" strokeLinecap="round" />
          <path className="meadow-flight-trail meadow-trail-two" d="M735 159C680 214 591 215 525 180" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="5 11" strokeLinecap="round" />

          <g transform="translate(360 183)">
            <Bee className="meadow-bee-flight meadow-bee-flight-one" />
          </g>
          <g transform="translate(755 158)">
            <Bee className="meadow-bee-flight meadow-bee-flight-two" />
          </g>
          <g transform="translate(277 113)">
            <Bee className="meadow-bee-flight meadow-bee-flight-three" />
          </g>

          <Flower x={72} y={252} color="#f28a9c" size={0.78} className="meadow-flower-one" />
          <Flower x={326} y={252} color="#fff4e8" size={0.92} className="meadow-flower-two" />
          <Flower x={487} y={255} color="#f6c95d" size={0.65} className="meadow-flower-three" />
          <Flower x={915} y={253} color="#c7a6eb" size={1.05} className="meadow-flower-four" />
          <Flower x={1080} y={253} color="#f28a9c" size={0.78} className="meadow-flower-five" />

          <g className="meadow-grass" stroke="#579b51" strokeWidth="3" strokeLinecap="round">
            <path d="M24 276l-7-22m7 22 5-17m129 18-3-24m3 24 11-18m205 20-8-23m8 23 5-16m135 17-4-22m4 22 10-17m317 18-8-24m8 24 7-18m181 17-5-22m5 22 12-16" />
          </g>
        </g>
      </svg>
    </div>
  );
}
