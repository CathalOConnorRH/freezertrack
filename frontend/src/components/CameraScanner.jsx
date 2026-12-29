// Camera scanning requires HTTPS except on localhost.
// On local network, either access via http://raspberrypi.local (works on most
// home networks) or enable HTTPS in nginx using the self-signed cert from
// scripts/gen-cert.sh

import { useRef, useEffect, useState, useCallback } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { Camera } from "lucide-react";
import Button from "./ui/Button";

const COOLDOWN_MS = 3000;

export default function CameraScanner({ onScan }) {
  const videoRef = useRef(null);
  const readerRef = useRef(null);
  const lastScanRef = useRef({ text: "", time: 0 });
  const [permState, setPermState] = useState("prompt");
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    navigator.permissions
      ?.query({ name: "camera" })
      .then((result) => setPermState(result.state))
      .catch(() => setPermState("prompt"));
  }, []);

  const startScanning = useCallback(() => {
    if (!videoRef.current) return;
    const reader = new BrowserMultiFormatReader();
    readerRef.current = reader;
    reader.decodeFromVideoDevice(undefined, videoRef.current, (result, err) => {
      if (result) {
        const text = result.getText();
        const now = Date.now();
        if (
          text === lastScanRef.current.text &&
          now - lastScanRef.current.time < COOLDOWN_MS
        ) {
          return;
        }
        lastScanRef.current = { text, time: now };
        setFlash(true);
        setTimeout(() => {
          setFlash(false);
          onScan(text);
        }, 200);
      }
    });
  }, [onScan]);

  useEffect(() => {
    if (permState === "granted") {
      startScanning();
    }
    return () => {
      readerRef.current?.reset?.();
    };
  }, [permState, startScanning]);

  const requestCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermState("granted");
    } catch {
      setPermState("denied");
    }
  };

  if (permState === "denied") {
    return (
      <div className="bg-danger-soft border border-danger/30 rounded-2xl p-6 text-center">
        <p className="font-semibold text-danger mb-2">Camera access was blocked.</p>
        <p className="text-sm text-danger">
          To re-enable:
          <br />
          <strong>iOS:</strong> Settings &rarr; Safari &rarr; Camera &rarr; Allow
          <br />
          <strong>Android:</strong> tap the lock icon in your browser's address bar
        </p>
      </div>
    );
  }

  if (permState === "prompt") {
    return (
      <Button
        onClick={requestCamera}
        size="lg"
        className="w-full py-6 h-auto text-lg flex-col gap-2"
      >
        <Camera size={28} aria-hidden="true" />
        Tap to enable camera
      </Button>
    );
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-line bg-surface p-2 shadow-sm">
      <div className="relative rounded-xl overflow-hidden bg-nav">
        <video
          ref={videoRef}
          className="w-full aspect-[4/3] object-cover"
          playsInline
          muted
        />
        {/* Corner guides */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-[200px] h-[200px]">
            {/* Top-left corner */}
            <div className="absolute top-0 left-0 w-6 h-1 rounded-br bg-brand" />
            <div className="absolute top-0 left-0 w-1 h-6 rounded-br bg-brand" />
            {/* Top-right corner */}
            <div className="absolute top-0 right-0 w-6 h-1 rounded-bl bg-brand" />
            <div className="absolute top-0 right-0 w-1 h-6 rounded-bl bg-brand" />
            {/* Bottom-left corner */}
            <div className="absolute bottom-0 left-0 w-6 h-1 rounded-tr bg-brand" />
            <div className="absolute bottom-0 left-0 w-1 h-6 rounded-tr bg-brand" />
            {/* Bottom-right corner */}
            <div className="absolute bottom-0 right-0 w-6 h-1 rounded-tl bg-brand" />
            <div className="absolute bottom-0 right-0 w-1 h-6 rounded-tl bg-brand" />
          </div>
        </div>
        {/* Live indicator */}
        <div className="absolute top-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-nav/70 px-2.5 py-1">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-ok opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-ok" />
          </span>
          <span className="text-[11px] font-semibold text-white">Scanning</span>
        </div>
        {/* Scan flash overlay */}
        {flash && (
          <div className="absolute inset-0 bg-ok/30 pointer-events-none" />
        )}
      </div>
      <p className="mt-2 mb-0.5 text-center text-xs text-muted">
        Center the barcode or QR label inside the guides
      </p>
    </div>
  );
}
