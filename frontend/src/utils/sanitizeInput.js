const TAG_PATTERN = /<[^>]*>/g;

function normalizeString(value) {
  return String(value ?? "");
}

export function sanitizeTextInput(value, maxLength = 160) {
  return normalizeString(value)
    .replace(TAG_PATTERN, "")
    .replace(/[<>]/g, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, maxLength);
}

export function sanitizeMultilineInput(value, maxLength = 2000) {
  return normalizeString(value)
    .replace(TAG_PATTERN, "")
    .replace(/[<>]/g, "")
    .replace(/\r/g, "")
    .slice(0, maxLength);
}

export function sanitizeEmailInput(value, maxLength = 120) {
  return normalizeString(value)
    .replace(/\s+/g, "")
    .replace(/[<>]/g, "")
    .slice(0, maxLength);
}

export function sanitizePasswordInput(value, maxLength = 128) {
  return normalizeString(value)
    .replace(/\r/g, "")
    .slice(0, maxLength);
}

export function sanitizeDigitsInput(value, maxLength = 10) {
  return normalizeString(value)
    .replace(/\D/g, "")
    .slice(0, maxLength);
}

export function sanitizeNumericInput(value, maxLength = 12) {
  if (value === "") return "";
  return normalizeString(value)
    .replace(/[^\d]/g, "")
    .slice(0, maxLength);
}
