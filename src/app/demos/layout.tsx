import type { ReactNode } from "react";
import "../world-detail.css";
import { Solverin } from "@/components/Solverin";

export default function DemoWorldDetailLayout({ children }: { children: ReactNode }) {
  return <><div className="world-detail">{children}</div><Solverin /></>;
}
