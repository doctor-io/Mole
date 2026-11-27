import type { CleanPreview, CleanPreviewItem, CleanPreviewSection } from './types';

// Mole prints sizes with decimal units (lib/core/base.sh bytes_to_human).
const UNIT: Record<string, number> = { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 };

export function parseHumanSize(label: string): number {
  const m = /^([\d.]+)\s*(B|KB|MB|GB|TB)$/i.exec(label.trim());
  if (!m) return 0;
  return Math.round(parseFloat(m[1]) * (UNIT[m[2].toUpperCase()] ?? 0));
}

/**
 * Parses ~/.config/mole/clean-list.txt as written by `mo clean --dry-run`:
 *
 *   # Mole Cleanup Preview - 2026-11-27 10:00:00
 *   === User app cache ===
 *   /Users/me/Library/Caches/foo  # 1.20GB, 3 items
 *   /Users/me/Library/Caches/bar  # size unknown, counted under /Users/me/Library/Caches
 */
export function parseCleanPreview(text: string): CleanPreview {
  const sections: CleanPreviewSection[] = [];
  let generatedAt: string | null = null;
  let current: CleanPreviewSection | null = null;

  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    if (!line) continue;

    const header = /^# Mole Cleanup Preview - (.+)$/.exec(line);
    if (header) {
      generatedAt = header[1];
      continue;
    }
    if (line.startsWith('#')) continue;

    const sec = /^=== (.+) ===$/.exec(line);
    if (sec) {
      current = sections.find((s) => s.name === sec[1]) ?? null;
      if (!current) {
        current = { name: sec[1], items: [], bytes: 0, fileCount: 0 };
        sections.push(current);
      }
      continue;
    }

    // The path itself may contain "  # ", so split on the LAST occurrence.
    const idx = line.lastIndexOf('  # ');
    const path = idx >= 0 ? line.slice(0, idx) : line;
    const note = idx >= 0 ? line.slice(idx + 4) : '';
    const parts = note.split(', ');
    const first = parts[0] ?? '';
    const sizeLabel = first && first !== 'size unknown' ? first : null;
    const counted = parts.find((p) => p.startsWith('counted under '));

    const item: CleanPreviewItem = {
      path,
      sizeLabel,
      bytes: sizeLabel ? parseHumanSize(sizeLabel) : 0,
      note: parts.slice(1).filter((p) => !p.startsWith('counted under ')).join(', '),
      countedUnder: counted ? counted.slice('counted under '.length) : null,
    };

    if (!current) {
      current = { name: 'Uncategorized', items: [], bytes: 0, fileCount: 0 };
      sections.push(current);
    }
    current.items.push(item);
    // Rows nested in another measured row are already in that row's total.
    if (!item.countedUnder) {
      current.bytes += item.bytes;
      const n = /(?:^|, )(\d+) items(?:,|$)/.exec(note);
      current.fileCount += n ? Number(n[1]) : 1;
    }
  }

  return {
    generatedAt,
    sections,
    totalBytes: sections.reduce((n, s) => n + s.bytes, 0),
    totalItems: sections.reduce((n, s) => n + s.fileCount, 0),
  };
}
