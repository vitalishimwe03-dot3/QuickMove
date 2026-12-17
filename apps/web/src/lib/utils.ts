import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Read a value from the public settings map with a fallback. */
export function settingValue<T>(
  settings: Record<string, unknown> | undefined,
  key: string,
  fallback: T,
): T {
  if (!settings || settings[key] === undefined || settings[key] === null) return fallback;
  return settings[key] as T;
}

/** Copy text to the clipboard with a graceful fallback. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Build a shareable absolute URL for the current origin. */
export function absoluteUrl(path: string): string {
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path.startsWith('/') ? path : `/${path}`}`;
}

export function classNames(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

/** Split a company name into the main wordmark and the fixed RWANDA tagline. */
export function splitBrandName(name: string): { main: string; tag: string } {
  const trimmed = name.trim();
  const main = trimmed.replace(/\s*rwanda\s*$/i, '').trim();
  return { main: main || trimmed, tag: 'RWANDA' };
}
