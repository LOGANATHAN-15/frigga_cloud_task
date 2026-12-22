import { Router } from 'express';
import { listAudits } from '../controllers/auditController.js';

const router = Router();

router.get('/', listAudits);

export default router;
