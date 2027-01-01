// Member codes look like "<3-letter gym prefix><number>", e.g. "alp12".
const memberCodePrefix = (gymName) => String(gymName || '')
  .trim()
  .replace(/[^a-zA-Z0-9]/g, '')
  .slice(0, 3)
  .toLowerCase() || 'fit';

// Highest number already used with this prefix, so a new per-gym counter
// starts after every existing code and never hands out a code twice.
const highestCodeNumber = (codes = [], prefix) => {
  const pattern = new RegExp(`^${prefix}(\\d+)$`, 'i');
  return codes.reduce((max, code) => {
    const match = pattern.exec(String(code || ''));
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
};

module.exports = { memberCodePrefix, highestCodeNumber };
