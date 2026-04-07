import { useEffect, useMemo, useRef, useState } from "react";
import socket from "../socket";

const formatTime = (timestamp) =>
  new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

function ChatPanel({
  myId,
  connections,
  messages,
  activeRoomId,
  setActiveRoomId,
  disconnectToastToken,
}) {
  const [draft, setDraft] = useState("");
  const bottomRef = useRef(null);

  const connectionList = useMemo(() => Array.from(connections.values()), [connections]);
  const hasConnections = connectionList.length > 0;
  const resolvedActiveRoomId =
    activeRoomId && connections.has(activeRoomId)
      ? activeRoomId
      : connectionList[0]?.roomId || null;

  const activeMessages = resolvedActiveRoomId ? messages.get(resolvedActiveRoomId) || [] : [];

  useEffect(() => {
    if (!activeRoomId && connectionList[0]) {
      setActiveRoomId(connectionList[0].roomId);
    }
  }, [activeRoomId, connectionList, setActiveRoomId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, resolvedActiveRoomId]);

  const handleSend = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !resolvedActiveRoomId) {
      return;
    }
    socket.emit("chat:message", { roomId: resolvedActiveRoomId, text });
    setDraft("");
  };

  return (
    <>
      <aside
        className={`fixed right-0 top-0 flex h-full w-80 flex-col border-l border-slate-700/60 bg-[#111827]/95 text-slate-100 shadow-2xl backdrop-blur-sm transition-transform duration-300 ease-in-out ${
          hasConnections ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="border-b border-slate-700/60 p-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">
            Connected Nearby
          </h2>
          <div className="mt-3 space-y-2">
            {connectionList.map((connection) => (
              <button
                key={connection.roomId}
                type="button"
                onClick={() => setActiveRoomId(connection.roomId)}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition ${
                  resolvedActiveRoomId === connection.roomId
                    ? "border-cyan-400/70 bg-cyan-500/10"
                    : "border-slate-700/70 bg-slate-900/40 hover:border-slate-500/80"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: connection.userColor }}
                />
                <span className="truncate">{connection.userName}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {activeMessages.map((message, index) => {
            const isMine = message.senderId === myId;
            return (
              <div key={`${message.timestamp}-${index}`} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[78%] rounded-2xl border px-3 py-2 ${
                    isMine
                      ? "border-cyan-400/40 bg-cyan-500/15 text-right"
                      : "border-slate-600/70 bg-slate-900/70"
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-300">{message.senderName}</div>
                  <div className="mt-1 text-sm text-slate-100">{message.text}</div>
                  <div className="mt-1 text-[10px] text-slate-400">{formatTime(message.timestamp)}</div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="border-t border-slate-700/60 p-4">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={resolvedActiveRoomId ? "Type a message..." : "No active room"}
            disabled={!resolvedActiveRoomId}
            className="w-full rounded-lg border border-slate-600/70 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-300/20 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </form>
      </aside>

      {disconnectToastToken > 0 && (
        <div
          key={disconnectToastToken}
          className="pointer-events-none fixed bottom-6 right-6 rounded-lg border border-rose-400/35 bg-rose-500/15 px-4 py-2 text-sm text-rose-100 opacity-0"
          style={{ animation: "disconnect-fade 2s ease" }}
        >
          Disconnected
        </div>
      )}
    </>
  );
}

export default ChatPanel;
