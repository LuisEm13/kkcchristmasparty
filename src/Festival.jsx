import React from "react";
import { Sparkle } from "lucide-react";

// A single static tree per surface. Motion is composited in CSS.
export const Snow = React.memo(function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 73) % 101) + "%",
            animationDelay: -(i * 1.7) + "s",
            animationDuration: 8 + (i % 7) + "s",
            width: 2 + (i % 4),
          }}
        />
      ))}
    </div>
  );
});

export const Stars = React.memo(function Stars() {
  return (
    <div className="twinkles" aria-hidden="true">
      {[
        [5, 18],
        [18, 71],
        [31, 13],
        [47, 34],
        [52, 84],
        [61, 14],
        [77, 77],
        [87, 22],
        [96, 62],
      ].map(([left, top], i) => (
        <Sparkle
          key={left}
          fill="currentColor"
          style={{
            left: left + "%",
            top: top + "%",
            animationDelay: -i * 0.82 + "s",
          }}
        />
      ))}
    </div>
  );
});

export const FestivalFrame = React.memo(function FestivalFrame() {
  return (
    <div className="festival-frame" aria-hidden="true">
      <Snow />
      <div className="boughs" />
      <div className="boughs lower" />
    </div>
  );
});
