// 목업 API 의 데이터 저장소. DB 대신 브라우저의 localStorage 를 쓰므로 데이터는 그 브라우저에만 있습니다.
import type {
  Course,
  CourseCategory,
  Day,
  Department,
  Grade,
  Role,
  RuleType,
  SemesterStatus,
  VolunteerStatus,
} from "../types";
import { SAMPLE_RULES, SAMPLE_STUDENTS, SAMPLE_VERSION } from "./sample";

// ---- 기준 데이터(읽기 전용): 학과·과목·졸업 규칙 ----

export interface Rule {
  ruleId: number;
  name: string;
  ruleType: RuleType;
  requiredValue: number | null;
  requiredCourseId: number | null;
  college: string | null;
  departmentName: string | null;
  yearFrom: number;
  yearTo: number | null;
  isVerified: boolean;
}

export interface Catalog {
  departments: Department[];
  /** 이름·과목코드 순 (MySQL 정렬 순서 그대로) */
  courses: Course[];
  courseById: Map<number, Course>;
  /** 과목 id → courses 안의 위치. 과목명 순 정렬에 씁니다. */
  courseOrder: Map<number, number>;
  rules: Rule[];
}

interface CatalogFile {
  departments: [number, number, string, string][];
  courses: [number, string, string, number, CourseCategory][];
  rules: [
    number,
    string,
    RuleType,
    number | null,
    number | null,
    string | null,
    string | null,
    number,
    number | null,
    0 | 1,
  ][];
}

let catalogPromise: Promise<Catalog> | null = null;

/** 기준 데이터는 처음 필요할 때 한 번만 내려받습니다(첫 화면 번들에 넣지 않음). */
export function loadCatalog(): Promise<Catalog> {
  catalogPromise ??= import("./catalog.json").then(
    (module) => parseCatalog(module.default as unknown as CatalogFile),
    (error) => {
      catalogPromise = null; // 다음 호출에서 다시 받는다
      throw error;
    },
  );
  return catalogPromise;
}

function parseCatalog(file: CatalogFile): Catalog {
  const courses = file.courses.map(([courseId, code, name, credits, category]) => ({
    courseId,
    code,
    name,
    credits,
    category,
  }));
  return {
    departments: file.departments.map(([departmentId, admissionYear, college, departmentName]) => ({
      departmentId,
      admissionYear,
      college,
      departmentName,
    })),
    courses,
    courseById: new Map(courses.map((c) => [c.courseId, c])),
    courseOrder: new Map(courses.map((c, index) => [c.courseId, index])),
    rules: [
      ...file.rules.map(
        ([ruleId, name, ruleType, requiredValue, requiredCourseId, college, departmentName, yearFrom, yearTo, verified]) => ({
          ruleId,
          name,
          ruleType,
          requiredValue,
          requiredCourseId,
          college,
          departmentName,
          yearFrom,
          yearTo,
          isVerified: verified === 1,
        }),
      ),
      ...SAMPLE_RULES.map((rule) => ({
        ...rule,
        requiredCourseId: null,
        college: null,
        departmentName: null,
        yearTo: null,
        isVerified: false,
      })),
    ],
  };
}

// ---- 바뀌는 데이터: DB 테이블에 대응 ----

export interface AccountRow {
  accountId: number;
  loginId: string;
  role: Role;
  studentId: number | null;
  /** 가입한 계정만 있습니다. 샘플 계정은 비밀번호가 없습니다. */
  password: { salt: string; hash: string } | null;
}

export interface StudentRow {
  studentId: number;
  name: string;
  departmentId: number;
  admissionYear: number;
}

export interface SemesterRow {
  semesterId: number;
  studentId: number;
  year: number;
  term: 1 | 2;
  status: SemesterStatus;
}

export interface EnrollmentRow {
  enrollmentId: number;
  studentId: number;
  semesterId: number;
  courseId: number;
  grade: Grade | null;
}

export interface ScheduleRow {
  scheduleId: number;
  enrollmentId: number;
  day: Day;
  period: number;
  room: string | null;
}

export interface VolunteerRow {
  recordId: number;
  studentId: number;
  activityName: string;
  activityDate: string;
  hours: number;
  status: VolunteerStatus;
  approvedAt: string | null;
}

export interface State {
  version: number;
  nextId: number;
  accounts: AccountRow[];
  students: StudentRow[];
  semesters: SemesterRow[];
  enrollments: EnrollmentRow[];
  schedules: ScheduleRow[];
  volunteers: VolunteerRow[];
  loginAttempts: Record<string, { attempts: number; lastAttemptAt: number; lockedUntil: number }>;
}

/** 샘플 데이터로 처음 상태를 만듭니다. */
export function createSampleState(catalog: Catalog): State {
  const state: State = {
    version: SAMPLE_VERSION,
    nextId: 1,
    accounts: [],
    students: [],
    semesters: [],
    enrollments: [],
    schedules: [],
    volunteers: [],
    loginAttempts: {},
  };
  const courseIdByCode = new Map(catalog.courses.map((c) => [c.code, c.courseId]));

  for (const sample of SAMPLE_STUDENTS) {
    const department = catalog.departments.find(
      (d) => d.admissionYear === sample.admissionYear && d.departmentName === sample.departmentName,
    );
    if (!department) throw new Error(`샘플 학생의 학과가 없습니다: ${sample.departmentName}`);
    const studentId = state.nextId++;
    state.students.push({
      studentId,
      name: sample.name,
      departmentId: department.departmentId,
      admissionYear: sample.admissionYear,
    });
    if (sample.loginId) {
      state.accounts.push({
        accountId: state.nextId++,
        loginId: sample.loginId,
        role: "STUDENT",
        studentId,
        password: null,
      });
    }
    for (const { year, term, status, courses } of sample.semesters) {
      const semesterId = state.nextId++;
      state.semesters.push({ semesterId, studentId, year, term, status });
      for (const { code, grade, slots = [] } of courses) {
        const courseId = courseIdByCode.get(code);
        if (courseId === undefined) throw new Error(`샘플 과목이 없습니다: ${code}`);
        const enrollmentId = state.nextId++;
        state.enrollments.push({ enrollmentId, studentId, semesterId, courseId, grade });
        for (const [day, period, room] of slots)
          state.schedules.push({ scheduleId: state.nextId++, enrollmentId, day, period, room });
      }
    }
    for (const { approvedAt = null, ...volunteer } of sample.volunteers)
      state.volunteers.push({ recordId: state.nextId++, studentId, ...volunteer, approvedAt });
  }
  state.accounts.push({
    accountId: state.nextId++,
    loginId: "admin",
    role: "ADMIN",
    studentId: null,
    password: null,
  });
  return state;
}

// ---- 저장 ----

const STATE_KEY = "campusplan.mock.state";
const SESSION_KEY = "campusplan.mock.session";

/** 저장소를 쓸 수 없는 브라우저(차단·용량 초과)에서는 탭을 닫을 때까지 메모리에만 둡니다. */
let memoryState: State | null = null;
let memorySession: string | null = null;

/** 요청마다 저장소에서 새로 읽습니다. 다른 탭에서 바꾼 내용도 다음 조회부터 보입니다. */
export function loadState(catalog: Catalog): State {
  if (memoryState) return memoryState;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as State;
      if (saved.version === SAMPLE_VERSION) return saved;
    }
  } catch {
    // 읽을 수 없거나 깨진 값이면 샘플로 다시 시작한다.
  }
  const fresh = createSampleState(catalog);
  saveState(fresh);
  return fresh;
}

export function saveState(state: State) {
  if (!memoryState) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
      return;
    } catch {
      // 아래에서 메모리에 둔다.
    }
  }
  memoryState = state;
}

/** 로그인 상태는 탭마다 따로 둡니다. 한 탭은 학생, 다른 탭은 관리자로 열어 볼 수 있습니다. */
export function loadSession(): number | null {
  let raw = memorySession;
  try {
    raw ??= sessionStorage.getItem(SESSION_KEY);
  } catch {
    // 저장소를 쓸 수 없으면 메모리 값만 본다.
  }
  return raw === null ? null : Number(raw);
}

export function saveSession(accountId: number | null) {
  memorySession = null;
  try {
    if (accountId === null) sessionStorage.removeItem(SESSION_KEY);
    else sessionStorage.setItem(SESSION_KEY, String(accountId));
  } catch {
    memorySession = accountId === null ? null : String(accountId);
  }
}

/** 저장한 내용을 모두 지웁니다. 다음 조회 때 샘플 데이터로 다시 시작합니다. */
export function clearAll() {
  memoryState = null;
  saveSession(null);
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    // 저장소를 쓸 수 없으면 지울 것도 없다.
  }
}
