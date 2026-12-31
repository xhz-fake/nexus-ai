export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs><linearGradient id="nexus-mark-gradient" x1="5" y1="35" x2="35" y2="5" gradientUnits="userSpaceOnUse"><stop stopColor="#2F68FF" /><stop offset="0.58" stopColor="#35B8FF" /><stop offset="1" stopColor="#65F1D5" /></linearGradient></defs>
      <rect width="40" height="40" rx="12" fill="url(#nexus-mark-gradient)" />
      <path d="M12 27.5V13.2L20 20.2L28 12.5V27.5" stroke="white" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="2.1" fill="white" /><circle cx="28" cy="12.5" r="2.1" fill="white" fillOpacity=".82" /><circle cx="20" cy="20.5" r="1.7" fill="white" fillOpacity=".72" />
    </svg>
  )
}
