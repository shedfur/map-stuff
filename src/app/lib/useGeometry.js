import { useEffect, useState } from "react";

const cache = new Map();
const key = (layer) => layer._id + ":" + (layer.revision || layer.uploadedAt);

export function useGeometry(layers) {
  const [attempt, retry] = useState(0);
  const [state, setState] = useState({ loading: true, data: [], error: false });
  useEffect(() => {
    const controller = new AbortController();
    const missing = layers.filter((l) => !cache.has(key(l)));
    async function load() {
      const result = new Map(layers.map((l) => [l._id, cache.get(key(l))]));
      const display = () =>
        layers.flatMap((l) =>
          result.get(l._id) ? [{ ...l, ...result.get(l._id) }] : [],
        );
      setState({ loading: !!missing.length, data: display() });
      for (let start = 0; start < missing.length; start += 12) {
        const batch = missing.slice(start, start + 12);
        const params = new URLSearchParams(batch.map((l) => ["id", l._id]));
        for (const l of batch)
          if (l.revision) params.append("revision", l._id + ":" + l.revision);
        const res = await fetch("/api/geometry?" + params, {
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const rows = await res.json();
        if (controller.signal.aborted) return;
        for (const layer of batch) {
          const geom = rows.find((g) => g._id === layer._id);
          if (!geom) throw Error();
          result.set(layer._id, geom);
          cache.set(key(layer), geom);
          if (cache.size > 80) cache.delete(cache.keys().next().value);
        }
        setState({ loading: start + 12 < missing.length, data: display() });
      }
    }
    load().catch(() => {
      if (!controller.signal.aborted)
        setState((s) => ({ ...s, loading: false, error: true }));
    });
    return () => controller.abort();
  }, [layers, attempt]);
  return { ...state, retry: () => retry((a) => a + 1) };
}
