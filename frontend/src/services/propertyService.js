import api from "./api";

export async function createProperty(formData) {
  const { data } = await api.post("/properties", formData);
  return data;
}

export async function searchProperties(params) {
  const { data } = await api.get("/properties", { params });
  return data;
}

export async function getLifestyleTags() {
  const { data } = await api.get("/properties/lifestyle-tags");
  return data;
}

export async function buyProperty(propertyId, payload = null) {
  const { data } = await api.post(`/properties/${propertyId}/buy`, payload);
  return data;
}

export async function sellerApproveSale(propertyId) {
  const { data } = await api.post(`/properties/${propertyId}/seller-approve`);
  return data;
}

export async function sellerRejectSale(propertyId) {
  const { data } = await api.post(`/properties/${propertyId}/seller-reject`);
  return data;
}

export async function getPropertyById(propertyId) {
  const { data } = await api.get(`/properties/${propertyId}`);
  return data;
}

export async function resellProperty(propertyId) {
  const { data } = await api.post(`/properties/${propertyId}/resell`);
  return data;
}

export async function getTrendingProperties(limit = 8) {
  const { data } = await api.get("/properties/trending", { params: { limit } });
  return data;
}

export async function getPurchasedProperties(limit = 20) {
  const { data } = await api.get("/properties/user/purchased", { params: { limit } });
  return data;
}

export async function trackPropertyView(propertyId) {
  const { data } = await api.post(`/properties/${propertyId}/view`);
  return data;
}

export async function getPendingApprovals() {
  const { data } = await api.get("/properties/user/pending-approvals");
  return data;
}

export async function getRecentlyViewed() {
  const { data } = await api.get("/properties/user/recently-viewed");
  return data;
}
