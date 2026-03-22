const EVENT = "smart-housing-property-notes-changed";

function key(userId) {
  return `smart_housing_property_notes_${userId}`;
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
    city: property.city,
    area_name: property.area_name,
    price: property.price,
    image_url: property.image_url,
    gallery_image_urls: property.gallery_image_urls || []
  };
}

function sort(items) {
  return [...items].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getPropertyNotes(userId) {
  return sort(read(userId));
}

export function getPropertyNote(propertyId, userId) {
  return read(userId).find((item) => String(item.propertyId) === String(propertyId)) || null;
}

export function upsertPropertyNote(property, payload, userId) {
  const items = read(userId);
  const now = new Date().toISOString();
  const next = {
    propertyId: property.id,
    property: normalize(property),
    note: payload.note?.trim() || "",
    rating: Number(payload.rating || 3),
    updatedAt: now
  };
  const nextItems = items.some((item) => String(item.propertyId) === String(property.id))
    ? items.map((item) => (String(item.propertyId) === String(property.id) ? next : item))
    : [next, ...items];
  write(userId, sort(nextItems));
  return next;
}

export function removePropertyNote(propertyId, userId) {
  const next = read(userId).filter((item) => String(item.propertyId) !== String(propertyId));
  write(userId, next);
}

export function clearPropertyNotes(userId) {
  if (!userId || typeof localStorage === "undefined") return;
  localStorage.removeItem(key(userId));
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function subscribePropertyNotes(listener) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
