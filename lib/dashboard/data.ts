import "server-only";

import { getDb } from "@/lib/db";

/**
 * The overview is one read: the member-since date plus three counts. The note
 * table exists from Phase 0, so these counts are real queries that happen to
 * return 0 until Phase 3 writes notes. Phase 3 only has to change what the
 * page *shows*; the query already works.
 */
export type DashboardOverview = {
  memberSince: number;
  counts: {
    total: number;
    drafts: number;
    published: number;
  };
};

export function getDashboardOverview(
  userId: string,
): DashboardOverview | null {
  const row = getDb()
    .prepare(
      `SELECT u.created_at AS member_since,
              (SELECT COUNT(*) FROM notes n WHERE n.user_id = u.id) AS total_notes,
              (SELECT COUNT(*) FROM notes n
                 WHERE n.user_id = u.id AND n.status = 'draft') AS drafts,
              (SELECT COUNT(*) FROM notes n
                 WHERE n.user_id = u.id AND n.status = 'published') AS published
       FROM users u
       WHERE u.id = ?`,
    )
    .get(userId) as
    | {
        member_since: number;
        total_notes: number;
        drafts: number;
        published: number;
      }
    | undefined;

  if (!row) return null;

  return {
    memberSince: row.member_since,
    counts: {
      total: row.total_notes,
      drafts: row.drafts,
      published: row.published,
    },
  };
}
