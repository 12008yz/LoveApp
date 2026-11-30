export const ALBUM_MAX_PHOTOS = 5;

export type AlbumFeedEntry =
  | { kind: "single"; item: AlbumFeedItem }
  | { kind: "group"; groupId: string; items: AlbumFeedItem[] };

export type AlbumFeedItem = {
  id: string;
  caption: string | null;
  filePath: string;
  createdAt: string;
  groupId?: string | null;
  groupIndex?: number | null;
  author: { id: string; displayName: string; avatarPath?: string | null };
  comments: unknown[];
  commentCount: number;
};

/** Fold rows that share a groupId into one carousel entry (order by groupIndex). */
export function buildAlbumFeed<T extends AlbumFeedItem>(items: T[]): (T | { kind: "group"; groupId: string; items: T[] })[] {
  const byGroup = new Map<string, T[]>();
  for (const item of items) {
    const gid = item.groupId?.trim();
    if (!gid) continue;
    const list = byGroup.get(gid) ?? [];
    list.push(item);
    byGroup.set(gid, list);
  }
  for (const list of byGroup.values()) {
    list.sort((a, b) => (a.groupIndex ?? 0) - (b.groupIndex ?? 0));
  }

  const out: (T | { kind: "group"; groupId: string; items: T[] })[] = [];
  const seenGroups = new Set<string>();

  for (const item of items) {
    const gid = item.groupId?.trim();
    const group = gid ? byGroup.get(gid) : undefined;
    if (gid && group && group.length > 1) {
      if (seenGroups.has(gid)) continue;
      seenGroups.add(gid);
      out.push({ kind: "group", groupId: gid, items: group });
      continue;
    }
    out.push(item);
  }
  return out;
}