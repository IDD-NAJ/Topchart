"use client";
import { WorkspaceError } from "@/components/workspace-error";
export default function ErrorPage({ reset }: { reset: () => void }) { return <WorkspaceError reset={reset} admin />; }
