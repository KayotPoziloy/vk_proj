import axios from "axios";
import { disconnectSocket } from "./socket";

const baseURL = import.meta.env.VITE_API_BASE_URL || "";

export const api = axios.create({
  baseURL,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  let token: string | null = null;
  try {
    token = localStorage.getItem("auth_token");
  } catch {
    token = null;
  }
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error?.response?.status;
    if (status === 401) {
      try {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_role");
      } catch {
        // ignore storage errors
      }
      disconnectSocket();
      if (typeof window !== "undefined") {
        window.location.assign("/login");
      }
    }
    if (typeof window !== "undefined") {
      if (status === 404) {
        window.dispatchEvent(
          new CustomEvent("api:error", {
            detail: { message: "Requested resource was not found." },
          }),
        );
      } else if (!error?.response) {
        window.dispatchEvent(
          new CustomEvent("api:error", {
            detail: { message: "Network error. Please check your connection." },
          }),
        );
      }
    }
    return Promise.reject(error);
  },
);
