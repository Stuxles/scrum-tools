/**
 * Structured, leveled, column-aligned console logging.
 *
 * Every line (default text format):
 *   `<timestamp> <LEVEL> <[tag]> <message>`, e.g.
 *   2026-07-22 11:32:31.137 INFO  [room]             E7MNGT created (Sprint 42)
 *   2026-07-22 11:32:41.902 WARN  [rate-limit]       socket abc123 exceeded 35 events/1s
 *   2026-07-22 11:32:55.310 ERROR [handler:vote]     xyz789 TypeError: ...
 *
 * Environment variables:
 *   LOG_LEVEL  — debug | info (default) | warn | error | silent
 *   LOG_FORMAT — text (default) | json (single-line JSON for log aggregators)
 *   NO_COLOR   — non-empty value disables ANSI colors even on a TTY
 */

const LEVEL_WIDTH = 5;   // "DEBUG" and "ERROR" are the longest levels
const TAG_WIDTH   = 18;  // fits "[transfer-master]"; longer tags simply overflow

const LEVEL_RANK = Object.freeze({
  debug:  10,
  info:   20,
  warn:   30,
  error:  40,
  silent: 99,
});

const ANSI = {
  reset:  '\x1b[0m',
  dim:    '\x1b[2m',
  gray:   '\x1b[90m',
  cyan:   '\x1b[36m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
};

const LEVEL_COLOR = {
  DEBUG: ANSI.gray,
  INFO:  ANSI.cyan,
  WARN:  ANSI.yellow,
  ERROR: ANSI.red,
};

// Strips ANSI escape sequences and replaces newlines / control chars so
// untrusted user strings (room names, display names, URLs) cannot forge
// fake log lines or inject terminal escapes.
// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE_RE = /\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\))/g;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f-\x9f]+/g;

/**
 * Strip ANSI escape codes and flatten control characters (including CR/LF)
 * into single spaces to prevent log injection.
 * @param {string} value
 * @returns {string}
 */
export function sanitizeLogText(value) {
  return String(value)
    .replace(ANSI_ESCAPE_RE, '')
    .replace(CONTROL_CHAR_RE, ' ');
}

/**
 * Parse a LOG_LEVEL env value into its numeric threshold.
 * Unknown or empty values fall back to `info`.
 * @param {string|undefined} raw
 * @returns {number}
 */
export function parseLogLevel(raw) {
  const key = String(raw || '').trim().toLowerCase();
  return Object.hasOwn(LEVEL_RANK, key) ? LEVEL_RANK[key] : LEVEL_RANK.info;
}

/**
 * @param {Date} [date]
 * @returns {string}
 */
export function formatTimestamp(date = new Date()) {
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  const y  = date.getFullYear();
  const mo = pad(date.getMonth() + 1);
  const d  = pad(date.getDate());
  const h  = pad(date.getHours());
  const mi = pad(date.getMinutes());
  const s  = pad(date.getSeconds());
  const ms = pad(date.getMilliseconds(), 3);
  return `${y}-${mo}-${d} ${h}:${mi}:${s}.${ms}`;
}

/**
 * @param {boolean} toStderr
 * @param {'DEBUG'|'INFO'|'WARN'|'ERROR'} level
 * @param {string} tag
 * @param {unknown[]} args
 */
function writeLine(toStderr, level, tag, args) {
  const rank = LEVEL_RANK[level.toLowerCase()];
  if (rank < parseLogLevel(process.env.LOG_LEVEL)) return;

  const cleanTag  = sanitizeLogText(tag);
  const cleanArgs = args.map(arg => (typeof arg === 'string' ? sanitizeLogText(arg) : arg));
  const writer    = toStderr ? console.error : console.log;

  if (String(process.env.LOG_FORMAT || '').trim().toLowerCase() === 'json') {
    const parts = [];
    let errObj;
    for (const arg of cleanArgs) {
      if (arg instanceof Error) {
        errObj = { name: arg.name, message: sanitizeLogText(arg.message), stack: arg.stack };
      } else {
        parts.push(typeof arg === 'string' ? arg : String(arg));
      }
    }
    const entry = {
      ts:    new Date().toISOString(),
      level,
      tag:   cleanTag,
      msg:   parts.join(' '),
      ...(errObj ? { err: errObj } : {}),
    };
    writer(JSON.stringify(entry));
    return;
  }

  const stream   = toStderr ? process.stderr : process.stdout;
  const useColor = Boolean(stream.isTTY) && !process.env.NO_COLOR;

  const timestamp = formatTimestamp();
  const levelText = level.padEnd(LEVEL_WIDTH);
  const tagText   = `[${cleanTag}]`.padEnd(TAG_WIDTH);

  const prefix = useColor
    ? `${ANSI.dim}${timestamp}${ANSI.reset} ${LEVEL_COLOR[level]}${levelText}${ANSI.reset} ${ANSI.dim}${tagText}${ANSI.reset}`
    : `${timestamp} ${levelText} ${tagText}`;

  writer(prefix, ...cleanArgs);
}

/** @param {string} tag @param {unknown[]} args */
export function debug(tag, ...args) { writeLine(false, 'DEBUG', tag, args); }

/** @param {string} tag @param {unknown[]} args */
export function info(tag, ...args) { writeLine(false, 'INFO', tag, args); }

/** @param {string} tag @param {unknown[]} args */
export function warn(tag, ...args) { writeLine(false, 'WARN', tag, args); }

/** @param {string} tag @param {unknown[]} args */
export function error(tag, ...args) { writeLine(true, 'ERROR', tag, args); }
