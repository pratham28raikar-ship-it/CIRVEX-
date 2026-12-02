import React from 'react';

interface CirvexLogoProps {
  size?: number;
  showWordmark?: boolean;
  compact?: boolean;
}

export const CirvexLogo: React.FC<CirvexLogoProps> = ({
  size = 28,
  showWordmark = true,
  compact = false,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect x="1.5" y="1.5" width="29" height="29" rx="5" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
        {/* Precision schematic trace & node geometry */}
        <path
          d="M21 9.5H13.5C10.7386 9.5 8.5 11.7386 8.5 14.5V17.5C8.5 20.2614 10.7386 22.5 13.5 22.5H21"
          stroke="#E2E8F0"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M13 16H23.5" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
        <circle cx="22.5" cy="9.5" r="2.2" fill="#38BDF8" />
        <circle cx="22.5" cy="22.5" r="2.2" fill="#38BDF8" />
        <circle cx="13" cy="16" r="2" fill="#F8FAFC" />
      </svg>
      {showWordmark && (
        <span
          className={`font-semibold tracking-tight text-slate-900 ${
            compact ? 'text-base' : 'text-lg'
          }`}
        >
          CIRVEX
        </span>
      )}
    </div>
  );
};
