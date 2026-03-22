export function resolveAssetUrl(assetUrl, publicBaseUrl = "") {
  const value = String(assetUrl || "").trim();
  if (!value) {
    return "";
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  return `${publicBaseUrl}${value}`;
}
