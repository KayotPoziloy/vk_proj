import { useCallback, useEffect, useState } from "react";
import { socket } from "../api/socket";
import {
  getPlayerSessionId as getStoredPlayerSessionId,
  getSessionId as getStoredSessionId,
} from "../utils/session";

export function useSocket() {
  const [isConnected, setIsConnected] = useState(socket.connected);

  const connect = useCallback(() => {
    if (!socket.connected) {
      socket.connect();
    }
  }, []);

  const disconnect = useCallback(() => {
    if (socket.connected) {
      socket.disconnect();
    }
  }, []);

  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      tryRejoin();
    };
    const onDisconnect = () => setIsConnected(false);
    const onReconnect = () => {
      tryRejoin();
    };
    const onConnectError = () => {
      // keep state in sync for fallback polling
      setIsConnected(false);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("reconnect", onReconnect);
    socket.on("connect_error", onConnectError);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("reconnect", onReconnect);
      socket.off("connect_error", onConnectError);
    };
  }, []);

  const tryRejoin = () => {
    let roomCode: string | null = null;
    let nickname: string | null = null;
    try {
      roomCode = localStorage.getItem("current_room_code");
      nickname = localStorage.getItem("player_nickname");
    } catch {
      roomCode = null;
      nickname = null;
    }
    if (!roomCode) return;
    const sessionId = getStoredSessionId(roomCode);
    const playerSessionId = getStoredPlayerSessionId(roomCode);
    if (!sessionId || !playerSessionId) {
      return;
    }
    socket.emit("join_room", {
      roomCode,
      sessionId,
      playerSessionId,
      nickname: nickname || undefined,
    });
  };

  return {
    socket,
    isConnected,
    connect,
    disconnect,
  };
}
