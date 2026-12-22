import FlagAuditLog from '../models/FlagAuditLog.js';

/**
 * GET /api/audits
 * List recent audit logs across all flags with optional ?environment= and ?action= filters.
 */
export async function listAudits(req, res, next) {
  try {
    const { environment, action, limit = 50 } = req.query;
    const filter = {};

    if (environment) {
      filter.environment = environment;
    }

    if (action) {
      filter.action = action;
    }

    const parsedLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);

    const audits = await FlagAuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(parsedLimit);

    res.status(200).json({
      success: true,
      data: {
        audits,
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
}
