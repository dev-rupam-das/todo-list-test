"use client";

import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { authApi } from "@/lib/api/authApi";

export function useSocket({ enabled = true } = {}) {
  const [socket, setSocket] = useState(null);
  const [status, setStatus] = useState("idle");
  const socketRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const serverUrl = process.env.NEXT_PUBLIC_SOCKET_SERVER_URL;

    if (!serverUrl) {
      setStatus("disabled");
      return;
    }

    let isCancelled = false;

    async function connectSocket() {
      try {
        setStatus("connecting");

        const result = await authApi.getSocketToken();

        if (isCancelled) {
          return;
        }

        const socketClient = io(serverUrl, {
          transports: ["websocket"],
          autoConnect: true,
          auth: {
            token: result.data.token,
          },
        });

        socketClient.on("connect", () => {
          if (!isCancelled) {
            setStatus("connected");
          }
        });

        socketClient.on("disconnect", () => {
          if (!isCancelled) {
            setStatus("disconnected");
          }
        });

        socketClient.io.on("reconnect_attempt", () => {
          if (!isCancelled) {
            setStatus("reconnecting");
          }
        });

        socketClient.io.on("reconnect", () => {
          if (!isCancelled) {
            setStatus("connected");
          }
        });

        socketClient.on("connect_error", () => {
          if (!isCancelled) {
            setStatus("error");
          }
        });

        socketRef.current = socketClient;
        setSocket(socketClient);
      } catch {
        if (!isCancelled) {
          setStatus("error");
        }
      }
    }

    connectSocket();

    return () => {
      isCancelled = true;

      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
      }

      setSocket(null);
    };
  }, [enabled]);

  return {
    socket,
    status,
  };
}
