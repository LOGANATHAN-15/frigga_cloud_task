import mongoose from 'mongoose';
import { AppError } from './errorHandler.js';

const VALID_ENVIRONMENTS = ['development', 'staging', 'production'];
const KEY_REGEX = /^[a-z0-9-_]+$/;

function validateEnvironmentRuleObject(rule, envName) {
  if (typeof rule !== 'object' || rule === null || Array.isArray(rule)) {
    return `environments.${envName} must be an object`;
  }
  if (rule.enabled !== undefined && typeof rule.enabled !== 'boolean') {
    return `environments.${envName}.enabled must be a boolean`;
  }
  if (rule.rolloutPercentage !== undefined) {
    if (
      typeof rule.rolloutPercentage !== 'number' ||
      Number.isNaN(rule.rolloutPercentage) ||
      rule.rolloutPercentage < 0 ||
      rule.rolloutPercentage > 100
    ) {
      return `environments.${envName}.rolloutPercentage must be a number between 0 and 100`;
    }
  }
  if (rule.allowList !== undefined) {
    if (
      !Array.isArray(rule.allowList) ||
      rule.allowList.some((id) => typeof id !== 'string' || id.trim().length === 0)
    ) {
      return `environments.${envName}.allowList must be an array of non-empty strings`;
    }
  }
  return null;
}

/**
 * Middleware factory to validate that a route parameter is a valid MongoDB ObjectId.
 */
export function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      return next(
        new AppError(
          `Invalid ${paramName}: ${value}`,
          400,
          'INVALID_OBJECT_ID',
          { param: paramName, value }
        )
      );
    }
    return next();
  };
}

/**
 * Validate payload for POST /api/flags.
 */
export function validateFlagCreate(req, _res, next) {
  const { key, name, owner, environments } = req.body || {};
  const details = [];

  if (typeof key !== 'string' || key.trim().length === 0) {
    details.push({ field: 'key', message: 'key is required' });
  } else {
    const normalizedKey = key.trim().toLowerCase();
    if (!KEY_REGEX.test(normalizedKey)) {
      details.push({
        field: 'key',
        message: 'key must match /^[a-z0-9-_]+$/',
      });
    }
  }

  if (typeof name !== 'string' || name.trim().length === 0) {
    details.push({ field: 'name', message: 'name must be a non-empty string' });
  }

  if (typeof owner !== 'string' || owner.trim().length === 0) {
    details.push({ field: 'owner', message: 'owner must be a non-empty string' });
  }

  if (environments !== undefined) {
    if (typeof environments !== 'object' || environments === null || Array.isArray(environments)) {
      details.push({ field: 'environments', message: 'environments must be an object' });
    } else {
      for (const [envName, rule] of Object.entries(environments)) {
        if (!VALID_ENVIRONMENTS.includes(envName)) {
          details.push({
            field: `environments.${envName}`,
            message: `Invalid environment '${envName}'. Allowed: ${VALID_ENVIRONMENTS.join(', ')}`,
          });
        } else {
          const errMsg = validateEnvironmentRuleObject(rule, envName);
          if (errMsg) {
            details.push({ field: `environments.${envName}`, message: errMsg });
          }
        }
      }
    }
  }

  if (details.length > 0) {
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  return next();
}

/**
 * Validate params and body for PATCH /api/flags/:id/environments/:environment.
 */
export function validateEnvironmentRuleUpdate(req, _res, next) {
  const { environment } = req.params;
  const { enabled, rolloutPercentage, allowList, actor } = req.body || {};
  const details = [];

  if (!VALID_ENVIRONMENTS.includes(environment)) {
    details.push({
      field: 'environment',
      message: `environment must be one of: ${VALID_ENVIRONMENTS.join(', ')}`,
    });
  }

  if (typeof enabled !== 'boolean') {
    details.push({ field: 'enabled', message: 'enabled must be a boolean' });
  }

  if (
    typeof rolloutPercentage !== 'number' ||
    Number.isNaN(rolloutPercentage) ||
    !Number.isFinite(rolloutPercentage) ||
    rolloutPercentage < 0 ||
    rolloutPercentage > 100
  ) {
    details.push({
      field: 'rolloutPercentage',
      message: 'rolloutPercentage must be a number between 0 and 100',
    });
  }

  if (
    !Array.isArray(allowList) ||
    allowList.some((id) => typeof id !== 'string' || id.trim().length === 0)
  ) {
    details.push({
      field: 'allowList',
      message: 'allowList must be an array of non-empty strings',
    });
  }

  if (actor !== undefined && (typeof actor !== 'string' || actor.trim().length === 0)) {
    details.push({ field: 'actor', message: 'actor must be a non-empty string if provided' });
  }

  if (details.length > 0) {
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  return next();
}

/**
 * Validate payload for POST /api/flags/evaluate.
 */
export function validateEvaluatePayload(req, _res, next) {
  const { flagKey, environment, userId } = req.body || {};
  const details = [];

  if (typeof flagKey !== 'string' || flagKey.trim().length === 0) {
    details.push({ field: 'flagKey', message: 'flagKey must be a non-empty string' });
  }

  if (!VALID_ENVIRONMENTS.includes(environment)) {
    details.push({
      field: 'environment',
      message: `environment must be one of: ${VALID_ENVIRONMENTS.join(', ')}`,
    });
  }

  if (typeof userId !== 'string' || userId.trim().length === 0) {
    details.push({ field: 'userId', message: 'userId must be a non-empty string' });
  }

  if (details.length > 0) {
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  return next();
}
