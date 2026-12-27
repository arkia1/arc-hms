/** Only paths on our own site may follow a login, never a link to somewhere else. */
export function safePath(path: string | null | undefined): string | null {
  return path && /^\/(?![/\\])/.test(path) ? path : null;
}
