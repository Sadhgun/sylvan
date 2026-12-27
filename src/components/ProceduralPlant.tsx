import type { PlantVariant } from '../db/schema';
import type { GrowthStage } from '../hooks/useTimer';

interface ProceduralPlantProps {
  variant: PlantVariant;
  stage: GrowthStage;
  withered?: boolean;
  size?: number;
  className?: string;
}

export function ProceduralPlant({
  variant,
  stage,
  withered = false,
  size = 156,
  className = '',
}: ProceduralPlantProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={withered ? 'Withered stump' : `${variant} tree stage ${stage + 1}`}
    >
      {/* Cozy soil mound */}
      <ellipse cx="60" cy="104" rx="34" ry="7" fill="#3b362d" opacity="0.7" />
      <ellipse cx="60" cy="103" rx="26" ry="4.5" fill="#524a3d" />

      {withered ? (
        <g>
          {/* Withered Stump */}
          <path
            d="M49 102 L52 76 L58 79 L63 72 L68 78 L71 102 Z"
            fill="#6e5c4b"
            stroke="#4a3d31"
            strokeWidth="1.5"
          />
          <path d="M54 83 L44 74" stroke="#6e5c4b" strokeWidth="3" strokeLinecap="round" />
          <path d="M67 86 L76 78" stroke="#6e5c4b" strokeWidth="2.5" strokeLinecap="round" />
          {/* Fallen dry leaves */}
          <ellipse cx="42" cy="103" rx="3.5" ry="1.8" transform="rotate(-18 42 103)" fill="#9c7a4c" />
          <ellipse cx="77" cy="104" rx="3" ry="1.5" transform="rotate(22 77 104)" fill="#8a6840" />
        </g>
      ) : stage === 0 ? (
        <g>
          {/* Stage 0: Seed */}
          <ellipse cx="60" cy="96" rx="6" ry="8" fill="#c5a059" />
          <path d="M60 88 C62 92, 62 98, 60 103" stroke="#8f6f35" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      ) : stage === 1 ? (
        <g>
          {/* Stage 1: Sprout */}
          <path d="M60 102 Q60 86 60 76" stroke="#5c8561" strokeWidth="3" strokeLinecap="round" />
          <path
            d="M60 82 C50 78, 45 68, 53 66 C58 65, 60 74, 60 82 Z"
            fill="#739e78"
          />
          <path
            d="M60 78 C70 74, 75 64, 67 62 C62 61, 60 70, 60 78 Z"
            fill="#4b6e4f"
          />
        </g>
      ) : stage === 2 ? (
        <g>
          {/* Stage 2: Sapling */}
          <path d="M60 103 L60 54" stroke="#8f6f35" strokeWidth="4.5" strokeLinecap="round" />
          {variant === 'pine' && (
            <>
              <polygon points="60,36 42,66 78,66" fill="#4b6e4f" />
              <polygon points="60,48 38,80 82,80" fill="#3d5b40" />
            </>
          )}
          {variant === 'oak' && (
            <>
              <circle cx="60" cy="54" r="18" fill="#4b6e4f" />
              <circle cx="48" cy="60" r="12" fill="#5c8561" />
              <circle cx="72" cy="60" r="12" fill="#3d5b40" />
            </>
          )}
          {variant === 'cedar' && (
            <>
              <ellipse cx="60" cy="46" rx="19" ry="9" fill="#5c8561" />
              <ellipse cx="60" cy="63" rx="24" ry="10" fill="#4b6e4f" />
            </>
          )}
        </g>
      ) : (
        <g>
          {/* Stage 3: Mature Tree */}
          <path
            d="M55 103 L57 62 L63 62 L65 103 Z"
            fill="#9b7843"
          />
          <path d="M59 74 L48 64" stroke="#9b7843" strokeWidth="3" strokeLinecap="round" />
          <path d="M61 70 L73 60" stroke="#9b7843" strokeWidth="3" strokeLinecap="round" />

          {variant === 'pine' && (
            <>
              <polygon points="60,16 40,46 80,46" fill="#739e78" />
              <polygon points="60,30 33,64 87,64" fill="#5c8561" />
              <polygon points="60,46 28,84 92,84" fill="#4b6e4f" />
            </>
          )}

          {variant === 'oak' && (
            <>
              <circle cx="60" cy="42" r="24" fill="#4b6e4f" />
              <circle cx="41" cy="52" r="17" fill="#5c8561" />
              <circle cx="79" cy="52" r="17" fill="#3d5b40" />
              <circle cx="60" cy="28" r="16" fill="#739e78" />
              <circle cx="52" cy="46" r="14" fill="#5c8561" opacity="0.85" />
            </>
          )}

          {variant === 'cedar' && (
            <>
              <ellipse cx="60" cy="26" rx="18" ry="8" fill="#739e78" />
              <ellipse cx="60" cy="40" rx="28" ry="10" fill="#5c8561" />
              <ellipse cx="60" cy="56" rx="34" ry="11" fill="#4b6e4f" />
              <ellipse cx="60" cy="71" rx="26" ry="9" fill="#3d5b40" />
            </>
          )}
        </g>
      )}
    </svg>
  );
}
