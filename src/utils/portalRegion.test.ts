import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPortalShareLinks,
  getPortalDisplayCode,
  getPortalStorageKeys,
  isEgyptFeaturesDisabled,
  normalizePortalRegion,
  resolvePortalFromLocation,
  validateAdminPin,
  validatePortalAccessCode,
} from './portalRegion.ts';

test('resolvePortalFromLocation locks Egypt and USA URLs cleanly', () => {
  assert.deepEqual(resolvePortalFromLocation('/', ''), {
    region: 'USA',
    openAdmin: false,
    isExplicitRegion: false,
  });
  assert.deepEqual(resolvePortalFromLocation('/admin', ''), {
    region: 'USA',
    openAdmin: true,
    isExplicitRegion: false,
  });
  assert.deepEqual(resolvePortalFromLocation('/usa', ''), {
    region: 'USA',
    openAdmin: false,
    isExplicitRegion: true,
  });
  assert.deepEqual(resolvePortalFromLocation('/usa/admin', ''), {
    region: 'USA',
    openAdmin: true,
    isExplicitRegion: true,
  });
  assert.deepEqual(resolvePortalFromLocation('/egypt', ''), {
    region: 'Egypt',
    openAdmin: false,
    isExplicitRegion: true,
  });
  assert.deepEqual(resolvePortalFromLocation('/egypt/', ''), {
    region: 'Egypt',
    openAdmin: false,
    isExplicitRegion: true,
  });
  assert.deepEqual(resolvePortalFromLocation('/egypt/admin', ''), {
    region: 'Egypt',
    openAdmin: true,
    isExplicitRegion: true,
  });
  assert.deepEqual(resolvePortalFromLocation('/eg/admin', ''), {
    region: 'Egypt',
    openAdmin: true,
    isExplicitRegion: true,
  });
  assert.deepEqual(resolvePortalFromLocation('/', '?region=egypt'), {
    region: 'Egypt',
    openAdmin: false,
    isExplicitRegion: true,
  });
  assert.deepEqual(resolvePortalFromLocation('/', '?region=egypt&panel=admin'), {
    region: 'Egypt',
    openAdmin: true,
    isExplicitRegion: true,
  });
  assert.deepEqual(resolvePortalFromLocation('/', '?region=usa&panel=admin'), {
    region: 'USA',
    openAdmin: true,
    isExplicitRegion: true,
  });
});

test('getPortalStorageKeys returns completely separate keys per country', () => {
  const usa = getPortalStorageKeys('USA');
  const egypt = getPortalStorageKeys('Egypt');
  assert.notEqual(usa.userToken, egypt.userToken);
  assert.notEqual(usa.userCache, egypt.userCache);
  assert.notEqual(usa.activeTab, egypt.activeTab);
  assert.notEqual(usa.adminToken, egypt.adminToken);
  assert.notEqual(usa.adminTab, egypt.adminTab);
  assert.notEqual(usa.portalToken, egypt.portalToken);
});

test('buildPortalShareLinks and normalizePortalRegion work accurately', () => {
  assert.equal(normalizePortalRegion('egypt'), 'Egypt');
  assert.equal(normalizePortalRegion('Egypt'), 'Egypt');
  assert.equal(normalizePortalRegion('usa'), 'USA');
  assert.equal(normalizePortalRegion(undefined), 'USA');

  assert.deepEqual(buildPortalShareLinks('https://example.com/', 'Egypt'), {
    userUrl: 'https://example.com/egypt',
    adminUrl: 'https://example.com/egypt/admin',
  });
  assert.deepEqual(buildPortalShareLinks('https://example.com', 'USA'), {
    userUrl: 'https://example.com/usa',
    adminUrl: 'https://example.com/usa/admin',
  });
  assert.equal(getPortalDisplayCode('Egypt'), 'EGYPT2026');
  assert.equal(getPortalDisplayCode('USA'), 'ANCHORAG2026');
});

test('validateAdminPin, validatePortalAccessCode, and Egypt feature flags work accurately', () => {
  assert.equal(validateAdminPin('1234').valid, true);
  assert.equal(validateAdminPin('98765432').valid, true);
  assert.equal(validateAdminPin('123').valid, false);
  assert.equal(validateAdminPin('12ab').valid, false);
  assert.equal(validateAdminPin('123456789').valid, false);

  assert.equal(validatePortalAccessCode('4567').valid, true);
  assert.equal(validatePortalAccessCode('EGYPT-99').valid, true);
  assert.equal(validatePortalAccessCode('ab').valid, false);
  assert.equal(validatePortalAccessCode('bad code!').valid, false);

  assert.equal(isEgyptFeaturesDisabled('Egypt'), true);
  assert.equal(isEgyptFeaturesDisabled('USA'), false);
});
