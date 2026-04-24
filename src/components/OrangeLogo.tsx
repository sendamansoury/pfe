// Official Orange brand logo — rounded square #FF7900
interface OrangeLogoProps {
  size?: number;
  className?: string;
}

export default function OrangeLogo({ size = 40, className = "" }: OrangeLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Orange official rounded square */}
      <rect width="100" height="100" rx="22" fill="#FF7900" />
      {/* "orange" wordmark */}
      <text
        x="50"
        y="58"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="white"
        fontFamily="'Inter', Helvetica, Arial, sans-serif"
        fontWeight="700"
        fontSize="22"
        letterSpacing="0.5"
      >
        orange
      </text>
    </svg>
  );
}
