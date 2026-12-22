import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFlagForUser } from '../services/flagEvaluator.js';

function makeFlag(overrides = {}) {
  return {
    key: 'new-checkout-flow',
    archived: false,
    environments: {
      development: { enabled: true, rolloutPercentage: 100, allowList: [] },
      staging: { enabled: true, rolloutPercentage: 50, allowList: [] },
      production: {
        enabled: true,
        rolloutPercentage: 25,
        allowList: ['vip_user_1'],
      },
    },
    ...overrides,
  };
}

describe('evaluateFlagForUser', () => {
  it('returns FLAG_ARCHIVED with null bucket when flag is archived', () => {
    const flag = makeFlag({ archived: true });
    const result = evaluateFlagForUser(flag, 'production', 'vip_user_1');
    assert.deepEqual(result, {
      enabled: false,
      reason: 'FLAG_ARCHIVED',
      bucket: null,
    });
  });

  it('returns ALLOWLIST_MATCH even when environment is disabled', () => {
    const flag = makeFlag({
      environments: {
        production: {
          enabled: false,
          rolloutPercentage: 0,
          allowList: ['vip_user_1'],
        },
      },
    });
    const result = evaluateFlagForUser(flag, 'production', 'vip_user_1');
    assert.equal(result.enabled, true);
    assert.equal(result.reason, 'ALLOWLIST_MATCH');
    assert.equal(typeof result.bucket, 'number');
    assert.ok(result.bucket >= 0 && result.bucket <= 99);
  });

  it('returns ENV_DISABLED when enabled is false or rolloutPercentage is 0', () => {
    const disabledFlag = makeFlag({
      environments: {
        production: { enabled: false, rolloutPercentage: 100, allowList: [] },
      },
    });
    const r1 = evaluateFlagForUser(disabledFlag, 'production', 'user_123');
    assert.equal(r1.enabled, false);
    assert.equal(r1.reason, 'ENV_DISABLED');

    const zeroFlag = makeFlag({
      environments: {
        production: { enabled: true, rolloutPercentage: 0, allowList: [] },
      },
    });
    const r2 = evaluateFlagForUser(zeroFlag, 'production', 'user_123');
    assert.equal(r2.enabled, false);
    assert.equal(r2.reason, 'ENV_DISABLED');
  });

  it('produces deterministic buckets across repeated calls and distinguishes inside vs outside rollout', () => {
    const baseFlag = makeFlag({
      environments: {
        production: { enabled: true, rolloutPercentage: 100, allowList: [] },
      },
    });
    const first = evaluateFlagForUser(baseFlag, 'production', 'user_abc');
    const second = evaluateFlagForUser(baseFlag, 'production', 'user_abc');
    assert.equal(first.bucket, second.bucket);
    assert.equal(first.enabled, true);
    assert.equal(first.reason, 'PERCENTAGE_ROLLOUT_MATCH');

    const boundaryFlag = makeFlag({
      environments: {
        production: {
          enabled: true,
          rolloutPercentage: first.bucket,
          allowList: [],
        },
      },
    });
    const outside = evaluateFlagForUser(boundaryFlag, 'production', 'user_abc');
    assert.equal(outside.enabled, false);
    assert.equal(outside.reason, 'OUTSIDE_ROLLOUT_BUCKET');
  });
});
