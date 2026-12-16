/**
 * Reads `ADMIN_DISCORD_IDS`: Discord IDs separated by commas. Spaces and
 * empty entries are ignored, and an unset variable means nobody is an admin.
 */
export function parseAdminIds(value: string | undefined): ReadonlySet<string> {
  const ids = (value ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id !== "");
  return new Set(ids);
}

/**
 * Whether this Discord account is an admin. Being an admin is separate from
 * being a member: an admin links their own account like anyone else.
 */
export function isAdmin(discordId: string, adminIds: ReadonlySet<string>): boolean {
  return adminIds.has(discordId);
}
