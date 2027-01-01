import type { NextConfig } from "next";

// 기본은 목업(src/lib/mock)이라 백엔드가 필요 없고 /api/* 를 부르지 않습니다.
// NEXT_PUBLIC_API_MODE=server 일 때만 같은 출처의 /api/* 를 Next.js 가 서버 쪽에서 백엔드(API_ORIGIN)로 넘깁니다.
// 로그인 쿠키가 SameSite=Lax 라서 브라우저가 백엔드 주소를 직접 부르면 쿠키가 붙지 않기 때문입니다.
const useServer = process.env.NEXT_PUBLIC_API_MODE === "server";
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
    if (!useServer) return [];
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
