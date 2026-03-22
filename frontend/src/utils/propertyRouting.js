function normalizeId(value) {
  return String(value ?? "").trim();
}

export function getPropertyOwnerId(property) {
  return normalizeId(property?.current_owner_id || property?.owner_id);
}

export function isOwnedPropertyForUser(property, userId) {
  const ownerId = getPropertyOwnerId(property);
  const currentUserId = normalizeId(userId);
  const status = String(property?.status || "").toLowerCase();
  // sold = full ownership. pending_seller_approval where this user is the pending buyer = show ownership-pending view.
  const isPendingBuyer =
    status === "pending_seller_approval" &&
    normalizeId(property?.pending_buyer_id) === currentUserId;
  return Boolean(
    currentUserId &&
    (status === "sold" ? ownerId === currentUserId : isPendingBuyer)
  );
}

export function getPropertyRoute(property, userId) {
  const propertyId = property?.id || property?.propertyId || "";
  if (!propertyId) {
    return "/app";
  }

  return isOwnedPropertyForUser(property, userId) ? `/app/my-property/${propertyId}` : `/app/property/${propertyId}`;
}
