import { io } from "socket.io-client";

const apiBase = import.meta.env.VITE_API_BASE_URL || "";
const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL || "";

function resolveSocketUrl() {
  if (configuredSocketUrl) {
    return configuredSocketUrl;
  }

  if (import.meta.env.DEV) {
    return "http://localhost:3000";
  }

  if (apiBase) {
    return apiBase.replace(/\/api\/?$/, "");
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return "http://localhost:3000";
}

const socketUrl = resolveSocketUrl();

let token: string | null = null;
try {
  token = localStorage.getItem("auth_token");
} catch {
  token = null;
}

export const socket = io(socketUrl, {
  auth: {
    token: token || undefined,
  },
});

export function updateSocketAuth(nextToken: string | null) {
  socket.auth = {
    token: nextToken || undefined,
  };
  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
}

export function disconnectSocket() {
  if (socket.connected) {
    socket.disconnect();
  }
}
