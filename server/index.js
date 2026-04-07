const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const PORT = 3001;
const RADIUS = 150;
const WORLD_WIDTH = 800;
const WORLD_HEIGHT = 600;

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

const users = new Map();

const randomBetween = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const randomPastelHex = () => {
  const channel = () => randomBetween(150, 240);
  const r = channel();
  const g = channel();
  const b = channel();
  return `#${[r, g, b]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
};

const getPublicUser = (user) => ({
  id: user.id,
  name: user.name,
  x: user.x,
  y: user.y,
  color: user.color,
});

const allPublicUsers = () => Array.from(users.values(), getPublicUser);

const allUserPositions = () =>
  Array.from(users.values(), (user) => ({
    id: user.id,
    x: user.x,
    y: user.y,
  }));

const roomIdFor = (idA, idB) => [idA, idB].sort().join("-");

io.on("connection", (socket) => {
  const newUser = {
    id: socket.id,
    name: "Explorer",
    x: randomBetween(40, WORLD_WIDTH - 40),
    y: randomBetween(40, WORLD_HEIGHT - 40),
    color: randomPastelHex(),
    roomIds: new Set(),
  };

  users.set(socket.id, newUser);

  socket.emit("init", {
    myId: socket.id,
    users: allPublicUsers(),
  });
  io.emit("users:update", allPublicUsers());

  socket.on("join", ({ name }) => {
    const user = users.get(socket.id);
    if (!user) {
      return;
    }
    const trimmedName = typeof name === "string" ? name.trim() : "";
    user.name = trimmedName || "Explorer";
    io.emit("users:update", allPublicUsers());
  });

  socket.on("move", ({ x, y }) => {
    const myUser = users.get(socket.id);
    if (!myUser) {
      return;
    }

    myUser.x = Number.isFinite(x) ? x : myUser.x;
    myUser.y = Number.isFinite(y) ? y : myUser.y;

    io.emit("users:positions", allUserPositions());

    for (const [otherId, otherUser] of users.entries()) {
      if (otherId === socket.id) {
        continue;
      }

      const dx = myUser.x - otherUser.x;
      const dy = myUser.y - otherUser.y;
      const distance = Math.hypot(dx, dy);
      const roomId = roomIdFor(myUser.id, otherUser.id);
      const hasSharedRoom = myUser.roomIds.has(roomId);
      const mySocket = io.sockets.sockets.get(myUser.id);
      const otherSocket = io.sockets.sockets.get(otherUser.id);

      if (distance < RADIUS && !hasSharedRoom) {
        if (!mySocket || !otherSocket) {
          continue;
        }

        mySocket.join(roomId);
        otherSocket.join(roomId);
        myUser.roomIds.add(roomId);
        otherUser.roomIds.add(roomId);

        io.to(myUser.id).emit("proximity:connected", {
          roomId,
          user: getPublicUser(otherUser),
        });
        io.to(otherUser.id).emit("proximity:connected", {
          roomId,
          user: getPublicUser(myUser),
        });
      }

      if (distance >= RADIUS && hasSharedRoom) {
        if (mySocket) {
          mySocket.leave(roomId);
        }
        if (otherSocket) {
          otherSocket.leave(roomId);
        }

        myUser.roomIds.delete(roomId);
        otherUser.roomIds.delete(roomId);

        io.to(myUser.id).emit("proximity:disconnected", {
          roomId,
          userId: otherUser.id,
        });
        io.to(otherUser.id).emit("proximity:disconnected", {
          roomId,
          userId: myUser.id,
        });
      }
    }
  });

  socket.on("chat:message", ({ roomId, text }) => {
    const sender = users.get(socket.id);
    if (!sender) {
      return;
    }

    const safeText = typeof text === "string" ? text.trim() : "";
    if (!roomId || !safeText) {
      return;
    }

    io.to(roomId).emit("chat:message", {
      roomId,
      senderId: sender.id,
      senderName: sender.name,
      text: safeText,
      timestamp: Date.now(),
    });
  });

  socket.on("disconnect", () => {
    const user = users.get(socket.id);
    if (!user) {
      return;
    }

    for (const roomId of user.roomIds) {
      io.to(roomId).emit("proximity:disconnected", {
        roomId,
        userId: user.id,
      });
      for (const otherUser of users.values()) {
        if (otherUser.id !== user.id) {
          otherUser.roomIds.delete(roomId);
        }
      }
    }

    users.delete(socket.id);
    io.emit("users:update", allPublicUsers());
  });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, users: users.size });
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Virtual Cosmos server running on http://localhost:${PORT}`);
});
