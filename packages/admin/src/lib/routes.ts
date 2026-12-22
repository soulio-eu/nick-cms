/** The admin screen a catch-all path selects, before checking the type exists. */
export type Route =
  | { screen: 'index' }
  | { screen: 'list'; type: string }
  | { screen: 'new'; type: string }
  | { screen: 'edit'; type: string; id: string };

/** Parses the `[...path]` parameter; `null` for a path that selects no screen. */
export function parsePath(path: string): Route | null {
  const segments = path === '' ? [] : path.split('/');
  if (segments.some((s) => s === '')) {
    return null;
  }
  const [type = '', second = ''] = segments;
  switch (segments.length) {
    case 0:
      return { screen: 'index' };
    case 1:
      return { screen: 'list', type };
    case 2:
      return second === 'new' ? { screen: 'new', type } : { screen: 'edit', type, id: second };
    default:
      return null;
  }
}

/** The pathname the admin is mounted at, without a trailing slash; `''` at the site root. */
export function basePath(pathname: string, path: string): string {
  const segments = pathname.replace(/\/$/, '').split('/');
  const depth = path === '' ? 0 : path.split('/').length;
  return segments.slice(0, segments.length - depth).join('/');
}

/** Joins the base path and encoded segments into an admin URL. */
export function adminHref(base: string, ...segments: string[]): string {
  return `${base}/${segments.map(encodeURIComponent).join('/')}`;
}
