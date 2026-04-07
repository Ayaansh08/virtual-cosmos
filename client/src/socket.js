import { io } from "socket.io-client";

const socket = io("http://localhost:3001", {
  autoConnect: false,
});

export const ensureSocketConnected = () => {
  if (!socket.connected) {
    socket.connect();
  }
};

export default socket;
