"use client";

import { useCallback, useRef, useState } from "react";
import type { KokoroTTS } from "kokoro-js";

type TtsStatus = "idle" | "loading" | "ready" | "speaking" | "error";

function detectWebGpuSupport(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

export function useKokoroTTS() {
  const [ttsStatus, setTtsStatus] = useState<TtsStatus>("idle");
  const [webGpuSupported] = useState<boolean>(detectWebGpuSupport);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const ttsInstanceRef = useRef<KokoroTTS | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const stopCurrentAudio = useCallback(() => {
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.stop();
      } catch {}
      currentSourceRef.current = null;
    }
  }, []);

  const initializeTts = useCallback(async (): Promise<KokoroTTS> => {
    if (ttsInstanceRef.current) return ttsInstanceRef.current;

    setTtsStatus("loading");
    setErrorMessage(null);

    const { KokoroTTS } = await import("kokoro-js");

    const dtype = webGpuSupported ? "fp32" : "q8";
    const device = webGpuSupported ? "webgpu" : "wasm";

    const instance = await KokoroTTS.from_pretrained(
      "onnx-community/Kokoro-82M-v1.0-ONNX",
      { dtype, device }
    );

    ttsInstanceRef.current = instance;
    setTtsStatus("ready");
    return instance;
  }, [webGpuSupported]);

  const speak = useCallback(
    async (text: string) => {
      if (!text) return;

      stopCurrentAudio();

      let instance: KokoroTTS;
      try {
        instance = await initializeTts();
      } catch (error) {
        setTtsStatus("error");
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load TTS model"
        );
        return;
      }

      setTtsStatus("speaking");

      try {
        const audio = await instance.generate(text, {
          voice: "af_heart",
          speed: 1.0,
        });

        if (!audioContextRef.current) {
          audioContextRef.current = new AudioContext();
        }

        const audioContext = audioContextRef.current;
        const audioBuffer = await audioContext.decodeAudioData(audio.toWav());

        const source = audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContext.destination);
        source.onended = () => {
          if (currentSourceRef.current === source) {
            currentSourceRef.current = null;
            setTtsStatus("ready");
          }
        };

        currentSourceRef.current = source;
        source.start();
      } catch (error) {
        setTtsStatus("error");
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to synthesize audio"
        );
      }
    },
    [initializeTts, stopCurrentAudio]
  );

  const cancel = useCallback(() => {
    stopCurrentAudio();
    if (ttsInstanceRef.current) {
      setTtsStatus("ready");
    }
  }, [stopCurrentAudio]);

  return { speak, cancel, ttsStatus, webGpuSupported, errorMessage };
}
