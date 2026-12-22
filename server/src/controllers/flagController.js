import FeatureFlag from '../models/FeatureFlag.js';
import FlagAuditLog from '../models/FlagAuditLog.js';
import { AppError } from '../middleware/errorHandler.js';
import { evaluateFlagForUser } from '../services/flagEvaluator.js';

const VALID_ENVIRONMENTS = ['development', 'staging', 'production'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toPlainEnvRule(rule) {
  if (!rule) {
    return { enabled: false, rolloutPercentage: 0, allowList: [] };
  }
  return {
    enabled: Boolean(rule.enabled),
    rolloutPercentage: Number(rule.rolloutPercentage ?? 0),
    allowList: Array.isArray(rule.allowList) ? [...rule.allowList] : [],
  };
}

/**
 * GET /api/flags
 */
export async function listFlags(req, res, next) {
  try {
    const { search, environment, enabled, includeArchived } = req.query;
    const filter = {};
    const andClauses = [];

    if (includeArchived !== 'true') {
      filter.archived = false;
    }

    if (typeof search === 'string' && search.trim().length > 0) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      andClauses.push({ $or: [{ key: regex }, { name: regex }, { tags: regex }] });
    }

    if (environment && VALID_ENVIRONMENTS.includes(environment)) {
      if (enabled === 'true' || enabled === 'false') {
        filter[`environments.${environment}.enabled`] = enabled === 'true';
      }
    } else if (enabled === 'true' || enabled === 'false') {
      const boolVal = enabled === 'true';
      andClauses.push({
        $or: [
          { 'environments.development.enabled': boolVal },
          { 'environments.staging.enabled': boolVal },
          { 'environments.production.enabled': boolVal },
        ],
      });
    }

    if (andClauses.length > 0) {
      filter.$and = andClauses;
    }

    const [flags, totalFlags, prodEnabled, gradualRollouts, totalAuditEvents] =
      await Promise.all([
        FeatureFlag.find(filter).sort({ updatedAt: -1 }),
        FeatureFlag.countDocuments({ archived: false }),
        FeatureFlag.countDocuments({
          archived: false,
          'environments.production.enabled': true,
        }),
        FeatureFlag.countDocuments({
          archived: false,
          $or: VALID_ENVIRONMENTS.map((env) => ({
            [`environments.${env}.enabled`]: true,
            [`environments.${env}.rolloutPercentage`]: { $gt: 0, $lt: 100 },
          })),
        }),
        FlagAuditLog.countDocuments(),
      ]);

    res.status(200).json({
      success: true,
      data: {
        flags,
        summary: {
          totalFlags,
          prodEnabled,
          gradualRollouts,
          totalAuditEvents,
        },
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/flags/:id
 */
export async function getFlagById(req, res, next) {
  try {
    const flag = await FeatureFlag.findById(req.params.id);
    if (!flag) {
      throw new AppError('Feature flag not found', 404, 'FLAG_NOT_FOUND');
    }

    const auditLogs = await FlagAuditLog.find({ flagId: flag._id })
      .sort({ createdAt: -1 })
      .limit(25);

    res.status(200).json({
      success: true,
      data: {
        flag,
        auditLogs,
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/flags
 */
export async function createFlag(req, res, next) {
  try {
    const { key, name, description, owner, tags, environments, actor } = req.body;

    const flag = await FeatureFlag.create({
      key,
      name,
      description,
      owner,
      tags,
      environments,
    });

    const auditLog = await FlagAuditLog.create({
      flagId: flag._id,
      flagKey: flag.key,
      environment: 'all',
      action: 'CREATED',
      actor: actor?.trim() || 'admin@flagforge.dev',
      summary: `Created feature flag '${flag.key}'`,
      previousState: null,
      newState: flag.environments.toObject ? flag.environments.toObject() : flag.environments,
    });

    res.status(201).json({
      success: true,
      data: {
        flag,
        auditLog,
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/flags/:id/environments/:environment
 */
export async function updateEnvironmentRule(req, res, next) {
  try {
    const { id, environment } = req.params;
    const { enabled, rolloutPercentage, allowList, actor } = req.body;

    const flag = await FeatureFlag.findById(id);
    if (!flag) {
      throw new AppError('Feature flag not found', 404, 'FLAG_NOT_FOUND');
    }

    const previousState = toPlainEnvRule(flag.environments?.[environment]);
    const cleanAllowList = [...new Set(allowList.map((item) => item.trim()))];
    const newState = {
      enabled,
      rolloutPercentage,
      allowList: cleanAllowList,
    };

    flag.environments[environment] = newState;
    await flag.save();

    const auditLog = await FlagAuditLog.create({
      flagId: flag._id,
      flagKey: flag.key,
      environment,
      action: 'RULE_UPDATED',
      actor: actor?.trim() || 'admin@flagforge.dev',
      summary: `Updated ${environment} rule (enabled=${enabled}, rollout=${rolloutPercentage}%, allowList=${cleanAllowList.length})`,
      previousState,
      newState,
    });

    res.status(200).json({
      success: true,
      data: {
        flag,
        auditLog,
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/flags/:id/rollback/:auditId
 */
export async function rollbackFlag(req, res, next) {
  try {
    const { id, auditId } = req.params;
    const actor = req.body?.actor?.trim() || 'admin@flagforge.dev';

    const [flag, targetAudit] = await Promise.all([
      FeatureFlag.findById(id),
      FlagAuditLog.findById(auditId),
    ]);

    if (!flag) {
      throw new AppError('Feature flag not found', 404, 'FLAG_NOT_FOUND');
    }

    if (!targetAudit || targetAudit.flagId.toString() !== flag._id.toString()) {
      throw new AppError('Audit log entry not found for this flag', 404, 'AUDIT_NOT_FOUND');
    }

    if (!targetAudit.previousState) {
      throw new AppError(
        'Cannot roll back an entry with no previousState snapshot',
        400,
        'CANNOT_ROLLBACK'
      );
    }

    const env = targetAudit.environment;
    let currentState;

    if (env === 'all') {
      currentState = flag.environments.toObject
        ? flag.environments.toObject()
        : flag.environments;
      flag.environments = targetAudit.previousState;
    } else {
      currentState = toPlainEnvRule(flag.environments?.[env]);
      flag.environments[env] = toPlainEnvRule(targetAudit.previousState);
    }

    await flag.save();

    const auditLog = await FlagAuditLog.create({
      flagId: flag._id,
      flagKey: flag.key,
      environment: env,
      action: 'ROLLED_BACK',
      actor,
      summary: `Rolled back ${env} configuration from audit ${targetAudit._id}`,
      previousState: currentState,
      newState: targetAudit.previousState,
    });

    res.status(200).json({
      success: true,
      data: {
        flag,
        auditLog,
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/flags/:id
 */
export async function archiveFlag(req, res, next) {
  try {
    const flag = await FeatureFlag.findById(req.params.id);
    if (!flag) {
      throw new AppError('Feature flag not found', 404, 'FLAG_NOT_FOUND');
    }

    const previousState = { archived: flag.archived };
    flag.archived = true;
    await flag.save();

    const auditLog = await FlagAuditLog.create({
      flagId: flag._id,
      flagKey: flag.key,
      environment: 'all',
      action: 'ARCHIVED',
      actor: req.body?.actor?.trim() || 'admin@flagforge.dev',
      summary: `Archived feature flag '${flag.key}'`,
      previousState,
      newState: { archived: true },
    });

    res.status(200).json({
      success: true,
      data: {
        flag,
        auditLog,
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/flags/evaluate
 */
export async function evaluateFlag(req, res, next) {
  try {
    const { flagKey, environment, userId } = req.body;
    const normalizedKey = flagKey.trim().toLowerCase();
    const normalizedUserId = userId.trim();

    const flag = await FeatureFlag.findOne({ key: normalizedKey });
    if (!flag) {
      throw new AppError(
        `Feature flag '${normalizedKey}' not found`,
        404,
        'FLAG_NOT_FOUND'
      );
    }

    const result = evaluateFlagForUser(flag, environment, normalizedUserId);
    const rolloutPercentage =
      flag.environments?.[environment]?.rolloutPercentage ?? 0;

    res.status(200).json({
      success: true,
      data: {
        flagKey: flag.key,
        environment,
        userId: normalizedUserId,
        enabled: result.enabled,
        reason: result.reason,
        bucket: result.bucket,
        rolloutPercentage,
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
}
