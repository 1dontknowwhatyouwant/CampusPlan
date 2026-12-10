// docs/API.md 의 응답 형식과 같은 이름·자료형을 씁니다.

export type Role = "STUDENT" | "ADMIN";

export interface Account {
  loginId: string;
  role: Role;
  studentId: number | null;
  name: string | null;
}

export interface Student {
  studentId: number;
  name: string;
  admissionYear: number;
  college: string;
  departmentName: string;
}

export interface Department {
  departmentId: number;
  admissionYear: number;
  college: string;
  departmentName: string;
}

export type CourseCategory = "전공" | "교양필수" | "교양선택";

export interface Course {
  courseId: number;
  code: string;
  name: string;
  credits: number;
  category: CourseCategory;
}

export interface CoursePage {
  items: Course[];
  page: number;
  size: number;
  totalCount: number;
}

export type SemesterStatus = "예정" | "재학" | "이수";

export interface Semester {
  semesterId: number;
  year: number;
  term: 1 | 2;
  status: SemesterStatus;
}

export const DAYS = ["월", "화", "수", "목", "금", "토"] as const;
export type Day = (typeof DAYS)[number];

export interface Slot {
  scheduleId: number;
  day: Day;
  period: number;
  room: string | null;
}

export interface TimetableEntry {
  enrollmentId: number;
  courseId: number;
  courseName: string;
  credits: number;
  slots: Slot[];
}

export interface Timetable {
  semester: Semester;
  entries: TimetableEntry[];
}

export const GRADES = ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F", "P", "NP"] as const;
export type Grade = (typeof GRADES)[number];

export interface Enrollment {
  enrollmentId: number;
  semesterId: number;
  year: number;
  term: 1 | 2;
  courseId: number;
  courseCode: string;
  courseName: string;
  credits: number;
  category: CourseCategory;
  grade: Grade | null;
  completed: boolean;
}

export interface Credits {
  studentId: number;
  totalCredits: number;
  majorCredits: number;
  generalCredits: number;
}

export type VolunteerStatus = "대기" | "승인" | "반려";

export interface VolunteerRecord {
  recordId: number;
  activityName: string;
  activityDate: string;
  hours: number;
  status: VolunteerStatus;
  approvedAt: string | null;
}

export interface VolunteerList {
  approvedHours: number;
  records: VolunteerRecord[];
}

export interface AdminVolunteerRecord extends VolunteerRecord {
  studentId: number;
  studentName: string;
}

export type RuleType =
  | "TOTAL_CREDITS"
  | "MAJOR_CREDITS"
  | "GENERAL_CREDITS"
  | "VOLUNTEER_HOURS"
  | "REQUIRED_COURSE";

export interface GraduationRule {
  ruleId: number;
  ruleName: string;
  ruleType: RuleType;
  currentValue: number;
  requiredValue: number;
  isMet: boolean;
  isVerified: boolean;
}

export interface GraduationCheck {
  studentId: number;
  rules: GraduationRule[];
  allMet: boolean | null;
}

export interface Dashboard {
  student: Student;
  timetable: Timetable | null;
  credits: Credits;
  graduationCheck: GraduationCheck;
}
