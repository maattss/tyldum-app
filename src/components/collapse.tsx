import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Content that folds open and shut by easing its height, for a section under a toggle.
 * It stays rendered while shut (inert, so it cannot be tabbed into), which keeps the
 * animation smooth both ways.
 */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      inert={!open}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
