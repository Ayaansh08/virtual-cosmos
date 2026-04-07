# Virtual Cosmos

Virtual Cosmos is a full-stack, real-time 2D virtual space app.

- `server/`: Express + Socket.IO backend that tracks users, movement, proximity rooms, and chat.
- `client/`: React + Vite + PixiJS + Tailwind frontend with live avatar movement and proximity chat UI.

## Setup

Install dependencies in both projects:

```bash
cd server
npm install

cd ../client
npm install
```

## Run

Use two terminals.

1. Start server:

```bash
cd server
npm run dev
```

You can also run production mode with:

```bash
npm start
```

2. Start client:

```bash
cd client
npm run dev
```

Open the client URL shown by Vite (typically `http://localhost:5173`).

## How Proximity Chat Works

- Each connected user gets a random spawn position and pastel color.
- Movement updates are streamed in real time.
- When two users are within a radius of `150`, the server creates a shared Socket.IO room and emits `proximity:connected` to both clients.
- Users can chat only within active proximity rooms via `chat:message`.
- If users move apart (or one disconnects), the room is removed and clients receive `proximity:disconnected`.

## Folder Structure

```text
virtual-cosmos/
|- client/
|  |- src/
|  |  |- App.jsx
|  |  |- socket.js
|  |  |- components/
|  |  |  |- EntryScreen.jsx
|  |  |  |- CosmosCanvas.jsx
|  |  |  `- ChatPanel.jsx
|  |  `- index.css
|  |- package.json
|  |- tailwind.config.js
|  `- postcss.config.js
`- server/
   |- index.js
   `- package.json
```
