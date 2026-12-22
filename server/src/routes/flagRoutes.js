import { Router } from 'express';
import {
  listFlags,
  getFlagById,
  createFlag,
  updateEnvironmentRule,
  rollbackFlag,
  archiveFlag,
  evaluateFlag,
} from '../controllers/flagController.js';
import {
  validateObjectId,
  validateFlagCreate,
  validateEnvironmentRuleUpdate,
  validateEvaluatePayload,
} from '../middleware/validateRequest.js';

const router = Router();

router.post('/evaluate', validateEvaluatePayload, evaluateFlag);

router.get('/', listFlags);
router.post('/', validateFlagCreate, createFlag);

router.get('/:id', validateObjectId('id'), getFlagById);
router.delete('/:id', validateObjectId('id'), archiveFlag);

router.patch(
  '/:id/environments/:environment',
  validateObjectId('id'),
  validateEnvironmentRuleUpdate,
  updateEnvironmentRule
);

router.post(
  '/:id/rollback/:auditId',
  validateObjectId('id'),
  validateObjectId('auditId'),
  rollbackFlag
);

export default router;
