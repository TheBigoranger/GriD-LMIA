import { useEffect, useRef, useState } from "react";

/**
 * Screen-reader copy of a readout. It follows `text` only after half a second of rest, so a drag gives
 * one announcement. It starts empty, because the visible readout already states the starting values.
 */
export default function SettledStatus({ text }: { text: string }) {
  const [spoken, setSpoken] = useState("");
  const last = useRef(text);
  useEffect(() => {
    if (text === last.current) return undefined;
    const timer = setTimeout(() => {
      last.current = text;
      setSpoken(text);
    }, 500);
    return () => clearTimeout(timer);
  }, [text]);
  return <p className="sr-only" role="status">{spoken}</p>;
}
