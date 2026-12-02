/** Puts rows back in the order of ids (a `where: { id: { in } }` query doesn't keep it), dropping missing ones */
export const inOrder = <T extends { id: string }>(ids: string[], rows: T[]) => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
};
