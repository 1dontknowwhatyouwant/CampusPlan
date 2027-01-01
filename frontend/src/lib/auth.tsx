"use client";

// 로그인 상태 확인. 화면을 열 때 GET /api/auth/me 로 계정과 역할을 확인하고,
// 401 응답을 받으면 로그인 화면으로 보냅니다. 화면 이동은 편의 기능이며 권한 검사는 서버가 합니다.
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError, setUnauthenticatedHandler } from "./api";
import { demoLogin } from "./mock/mockApi";
import type { Account, Role } from "./types";

type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "error"; message: string }
  | { status: "signed-in"; account: Account };

interface AuthContextValue {
  state: AuthState;
  login: (loginId: string, password: string) => Promise<Account>;
  /** 목업에서만 씁니다. 샘플 계정으로 비밀번호 없이 로그인합니다. */
  loginDemo: (loginId: string) => Promise<Account>;
  signup: (body: SignupInput) => Promise<Account>;
  logout: () => Promise<void>;
  retry: () => void;
}

export interface SignupInput {
  loginId: string;
  password: string;
  name: string;
  departmentId: number;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function homeFor(role: Role) {
  return role === "ADMIN" ? "/admin/volunteers" : "/dashboard";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const check = useCallback(async () => {
    try {
      const account = await api.authMe();
      setState({ status: "signed-in", account });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setState({ status: "anonymous" });
      else setState({ status: "error", message: "로그인 상태를 확인하지 못했습니다" });
    }
  }, []);

  useEffect(() => {
    // 첫 화면에서 한 번 로그인 상태를 확인합니다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [check]);

  useEffect(() => {
    setUnauthenticatedHandler(() => {
      setState({ status: "anonymous" });
      router.replace("/login");
    });
    return () => setUnauthenticatedHandler(null);
  }, [router]);

  const login = useCallback(async (loginId: string, password: string) => {
    const account = await api.login(loginId, password);
    setState({ status: "signed-in", account });
    return account;
  }, []);

  const loginDemo = useCallback(async (loginId: string) => {
    const account = await demoLogin(loginId);
    setState({ status: "signed-in", account });
    return account;
  }, []);

  // 가입하면 서버가 바로 로그인 세션을 만듭니다.
  const signup = useCallback(async (body: SignupInput) => {
    const account = await api.signup(body);
    setState({ status: "signed-in", account });
    return account;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // 이미 세션이 끝났어도 로그인 화면으로 보냅니다.
    }
    setState({ status: "anonymous" });
    router.replace("/login");
  }, [router]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    void check();
  }, [check]);

  const value = useMemo(
    () => ({ state, login, loginDemo, signup, logout, retry }),
    [state, login, loginDemo, signup, logout, retry],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth 는 AuthProvider 안에서만 쓸 수 있습니다");
  return ctx;
}

/** 역할이 맞는 계정만 children 을 보여 주고, 아니면 로그인 화면이나 자기 역할의 첫 화면으로 보냅니다. */
export function useRequireRole(role: Role) {
  const { state } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "anonymous") router.replace("/login");
    else if (state.status === "signed-in" && state.account.role !== role)
      router.replace(homeFor(state.account.role));
  }, [state, role, router]);

  return state.status === "signed-in" && state.account.role === role ? state.account : null;
}
