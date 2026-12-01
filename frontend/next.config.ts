import type { NextConfig } from "next";

// 브라우저는 같은 출처의 /api/* 만 호출하고, Next.js 가 서버 쪽에서 백엔드로 넘깁니다.
// 로그인 쿠키가 SameSite=Lax 라서 브라우저가 백엔드 주소를 직접 부르면 쿠키가 붙지 않기 때문입니다.
// 로컬은 http://localhost:8080 (backend/scripts/dev.sh), Vercel 은 환경 변수 API_ORIGIN 에 백엔드 주소를 넣습니다.
const apiOrigin = (process.env.API_ORIGIN ?? "http://localhost:8080").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
