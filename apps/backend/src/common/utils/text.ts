export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Canonical form used to deduplicate skills ("Node.JS " -> "node.js"). */
export function normalizeSkillName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function titleCaseSkill(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed.length <= 4 ? trimmed : trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}
