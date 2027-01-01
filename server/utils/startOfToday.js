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

module.exports = { startOfToday };
