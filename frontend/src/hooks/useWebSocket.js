import { useEffect, useRef, useCallback } from "react";

export function useWebSocket(executionId, onMessage) {
  const wsRef = useRef(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const connect = useCallback(() => {
    if (!executionId) return;
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const host = window.location.host;
    const url = `${protocol}://${host}/ws/execution/${executionId}`;
    const ws = new WebSocket(url);

    ws.onopen = () => {
      // Keep-alive ping every 25s
      ws._pingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send("ping");
      }, 25000);
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        onMessageRef.current(msg);
      } catch (_) {}
    };

    ws.onclose = () => {
      clearInterval(ws._pingTimer);
    };

    wsRef.current = ws;
  }, [executionId]);

  useEffect(() => {
    connect();
    return () => {
      if (wsRef.current) {
        clearInterval(wsRef.current._pingTimer);
        wsRef.current.close();
      }
    };
  }, [connect]);

  return wsRef;
}
