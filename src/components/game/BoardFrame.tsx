/**
 * Gold-Rahmen-Wrapper um das Brett.
 * Das eigentliche <Board /> wird als Children übergeben.
 */
import type { ReactNode } from "react";

export function BoardFrame({ children }: { children: ReactNode }) {
  return (
    <div className="royale-board-frame mx-auto w-full max-w-[640px]">
      <div className="royale-board-inner aspect-square w-full">{children}</div>
    </div>
  );
}
