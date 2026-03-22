const EVENT = "smart-housing-saved-homes-changed";

function key(userId) {
  return `smart_housing_saved_homes_${userId}`;
}

function read(userId) {
  if (!userId || typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(key(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(userId, items) {
  if (!userId || typeof localStorage === "undefined") return;
  localStorage.setItem(key(userId), JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(EVENT));
}

function normalize(property) {
  return {
    id: property.id,
    title: property.title,
    description: property.description,
    city: property.city,
    area_name: property.area_name,
    bhk: property.bhk,
    bathrooms: property.bathrooms,
    square_feet: property.square_feet,
    price: property.price,
    image_url: property.image_url,
    gallery_image_urls: property.gallery_image_urls || [],
    lifestyle_tags: property.lifestyle_tags || [],
    current_owner_id: property.current_owner_id,
    status: property.status,
    view_count: property.view_count || 0
  };
}

export function getSavedHomes(userId) {
  return read(userId);
}

export function isHomeSaved(propertyId, userId) {
  return read(userId).some((item) => String(item.id) === String(propertyId));
}

export function toggleSavedHome(property, userId) {
  const items = read(userId);
  const exists = items.findIndex((item) => String(item.id) === String(property.id));
  if (exists >= 0) {
    const next = items.filter((item) => String(item.id) !== String(property.id));
    write(userId, next);
    return { saved: false, items: next };
  }
  const next = [normalize(property), ...items].slice(0, 20);
  write(userId, next);
  return { saved: true, items: next };
}

export function clearSavedHomes(userId) {
  if (!userId || typeof localStorage === "undefined") return;
  localStorage.removeItem(key(userId));
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function subscribeSavedHomes(listener) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
