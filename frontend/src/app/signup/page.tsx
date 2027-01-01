"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { ApiError, IS_MOCK, api, errorMessage } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";
import type { Department } from "@/lib/types";
import { useApi } from "@/lib/useApi";

// 입력 규칙은 서버(POST /api/auth/signup)와 같게 맞춘 안내용입니다. 최종 검사는 서버가 합니다.
const LOGIN_ID_PATTERN = /^[A-Za-z0-9_]{4,30}$/;
const MIN_PASSWORD = 8;

function signupErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === "DUPLICATE") return "이미 사용 중인 아이디입니다";
    if (error.code === "TOO_MANY_SIGNUPS") return error.message; // 다시 시도할 수 있는 시간 포함
    if (error.code === "FORBIDDEN")
      return "허용되지 않은 주소에서 보낸 요청입니다. 서버의 허용 출처(CORS_ALLOWED_ORIGINS)를 확인해 주세요";
  }
  return errorMessage(error);
}

/** 입학년도별 학과 목록을 단과대학으로 묶습니다. */
function groupByCollege(departments: Department[]) {
  const groups = new Map<string, Department[]>();
  for (const d of departments) {
    const list = groups.get(d.college) ?? [];
    list.push(d);
    groups.set(d.college, list);
  }
  return [...groups.entries()];
}

export default function SignupPage() {
  const { state, signup } = useAuth();
  const router = useRouter();
  const departments = useApi(api.departments, "departments");

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [name, setName] = useState("");
  const [admissionYear, setAdmissionYear] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (state.status === "signed-in") router.replace(homeFor(state.account.role));
  }, [state, router]);

  const years = useMemo(
    () =>
      [...new Set((departments.data ?? []).map((d) => d.admissionYear))].sort((a, b) => b - a),
    [departments.data],
  );
  const collegeGroups = useMemo(
    () =>
      groupByCollege(
        (departments.data ?? []).filter((d) => String(d.admissionYear) === admissionYear),
      ),
    [departments.data, admissionYear],
  );

  const loginIdInvalid = loginId !== "" && !LOGIN_ID_PATTERN.test(loginId.trim());
  const passwordShort = password !== "" && password.length < MIN_PASSWORD;
  const confirmMismatch = passwordConfirm !== "" && password !== passwordConfirm;
  const ready =
    LOGIN_ID_PATTERN.test(loginId.trim()) &&
    password.length >= MIN_PASSWORD &&
    password === passwordConfirm &&
    name.trim() !== "" &&
    departmentId !== "";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setError(null);
    setSubmitting(true);
    try {
      await signup({
        loginId: loginId.trim(),
        password,
        name: name.trim(),
        departmentId: Number(departmentId),
      });
      // 이동은 위 effect 가 처리합니다. 이 화면의 상태가 보존되므로 비밀번호를 비워 둔다.
      setPassword("");
      setPasswordConfirm("");
    } catch (err) {
      setError(signupErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} className="w-full max-w-sm" noValidate>
        <h1 className="text-[1.625rem] font-bold tracking-[-0.02em]">회원가입</h1>
        <p className="mt-1 text-sm text-muted">
          학생 계정을 만듭니다. 가입하면 바로 로그인됩니다.
          {IS_MOCK &&
            " 시연용이라 계정과 입력한 내용은 이 브라우저에만 저장되니, 다른 곳에서 쓰는 비밀번호는 넣지 마세요."}
        </p>

        <div className="mt-8 space-y-4">
          <div>
            <label htmlFor="loginId" className="mb-2 block text-sm font-semibold text-ink-soft">
              아이디
            </label>
            <input
              id="loginId"
              name="loginId"
              className="field"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={30}
              required
              aria-invalid={loginIdInvalid}
              aria-describedby="loginId-help"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
            />
            <p
              id="loginId-help"
              className={`mt-1 text-xs ${loginIdInvalid ? "text-danger" : "text-muted"}`}
            >
              영문·숫자·밑줄(_) 4~30자
            </p>
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold text-ink-soft">
              비밀번호
            </label>
            <input
              id="password"
              name="password"
              type="password"
              className="field"
              autoComplete="new-password"
              maxLength={200}
              required
              aria-invalid={passwordShort}
              aria-describedby="password-help"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p
              id="password-help"
              className={`mt-1 text-xs ${passwordShort ? "text-danger" : "text-muted"}`}
            >
              {MIN_PASSWORD}자 이상
            </p>
          </div>

          <div>
            <label htmlFor="passwordConfirm" className="mb-2 block text-sm font-semibold text-ink-soft">
              비밀번호 확인
            </label>
            <input
              id="passwordConfirm"
              name="passwordConfirm"
              type="password"
              className="field"
              autoComplete="new-password"
              maxLength={200}
              required
              aria-invalid={confirmMismatch}
              aria-describedby={confirmMismatch ? "confirm-help" : undefined}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
            />
            {confirmMismatch && (
              <p id="confirm-help" className="mt-1 text-xs text-danger">
                비밀번호가 서로 다릅니다
              </p>
            )}
          </div>

          <div>
            <label htmlFor="name" className="mb-2 block text-sm font-semibold text-ink-soft">
              이름
            </label>
            <input
              id="name"
              name="name"
              className="field"
              autoComplete="off"
              maxLength={50}
              required
              aria-describedby="name-help"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <p id="name-help" className="mt-1 text-xs text-muted">
              화면에 표시할 이름입니다. 실명이 아니어도 됩니다.
            </p>
          </div>

          <div className="grid grid-cols-[7rem_1fr] gap-3">
            <div>
              <label htmlFor="admissionYear" className="mb-2 block text-sm font-semibold text-ink-soft">
                입학년도
              </label>
              <select
                id="admissionYear"
                className="field"
                required
                disabled={!departments.data}
                value={admissionYear}
                onChange={(e) => {
                  setAdmissionYear(e.target.value);
                  setDepartmentId("");
                }}
              >
                <option value="">선택</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="departmentId" className="mb-2 block text-sm font-semibold text-ink-soft">
                학과
              </label>
              <select
                id="departmentId"
                className="field"
                required
                disabled={admissionYear === ""}
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">{admissionYear === "" ? "입학년도 먼저" : "선택"}</option>
                {collegeGroups.map(([college, list]) => (
                  <optgroup key={college} label={college}>
                    {list.map((d) => (
                      <option key={d.departmentId} value={d.departmentId}>
                        {d.departmentName}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
          {departments.error != null && (
            <p role="alert" className="text-sm text-danger">
              학과 목록을 불러오지 못했습니다.{" "}
              <button type="button" className="text-link" onClick={() => void departments.reload()}>
                다시 시도
              </button>
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn btn-primary mt-7 min-h-[3.25rem] w-full text-base"
          disabled={submitting || !ready || state.status === "loading"}
        >
          {submitting ? "가입 중…" : "가입하기"}
        </button>

        <p className="mt-6 text-sm text-muted">
          이미 계정이 있으면{" "}
          <Link href="/login" className="text-link">
            로그인
          </Link>
          하세요.
        </p>
      </form>
    </AuthLayout>
  );
}
