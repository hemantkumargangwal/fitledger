const Member = require('../models/Member');
const { startOfToday } = require('../utils/startOfToday');

const statusSyncFilters = (gymId, now = new Date()) => {
  const today = startOfToday(now);
  const scope = gymId ? { gymId } : { gymId: { $exists: true } };
  return {
    toExpired: { ...scope, status: 'active', expiryDate: { $lt: today } },
    toActive: { ...scope, status: 'expired', expiryDate: { $gte: today } },
  };
};

// Pass a gymId to sync one gym, or nothing to sync every gym (scheduler).
const syncMemberStatuses = async (gymId, now = new Date()) => {
  const { toExpired, toActive } = statusSyncFilters(gymId, now);
  const [expired, reactivated] = await Promise.all([
    Member.updateMany(toExpired, { $set: { status: 'expired' } }),
    Member.updateMany(toActive, { $set: { status: 'active' } }),
  ]);
  return { expiredCount: expired.modifiedCount, reactivatedCount: reactivated.modifiedCount };
};

module.exports = { startOfToday, statusSyncFilters, syncMemberStatuses };
