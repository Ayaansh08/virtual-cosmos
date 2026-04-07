import { useEffect, useMemo, useState } from "react";
import socket, { ensureSocketConnected } from "./socket";
import EntryScreen from "./components/EntryScreen";
import CosmosCanvas, { WORLD_HEIGHT, WORLD_WIDTH } from "./components/CosmosCanvas";
import ChatPanel from "./components/ChatPanel";

const mapUsersById = (users = []) => {
  const nextMap = new Map();
  for (const user of users) {
    nextMap.set(user.id, user);
  }
  return nextMap;
};

function App() {
  const [screen, setScreen] = useState("entry");
  const [myUser, setMyUser] = useState(null);
  const [allUsers, setAllUsers] = useState(() => new Map());
  const [connections, setConnections] = useState(() => new Map());
  const [messages, setMessages] = useState(() => new Map());
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [disconnectToastToken, setDisconnectToastToken] = useState(0);

  useEffect(() => {
    ensureSocketConnected();

    const onInit = ({ myId, users }) => {
      const usersMap = mapUsersById(users);
      setAllUsers(usersMap);
      setMyUser(usersMap.get(myId) || null);
    };

    const onUsersUpdate = (users) => {
      const usersMap = mapUsersById(users);
      setAllUsers(usersMap);
      setMyUser((prev) => {
        if (!prev) {
          return prev;
        }
        return usersMap.get(prev.id) || prev;
      });
    };

    const onUsersPositions = (positions) => {
      setAllUsers((prev) => {
        const next = new Map(prev);
        for (const position of positions) {
          const existing = next.get(position.id);
          if (existing) {
            next.set(position.id, {
              ...existing,
              x: position.x,
              y: position.y,
            });
          }
        }
        return next;
      });
      setMyUser((prev) => {
        if (!prev) {
          return prev;
        }
        const mine = positions.find((item) => item.id === prev.id);
        if (!mine) {
          return prev;
        }
        return {
          ...prev,
          x: mine.x,
          y: mine.y,
        };
      });
    };

    const onProximityConnected = ({ roomId, user }) => {
      setConnections((prev) => {
        const next = new Map(prev);
        next.set(roomId, {
          roomId,
          userId: user.id,
          userName: user.name,
          userColor: user.color,
        });
        return next;
      });
      setActiveRoomId((prev) => prev || roomId);
    };

    const onProximityDisconnected = ({ roomId }) => {
      setConnections((prev) => {
        const next = new Map(prev);
        const previousSize = next.size;
        next.delete(roomId);
        if (previousSize > 0 && next.size === 0) {
          setDisconnectToastToken((token) => token + 1);
        }
        return next;
      });
      setActiveRoomId((prev) => (prev === roomId ? null : prev));
    };

    const onChatMessage = (message) => {
      setMessages((prev) => {
        const next = new Map(prev);
        const roomMessages = next.get(message.roomId) || [];
        next.set(message.roomId, [...roomMessages, message]);
        return next;
      });
    };

    socket.on("init", onInit);
    socket.on("users:update", onUsersUpdate);
    socket.on("users:positions", onUsersPositions);
    socket.on("proximity:connected", onProximityConnected);
    socket.on("proximity:disconnected", onProximityDisconnected);
    socket.on("chat:message", onChatMessage);

    return () => {
      socket.off("init", onInit);
      socket.off("users:update", onUsersUpdate);
      socket.off("users:positions", onUsersPositions);
      socket.off("proximity:connected", onProximityConnected);
      socket.off("proximity:disconnected", onProximityDisconnected);
      socket.off("chat:message", onChatMessage);
    };
  }, []);

  const handleEnterCosmos = (name) => {
    ensureSocketConnected();
    socket.emit("join", { name });
    setScreen("cosmos");

    setMyUser((prev) => (prev ? { ...prev, name } : prev));
    setAllUsers((prev) => {
      if (!myUser?.id) {
        return prev;
      }
      const next = new Map(prev);
      const user = next.get(myUser.id);
      if (user) {
        next.set(myUser.id, { ...user, name });
      }
      return next;
    });
  };

  const handleLocalMove = (x, y) => {
    setMyUser((prev) => {
      if (!prev) {
        return prev;
      }
      return {
        ...prev,
        x,
        y,
      };
    });

    setAllUsers((prev) => {
      const next = new Map(prev);
      if (!myUser?.id) {
        return next;
      }
      const mine = next.get(myUser.id);
      if (mine) {
        next.set(myUser.id, { ...mine, x, y });
      }
      return next;
    });
  };

  const minimapUsers = useMemo(() => Array.from(allUsers.values()), [allUsers]);

  if (screen === "entry") {
    return <EntryScreen onEnter={handleEnterCosmos} myColor={myUser?.color} />;
  }

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#0d0d1a]">
      <div className="h-full w-full">
        <CosmosCanvas
          myUser={myUser}
          allUsers={allUsers}
          connections={connections}
          onLocalMove={handleLocalMove}
        />
      </div>

      <div className="pointer-events-none absolute bottom-4 left-4 z-20 h-[90px] w-[160px] rounded-lg border border-[#333] bg-[#111]/95 shadow-lg">
        <div className="px-2 pt-1 text-[10px] uppercase tracking-[0.14em] text-gray-500">Cosmos</div>
        <div className="relative mx-2 mb-2 mt-1 h-[66px] overflow-hidden rounded border border-[#222] bg-[#0d0d0d]">
          {minimapUsers.map((user) => {
            const left = (user.x / WORLD_WIDTH) * 100;
            const top = (user.y / WORLD_HEIGHT) * 100;
            const isMe = user.id === myUser?.id;

            return (
              <div
                key={user.id}
                className="absolute"
                style={{
                  left: `calc(${left}% - 3px)`,
                  top: `calc(${top}% - 3px)`,
                }}
              >
                <div
                  className="h-[6px] w-[6px] rounded-full"
                  style={{ backgroundColor: user.color }}
                />
                {isMe && (
                  <div className="absolute -left-[2px] -top-[2px] h-[10px] w-[10px] rounded-full border border-white" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <ChatPanel
        myId={myUser?.id || ""}
        connections={connections}
        messages={messages}
        activeRoomId={activeRoomId}
        setActiveRoomId={setActiveRoomId}
        disconnectToastToken={disconnectToastToken}
      />
    </div>
  );
}

export default App;
