const mongoose = require('mongoose');

const gymSchema = new mongoose.Schema({
  gymName: {
    type: String,
    required: true,
    trim: true
  },
  ownerName: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  phone: {
    type: String,
    trim: true
  },
  phoneNormalized: {
    type: String,
    trim: true,
    index: true
  },
  address: {
    type: String,
    trim: true
  },
  logoUrl: {
    type: String,
    trim: true
  },
  website: {
    type: String,
    trim: true
  },
  emailSignature: {
    type: String,
    trim: true,
    maxlength: 500
  },
  trialStartsAt: {
    type: Date,
    default: Date.now
  },
  trialEndsAt: {
    type: Date,
    default: () => {
      const trialEndsAt = new Date();
      trialEndsAt.setDate(trialEndsAt.getDate() + 30);
      return trialEndsAt;
    }
  },
  // Last member code number handed out; see buildMemberCode.
  memberCodeCounter: {
    type: Number
  },
  trialDurationDays: {
    type: Number,
    default: 30
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

gymSchema.pre('save', function(next) {
  if (this.isModified('phone')) {
    this.phoneNormalized = (this.phone || '').replace(/\D/g, '');
  }
  next();
});

module.exports = mongoose.model('Gym', gymSchema);
