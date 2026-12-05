interface CoinBadgeProps {
  glyph: string;
  bg: string;
  text: string;
  size?: 'sm' | 'md';
}

export function AnchoragLogoIcon({className = 'w-8 h-8'}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#0B1528" />
      <rect x="1" y="1" width="38" height="38" rx="9" stroke="#22D3EE" strokeOpacity="0.45" />
      <path
        d="M20 6L31.5 12.6V25.9L20 32.5L8.5 25.9V12.6L20 6Z"
        stroke="#22D3EE"
        strokeWidth="2.2"
        fill="#0E223D"
      />
      <path
        d="M20 11.5L26 25.5H22.7L21.5 22.3H18.5L17.3 25.5H14L20 11.5ZM20 16.5L19.1 19.6H20.9L20 16.5Z"
        fill="#22D3EE"
      />
      <circle cx="20" cy="28.3" r="1.4" fill="#10B981" />
    </svg>
  );
}

export default function CoinBadge({glyph, bg, text, size = 'md'}: CoinBadgeProps) {
  const dim = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-8 h-8 text-sm';
  return (
    <span
      className={`${dim} rounded-full inline-flex items-center justify-center font-bold shrink-0 shadow-sm`}
      style={{backgroundColor: bg, color: text}}
      aria-hidden="true"
    >
      {glyph}
    </span>
  );
}
