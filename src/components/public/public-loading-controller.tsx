"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { LoadingState } from "@/components/ui/loading-state";

type LoadingOperation = { pathname: string; message?: string };
type LoadingController = {
  start: (message?: string) => () => void;
  run: <T>(operation: () => Promise<T>, message?: string) => Promise<T>;
};

const LoadingContext = createContext<LoadingController | null>(null);

export function PublicLoadingProvider({
  children,
  message,
  slowMessage,
}: {
  children: ReactNode;
  message: string;
  slowMessage: string;
}) {
  const pathname = usePathname();
  const publicPath = pathname && pathname !== "/admin" && !pathname.startsWith("/admin/")
    ? pathname
    : null;
  const [operations, setOperations] = useState<Map<symbol, LoadingOperation>>(() => new Map());

  useEffect(() => {
    setOperations((current) => {
      const remaining = new Map([...current].filter(([, entry]) => entry.pathname === publicPath));
      return remaining.size === current.size ? current : remaining;
    });
  }, [publicPath]);

  const start = useCallback((label?: string) => {
    if (!publicPath) return () => {};
    const token = Symbol();
    setOperations((current) => new Map(current).set(token, { pathname: publicPath, message: label }));
    return () => {
      setOperations((current) => {
        if (!current.has(token)) return current;
        const remaining = new Map(current);
        remaining.delete(token);
        return remaining;
      });
    };
  }, [publicPath]);

  const run = useCallback(async <T,>(operation: () => Promise<T>, label?: string): Promise<T> => {
    const finish = start(label);
    try {
      return await operation();
    } finally {
      finish();
    }
  }, [start]);

  const controller = useMemo(() => ({ start, run }), [start, run]);
  const active = [...operations.values()].filter((entry) => entry.pathname === publicPath);
  const current = active[active.length - 1];

  const busy = Boolean(current);
  const [displayPath, setDisplayPath] = useState<string | null>(null);
  const [slowPath, setSlowPath] = useState<string | null>(null);

  useEffect(() => {
    if (!busy || !publicPath) {
      setDisplayPath(null);
      setSlowPath(null);
      return;
    }
    const reveal = window.setTimeout(() => setDisplayPath(publicPath), 180);
    const slow = window.setTimeout(() => setSlowPath(publicPath), 8000);
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(slow);
      setDisplayPath(null);
      setSlowPath(null);
    };
  }, [busy, publicPath]);

  return (
    <LoadingContext.Provider value={controller}>
      <div style={{ display: "contents" }} inert={busy}>
        {children}
      </div>
      {current && displayPath === publicPath && (
        <LoadingState
          message={current.message || message}
          className="z-[100]"
          detail={<>{slowPath === publicPath && <p className="mt-2 text-sm text-text-secondary">{slowMessage}</p>}</>}
        />
      )}
    </LoadingContext.Provider>
  );
}

export function usePublicLoading(): LoadingController {
  const controller = useContext(LoadingContext);
  if (!controller) throw new Error("usePublicLoading requires PublicLoadingProvider");
  return controller;
}
