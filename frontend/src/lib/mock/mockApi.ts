// 백엔드 없이 브라우저에서 동작하는 목업 API. 응답 형식, 오류 코드·메시지, 정렬은 docs/API.md 와 백엔드에 맞춥니다.
// 학점·이수·졸업 판정의 원래 기준은 DB(database/routines)이고, 여기 있는 계산은 시연용으로 옮긴 것입니다.
// DB 규칙을 바꾸면 이 파일도 함께 고쳐야 합니다. 로그인·권한 검사도 브라우저 안의 흉내이며 보안 기능이 아닙니다.
import type { Api } from "../api";
import { ApiError } from "../apiError";
import { DAYS, GRADES } from "../types";
import type {
  Account,
  AdminVolunteerRecord,
  Credits,
  Enrollment,
  GraduationCheck,
  Role,
  Semester,
  Slot,
  Student,
  Timetable,
  VolunteerRecord,
  VolunteerStatus,
} from "../types";
import {
  clearAll,
  loadCatalog,
  loadSession,
  loadState,
  saveSession,
  saveState,
  type AccountRow,
  type Catalog,
  type EnrollmentRow,
  type Rule,
  type SemesterRow,
  type State,
  type VolunteerRow,
} from "./store";

interface Db {
  catalog: Catalog;
  state: State;
}

// ---- 오류·검증 (백엔드 Validator 와 같은 문구) ----

const badRequest = (message: string) => new ApiError(400, "INVALID_REQUEST", message);
const notFound = (message: string) => new ApiError(404, "NOT_FOUND", message);
const conflict = (code: string, message: string) => new ApiError(409, code, message);
const duplicate = () => conflict("DUPLICATE", "이미 등록된 값입니다.");

function requireText(value: string, name: string, max: number) {
  if (value == null || value.trim() === "") throw badRequest(`${name} 값이 필요합니다.`);
  if (value.length > max) throw badRequest(`${name} 은(는) ${max}자 이하여야 합니다.`);
  return value.trim();
}

function requirePositive(value: number, name: string) {
  if (!Number.isInteger(value) || value < 1)
    throw badRequest(`${name} 은(는) 1 이상의 정수여야 합니다.`);
  return value;
}

function requireOneOf<T extends string>(value: T, allowed: readonly T[], name: string) {
  if (!allowed.includes(value))
    throw badRequest(`${name} 값이 올바르지 않습니다. 허용 값: [${allowed.join(", ")}]`);
  return value;
}

function requireDate(value: string, name: string) {
  if (value == null || value.trim() === "") throw badRequest(`${name} 값이 필요합니다.`);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  // 2026-02-30 같은 값은 다른 날짜로 넘어가므로 되돌려 비교한다.
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    throw badRequest(`${name} 은(는) yyyy-MM-dd 형식의 올바른 날짜여야 합니다.`);
  if (Number(value.slice(0, 4)) < 1000) throw badRequest(`${name} 의 연도는 1000~9999 사이여야 합니다.`);
  return value;
}

const MAX_HOURS = 9999.9;
const round1 = (value: number) => Math.round(value * 10) / 10;

function requireHours(value: number) {
  if (value == null || Number.isNaN(value)) throw badRequest("hours 값이 필요합니다.");
  if (value <= 0) throw badRequest("hours 은(는) 0보다 커야 합니다.");
  if (round1(value) !== value)
    throw badRequest("hours 은(는) 소수 첫째 자리까지만 입력할 수 있습니다.");
  if (value > MAX_HOURS) throw badRequest(`hours 은(는) ${MAX_HOURS} 이하여야 합니다.`);
  return value;
}

/** 지금 시각을 DB 와 같은 한국 시간(+09:00) yyyy-MM-ddTHH:mm:ss 로 */
const nowKst = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 19);

// ---- 비밀번호 (가입한 계정만) ----
// 입력한 비밀번호를 그대로 저장하지 않으려고 해시합니다. 브라우저에 저장되므로 실제 계정 보호 수단은 아닙니다.

const PBKDF2_ITERATIONS = 200_000;
const toHex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");

async function hashPassword(password: string, salt: string) {
  if (!globalThis.crypto?.subtle)
    throw new ApiError(400, "UNSUPPORTED", "HTTPS 주소에서만 계정을 만들거나 로그인할 수 있습니다.");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

// ---- 조회 (DB 의 SELECT·View 에 대응) ----

const COMPLETED_GRADES: readonly string[] = ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "P"];
/** 트리거 fn_is_completed_grade */
const isCompleted = (row: EnrollmentRow) => row.grade !== null && COMPLETED_GRADES.includes(row.grade);

function toAccount({ state }: Db, row: AccountRow): Account {
  const student = state.students.find((s) => s.studentId === row.studentId);
  return { loginId: row.loginId, role: row.role, studentId: row.studentId, name: student?.name ?? null };
}

function findStudent({ catalog, state }: Db, studentId: number) {
  const row = state.students.find((s) => s.studentId === studentId);
  const department = catalog.departments.find((d) => d.departmentId === row?.departmentId);
  if (!row || !department) throw notFound("학생 정보를 찾을 수 없습니다.");
  const student: Student = {
    studentId,
    name: row.name,
    admissionYear: row.admissionYear,
    college: department.college,
    departmentName: department.departmentName,
  };
  return student;
}

const byNewest = (a: { year: number; term: number }, b: { year: number; term: number }) =>
  b.year - a.year || b.term - a.term;

function toSemester({ semesterId, year, term, status }: SemesterRow): Semester {
  return { semesterId, year, term, status };
}

const semestersOf = ({ state }: Db, studentId: number) =>
  state.semesters.filter((s) => s.studentId === studentId).sort(byNewest);

function requireSemester(db: Db, studentId: number, semesterId: number) {
  requirePositive(semesterId, "semesterId");
  const found = semestersOf(db, studentId).find((s) => s.semesterId === semesterId);
  if (!found) throw notFound("학기를 찾을 수 없습니다.");
  return found;
}

function toEnrollment({ catalog, state }: Db, row: EnrollmentRow): Enrollment {
  const course = catalog.courseById.get(row.courseId)!;
  const semester = state.semesters.find((s) => s.semesterId === row.semesterId)!;
  return {
    enrollmentId: row.enrollmentId,
    semesterId: row.semesterId,
    year: semester.year,
    term: semester.term,
    courseId: row.courseId,
    courseCode: course.code,
    courseName: course.name,
    credits: course.credits,
    category: course.category,
    grade: row.grade,
    completed: isCompleted(row),
  };
}

const byCourseName =
  ({ catalog }: Db) =>
  (a: { courseId: number }, b: { courseId: number }) =>
    catalog.courseOrder.get(a.courseId)! - catalog.courseOrder.get(b.courseId)!;

function requireEnrollment({ state }: Db, studentId: number, enrollmentId: number) {
  requirePositive(enrollmentId, "enrollmentId");
  const row = state.enrollments.find(
    (e) => e.enrollmentId === enrollmentId && e.studentId === studentId,
  );
  if (!row) throw notFound("수강 이력을 찾을 수 없습니다.");
  return row;
}

function timetableOf(db: Db, studentId: number, semester: SemesterRow): Timetable {
  const { catalog, state } = db;
  return {
    semester: toSemester(semester),
    entries: state.enrollments
      .filter((e) => e.studentId === studentId && e.semesterId === semester.semesterId)
      .sort(byCourseName(db))
      .map((e) => {
        const course = catalog.courseById.get(e.courseId)!;
        return {
          enrollmentId: e.enrollmentId,
          courseId: e.courseId,
          courseName: course.name,
          credits: course.credits,
          slots: state.schedules
            .filter((s) => s.enrollmentId === e.enrollmentId)
            .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.period - b.period)
            .map(({ scheduleId, day, period, room }): Slot => ({ scheduleId, day, period, room })),
        };
      }),
  };
}

const currentSemester = (db: Db, studentId: number) =>
  semestersOf(db, studentId).find((s) => s.status === "재학");

const completedCourseIds = ({ state }: Db, studentId: number) =>
  new Set(
    state.enrollments.filter((e) => e.studentId === studentId && isCompleted(e)).map((e) => e.courseId),
  );

/** View CreditSummary: 재수강은 과목당 한 번만 집계 */
function creditsOf(db: Db, studentId: number): Credits {
  const courses = [...completedCourseIds(db, studentId)].map((id) => db.catalog.courseById.get(id)!);
  const sum = (prefix: string) =>
    courses.filter((c) => c.category.startsWith(prefix)).reduce((total, c) => total + c.credits, 0);
  return {
    studentId,
    totalCredits: sum(""),
    majorCredits: sum("전공"),
    generalCredits: sum("교양"),
  };
}

/** View VolunteerSummary */
const approvedHoursOf = ({ state }: Db, studentId: number) =>
  round1(
    state.volunteers
      .filter((v) => v.studentId === studentId && v.status === "승인")
      .reduce((total, v) => total + v.hours, 0),
  );

/** View GraduationCheck: 학과·입학년도에 맞는 규칙만 적용 */
function graduationCheckOf(db: Db, studentId: number): GraduationCheck {
  const student = findStudent(db, studentId);
  const credits = creditsOf(db, studentId);
  const completed = completedCourseIds(db, studentId);
  const current = (rule: Rule) => {
    switch (rule.ruleType) {
      case "TOTAL_CREDITS":
        return credits.totalCredits;
      case "MAJOR_CREDITS":
        return credits.majorCredits;
      case "GENERAL_CREDITS":
        return credits.generalCredits;
      case "VOLUNTEER_HOURS":
        return approvedHoursOf(db, studentId);
      case "REQUIRED_COURSE":
        return completed.has(rule.requiredCourseId!) ? 1 : 0;
    }
  };
  const rules = db.catalog.rules
    .filter(
      (r) =>
        (r.college === null || r.college === student.college) &&
        (r.departmentName === null || r.departmentName === student.departmentName) &&
        student.admissionYear >= r.yearFrom &&
        (r.yearTo === null || student.admissionYear <= r.yearTo),
    )
    .map((r) => {
      const currentValue = current(r);
      const requiredValue = r.ruleType === "REQUIRED_COURSE" ? 1 : r.requiredValue!;
      return {
        ruleId: r.ruleId,
        ruleName: r.name,
        ruleType: r.ruleType,
        currentValue,
        requiredValue,
        isMet: currentValue >= requiredValue,
        isVerified: r.isVerified,
      };
    });
  return { studentId, rules, allMet: rules.length === 0 ? null : rules.every((r) => r.isMet) };
}

const VOLUNTEER_STATUSES: readonly VolunteerStatus[] = ["대기", "승인", "반려"];

function toVolunteer(row: VolunteerRow): VolunteerRecord {
  const { recordId, activityName, activityDate, hours, status, approvedAt } = row;
  return { recordId, activityName, activityDate, hours, status, approvedAt };
}

function volunteersBy({ state }: Db, status: VolunteerStatus | "" | undefined, studentId?: number) {
  if (status) requireOneOf(status, VOLUNTEER_STATUSES, "status");
  return state.volunteers
    .filter((v) => (studentId === undefined || v.studentId === studentId) && (!status || v.status === status))
    .sort((a, b) => b.activityDate.localeCompare(a.activityDate) || b.recordId - a.recordId);
}

/** 프로시저 ApproveVolunteer·CancelVolunteerApproval·RejectVolunteer */
function changeVolunteerStatus(
  { state }: Db,
  recordId: number,
  from: VolunteerStatus,
  to: VolunteerStatus,
  invalidMessage: string,
) {
  requirePositive(recordId, "recordId");
  const row = state.volunteers.find((v) => v.recordId === recordId);
  if (!row) throw notFound("봉사 내역을 찾을 수 없습니다.");
  if (row.status !== from) throw conflict("INVALID_STATE", invalidMessage);
  row.status = to;
  row.approvedAt = to === "승인" ? nowKst() : null;
  return { recordId, status: to };
}

// ---- 로그인 시도 제한 (백엔드 LoginAttemptLimiter) ----

const MAX_ATTEMPTS = 5;
const LOCK_MILLIS = 15 * 60 * 1000;

function throwIfLocked({ state }: Db, loginId: string) {
  const remaining = (state.loginAttempts[loginId]?.lockedUntil ?? 0) - Date.now();
  if (remaining > 0)
    throw new ApiError(
      429,
      "TOO_MANY_ATTEMPTS",
      `로그인 시도가 ${MAX_ATTEMPTS}회에 이르러 잠겼습니다. ${Math.ceil(remaining / 60_000)}분 뒤에 다시 시도하세요.`,
    );
}

function countAttempt({ state }: Db, loginId: string) {
  const now = Date.now();
  const last = state.loginAttempts[loginId];
  const fresh = !last || last.lockedUntil !== 0 || now - last.lastAttemptAt >= LOCK_MILLIS;
  const attempts = fresh ? 1 : last.attempts + 1;
  state.loginAttempts[loginId] = {
    attempts,
    lastAttemptAt: now,
    lockedUntil: attempts >= MAX_ATTEMPTS ? now + LOCK_MILLIS : 0,
  };
}

// ---- API ----

const sameId = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

async function open(): Promise<Db> {
  try {
    const catalog = await loadCatalog();
    return { catalog, state: loadState(catalog) };
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "데이터를 불러오지 못했습니다");
  }
}

function sessionAccount({ state }: Db) {
  const accountId = loadSession();
  const account = state.accounts.find((a) => a.accountId === accountId);
  if (!account) throw new ApiError(401, "UNAUTHENTICATED", "로그인이 필요합니다.");
  return account;
}

export function createMockApi(onUnauthenticated: () => void): Api {
  /** 로그인·역할을 확인하고 실행합니다. 쓰기는 오류 없이 끝났을 때만 저장합니다(트랜잭션에 대응). */
  async function run<T>(role: Role | null, write: boolean, action: (db: Db, studentId: number) => T) {
    const db = await open();
    let account: AccountRow;
    try {
      account = sessionAccount(db);
    } catch (error) {
      onUnauthenticated();
      throw error;
    }
    if (role && account.role !== role)
      throw new ApiError(403, "FORBIDDEN", "이 요청을 할 수 있는 권한이 없습니다.");
    // 저장소를 못 쓰면 loadState 가 같은 객체를 돌려주므로, 실패한 쓰기가 남지 않게 복사본을 바꾼다.
    const work = write ? { ...db, state: structuredClone(db.state) } : db;
    const result = action(work, account.studentId ?? 0);
    if (write) saveState(work.state);
    return result;
  }
  const read = <T>(role: Role | null, action: (db: Db, studentId: number) => T) => run(role, false, action);
  const write = <T>(role: Role, action: (db: Db, studentId: number) => T) => run(role, true, action);

  return {
    // 인증
    async login(loginId, password) {
      const id = requireText(loginId, "loginId", 50);
      requireText(password, "password", 200);
      const db = await open();
      const account = db.state.accounts.find((a) => sameId(a.loginId, id));
      if (account) {
        throwIfLocked(db, account.loginId);
        countAttempt(db, account.loginId);
        saveState(db.state);
      }
      const ok =
        account?.password != null &&
        (await hashPassword(password, account.password.salt)) === account.password.hash;
      if (!ok) {
        if (account) throwIfLocked(db, account.loginId);
        throw new ApiError(401, "INVALID_CREDENTIALS", "아이디 또는 비밀번호가 올바르지 않습니다.");
      }
      // 해시를 계산하는 동안 다른 탭이 저장했을 수 있으므로 다시 읽어 횟수만 지운다.
      const latest = await open();
      delete latest.state.loginAttempts[account.loginId];
      saveState(latest.state);
      saveSession(account.accountId);
      return toAccount(latest, account);
    },

    async signup(body) {
      const loginId = requireText(body.loginId, "loginId", 50);
      if (!/^[A-Za-z0-9_]{4,30}$/.test(loginId))
        throw badRequest("loginId 는 영문·숫자·밑줄(_) 4~30자여야 합니다.");
      requireText(body.password, "password", 200);
      if (body.password.length < 8) throw badRequest("password 는 8자 이상이어야 합니다.");
      const name = requireText(body.name, "name", 50);
      requirePositive(body.departmentId, "departmentId");

      const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await hashPassword(body.password, salt);
      const db = await open();
      const { state } = db;
      const department = db.catalog.departments.find((d) => d.departmentId === body.departmentId);
      if (!department) throw badRequest("departmentId 에 해당하는 학과가 없습니다.");
      if (state.accounts.some((a) => sameId(a.loginId, loginId)))
        throw conflict("DUPLICATE", "이미 사용 중인 아이디입니다.");

      const studentId = state.nextId++;
      const account: AccountRow = {
        accountId: state.nextId++,
        loginId,
        role: "STUDENT",
        studentId,
        password: { salt, hash },
      };
      state.students.push({
        studentId,
        name,
        departmentId: department.departmentId,
        admissionYear: department.admissionYear,
      });
      state.accounts.push(account);
      saveState(state);
      saveSession(account.accountId);
      return toAccount(db, account);
    },

    async departments() {
      return (await open()).catalog.departments;
    },
    async logout() {
      saveSession(null);
    },
    async authMe() {
      const db = await open();
      return toAccount(db, sessionAccount(db));
    },

    // 학생
    me: () => read("STUDENT", findStudent),
    dashboard: () =>
      read("STUDENT", (db, studentId) => {
        const semester = currentSemester(db, studentId);
        return {
          student: findStudent(db, studentId),
          timetable: semester ? timetableOf(db, studentId, semester) : null,
          credits: creditsOf(db, studentId),
          graduationCheck: graduationCheckOf(db, studentId),
        };
      }),
    credits: () => read("STUDENT", creditsOf),
    graduationCheck: () => read("STUDENT", graduationCheckOf),

    // 과목·학기
    courses: ({ q, category, page = 0, size = 20 }) =>
      read(null, ({ catalog }) => {
        const query = q?.trim() ? requireText(q, "q", 100).toLowerCase() : null;
        if (category) requireOneOf(category, ["전공", "교양필수", "교양선택"], "category");
        if (!Number.isInteger(page) || page < 0) throw badRequest("page 은(는) 0 이상의 정수여야 합니다.");
        if (!Number.isInteger(size) || size < 1 || size > 100)
          throw badRequest("size 은(는) 1 이상 100 이하여야 합니다.");
        const found = catalog.courses.filter(
          (c) =>
            (!category || c.category === category) &&
            (!query || c.name.toLowerCase().includes(query) || c.code.toLowerCase().includes(query)),
        );
        return { items: found.slice(page * size, (page + 1) * size), page, size, totalCount: found.length };
      }),
    semesters: () => read("STUDENT", (db, studentId) => semestersOf(db, studentId).map(toSemester)),
    createSemester: ({ year, term, status }) =>
      write("STUDENT", ({ state }, studentId) => {
        if (!Number.isInteger(year) || year < 2000 || year > 2100)
          throw badRequest("year 는 2000 이상 2100 이하의 정수여야 합니다.");
        if (term !== 1 && term !== 2) throw badRequest("term 은 1 또는 2 여야 합니다.");
        requireOneOf(status, ["예정", "재학", "이수"], "status");
        if (state.semesters.some((s) => s.studentId === studentId && s.year === year && s.term === term))
          throw duplicate();
        const row: SemesterRow = { semesterId: state.nextId++, studentId, year, term, status };
        state.semesters.push(row);
        return toSemester(row);
      }),

    // 시간표·수강
    timetable: (semesterId) =>
      read("STUDENT", (db, studentId) => {
        const semester =
          semesterId === undefined
            ? currentSemester(db, studentId)
            : requireSemester(db, studentId, semesterId);
        if (!semester) throw notFound("학기를 찾을 수 없습니다.");
        return timetableOf(db, studentId, semester);
      }),
    enrollments: (semesterId) =>
      read("STUDENT", (db, studentId) => {
        if (semesterId !== undefined) requireSemester(db, studentId, semesterId);
        return db.state.enrollments
          .filter((e) => e.studentId === studentId && (semesterId === undefined || e.semesterId === semesterId))
          .map((e) => toEnrollment(db, e))
          .sort((a, b) => byNewest(a, b) || byCourseName(db)(a, b));
      }),
    enroll: (semesterId, courseId) =>
      write("STUDENT", (db, studentId) => {
        requirePositive(semesterId, "semesterId");
        requirePositive(courseId, "courseId");
        const { catalog, state } = db;
        if (!state.semesters.some((s) => s.semesterId === semesterId && s.studentId === studentId))
          throw badRequest("semesterId 에 해당하는 본인의 학기가 없습니다.");
        if (!catalog.courseById.has(courseId)) throw notFound("과목을 찾을 수 없습니다.");
        if (state.enrollments.some((e) => e.semesterId === semesterId && e.courseId === courseId))
          throw duplicate();
        const row: EnrollmentRow = {
          enrollmentId: state.nextId++,
          studentId,
          semesterId,
          courseId,
          grade: null,
        };
        state.enrollments.push(row);
        return toEnrollment(db, row);
      }),
    updateGrade: (enrollmentId, grade) =>
      write("STUDENT", (db, studentId) => {
        if (grade !== null) requireOneOf(grade, GRADES, "grade");
        const row = requireEnrollment(db, studentId, enrollmentId);
        row.grade = grade;
        return toEnrollment(db, row);
      }),
    cancelEnrollment: (enrollmentId) =>
      write("STUDENT", (db, studentId) => {
        const row = requireEnrollment(db, studentId, enrollmentId);
        db.state.schedules = db.state.schedules.filter((s) => s.enrollmentId !== enrollmentId);
        db.state.enrollments = db.state.enrollments.filter((e) => e !== row);
      }),
    addSchedules: (enrollmentId, slots) =>
      write("STUDENT", (db, studentId) => {
        requirePositive(enrollmentId, "enrollmentId");
        if (!slots?.length) throw badRequest("slots 에 1개 이상의 시간표 칸이 필요합니다.");
        if (slots.length > 30) throw badRequest("slots 는 한 번에 30개까지 등록할 수 있습니다.");
        const cleaned = slots.map(({ day, period, room }) => {
          requireOneOf(day, DAYS, "day");
          if (!Number.isInteger(period) || period < 1 || period > 15)
            throw badRequest("period 는 1 이상 15 이하의 정수여야 합니다.");
          return { day, period, room: room?.trim() ? requireText(room, "room", 50) : null };
        });
        const enrollment = requireEnrollment(db, studentId, enrollmentId);
        const { state } = db;
        const sameSemester = new Set(
          state.enrollments
            .filter((e) => e.studentId === studentId && e.semesterId === enrollment.semesterId)
            .map((e) => e.enrollmentId),
        );
        const created = cleaned.map((slot): Slot => {
          const taken = state.schedules.filter(
            (s) => sameSemester.has(s.enrollmentId) && s.day === slot.day && s.period === slot.period,
          );
          // 다른 과목과 겹치면 트리거 trg_schedule_conflict, 같은 과목의 같은 칸이면 UNIQUE 제약
          if (taken.some((s) => s.enrollmentId !== enrollmentId))
            throw conflict("SCHEDULE_CONFLICT", "같은 학기에 요일/교시가 겹치는 수업이 이미 있습니다.");
          if (taken.length > 0) throw duplicate();
          const row = { scheduleId: state.nextId++, ...slot };
          state.schedules.push({ ...row, enrollmentId });
          return row;
        });
        return { slots: created };
      }),
    deleteSchedule: (scheduleId) =>
      write("STUDENT", ({ state }, studentId) => {
        requirePositive(scheduleId, "scheduleId");
        const row = state.schedules.find((s) => s.scheduleId === scheduleId);
        const owner = state.enrollments.find((e) => e.enrollmentId === row?.enrollmentId);
        if (!row || owner?.studentId !== studentId) throw notFound("시간표 칸을 찾을 수 없습니다.");
        state.schedules = state.schedules.filter((s) => s !== row);
      }),

    // 봉사
    volunteers: (status) =>
      read("STUDENT", (db, studentId) => ({
        approvedHours: approvedHoursOf(db, studentId),
        records: volunteersBy(db, status, studentId).map(toVolunteer),
      })),
    addVolunteer: (body) =>
      write("STUDENT", ({ state }, studentId) => {
        const row: VolunteerRow = {
          activityName: requireText(body.activityName, "activityName", 100),
          activityDate: requireDate(body.activityDate, "activityDate"),
          hours: requireHours(body.hours),
          recordId: state.nextId++,
          studentId,
          status: "대기",
          approvedAt: null,
        };
        state.volunteers.push(row);
        return toVolunteer(row);
      }),

    // 관리자
    adminVolunteers: (status) =>
      read("ADMIN", (db) =>
        volunteersBy(db, status).map(
          (v): AdminVolunteerRecord => ({
            ...toVolunteer(v),
            studentId: v.studentId,
            studentName: db.state.students.find((s) => s.studentId === v.studentId)!.name,
          }),
        ),
      ),
    approveVolunteer: (recordId) =>
      write("ADMIN", (db) =>
        changeVolunteerStatus(db, recordId, "대기", "승인", "이미 처리된 봉사 내역입니다."),
      ),
    cancelApproval: (recordId) =>
      write("ADMIN", (db) =>
        changeVolunteerStatus(db, recordId, "승인", "대기", "승인된 봉사 내역만 승인을 취소할 수 있습니다."),
      ),
    rejectVolunteer: (recordId) =>
      write("ADMIN", (db) =>
        changeVolunteerStatus(db, recordId, "대기", "반려", "이미 처리된 봉사 내역입니다."),
      ),
    approveAll: (studentId) =>
      write("ADMIN", (db) => {
        requirePositive(studentId, "studentId");
        if (!db.state.students.some((s) => s.studentId === studentId))
          throw notFound("학생을 찾을 수 없습니다.");
        const pending = db.state.volunteers.filter((v) => v.studentId === studentId && v.status === "대기");
        for (const row of pending) {
          row.status = "승인";
          row.approvedAt = nowKst();
        }
        return { approvedCount: pending.length, totalApprovedHours: approvedHoursOf(db, studentId) };
      }),
  };
}

/** 샘플 계정으로 바로 로그인합니다. 비밀번호를 코드에 두지 않으려고 로그인 폼과 따로 둡니다. */
export async function demoLogin(loginId: string): Promise<Account> {
  const db = await open();
  const account = db.state.accounts.find((a) => a.loginId === loginId && a.password === null);
  if (!account) throw new ApiError(401, "INVALID_CREDENTIALS", "샘플 계정을 찾을 수 없습니다.");
  saveSession(account.accountId);
  return toAccount(db, account);
}

/** 이 브라우저에 저장한 내용(가입한 계정 포함)을 지우고 샘플 데이터로 되돌립니다. */
export function resetMockData() {
  clearAll();
}
