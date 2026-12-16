import { useEffect, useRef, useState } from "react";
import { dropZone, type Options, type Zone } from "./index.js";
export type { Options, Drop } from "./index.js";

/** Attach ref to a single element. Options can change on each render. */
export function useDropZone<T extends Element = HTMLElement>(options: Options) {
  const [node, ref] = useState<T | null>(null);
  const [isOver, setOver] = useState(false);
  const [ready, setReady] = useState(false);
  const zone = useRef<Zone | null>(null);
  const current = {
    ...options,
    onOverChange(over: boolean) {
      setOver(over);
      options.onOverChange?.(over);
    },
  };
  useEffect(() => {
    if (!node) return;
    let alive = true;
    const z = dropZone(node, current);
    zone.current = z;
    z.ready.then(
      () => {
        if (alive) setReady(true);
      },
      () => {},
    );
    return () => {
      alive = false;
      zone.current = null;
      z.destroy();
      setReady(false);
    };
  }, [node]);
  useEffect(() => zone.current?.update(current));
  return { ref, isOver, ready };
}
