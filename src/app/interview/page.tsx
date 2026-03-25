"use client";

import { useChat } from "@ai-sdk/react";
import { useEffect, useRef, useState } from "react";
import { useKokoroTTS } from "@/hooks/useKokoroTTS";

export default function InterviewPage() {
  const { messages, sendMessage, status } = useChat();
  const [input, setInput] = useState("");
  const [isMuted, setIsMuted] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const hasStarted = useRef(false);
  const spokenIds = useRef<Set<string>>(new Set());
  const { speak, cancel, ttsStatus, webGpuSupported, errorMessage } =
    useKokoroTTS();

  useEffect(() => {
    if (!hasStarted.current && status === "ready") {
      hasStarted.current = true;
      sendMessage({ text: "Start the interview" });
    }
  }, [status, sendMessage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (status !== "ready" || isMuted) return;

    const assistantMessages = messages.filter((m) => m.role === "assistant");
    const lastMessage = assistantMessages[assistantMessages.length - 1];

    if (!lastMessage || spokenIds.current.has(lastMessage.id)) return;

    const text =
      lastMessage.parts
        ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
        .map((p) => p.text)
        .join("") ?? "";

    if (!text) return;

    spokenIds.current.add(lastMessage.id);
    speak(text);
  }, [status, messages, isMuted, speak]);

  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || status !== "ready") return;
    sendMessage({ text: input });
    setInput("");
  };

  const handleMuteToggle = () => {
    setIsMuted((prev) => !prev);
    if (!isMuted) cancel();
  };

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto">
      <header className="p-4 border-b border-gray-200 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Interview Agent</h1>
          <p className="text-sm text-gray-500">Technical Interview Session</p>
        </div>
        <button
          onClick={handleMuteToggle}
          className="text-sm px-3 py-1 rounded-lg border border-gray-300 hover:bg-gray-100"
          title={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted ? "🔇 Muted" : "🔊 Speaking"}
        </button>
      </header>

      {ttsStatus === "loading" && (
        <div className="px-4 py-2 text-sm text-gray-500">
          ⏳ Loading Kokoro model...
        </div>
      )}

      {!webGpuSupported && ttsStatus !== "idle" && (
        <div className="px-4 py-2 text-sm text-amber-600">
          ⚠️ WebGPU not supported — using slower WASM fallback
        </div>
      )}

      {ttsStatus === "error" && errorMessage && (
        <div className="px-4 py-2 text-sm text-red-600">{errorMessage}</div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => {
            const text =
              m.parts
                ?.filter(
                  (p): p is { type: "text"; text: string } => p.type === "text"
                )
                .map((p) => p.text)
                .join("") ?? "";

            if (!text) return null;

            return (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-2 ${
                    m.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-900"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{text}</p>
                </div>
              </div>
            );
          })}

        {status === "streaming" && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-lg px-4 py-2 text-gray-400">
              Thinking...
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t border-gray-200 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your answer..."
          className="flex-1 border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={status !== "ready"}
        />
        <button
          type="submit"
          disabled={status !== "ready" || !input.trim()}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50 hover:bg-blue-700"
        >
          Send
        </button>
      </form>
    </div>
  );
}
