import api from "./api";

export async function registerUser(payload) {
  const { data } = await api.post("/auth/register", payload);
  return data;
}

export async function loginUser(payload) {
  const { data } = await api.post("/auth/login", payload);
  return data;
}

export async function getProfile() {
  const { data } = await api.get("/auth/me");
  return data;
}

export async function logoutSingle(refreshToken) {
  const { data } = await api.post("/auth/logout", { refresh_token: refreshToken });
  return data;
}

export async function logoutAll() {
  const { data } = await api.post("/auth/logout-all");
  return data;
}

export async function updateProfile(payload) {
  const { data } = await api.put("/auth/me", payload);
  return data;
}

export async function forgotPassword(email) {
  const { data } = await api.post("/auth/forgot-password", { email });
  return data;
}

export async function resetPassword(token, new_password) {
  const { data } = await api.post("/auth/reset-password", { token, new_password });
  return data;
}

export async function changePassword(payload) {
  const { data } = await api.post("/auth/change-password", payload);
  return data;
}
