const LOGO_MAP = {
  official: {
    src: '/logos/logo-official.png',
    alt: 'Science Bees Official Logo',
  },
  team: {
    src: '/logos/logo-team.png',
    alt: 'Science Bees Internal Team Logo',
  },
  hive: {
    src: '/logos/logo-hive.png',
    alt: 'Science Bees The Hive Logo',
  },
};

export default function Logo({ variant = 'official', size = 48, className = '', src, alt }) {
  const logo = LOGO_MAP[variant] || LOGO_MAP.official;

  return (
    <img
      src={src || logo.src}
      alt={alt || logo.alt}
      style={{ height: `${size}px`, width: 'auto' }}
      className={className}
    />
  );
}
