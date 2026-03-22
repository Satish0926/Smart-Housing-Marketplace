const FRIENDLY = {
  "string_too_short": (item) => {
    const field = fieldLabel(item);
    const min = item.ctx?.min_length;
    return `${field} must be at least ${min} character${min === 1 ? "" : "s"}.`;
  },
  "string_too_long": (item) => {
    const field = fieldLabel(item);
    const max = item.ctx?.max_length;
    return `${field} must be no more than ${max} characters.`;
  },
  "value_error": (item) => item.msg?.replace(/^Value error,\s*/i, "") || "Invalid value.",
  "missing": (item) => `${fieldLabel(item)} is required.`,
  "string_type": (item) => `${fieldLabel(item)} must be a text value.`,
  "int_parsing": (item) => `${fieldLabel(item)} must be a number.`,
  "value_error.email": () => "Please enter a valid email address.",
  "string_pattern_mismatch": (item) => `${fieldLabel(item)} format is invalid.`,
};

function fieldLabel(item) {
  const loc = Array.isArray(item.loc) ? item.loc : [];
  const key = loc[loc.length - 1];
  if (!key || key === "body") return "This field";
  return String(key)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeMessage(message) {
  if (!message) return "";
  if (typeof message === "string") return message;

  if (Array.isArray(message)) {
    const items = message.filter((item) => item && typeof item === "object");
    const messages = Array.from(
      new Set(
        items.map((item) => {
          const handler = FRIENDLY[item.type];
          if (handler) return handler(item);
          if (typeof item === "string") return item;
          return item.msg || item.message || item.detail || "";
        }).filter(Boolean)
      )
    );
    return messages.join(" ");
  }

  if (typeof message === "object") {
    if (message.detail) return normalizeMessage(message.detail);
    return message.message || JSON.stringify(message);
  }

  return String(message);
}

function ErrorText({ message }) {
  const text = normalizeMessage(message);
  if (!text) return null;
  return (
    <p role="alert" className="status-note error mt-3">
      {text}
    </p>
  );
}

export default ErrorText;
