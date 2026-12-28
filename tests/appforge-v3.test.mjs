import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const gradle = fs.readFileSync(new URL('../app/build.gradle', import.meta.url), 'utf8');
const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
const helperStart = html.indexOf('function madaMergeCloudData(');
const helperEnd = html.indexOf('function madaCloudSnapshot()', helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart, 'Cloud merge helpers must exist');
const helpers = new Function(html.slice(helperStart, helperEnd) + '; return { madaMergeCloudData, madaValidateCloudData };')();

test('inline JavaScript remains syntactically valid', () => {
  assert.ok(scripts.length > 0);
  for (const script of scripts) assert.doesNotThrow(() => new Function(script[1]));
});

test('release metadata and trial duration match AppForge V3', () => {
  assert.match(html, /1.6.11/);
  assert.match(gradle, /versionCode 17/);
  assert.match(gradle, /versionName '1.6.11'/);
  assert.match(sw, /mada-courses-v5/);
  assert.doesNotMatch(html, /72\s*h|72 heures|72 h/i);
  assert.match(html, /madaCloudRequest\('\/v1\/trial'/);
  assert.match(html, /expiresAt:data\.expiresAt/);
  assert.doesNotMatch(html, /Date\.now\(\)\s*\+\s*168/);
});

test('business guard binds proof to product and installation and enforces server status and 48h grace', () => {
  assert.match(html, /r\.productId!==MADA_CLOUD_PRODUCT/);
  assert.match(html, /r\.installationId!==installationId/);
  assert.match(html, /r\.lastStatusActive!==true/);
  assert.match(html, /48\*60\*60\*1000/);
  assert.match(html, /verified>now\+5\*60\*1000/);
  assert.match(html, /'exportJSON','exportCSV','exportRaw'/);
});


test('first launch requires a licence choice before entering the application', () => {
  assert.match(html, /id="licenseStartGate" class="license-gate" role="dialog"/);
  assert.match(html, /data-startup="trial"/);
  assert.match(html, /data-startup="activate"/);
  assert.match(html, /Démarrer mon essai gratuit de 7 jours/);
  assert.match(html, /async function madaInitializeStartupGate\(\)/);
  assert.match(html, /if\(!record\|\|!record\.licenseToken\)/);
  assert.match(html, /gate\.hidden=false/);
  assert.match(html, /gate\.hidden=true/);
  assert.doesNotMatch(html, /data-startup="later"|data-startup="skip"/);
});

test('first-run activation verifies server state without requiring the Cloud panel DOM', () => {
  const statusStart = html.indexOf('async function madaRefreshLicenseStatus()');
  const quotaStart = html.indexOf('async function madaCloudQuota()', statusStart);
  const quotaEnd = html.indexOf("\ndocument.addEventListener", quotaStart);
  assert.ok(statusStart >= 0 && quotaStart > statusStart);
  const statusFunction = html.slice(statusStart, quotaStart);
  const quotaFunction = html.slice(quotaStart, quotaEnd);
  assert.doesNotMatch(statusFunction, /if\(!box\)return;/);
  assert.match(statusFunction, /madaCloudRequest\('\/v1\/status'/);
  assert.match(quotaFunction, /if\(!box\)return \{deferred:true/);
  assert.doesNotMatch(quotaFunction, /Zone des quotas introuvable/);
});

test('expired or unverified entitlement exposes read-only mode and preserves exports', () => {
  assert.match(html, /MODE CONSULTATION UNIQUEMENT/);
  assert.match(html, /consulter les données existantes/);
  assert.match(html, /exporter les rapports/);
  assert.match(html, /if\(!\['exportJSON','exportCSV','exportRaw','dismissBackup','tab','quickCancel'\]\.includes\(a\)/);
  assert.match(html, /async function setField\(el\)\{\s*if\(!\(await madaBusinessGuard\(\)\)\)return;/);
  assert.match(html, /case 'exportJSON': exportJSON\(\);break/);
  assert.match(html, /case 'exportCSV': exportCSV\(\);break/);
});

test('cloud merge keeps local conflicts and appends cloud-only records recursively', () => {
  const local = {
    v: 3, settings: { budget: 100 },
    courses: [{ id: 'c1', date: '2026-01-01', items: [{ id: 'i1', name: 'Riz', qty: 2 }] }],
    models: [], products: ['riz']
  };
  const cloud = {
    v: 3, settings: { budget: 200, theme: 'dark' },
    courses: [
      { id: 'c1', date: '2026-01-02', items: [{ id: 'i1', name: 'Vary', qty: 3 }, { id: 'i2', name: 'Huile', qty: 1 }] },
      { id: 'c2', date: '2026-01-03', items: [] }
    ],
    models: [{ id: 'm1', name: 'hebdo', items: [] }],
    products: ['riz', 'huile']
  };
  const result = helpers.madaMergeCloudData(local, cloud);
  assert.equal(result.data.settings.budget, 100);
  assert.equal(result.data.settings.theme, 'dark');
  assert.equal(result.data.courses[0].date, '2026-01-01');
  assert.equal(result.data.courses[0].items.length, 2);
  assert.equal(result.data.courses.length, 2);
  assert.equal(result.data.models.length, 1);
  assert.deepEqual(result.data.products, ['riz', 'huile']);
  assert.ok(result.conflicts > 0);
  assert.ok(result.data.syncConflicts.length > 0);
  assert.equal(helpers.madaValidateCloudData(result.data), true);
});

test('cloud snapshot validation rejects malformed collections', () => {
  assert.equal(helpers.madaValidateCloudData({ courses: [], models: [] }), true);
  assert.equal(helpers.madaValidateCloudData({ courses: {}, models: [] }), false);
  assert.equal(helpers.madaValidateCloudData({ courses: [{ id: 'bad' }], models: [] }), false);
  assert.equal(helpers.madaValidateCloudData({ courses: [], models: [], products: {} }), false);
  assert.equal(helpers.madaValidateCloudData({ v: 4, courses: [], models: [] }), false);
});
