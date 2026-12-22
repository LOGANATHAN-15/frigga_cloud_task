import mongoose from 'mongoose';

const environmentRuleSchema = new mongoose.Schema(
  {
    enabled: {
      type: Boolean,
      default: false,
    },
    rolloutPercentage: {
      type: Number,
      default: 0,
      min: [0, 'rolloutPercentage cannot be less than 0'],
      max: [100, 'rolloutPercentage cannot exceed 100'],
    },
    allowList: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const featureFlagSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Flag key is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[a-z0-9-_]+$/,
        'Flag key must contain only lowercase letters, numbers, hyphens, and underscores',
      ],
    },
    name: {
      type: String,
      required: [true, 'Flag name is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    owner: {
      type: String,
      required: [true, 'Flag owner is required'],
      trim: true,
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
        },
      ],
      default: [],
    },
    archived: {
      type: Boolean,
      default: false,
    },
    environments: {
      development: {
        type: environmentRuleSchema,
        default: () => ({}),
      },
      staging: {
        type: environmentRuleSchema,
        default: () => ({}),
      },
      production: {
        type: environmentRuleSchema,
        default: () => ({}),
      },
    },
  },
  {
    timestamps: true,
  }
);

featureFlagSchema.index({ archived: 1, updatedAt: -1 });

const FeatureFlag = mongoose.model('FeatureFlag', featureFlagSchema);

export default FeatureFlag;
