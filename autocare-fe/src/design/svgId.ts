import { useId } from 'react';

/**
 * A document-unique id for SVG gradients. Fixed ids collide on web when a screen behind
 * the current one in the stack (display:none) owns the first match, and Chrome then
 * paints nothing. React's useId gives ":r1:"-style ids, so strip the colons.
 */
export function useSvgId(prefix: string) {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}
