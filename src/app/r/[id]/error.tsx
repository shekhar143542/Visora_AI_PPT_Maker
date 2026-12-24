"use client";

import { ConnectionProblem } from "@/components/global/connection-problem";

export default function ReportError() {
  return <ConnectionProblem title="This report can’t be opened right now" text="The report still exists. This is usually a short connection problem." />;
}
