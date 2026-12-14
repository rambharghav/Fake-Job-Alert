import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || "";

const http = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem("fakejob_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function extractError(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((d) => `${d.loc?.slice(-1)[0] || "field"}: ${d.msg}`).join(", ");
  }
  return error?.message || "Unexpected network error";
}

export const api = {
  async health() {
    try {
      const { data } = await http.get("/api/health");
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async register(payload) {
    try {
      const { data } = await http.post("/api/auth/register", payload);
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async login(payload) {
    try {
      const { data } = await http.post("/api/auth/login", payload);
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getMe() {
    try {
      const { data } = await http.get("/api/auth/me");
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async scanJob(payload) {
    try {
      const { data } = await http.post("/api/scan", payload);
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getScans(params = {}) {
    try {
      const { data } = await http.get("/api/scans", { params });
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getScanById(id) {
    try {
      const { data } = await http.get(`/api/scans/${id}`);
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async submitReport(payload) {
    try {
      const { data } = await http.post("/api/reports", payload);
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getReports(params = {}) {
    try {
      const { data } = await http.get("/api/reports", { params });
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getReportById(id) {
    try {
      const { data } = await http.get(`/api/reports/${id}`);
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async voteReport(reportId, voteType = "confirm") {
    try {
      const { data } = await http.post(`/api/reports/${reportId}/vote`, { vote_type: voteType });
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getCommunityStats() {
    try {
      const { data } = await http.get("/api/community/stats");
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getCompanies(params = {}) {
    try {
      const { data } = await http.get("/api/companies", { params });
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getCompanyDetail(companyId) {
    try {
      const { data } = await http.get(`/api/companies/${companyId}`);
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getAdminReports(statusFilter = "all") {
    try {
      const { data } = await http.get("/api/admin/reports", { params: { status: statusFilter } });
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async moderateReport(reportId, status, adminNotes = "") {
    try {
      const { data } = await http.patch(`/api/admin/reports/${reportId}`, {
        status,
        admin_notes: adminNotes,
      });
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },

  async getAuditLogs() {
    try {
      const { data } = await http.get("/api/admin/audit-logs");
      return data;
    } catch (err) {
      throw new Error(extractError(err));
    }
  },
};
