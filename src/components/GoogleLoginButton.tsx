import { useEffect, useRef, useState } from "react";
import { Chrome } from "lucide-react";
import { useAuth } from "../context/AuthContext";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, string | number | boolean>,
          ) => void;
        };
      };
    };
  }
}
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

let loading: Promise<void> | undefined;
let initialized = false;
let receive: ((credential: string) => void) | undefined;
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return (loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    const failed = () => {
      script.remove();
      loading = undefined;
      reject(new Error("Google unavailable"));
    };
    script.onerror = failed;
    script.onload = () => (window.google?.accounts?.id ? resolve() : failed());
    document.head.appendChild(script);
  }));
}
export default function GoogleLoginButton() {
  const { googleLogin } = useAuth();
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(Boolean(window.google));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    loadGoogle().then(
      () => {
        if (active) setReady(true);
      },
      () => {
        if (active)
          setError(
            "Could not load Google sign-in. Check your connection and reload.",
          );
      },
    );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!clientId || !ready || !window.google || !ref.current) return;
    let busy = false;
    const signIn = async (credential: string) => {
      if (busy) return;
      busy = true;
      setError("");
      try {
        await googleLogin(credential);
      } catch {
        setError(
          "Google sign-in failed. Try again with the Google account you used to join TaskFlow.",
        );
      } finally {
        busy = false;
      }
    };
    receive = signIn;
    if (!initialized) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: ({ credential }) => receive?.(credential),
      });
      initialized = true;
    }
    const host = ref.current;
    let previous = 0;
    const draw = () => {
      const width = Math.min(400, host.clientWidth - 4);
      if (width < 1 || previous === width || !window.google) return;
      previous = width;
      host.replaceChildren();
      window.google.accounts.id.renderButton(host, {
        theme: "outline",
        size: "large",
        width,
        type: width < 210 ? "icon" : "standard",
        text: "continue_with",
        shape: "rectangular",
      });
    };
    const observer = new ResizeObserver(draw);
    observer.observe(host);
    draw();
    return () => {
      observer.disconnect();
      if (receive === signIn) receive = undefined;
    };
  }, [googleLogin, ready]);

  if (!clientId)
    return (
      <div className="google-stack">
        <button
          type="button"
          className="google-fallback"
          onClick={() =>
            setError(
              "Add VITE_GOOGLE_CLIENT_ID and enable POST /api/auth/google on the backend for real Google sign-in.",
            )
          }
        >
          <Chrome size={18} /> Continue with Google
        </button>
        {error && <p className="form-error">{error}</p>}
      </div>
    );
  if (!ready && error)
    return (
      <p role="alert" className="form-error">
        {error}
      </p>
    );
  if (!ready)
    return <div className="google-loading">Loading Google sign-in…</div>;
  return (
    <div
      className="google-stack"
      style={{ gridTemplateColumns: "minmax(0,1fr)" }}
    >
      <div
        className="google-button-wrap"
        ref={ref}
        style={{ contain: "inline-size", minWidth: 0 }}
      />
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
