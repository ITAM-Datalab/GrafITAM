/** "PlanITAM" con el ITAM en coral. El tamaño lo pone quien lo usa. */
export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`font-serif leading-none font-semibold tracking-[-0.02em] text-ink ${className}`}>
      Plan<span className="text-primary">ITAM</span>
    </span>
  )
}
