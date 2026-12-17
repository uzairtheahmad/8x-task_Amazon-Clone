import { ViewTransition } from "react";

/**
 * Templates remount on navigation, so this boundary enters and exits each time
 * the page changes: the old page fades out and the new one fades up into place.
 * The header and footer live in the layout and stay put. Browsers without the
 * View Transitions API simply swap pages, and reduced-motion turns it off (globals.css).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
