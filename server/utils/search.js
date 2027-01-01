// Turns user search text into a safe, literal pattern for Mongo $regex.
// Without escaping, input such as "+91" or "(" throws a server error and
// crafted patterns can slow the database (ReDoS).
const MAX_SEARCH_LENGTH = 100;

const escapeRegex = (value) => String(value ?? '')
  .trim()
  .slice(0, MAX_SEARCH_LENGTH)
  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { escapeRegex, MAX_SEARCH_LENGTH };
