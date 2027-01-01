// [샘플 데이터] 시연용으로 만든 합성 데이터입니다. 실제 학생·성적·봉사 기록이 아닙니다.
// 과목은 catalog.json(2026-2 강의시간표 기준)에 있는 것을 쓰지만, 누가 언제 들었는지는 모두 지어낸 값입니다.
import type { Day, Grade, RuleType, SemesterStatus, VolunteerStatus } from "../types";

/** 샘플이나 기준 데이터를 바꾸면 올립니다. 브라우저에 저장된 이전 버전은 버리고 새 샘플로 시작합니다. */
export const SAMPLE_VERSION = 1;

interface SampleCourse {
  code: string;
  grade: Grade | null;
  /** [요일, 교시, 강의실] */
  slots?: [Day, number, string][];
}

interface SampleSemester {
  year: number;
  term: 1 | 2;
  status: SemesterStatus;
  courses: SampleCourse[];
}

interface SampleStudent {
  name: string;
  admissionYear: number;
  departmentName: string;
  /** 있으면 로그인 화면의 샘플 계정으로 들어갈 수 있습니다. */
  loginId?: string;
  semesters: SampleSemester[];
  volunteers: {
    activityName: string;
    activityDate: string;
    hours: number;
    status: VolunteerStatus;
    approvedAt?: string;
  }[];
}

/** 로그인 화면에서 비밀번호 없이 고르는 샘플 계정. 비밀번호가 없어 로그인 폼으로는 들어갈 수 없습니다. */
export const DEMO_ACCOUNTS = [
  { loginId: "student1", label: "김학생", description: "2024학번, 6학기째 재학" },
  { loginId: "student2", label: "이학생", description: "2023학번, 4학기째 재학" },
  { loginId: "admin", label: "관리자", description: "봉사 내역 승인" },
] as const;

export const SAMPLE_STUDENTS: SampleStudent[] = [
  {
    name: "김학생",
    admissionYear: 2024,
    departmentName: "항공소프트웨어공학과",
    loginId: "student1",
    semesters: [
      {
        year: 2024,
        term: 1,
        status: "이수",
        courses: [
          { code: "0012196", grade: "B+" }, // 공학기초수학
          { code: "0012490", grade: "A" }, // 파이썬입문
          { code: "0007869", grade: "F" }, // 선형대수 → 2024-2 재수강
          { code: "0011942", grade: "A" }, // English Listening and Speaking I
          { code: "0012377", grade: "B+" }, // 융합적사고와말하기
          { code: "0008779", grade: "A+" }, // 컴퓨터와인터넷활용
          { code: "0011855", grade: "A" }, // 마음과정신건강
        ],
      },
      {
        year: 2024,
        term: 2,
        status: "이수",
        courses: [
          { code: "0007869", grade: "C+" }, // 선형대수 (재수강, 학점은 한 번만 집계)
          { code: "0004784", grade: "A" }, // 컴퓨터프로그래밍
          { code: "0007189", grade: "B+" }, // 객체지향프로그래밍
          { code: "0012112", grade: "B+" }, // English Listening and Speaking II
          { code: "0012123", grade: "P" }, // 지역사회와봉사
          { code: "0013368", grade: "B" }, // 법과현대사회
          { code: "0010153", grade: "A" }, // 기초항공영어
        ],
      },
      {
        year: 2025,
        term: 1,
        status: "이수",
        courses: [
          { code: "0005042", grade: "B+" }, // 프로그래밍언어
          { code: "0012713", grade: "A" }, // 리눅스운영체제
          { code: "0010293", grade: "B" }, // 항공컴퓨터시스템
          { code: "0010666", grade: "A+" }, // 데이터베이스(캡스톤디자인)
          { code: "0009124", grade: "A" }, // 미래사회와생활스포츠
          { code: "0012133", grade: "B+" }, // 4차산업혁명과융합기술
        ],
      },
      {
        year: 2025,
        term: 2,
        status: "이수",
        courses: [
          { code: "0002413", grade: "B" }, // 시스템프로그래밍
          { code: "0011750", grade: "A" }, // 인공지능프로그래밍
          { code: "0012491", grade: "B+" }, // 펌웨어기초
          { code: "0012730", grade: "B" }, // 디지털시스템엔지니어링
          { code: "0009911", grade: "A" }, // 드론의이해와활용
          { code: "0007701", grade: "P" }, // 생활체육
        ],
      },
      {
        year: 2026,
        term: 1,
        status: "이수",
        courses: [
          { code: "0011751", grade: "A" }, // 인공지능응용프로그래밍
          { code: "0006505", grade: "B+" }, // 항공기시스템
          { code: "0012492", grade: "A" }, // 공학프로그래밍기초
          { code: "0001039", grade: "C+" }, // 동역학
          { code: "0012104", grade: "A" }, // 디지털미디어리터러시
          { code: "0009913", grade: "B+" }, // 자연과학의이해
        ],
      },
      {
        year: 2026,
        term: 2,
        status: "재학",
        courses: [
          {
            code: "0008059", // 항공소프트웨어공학
            grade: null,
            slots: [
              ["월", 1, "샘플 101"],
              ["월", 2, "샘플 101"],
              ["수", 3, "샘플 101"],
            ],
          },
          {
            code: "0013009", // 항공시뮬레이션(캡스톤디자인)
            grade: null,
            slots: [
              ["화", 5, "샘플 202"],
              ["화", 6, "샘플 202"],
              ["화", 7, "샘플 202"],
            ],
          },
          {
            code: "0009923", // 항공소프트웨어프로젝트Ⅱ(캡스톤디자인)
            grade: null,
            slots: [["금", 2, "샘플 203"]],
          },
          {
            code: "0005343", // 항행안전시설
            grade: null,
            slots: [
              ["수", 5, "샘플 105"],
              ["수", 6, "샘플 105"],
              ["목", 2, "샘플 105"],
            ],
          },
          {
            code: "0012114", // 진로탐색과사회진출전략 (교양필수, 성적을 넣으면 졸업 진단이 바뀐다)
            grade: null,
            slots: [
              ["목", 5, "샘플 301"],
              ["목", 6, "샘플 301"],
            ],
          },
          { code: "0012129", grade: null }, // 청년창업 (시간 미등록 예시)
        ],
      },
    ],
    volunteers: [
      { activityName: "지역사회 환경정화", activityDate: "2026-09-10", hours: 5, status: "승인", approvedAt: "2026-09-12T10:00:00" },
      { activityName: "도서관 봉사", activityDate: "2026-10-15", hours: 4, status: "대기" },
      { activityName: "복지관 봉사", activityDate: "2026-11-02", hours: 6, status: "승인", approvedAt: "2026-11-04T10:00:00" },
      { activityName: "행사 안내 봉사", activityDate: "2026-11-20", hours: 2.5, status: "대기" },
      { activityName: "교내 행사 참여", activityDate: "2026-05-14", hours: 3, status: "반려" },
    ],
  },
  {
    name: "이학생",
    admissionYear: 2023,
    departmentName: "항공소프트웨어공학과",
    loginId: "student2",
    semesters: [
      {
        year: 2023,
        term: 1,
        status: "이수",
        courses: [
          { code: "0012196", grade: "B" }, // 공학기초수학
          { code: "0012490", grade: "B+" }, // 파이썬입문
          { code: "0011942", grade: "B" }, // English Listening and Speaking I
          { code: "0012377", grade: "A" }, // 융합적사고와말하기
          { code: "0011908", grade: "B+" }, // 문화인류학의이해
        ],
      },
      {
        year: 2023,
        term: 2,
        status: "이수",
        courses: [
          { code: "0004784", grade: "B+" }, // 컴퓨터프로그래밍
          { code: "0007189", grade: "C" }, // 객체지향프로그래밍
          { code: "0012112", grade: "NP" }, // English Listening and Speaking II
          { code: "0012123", grade: "P" }, // 지역사회와봉사
          { code: "0012131", grade: "A" }, // 사업계획서작성
        ],
      },
      {
        year: 2026,
        term: 1,
        status: "이수",
        courses: [
          { code: "0005042", grade: "B" }, // 프로그래밍언어
          { code: "0012713", grade: "B+" }, // 리눅스운영체제
          { code: "0010666", grade: "A" }, // 데이터베이스(캡스톤디자인)
          { code: "0012114", grade: "A" }, // 진로탐색과사회진출전략
        ],
      },
      {
        year: 2026,
        term: 2,
        status: "재학",
        courses: [
          {
            code: "0002413", // 시스템프로그래밍
            grade: null,
            slots: [
              ["월", 3, "샘플 204"],
              ["월", 4, "샘플 204"],
              ["목", 1, "샘플 204"],
            ],
          },
          {
            code: "0012112", // English Listening and Speaking II (재수강)
            grade: null,
            slots: [
              ["화", 2, "샘플 302"],
              ["화", 3, "샘플 302"],
            ],
          },
        ],
      },
    ],
    volunteers: [
      { activityName: "환경보호 캠페인", activityDate: "2026-10-20", hours: 3, status: "승인", approvedAt: "2026-10-22T10:00:00" },
      { activityName: "급식 봉사", activityDate: "2026-11-07", hours: 4, status: "대기" },
    ],
  },
  {
    // 관리자 화면에 여러 학생이 보이도록 둔 학생. 로그인 계정은 없습니다.
    name: "박학생",
    admissionYear: 2025,
    departmentName: "항공AI소프트웨어학과",
    semesters: [],
    volunteers: [
      { activityName: "벽화 그리기 봉사", activityDate: "2026-10-31", hours: 5, status: "대기" },
      { activityName: "학습 지도 봉사", activityDate: "2026-11-14", hours: 2, status: "대기" },
      { activityName: "하천 정화 활동", activityDate: "2026-09-19", hours: 3, status: "승인", approvedAt: "2026-09-22T10:00:00" },
    ],
  },
];

/** 공식 봉사 시간 기준이 없어 쓰는 시연용 임시 규칙(is_verified = false). 화면에 "임시 기준"으로 표시됩니다. */
export const SAMPLE_RULES: {
  ruleId: number;
  name: string;
  ruleType: RuleType;
  requiredValue: number;
  yearFrom: number;
}[] = [
  { ruleId: 100001, name: "[테스트] 봉사시간", ruleType: "VOLUNTEER_HOURS", requiredValue: 15, yearFrom: 2023 },
];
