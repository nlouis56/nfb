import React, { useEffect, useState } from "react";

export function useLocalStorage<T>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw != null ? (JSON.parse(raw) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      void 0; // ignore storage write errors
    }
  }, [key, value]);
  return [value, setValue];
}

export function parseNames(input: string): string[] {
  if (!input) return [];
  return Array.from(new Set(
    input
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
  ));
}

export function shuffle<T>(arr: T[], rng = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Lightweight CSV parser (handles quotes, commas, newlines)
// Returns a flat list of cell strings.
export function parseCSV(csvText: string): string[] {
  const out: string[] = [];
  let i = 0, field = "", inQuotes = false;
  while (i < csvText.length) {
    const c = csvText[i];
    if (inQuotes) {
      if (c === '"') {
        if (csvText[i + 1] === '"') { field += '"'; i += 2; continue; } // escaped quote
        inQuotes = false; i++; continue;
      } else { field += c; i++; continue; }
    } else {
      if (c === '"') { inQuotes = true; i++; continue; }
      if (c === ',') { out.push(field.trim()); field = ""; i++; continue; }
      // Handle newlines (both \r, \n, and \r\n)
      if (c === '\n' || c === '\r') {
        out.push(field.trim());
        field = "";
        i++;
        if (c === '\r' && csvText[i] === '\n') i++;
        continue;
      }
      field += c; i++;
    }
  }
  out.push(field.trim());
  return out.filter(Boolean);
}

export type Snapshot = {
  pool: string[];
  winners: string[];
  index: number;
  round: number;
  champion: string | null;
};
