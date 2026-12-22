import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../app.js';
import FeatureFlag from '../models/FeatureFlag.js';
import FlagAuditLog from '../models/FlagAuditLog.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/flagforge';

describe('FlagForge MongoDB-backed API Integration Tests', () => {
  let server;
  let baseUrl;
  const createdFlagIds = [];
  const uniqueSuffix = Date.now().toString(36);

  before(async () => {
    await mongoose.connect(MONGO_URI);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (createdFlagIds.length > 0) {
      await FlagAuditLog.deleteMany({ flagId: { $in: createdFlagIds } });
      await FeatureFlag.deleteMany({ _id: { $in: createdFlagIds } });
    }
    await new Promise((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
    await mongoose.disconnect();
  });

  async function api(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const body = await res.json();
    return { status: res.status, body };
  }

  it('rejects invalid slug keys (400), malformed ObjectIds (400), duplicate keys (409), and out-of-range rolloutPercentage (400)', async () => {
    // 1. Invalid slug key
    const invalidSlug = await api('/api/flags', {
      method: 'POST',
      body: JSON.stringify({
        key: 'Invalid Key!',
        name: 'Bad Key Flag',
        owner: 'test@flagforge.dev',
      }),
    });
    assert.equal(invalidSlug.status, 400);
    assert.equal(invalidSlug.body.success, false);
    assert.equal(invalidSlug.body.error.code, 'VALIDATION_ERROR');

    // 2. Malformed ObjectId
    const badId = await api('/api/flags/not-a-valid-object-id');
    assert.equal(badId.status, 400);
    assert.equal(badId.body.error.code, 'INVALID_OBJECT_ID');

    // 3. Create a valid flag, then attempt duplicate key -> 409
    const dupKey = `int-dup-flag-${uniqueSuffix}`;
    const created = await api('/api/flags', {
      method: 'POST',
      body: JSON.stringify({
        key: dupKey,
        name: 'Duplicate Test Flag',
        owner: 'test@flagforge.dev',
      }),
    });
    assert.equal(created.status, 201);
    createdFlagIds.push(created.body.data.flag._id);

    const duplicate = await api('/api/flags', {
      method: 'POST',
      body: JSON.stringify({
        key: dupKey,
        name: 'Duplicate Test Flag 2',
        owner: 'test@flagforge.dev',
      }),
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.code, 'DUPLICATE_KEY');

    // 4. Out-of-range rolloutPercentage (150) -> 400
    const badRollout = await api(
      `/api/flags/${created.body.data.flag._id}/environments/production`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          enabled: true,
          rolloutPercentage: 150,
          allowList: [],
        }),
      }
    );
    assert.equal(badRollout.status, 400);
    assert.equal(badRollout.body.error.code, 'VALIDATION_ERROR');
  });

  it('supports full flag lifecycle, filtering, environment rule updates, audit logging, and rollback', async () => {
    const flagKey = `int-lifecycle-${uniqueSuffix}`;
    const createRes = await api('/api/flags', {
      method: 'POST',
      body: JSON.stringify({
        key: flagKey,
        name: 'Lifecycle Integration Flag',
        description: 'Tests create, filter, patch, and rollback',
        owner: 'qa@flagforge.dev',
        tags: ['integration', 'lifecycle'],
      }),
    });
    assert.equal(createRes.status, 201);
    const flagId = createRes.body.data.flag._id;
    createdFlagIds.push(flagId);

    assert.equal(createRes.body.data.auditLog.action, 'CREATED');

    // Verify GET /api/flags/:id includes initial CREATED audit log
    const detail1 = await api(`/api/flags/${flagId}`);
    assert.equal(detail1.status, 200);
    assert.equal(detail1.body.data.auditLogs.length, 1);
    assert.equal(detail1.body.data.auditLogs[0].action, 'CREATED');

    // Update production rule
    const patchRes = await api(`/api/flags/${flagId}/environments/production`, {
      method: 'PATCH',
      body: JSON.stringify({
        enabled: true,
        rolloutPercentage: 60,
        allowList: ['user_alpha'],
        actor: 'release-bot@flagforge.dev',
      }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.flag.environments.production.enabled, true);
    assert.equal(patchRes.body.data.flag.environments.production.rolloutPercentage, 60);
    assert.deepEqual(patchRes.body.data.flag.environments.production.allowList, ['user_alpha']);

    const ruleAudit = patchRes.body.data.auditLog;
    assert.equal(ruleAudit.action, 'RULE_UPDATED');
    assert.equal(ruleAudit.previousState.enabled, false);
    assert.equal(ruleAudit.previousState.rolloutPercentage, 0);
    assert.equal(ruleAudit.newState.enabled, true);
    assert.equal(ruleAudit.newState.rolloutPercentage, 60);

    // Filter GET /api/flags by search + environment + enabled
    const listRes = await api(
      `/api/flags?search=${encodeURIComponent(flagKey)}&environment=production&enabled=true`
    );
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.flags.length, 1);
    assert.equal(listRes.body.data.flags[0]._id, flagId);

    // Roll back using ruleAudit._id
    const rollbackRes = await api(`/api/flags/${flagId}/rollback/${ruleAudit._id}`, {
      method: 'POST',
      body: JSON.stringify({ actor: 'sre@flagforge.dev' }),
    });
    assert.equal(rollbackRes.status, 200);
    assert.equal(rollbackRes.body.data.flag.environments.production.enabled, false);
    assert.equal(rollbackRes.body.data.flag.environments.production.rolloutPercentage, 0);
    assert.deepEqual(rollbackRes.body.data.flag.environments.production.allowList, []);
    assert.equal(rollbackRes.body.data.auditLog.action, 'ROLLED_BACK');
  });

  it('evaluates allowlist at 0%, disabled env, deterministic percentage rollout, and archived state', async () => {
    const flagKey = `int-eval-${uniqueSuffix}`;
    const createRes = await api('/api/flags', {
      method: 'POST',
      body: JSON.stringify({
        key: flagKey,
        name: 'Evaluation Integration Flag',
        owner: 'eval@flagforge.dev',
        environments: {
          production: {
            enabled: false,
            rolloutPercentage: 0,
            allowList: ['vip_user'],
          },
        },
      }),
    });
    assert.equal(createRes.status, 201);
    const flagId = createRes.body.data.flag._id;
    createdFlagIds.push(flagId);

    // 1. Allowlist match even at 0% and disabled
    const allowEval = await api('/api/flags/evaluate', {
      method: 'POST',
      body: JSON.stringify({
        flagKey,
        environment: 'production',
        userId: 'vip_user',
      }),
    });
    assert.equal(allowEval.status, 200);
    assert.equal(allowEval.body.data.enabled, true);
    assert.equal(allowEval.body.data.reason, 'ALLOWLIST_MATCH');

    // 2. Non-allowlisted user when env disabled -> ENV_DISABLED
    const disabledEval = await api('/api/flags/evaluate', {
      method: 'POST',
      body: JSON.stringify({
        flagKey,
        environment: 'production',
        userId: 'regular_user_1',
      }),
    });
    assert.equal(disabledEval.status, 200);
    assert.equal(disabledEval.body.data.enabled, false);
    assert.equal(disabledEval.body.data.reason, 'ENV_DISABLED');
    const stableBucket = disabledEval.body.data.bucket;
    assert.equal(typeof stableBucket, 'number');

    // 3. Set rolloutPercentage to stableBucket + 1 -> PERCENTAGE_ROLLOUT_MATCH consistently
    await api(`/api/flags/${flagId}/environments/production`, {
      method: 'PATCH',
      body: JSON.stringify({
        enabled: true,
        rolloutPercentage: Math.min(100, stableBucket + 1),
        allowList: ['vip_user'],
      }),
    });

    const inBucket1 = await api('/api/flags/evaluate', {
      method: 'POST',
      body: JSON.stringify({
        flagKey,
        environment: 'production',
        userId: 'regular_user_1',
      }),
    });
    const inBucket2 = await api('/api/flags/evaluate', {
      method: 'POST',
      body: JSON.stringify({
        flagKey,
        environment: 'production',
        userId: 'regular_user_1',
      }),
    });
    assert.equal(inBucket1.body.data.bucket, stableBucket);
    assert.equal(inBucket2.body.data.bucket, stableBucket);
    assert.equal(inBucket1.body.data.enabled, true);
    assert.equal(inBucket1.body.data.reason, 'PERCENTAGE_ROLLOUT_MATCH');

    // 4. Set rolloutPercentage to stableBucket (when > 0) or test another user if 0 -> OUTSIDE_ROLLOUT_BUCKET
    if (stableBucket > 0) {
      await api(`/api/flags/${flagId}/environments/production`, {
        method: 'PATCH',
        body: JSON.stringify({
          enabled: true,
          rolloutPercentage: stableBucket,
          allowList: ['vip_user'],
        }),
      });
      const outBucket = await api('/api/flags/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          flagKey,
          environment: 'production',
          userId: 'regular_user_1',
        }),
      });
      assert.equal(outBucket.body.data.enabled, false);
      assert.equal(outBucket.body.data.reason, 'OUTSIDE_ROLLOUT_BUCKET');
    }

    // 5. Archive flag -> FLAG_ARCHIVED
    const archiveRes = await api(`/api/flags/${flagId}`, { method: 'DELETE' });
    assert.equal(archiveRes.status, 200);
    assert.equal(archiveRes.body.data.flag.archived, true);

    const archivedEval = await api('/api/flags/evaluate', {
      method: 'POST',
      body: JSON.stringify({
        flagKey,
        environment: 'production',
        userId: 'vip_user',
      }),
    });
    assert.equal(archivedEval.status, 200);
    assert.equal(archivedEval.body.data.enabled, false);
    assert.equal(archivedEval.body.data.reason, 'FLAG_ARCHIVED');
    assert.equal(archivedEval.body.data.bucket, null);
  });
});
