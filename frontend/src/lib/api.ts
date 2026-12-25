import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || "";
export const api = axios.create({ baseURL });

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("ak:token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

export function setToken(token: string | null) {
  if (token) localStorage.setItem("ak:token", token);
  else localStorage.removeItem("ak:token");
}

// --- Auth ---
export const platformLogin = (email: string, password: string) =>
  api.post("/api/auth/platform/login", { email, password }).then(r => r.data);

export const operatorSignup = (data: any) =>
  api.post("/api/auth/operator/signup", data).then(r => r.data);

export const operatorLogin = (email: string, password: string) =>
  api.post("/api/auth/operator/login", { email, password }).then(r => r.data);

export const staffLogin = (email: string, password: string) =>
  api.post("/api/auth/staff/login", { email, password }).then(r => r.data);

export const customerOtpRequest = (phone: string) =>
  api.post("/api/auth/customer/otp/request", { phone }).then(r => r.data);

export const customerOtpVerify = (phone: string, otp: string, name?: string) =>
  api.post("/api/auth/customer/otp/verify", { phone, otp, name }).then(r => r.data);

// --- Public ---
export const getKioskInfo = (kioskId: string) =>
  api.get(`/api/kiosk/${kioskId}/info`).then(r => r.data);

export const findKiosks = (params: any) =>
  api.get("/api/kiosks/find", { params }).then(r => r.data);

export const listTemplates = (category?: string) =>
  api.get("/api/templates", { params: { category } }).then(r => r.data);

export const getTemplate = (id: string) =>
  api.get(`/api/templates/${id}`).then(r => r.data);

export const createTemplateJob = (templateId: string, kioskId: string, data: any) =>
  api.post(`/api/templates/${templateId}/create-job?kiosk=${kioskId}`, data).then(r => r.data);

export const getPhotoPresets = () =>
  api.get("/api/photo/presets").then(r => r.data);

export const createPhotoJob = (kioskId: string, photo: File, preset: string, copies: number, mode: string) => {
  const fd = new FormData();
  fd.append("photo", photo);
  fd.append("preset", preset);
  fd.append("copies", String(copies));
  fd.append("mode", mode);
  return api.post(`/api/photo/create-job?kiosk=${kioskId}`, fd).then(r => r.data);
};

export const operatorBankSetup = (data: any) =>
  api.post("/api/operator/bank/setup", data).then(r => r.data);

export const operatorRotateKey = (kioskId: string) =>
  api.post(`/api/operator/kiosks/${kioskId}/rotate-key`).then(r => r.data);

export const invoiceUrl = (jobId: string) =>
  (import.meta.env.VITE_API_BASE_URL || "") + `/api/jobs/${jobId}/invoice`;

export const platformTemplates = () =>
  api.get("/api/platform/templates").then(r => r.data);

export const platformUploadTemplate = (fd: FormData) =>
  api.post("/api/platform/templates", fd).then(r => r.data);

export const platformDeleteTemplate = (id: string) =>
  api.delete(`/api/platform/templates/${id}`).then(r => r.data);

// --- Jobs ---
export const uploadJob = (kioskId: string, files: File[]) => {
  const fd = new FormData();
  for (const f of files) fd.append("files", f);
  return api.post(`/api/upload?kiosk=${kioskId}`, fd).then(r => r.data);
};

export const configureJob = (jobId: string, cfg: any) =>
  api.post(`/api/jobs/${jobId}/configure`, cfg).then(r => r.data);

export const createOrder = (jobId: string) =>
  api.post(`/api/jobs/${jobId}/create-order`).then(r => r.data);

export const verifyPayment = (jobId: string, payload: any) =>
  api.post(`/api/jobs/${jobId}/verify`, payload).then(r => r.data);

export const getJobStatus = (jobId: string) =>
  api.get(`/api/jobs/${jobId}/status`).then(r => r.data);

export const getKioskPaper = (kioskId: string) =>
  api.get(`/api/kiosk/${kioskId}/paper-status`).then(r => r.data);

export const claimAtKiosk = (kioskId: string, code: string) =>
  api.post(`/api/kiosk/${kioskId}/claim`, { code }).then(r => r.data);

// --- Operator ---
export const operatorMe = () => api.get("/api/operator/me").then(r => r.data);
export const operatorUpdate = (data: any) => api.patch("/api/operator/me", data).then(r => r.data);
export const operatorKycSubmit = () => api.post("/api/operator/kyc/submit").then(r => r.data);
export const operatorKiosks = () => api.get("/api/operator/kiosks").then(r => r.data);
export const operatorAddKiosk = (data: any) => api.post("/api/operator/kiosks", data).then(r => r.data);
export const operatorUpdateKiosk = (id: string, data: any) => api.patch(`/api/operator/kiosks/${id}`, data).then(r => r.data);
export const operatorDeleteKiosk = (id: string) => api.delete(`/api/operator/kiosks/${id}`).then(r => r.data);
export const operatorRefillPaper = (id: string, sheets: number) => api.post(`/api/operator/kiosks/${id}/paper/refill`, { sheets }).then(r => r.data);
export const operatorSetPaper = (id: string, count: number) => api.post(`/api/operator/kiosks/${id}/paper/set`, { count }).then(r => r.data);
export const operatorPricing = () => api.get("/api/operator/pricing").then(r => r.data);
export const operatorUpdatePricing = (data: any) => api.patch("/api/operator/pricing", data).then(r => r.data);
export const operatorRevenue = (range: string) => api.get("/api/operator/revenue", { params: { range } }).then(r => r.data);
export const operatorPayouts = () => api.get("/api/operator/payouts").then(r => r.data);
export const operatorStaff = () => api.get("/api/operator/staff").then(r => r.data);
export const operatorAddStaff = (data: any) => api.post("/api/operator/staff", data).then(r => r.data);
export const operatorDeleteStaff = (id: string) => api.delete(`/api/operator/staff/${id}`).then(r => r.data);
export const operatorAlerts = () => api.get("/api/operator/alerts").then(r => r.data);
export const operatorJobs = (state?: string) => api.get("/api/operator/jobs", { params: { state } }).then(r => r.data);
export const operatorSimulateJob = (jobId: string, success: boolean) =>
  api.post(`/api/operator/jobs/${jobId}/simulate-result`, { success }).then(r => r.data);

// --- Customer ---
export const customerMe = () => api.get("/api/customer/me").then(r => r.data);
export const customerDocs = () => api.get("/api/customer/documents").then(r => r.data);
export const customerAddDoc = (file: File, name: string, category: string) => {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("name", name);
  fd.append("category", category);
  return api.post("/api/customer/documents", fd).then(r => r.data);
};
export const customerReprint = (docId: string, data: any) =>
  api.post(`/api/customer/documents/${docId}/reprint`, data).then(r => r.data);
export const customerOrders = () => api.get("/api/customer/orders").then(r => r.data);

// --- Platform ---
export const platformOperators = (kyc?: string) => api.get("/api/platform/operators", { params: { kyc } }).then(r => r.data);
export const platformOperatorDetail = (id: string) => api.get(`/api/platform/operators/${id}`).then(r => r.data);
export const platformKycUpdate = (id: string, status: string, notes?: string) =>
  api.patch(`/api/platform/operators/${id}/kyc`, { status, notes }).then(r => r.data);
export const platformStats = (range: string) => api.get("/api/platform/stats", { params: { range } }).then(r => r.data);
