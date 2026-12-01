// Deterministic redaction before any text leaves the device. Mirrors §A6.
export const RULES = [
  ['[EMAIL]', /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g],
  ['[SECRET]', /\b(?:sk-[A-Za-z0-9_\-]{8,}|AIza[0-9A-Za-z_\-]{20,}|ghp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9._\-]{20,}|Bearer\s+[A-Za-z0-9._\-]{10,})\b/g],
  ['[CARD]', /\b\d(?:[ -]?\d){12,18}\b/g],
  ['[AADHAAR]', /\b\d{4}\s?\d{4}\s?\d{4}\b/g],
  ['[PAN]', /\b[A-Z]{5}\d{4}[A-Z]\b/g],
  ['[PHONE]', /\b(?:\+\d{1,3}[ -]?)?(?:\d{10}|\d{5}[ -]\d{5})\b/g],
  ['[IP]', /\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\b/g],
  ['[URL]', /https?:\/\/[^\s<>"']+/g],
];
export const RULE_TOKENS = RULES.map(([token]) => token);

export function redact(text, { keepUrls = false } = {}) {
  let out = String(text ?? '');
  for (const [token, pattern] of RULES) {
    if (token === '[URL]' && keepUrls) continue;
    out = out.replace(pattern, token);
  }
  return out;
}

/** Namespace mirror of the Kotlin `Redact` object and Swift `Redact` enum. */
export const Redact = { RULES, RULE_TOKENS, redact };
