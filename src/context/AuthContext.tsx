import { unlinkPush } from "../PushPanel";
import {isAxiosError} from "axios";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "../types";
import {
  getCurrentUser,
  googleLoginUser,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile,
} from "../services/authService";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (data: { email: string; password: string }) => Promise<void>;
  register: (data: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  googleLogin: (credential: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  saveProfile: (data: { name: string; avatar?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      setUser(await getCurrentUser());
    } catch (err) {
      if(isAxiosError(err)&&err.response?.status===401)setUser(null);else throw err;
    }
  }, []);

  const initial = useRef<Promise<User> | null>(null);
  const [attempt,retry]=useState(0);
  const [problem,report]=useState("");
  const [wait,delay]=useState(0);
  useEffect(()=>{
    if(wait<=0)return;
    const id=setTimeout(()=>delay(x=>Math.max(0,x-1)),1000);
    return ()=>clearTimeout(id);
  },[wait]);
  useEffect(()=>{
    let active=true;
    const check=initial.current??=getCurrentUser();
    check.then(value=>{
      if(!active)return;
      initial.current=null;setUser(value);setLoading(false);
    },err=>{
      if(!active)return;
      initial.current=null;
      const status=isAxiosError(err)?err.response?.status:undefined;
      if(status===401){setUser(null);setLoading(false);return}
      if(status===429){
        const seconds=Number(err.response?.headers?.["retry-after"]);
        delay(Number.isFinite(seconds)&&seconds>0?Math.ceil(seconds):60);
        report("Too many requests. Keep this tab open to preserve drafts.");
      }else report("Cannot check your session. Check the server connection and retry.");
    });
    return ()=>{active=false};
  },[attempt]);

  const login = async (data: { email: string; password: string }) => {
    const result = await loginUser(data);
    if (!result.success || !result.data)
      throw new Error(result.message || "Login failed");
    setUser(result.data.user);
  };

  const register = async (data: {
    name: string;
    email: string;
    password: string;
  }) => {
    const result = await registerUser(data);
    if (!result.success || !result.data)
      throw new Error(result.message || "Registration failed");
    setUser(result.data.user);
  };

  const googleLogin = async (credential: string) => {
    const result = await googleLoginUser(credential);
    if (!result.success || !result.data)
      throw new Error(result.message || "Google sign-in failed");
    setUser(result.data.user);
  };

  const logout = async () => {
    try {
      try { await unlinkPush(); } catch {}
      await logoutUser();
    } finally {
      try {
        if (user?.id) sessionStorage.removeItem("tf-previews:" + user.id);
      } catch {}
      setUser(null);
    }
  };

  const saveProfile = async (data: { name: string; avatar?: string }) => {
    const updated = await updateProfile(data);
    setUser(updated);
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      googleLogin,
      logout,
      refreshUser,
      saveProfile,
    }),
    [user, loading, refreshUser],
  );
  if(loading&&problem)return <main className="boot"><div className="glass" role="alert"><h2>Session check paused</h2><p>{problem}</p><button className="btn primary" disabled={wait>0} onClick={()=>{report("");retry(n=>n+1)}}>{wait?"Retry in "+wait+"s":"Retry session"}</button></div></main>;
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
