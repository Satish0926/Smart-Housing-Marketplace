import api from "./api";

export async function applyEmi(payload) {
  const { data } = await api.post("/emi/apply", payload);
  return data;
}

export async function getMyEmiApplications(params = {}) {
  const { data } = await api.get("/emi/applications/me", { params });
  return data;
}

export async function getEmiApplication(applicationId) {
  const { data } = await api.get(`/emi/applications/${applicationId}`);
  return data;
}
