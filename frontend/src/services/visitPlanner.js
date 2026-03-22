const EVENT = "smart-housing-visit-plans-changed";

function key(userId) {
  return `smart_housing_visit_plans_${userId}`;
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
    gallery_image_urls: property.gallery_image_urls || [],
    bhk: property.bhk,
    bathrooms: property.bathrooms,
    square_feet: property.square_feet
  };
}

function sort(items) {
  return [...items].sort((a, b) => {
    if (a.status !== b.status) return a.status === "planned" ? -1 : 1;
    return new Date(a.visitAt).getTime() - new Date(b.visitAt).getTime();
  });
}

export function getVisitPlans(userId) {
  return sort(read(userId));
}

export function getVisitPlanForProperty(propertyId, userId) {
  return read(userId).find((item) => String(item.propertyId) === String(propertyId)) || null;
}

export function upsertVisitPlan(property, payload, userId) {
  const now = new Date().toISOString();
  const items = read(userId);
  const existing = items.find((item) => String(item.propertyId) === String(property.id));
  const next = {
    propertyId: property.id,
    property: normalize(property),
    visitAt: payload.visitAt,
    priority: payload.priority || "weekend",
    note: payload.note?.trim() || "",
    status: payload.status || "planned",
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  const nextItems = existing
    ? items.map((item) => (String(item.propertyId) === String(property.id) ? next : item))
    : [...items, next];
  write(userId, sort(nextItems));
  return next;
}

export function markVisitPlanStatus(propertyId, status, userId) {
  const next = read(userId).map((item) =>
    String(item.propertyId) === String(propertyId)
      ? { ...item, status, updatedAt: new Date().toISOString() }
      : item
  );
  write(userId, sort(next));
}

export function removeVisitPlan(propertyId, userId) {
  const next = read(userId).filter((item) => String(item.propertyId) !== String(propertyId));
  write(userId, next);
}

export function clearVisitPlans(userId) {
  if (!userId || typeof localStorage === "undefined") return;
  localStorage.removeItem(key(userId));
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function subscribeVisitPlans(listener) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
