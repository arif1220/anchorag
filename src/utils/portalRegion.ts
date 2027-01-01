export type PortalRegion = 'USA' | 'Egypt';

export interface PortalResolution {
  region: PortalRegion;
  openAdmin: boolean;
  isExplicitRegion: boolean;
}

export interface PortalStorageKeys {
  userToken: string;
  userCache: string;
  activeTab: string;
  adminToken: string;
  adminTab: string;
  portalToken: string;
}

export interface PortalShareLinks {
  userUrl: string;
  adminUrl: string;
}

export function normalizePortalRegion(raw?: string | null): PortalRegion {
  return String(raw ?? '').trim().toLowerCase() === 'egypt' ? 'Egypt' : 'USA';
}

export function resolvePortalFromLocation(pathname: string, search: string): PortalResolution {
  const cleanPath = String(pathname || '/').trim().toLowerCase();
  const segments = cleanPath.split('/').filter(Boolean);
  const params = new URLSearchParams(search || '');
  const queryRegion = String(params.get('region') ?? '').trim().toLowerCase();
  const queryPanel = String(params.get('panel') ?? '').trim().toLowerCase();

  const isEgyptPath = segments[0] === 'egypt' || segments[0] === 'eg';
  const isUsaPath = segments[0] === 'usa' || segments[0] === 'us';
  const isEgyptQuery = queryRegion === 'egypt' || queryRegion === 'eg';
  const isUsaQuery = queryRegion === 'usa' || queryRegion === 'us';

  const isExplicitRegion = isEgyptPath || isUsaPath || isEgyptQuery || isUsaQuery;
  const region: PortalRegion = isEgyptPath || isEgyptQuery ? 'Egypt' : 'USA';

  const isAdminPath =
    segments[0] === 'admin' ||
    segments[1] === 'admin' ||
    segments.includes('admin');
  const isAdminQuery = queryPanel === 'admin';

  return {
    region,
    openAdmin: isAdminPath || isAdminQuery,
    isExplicitRegion,
  };
}

export function getPortalStorageKeys(region: PortalRegion): PortalStorageKeys {
  if (region === 'Egypt') {
    return {
      userToken: 'ac_egypt_user_token_v1',
      userCache: 'ac_egypt_user_cache_v1',
      activeTab: 'ac_egypt_active_tab_v1',
      adminToken: 'ac_admin_egypt_token_v1',
      adminTab: 'ac_admin_egypt_tab_v1',
      portalToken: 'ac_egypt_portal_unlock_v1',
    };
  }
  return {
    userToken: 'ac_usa_user_token_v1',
    userCache: 'ac_usa_user_cache_v1',
    activeTab: 'ac_usa_active_tab_v1',
    adminToken: 'ac_admin_token_v1',
    adminTab: 'ac_admin_tab_v1',
    portalToken: 'ac_usa_portal_unlock_v1',
  };
}

export function buildPortalShareLinks(origin: string, region: PortalRegion): PortalShareLinks {
  const cleanOrigin = String(origin || '').replace(/\/+$/, '');
  const slug = region === 'Egypt' ? 'egypt' : 'usa';
  return {
    userUrl: `${cleanOrigin}/${slug}`,
    adminUrl: `${cleanOrigin}/${slug}/admin`,
  };
}

export function getPortalBasePath(region: PortalRegion, isAdmin: boolean): string {
  const slug = region === 'Egypt' ? 'egypt' : 'usa';
  return isAdmin ? `/${slug}/admin` : `/${slug}`;
}

export function getPortalDisplayCode(region: PortalRegion): string {
  return region === 'Egypt' ? 'EGYPT2026' : 'ANCHORAG2026';
}

export function validateAdminPin(pin: string): {valid: boolean; error?: string} {
  const clean = String(pin ?? '').trim();
  if (!/^\d{4,8}$/.test(clean)) {
    return {valid: false, error: 'Security PIN must be 4 to 8 digits (numbers only).'};
  }
  return {valid: true};
}

export function validatePortalAccessCode(code: string): {valid: boolean; error?: string} {
  const clean = String(code ?? '').trim();
  if (!/^[A-Za-z0-9_-]{4,20}$/.test(clean)) {
    return {
      valid: false,
      error: 'Portal security code/PIN must be 4 to 20 letters or digits.',
    };
  }
  return {valid: true};
}

export function isEgyptFeaturesDisabled(region: PortalRegion): boolean {
  return region === 'Egypt';
}
