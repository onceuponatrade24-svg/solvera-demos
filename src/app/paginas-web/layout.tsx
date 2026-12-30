import type { ReactNode } from "react";
import "../world-detail.css";
import { Solverin } from "@/components/Solverin";

export default function DemoWorldPortfolioLayout({ children }: { children: ReactNode }) {
  return <><div className="world-detail world-portfolio">{children}</div><Solverin /></>;
}
