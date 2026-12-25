import type { ReactNode } from "react";
import { replayEarlyEdits } from "../lib/early-edits.ts";

interface Props {
  /** One sentence that says what to do. */
  task: string;
  /** Read without scripts too, so it states the starting numbers. */
  caption: string;
  children: ReactNode;
}

/** Shared frame of the four interactive figures on the primer page. */
export default function PrimerFigure({ task, caption, children }: Props) {
  return (
    <figure className="diagram-frame interactive-figure primer-figure" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <p className="primer-task"><strong>Try it:</strong> {task}</p>
        {children}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
