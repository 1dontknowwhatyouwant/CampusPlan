// API 호출 모듈. 기본은 백엔드 없이 브라우저에서 동작하는 목업(mock/mockApi.ts)이고,
// NEXT_PUBLIC_API_MODE=server 로 빌드하면 백엔드를 부릅니다. 화면은 어느 쪽이든 api 만 씁니다.
// 백엔드를 쓸 때는 같은 출처의 /api/* 만 부르고(next.config.ts 의 rewrites 가 백엔드로 넘김),
// 오류는 { error: { code, message } } 를 ApiError 로 바꿔 던집니다. 계산은 하지 않습니다.
import { ApiError } from "./apiError";
import { createMockApi } from "./mock/mockApi";
import type {
  Account,
  AdminVolunteerRecord,
  CourseCategory,
  CoursePage,
  Credits,
  Dashboard,
  Day,
  Department,
  Enrollment,
  Grade,
  GraduationCheck,
  Semester,
  SemesterStatus,
  Slot,
  Student,
  Timetable,
  VolunteerList,
  VolunteerRecord,
  VolunteerStatus,
} from "./types";

export const GENERIC_ERROR = "요청을 처리하지 못했습니다";

export { ApiError };

/** 목업으로 동작하는지. 샘플 데이터 안내와 샘플 계정 버튼을 보여 줄 때 씁니다. */
export const IS_MOCK = process.env.NEXT_PUBLIC_API_MODE !== "server";

/** 세션이 없거나 만료된 응답(401 UNAUTHENTICATED)을 받았을 때 부를 함수. AuthProvider 가 등록합니다. */
let onUnauthenticated: (() => void) | null = null;
export function setUnauthenticatedHandler(handler: (() => void) | null) {
  onUnauthenticated = handler;
}

type Query = Record<string, string | number | undefined | null>;

function withQuery(path: string, query?: Query) {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  /** true 면 401 이어도 로그인 화면으로 보내지 않습니다(로그인·로그인 상태 확인용). */
  skipAuthRedirect?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, skipAuthRedirect = false } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(withQuery(`/api${path}`, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "서버에 연결하지 못했습니다");
  }

  if (response.status === 204) return undefined as T;

  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
    const apiError = new ApiError(
      response.status,
      err?.code ?? "UNKNOWN",
      err?.message ?? GENERIC_ERROR,
    );
    if (apiError.code === "UNAUTHENTICATED" && !skipAuthRedirect) onUnauthenticated?.();
    throw apiError;
  }
  return data as T;
}

/** 화면에 보여 줄 오류 문구. 서버 메시지가 있으면 그대로 씁니다. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status >= 500 || error.code === "UNKNOWN") return GENERIC_ERROR;
    return error.message;
  }
  return GENERIC_ERROR;
}

const serverApi = {
  // 인증
  login: (loginId: string, password: string) =>
    request<Account>("/auth/login", {
      method: "POST",
      body: { loginId, password },
      skipAuthRedirect: true,
    }),
  signup: (body: { loginId: string; password: string; name: string; departmentId: number }) =>
    request<Account>("/auth/signup", { method: "POST", body, skipAuthRedirect: true }),
  departments: () => request<Department[]>("/departments", { skipAuthRedirect: true }),
  logout: () => request<void>("/auth/logout", { method: "POST", skipAuthRedirect: true }),
  authMe: () => request<Account>("/auth/me", { skipAuthRedirect: true }),

  // 학생
  me: () => request<Student>("/me"),
  dashboard: () => request<Dashboard>("/me/dashboard"),
  credits: () => request<Credits>("/me/credits"),
  graduationCheck: () => request<GraduationCheck>("/me/graduation-check"),

  // 과목·학기
  courses: (q: { q?: string; category?: CourseCategory | ""; page?: number; size?: number }) =>
    request<CoursePage>("/courses", { query: q }),
  semesters: () => request<Semester[]>("/me/semesters"),
  createSemester: (body: { year: number; term: 1 | 2; status: SemesterStatus }) =>
    request<Semester>("/me/semesters", { method: "POST", body }),

  // 시간표·수강
  timetable: (semesterId?: number) =>
    request<Timetable>("/me/timetable", { query: { semesterId } }),
  enrollments: (semesterId?: number) =>
    request<Enrollment[]>("/me/enrollments", { query: { semesterId } }),
  enroll: (semesterId: number, courseId: number) =>
    request<Enrollment>("/me/enrollments", {
      method: "POST",
      body: { semesterId, courseId, grade: null },
    }),
  updateGrade: (enrollmentId: number, grade: Grade | null) =>
    request<Enrollment>(`/enrollments/${enrollmentId}`, { method: "PATCH", body: { grade } }),
  cancelEnrollment: (enrollmentId: number) =>
    request<void>(`/enrollments/${enrollmentId}`, { method: "DELETE" }),
  addSchedules: (enrollmentId: number, slots: { day: Day; period: number; room: string }[]) =>
    request<{ slots: Slot[] }>(`/enrollments/${enrollmentId}/schedules`, {
      method: "POST",
      body: { slots },
    }),
  deleteSchedule: (scheduleId: number) =>
    request<void>(`/schedules/${scheduleId}`, { method: "DELETE" }),

  // 봉사
  volunteers: (status?: VolunteerStatus | "") =>
    request<VolunteerList>("/me/volunteers", { query: { status } }),
  addVolunteer: (body: { activityName: string; activityDate: string; hours: number }) =>
    request<VolunteerRecord>("/me/volunteers", { method: "POST", body }),

  // 관리자
  adminVolunteers: (status?: VolunteerStatus | "") =>
    request<AdminVolunteerRecord[]>("/admin/volunteers", { query: { status } }),
  approveVolunteer: (recordId: number) =>
    request<{ recordId: number; status: VolunteerStatus }>(
      `/admin/volunteers/${recordId}/approve`,
      { method: "POST" },
    ),
  cancelApproval: (recordId: number) =>
    request<{ recordId: number; status: VolunteerStatus }>(
      `/admin/volunteers/${recordId}/cancel-approval`,
      { method: "POST" },
    ),
  rejectVolunteer: (recordId: number) =>
    request<{ recordId: number; status: VolunteerStatus }>(
      `/admin/volunteers/${recordId}/reject`,
      { method: "POST" },
    ),
  approveAll: (studentId: number) =>
    request<{ approvedCount: number; totalApprovedHours: number }>(
      `/admin/students/${studentId}/volunteers/approve-all`,
      { method: "POST" },
    ),
};

export type Api = typeof serverApi;

export const api: Api = IS_MOCK ? createMockApi(() => onUnauthenticated?.()) : serverApi;
