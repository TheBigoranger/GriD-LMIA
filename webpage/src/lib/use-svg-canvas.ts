import { useCallback, useState } from "react";

interface Size {
  width: number;
  height: number;
}

/**
 * Track the rendered pixel size of an SVG. Using it as the viewBox makes one SVG unit one pixel,
 * so text keeps its CSS size at every width. `initial` applies until the browser has measured.
 * Set the SVG height in CSS, because height:auto would follow the viewBox.
 *
 * Touches that start on an element marked data-drag never scroll the page. Chrome ignores
 * touch-action on shapes inside an SVG, so this takes a non-passive listener.
 */
export function useSvgCanvas(initial: Size) {
  const [size, setSize] = useState(initial);
  const ref = useCallback((svg: SVGSVGElement | null) => {
    if (!svg) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width: Math.round(width), height: Math.round(height) });
    });
    const holdPage = (event: TouchEvent) => {
      if ((event.target as Element).closest("[data-drag]")) event.preventDefault();
    };
    observer.observe(svg);
    svg.addEventListener("touchmove", holdPage, { passive: false });
    return () => {
      observer.disconnect();
      svg.removeEventListener("touchmove", holdPage);
    };
  }, []);
  return [ref, size] as const;
}
