import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import FeatureFlag from '../models/FeatureFlag.js';
import FlagAuditLog from '../models/FlagAuditLog.js';

const SEED_FLAGS = [
  {
    key: 'new-checkout-flow',
    name: 'New Checkout Flow',
    description: 'Single-page checkout experience with express Apple Pay and Google Pay.',
    owner: 'payments-team@flagforge.dev',
    tags: ['payments', 'checkout', 'revenue'],
    archived: false,
    environments: {
      development: {
        enabled: true,
        rolloutPercentage: 100,
        allowList: ['user_dev_1', 'user_qa_lead'],
      },
      staging: {
        enabled: true,
        rolloutPercentage: 50,
        allowList: ['user_qa_lead', 'user_pm_1'],
      },
      production: {
        enabled: true,
        rolloutPercentage: 25,
        allowList: ['user_canary_001', 'user_vip_42'],
      },
    },
  },
  {
    key: 'ai-log-summarizer',
    name: 'AI Log Summarizer',
    description: 'Generates concise root-cause summaries for incident log clusters.',
    owner: 'platform-ai@flagforge.dev',
    tags: ['ai', 'observability', 'beta'],
    archived: false,
    environments: {
      development: {
        enabled: true,
        rolloutPercentage: 100,
        allowList: [],
      },
      staging: {
        enabled: true,
        rolloutPercentage: 75,
        allowList: ['user_sre_1'],
      },
      production: {
        enabled: true,
        rolloutPercentage: 10,
        allowList: ['user_enterprise_acme'],
      },
    },
  },
  {
    key: 'dark-mode-v2',
    name: 'Dark Mode V2',
    description: 'High-contrast slate palette with improved syntax token legibility.',
    owner: 'design-systems@flagforge.dev',
    tags: ['ui', 'theme', 'accessibility'],
    archived: false,
    environments: {
      development: {
        enabled: true,
        rolloutPercentage: 100,
        allowList: [],
      },
      staging: {
        enabled: true,
        rolloutPercentage: 100,
        allowList: [],
      },
      production: {
        enabled: true,
        rolloutPercentage: 100,
        allowList: [],
      },
    },
  },
  {
    key: 'rate-limit-strict',
    name: 'Strict API Rate Limiter',
    description: 'Enforces tighter sliding-window burst limits on public evaluation endpoints.',
    owner: 'security@flagforge.dev',
    tags: ['security', 'infra', 'rate-limit'],
    archived: false,
    environments: {
      development: {
        enabled: false,
        rolloutPercentage: 0,
        allowList: [],
      },
      staging: {
        enabled: true,
        rolloutPercentage: 50,
        allowList: ['user_loadtest_bot'],
      },
      production: {
        enabled: false,
        rolloutPercentage: 0,
        allowList: [],
      },
    },
  },
  {
    key: 'beta-webhook-v3',
    name: 'Webhook Dispatcher V3',
    description: 'Signed HMAC-SHA256 webhook delivery with exponential backoff retries.',
    owner: 'integrations@flagforge.dev',
    tags: ['webhooks', 'integrations', 'beta'],
    archived: false,
    environments: {
      development: {
        enabled: true,
        rolloutPercentage: 100,
        allowList: ['user_partner_test'],
      },
      staging: {
        enabled: true,
        rolloutPercentage: 20,
        allowList: ['user_partner_sandbox'],
      },
      production: {
        enabled: false,
        rolloutPercentage: 0,
        allowList: ['user_partner_early'],
      },
    },
  },
];

async function runSeed() {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.FLAGFORGE_ALLOW_PRODUCTION_SEED !== 'true'
  ) {
    console.error(
      'Refusing to run seed in production. Set FLAGFORGE_ALLOW_PRODUCTION_SEED=true to override.'
    );
    process.exit(1);
  }

  await connectDB();

  let insertedCount = 0;
  let auditInsertedCount = 0;

  for (const flagData of SEED_FLAGS) {
    const existing = await FeatureFlag.findOne({ key: flagData.key });

    const flag = await FeatureFlag.findOneAndUpdate(
      { key: flagData.key },
      { $setOnInsert: flagData },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    if (!existing) {
      insertedCount += 1;
    }

    const existingAudit = await FlagAuditLog.findOne({
      flagId: flag._id,
      action: 'CREATED',
    });

    if (!existingAudit) {
      await FlagAuditLog.create({
        flagId: flag._id,
        flagKey: flag.key,
        environment: 'all',
        action: 'CREATED',
        actor: 'seed@flagforge.dev',
        summary: `Seeded initial configuration for '${flag.key}'`,
        previousState: null,
        newState: flag.environments.toObject
          ? flag.environments.toObject()
          : flag.environments,
      });
      auditInsertedCount += 1;
    }
  }

  console.log(
    `Seed complete: ${insertedCount} new flags inserted (${SEED_FLAGS.length} total checked), ${auditInsertedCount} initial audit logs created.`
  );

  await mongoose.disconnect();
}

runSeed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
