import mongoose from 'mongoose';

const flagAuditLogSchema = new mongoose.Schema({
  flagId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FeatureFlag',
    required: [true, 'flagId is required'],
    index: true,
  },
  flagKey: {
    type: String,
    required: [true, 'flagKey is required'],
  },
  environment: {
    type: String,
    enum: ['development', 'staging', 'production', 'all'],
    required: [true, 'environment is required'],
  },
  action: {
    type: String,
    enum: ['CREATED', 'RULE_UPDATED', 'ROLLED_BACK', 'ARCHIVED'],
    required: [true, 'action is required'],
  },
  actor: {
    type: String,
    default: 'admin@flagforge.dev',
  },
  summary: {
    type: String,
    required: [true, 'summary is required'],
  },
  previousState: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  newState: {
    type: mongoose.Schema.Types.Mixed,
    required: [true, 'newState is required'],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

flagAuditLogSchema.index({ flagId: 1, createdAt: -1 });

const FlagAuditLog = mongoose.model('FlagAuditLog', flagAuditLogSchema);

export default FlagAuditLog;
