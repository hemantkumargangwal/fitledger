const Member = require('../models/Member');

// Start of "today" in the gym's timezone, expressed the same way the expiry
// reminder job builds its day windows (calendar date at UTC midnight).
// A membership stays active through its expiry date and becomes expired the
// next day, so the "expires today" reminder still finds an active member.
const startOfToday = (now = new Date(), timeZone = process.env.EMAIL_TIMEZONE || 'Asia/Kolkata') => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now).filter((part) => ['year', 'month', 'day'].includes(part.type)).map((part) => [part.type, Number(part.value)]));
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
};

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
