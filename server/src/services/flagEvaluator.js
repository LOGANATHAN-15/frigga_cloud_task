import { createHash } from 'node:crypto';

/**
 * Deterministically compute a stable bucket (0-99) for a flagKey, environment, and userId.
 */
function computeBucket(flagKey, environment, userId) {
  const digest = createHash('sha256')
    .update(`${flagKey}:${environment}:${userId}`)
    .digest('hex');
  return parseInt(digest.slice(0, 8), 16) % 100;
}

/**
 * Deterministically evaluate a feature flag for a given environment and userId.
 *
 * Precedence:
 * 1. Flag archived -> FLAG_ARCHIVED (bucket: null)
 * 2. Allowlist match -> ALLOWLIST_MATCH
 * 3. Environment disabled or rolloutPercentage === 0 -> ENV_DISABLED
 * 4. bucket < rolloutPercentage -> PERCENTAGE_ROLLOUT_MATCH
 * 5. Otherwise -> OUTSIDE_ROLLOUT_BUCKET
 */
export function evaluateFlagForUser(flag, environment, userId) {
  if (flag.archived) {
    return {
      enabled: false,
      reason: 'FLAG_ARCHIVED',
      bucket: null,
    };
  }

  const envConfig = flag.environments?.[environment] || {
    enabled: false,
    rolloutPercentage: 0,
    allowList: [],
  };

  const bucket = computeBucket(flag.key, environment, userId);
  const allowList = Array.isArray(envConfig.allowList) ? envConfig.allowList : [];

  if (allowList.includes(userId)) {
    return {
      enabled: true,
      reason: 'ALLOWLIST_MATCH',
      bucket,
    };
  }

  if (!envConfig.enabled || envConfig.rolloutPercentage === 0) {
    return {
      enabled: false,
      reason: 'ENV_DISABLED',
      bucket,
    };
  }

  if (bucket < envConfig.rolloutPercentage) {
    return {
      enabled: true,
      reason: 'PERCENTAGE_ROLLOUT_MATCH',
      bucket,
    };
  }

  return {
    enabled: false,
    reason: 'OUTSIDE_ROLLOUT_BUCKET',
    bucket,
  };
}
