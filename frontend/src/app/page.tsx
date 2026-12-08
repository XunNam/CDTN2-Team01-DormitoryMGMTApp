import type { Metadata } from "next";
import LandingPage from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "DormFlow | Không gian số cho đời sống ký túc xá",
  description: "Giới thiệu DormFlow: hệ thống web đăng ký lưu trú, quản lý phòng ở và theo dõi thu phí ký túc xá. Chuyên đề tốt nghiệp 2.",
};

export default function Home() {
  return <LandingPage />;
}
