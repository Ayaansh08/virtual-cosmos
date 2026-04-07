import { useState } from "react";

function EntryScreen({ onEnter, myColor }) {
  const [name, setName] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      return;
    }
    onEnter(trimmedName);
  };

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[#0d0d1a]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(30,58,138,0.35),transparent_40%),radial-gradient(circle_at_80%_10%,rgba(14,116,144,0.25),transparent_35%),radial-gradient(circle_at_50%_100%,rgba(30,41,59,0.8),transparent_55%)]" />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-700/60 bg-[#111827]/85 p-8 shadow-2xl backdrop-blur-md">
        <h1 className="text-center text-3xl font-bold tracking-tight text-slate-100">
          Virtual Cosmos
        </h1>
        <p className="mt-3 text-center text-sm text-slate-300">
          Pick a callsign and step into the shared space.
        </p>
        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-400">
              Display Name
            </span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={24}
              className="w-full rounded-lg border border-slate-600/60 bg-slate-900/80 px-4 py-3 text-slate-100 outline-none transition focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-300/25"
              placeholder="NovaPilot"
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-lg px-4 py-3 font-semibold text-slate-100 transition hover:-translate-y-0.5 active:translate-y-0"
            style={{
              backgroundColor: myColor || "#0e7490",
              boxShadow: `0 10px 24px ${myColor || "#0e7490"}55`,
            }}
          >
            Enter Cosmos
          </button>
        </form>
      </div>
    </div>
  );
}

export default EntryScreen;
