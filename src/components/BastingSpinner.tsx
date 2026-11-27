interface Props {
  active?: boolean;
}

/**
 * Inline tailoring basting-stitch progress mark (Tier-3 essential feedback).
 * Uses GPU/stroke-dashoffset animation under normal motion and degrades to
 * a gentle opacity pulse under `prefers-reduced-motion: reduce`.
 */
export default function BastingSpinner({ active = true }: Props) {
  if (!active) return null;

  return (
    <svg
      className="basting-spinner keep-motion"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle
        className="basting-spinner__track"
        cx="8"
        cy="8"
        r="5.75"
        pathLength={1}
      />
      <circle
        className="basting-spinner__stitch keep-motion"
        cx="8"
        cy="8"
        r="5.75"
        pathLength={1}
      />
    </svg>
  );
}
