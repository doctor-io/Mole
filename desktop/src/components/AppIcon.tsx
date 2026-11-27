import { useEffect, useState } from 'react';
import { api } from '../api';

const cache = new Map<string, Promise<string | null>>();

/** Finder icon for an app bundle, fetched once and cached for the session. */
export function AppIcon({ path, size = 32 }: { path: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (!cache.has(path)) cache.set(path, api.appIcon(path).catch(() => null));
    void cache.get(path)!.then((s) => alive && setSrc(s));
    return () => {
      alive = false;
    };
  }, [path]);
  return (
    <span className="app-icon" style={{ width: size, height: size }}>
      {src ? <img src={src} alt="" width={size} height={size} draggable={false} /> : <span className="app-icon-ph" />}
    </span>
  );
}
