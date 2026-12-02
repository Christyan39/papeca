"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import type { DashboardTab } from "@/components/dashboard";
import { loadDashboardAction } from "./dashboard-data";

type SearchParams = Record<string, string | string[] | undefined>;
type DashboardLoadResult = Awaited<ReturnType<typeof loadDashboardAction>>;
type LoadState =
  | { status: "loading"; requestKey: string }
  | { status: "error"; requestKey: string; message: string }
  | { status: "ready"; requestKey: string; result: Extract<DashboardLoadResult, { success: true }> };

export function DashboardContent({
  initialTab,
  editId,
  searchParams = {},
}: {
  initialTab: DashboardTab;
  editId?: string;
  searchParams?: SearchParams;
}) {
  const router = useRouter();
  const [retry, setRetry] = useState(0);
  const requestKey = JSON.stringify({ initialTab, editId, searchParams });
  const [state, setState] = useState<LoadState>({ status: "loading", requestKey });

  useEffect(() => {
    let active = true;

    loadDashboardAction({ initialTab, searchParams })
      .then((result) => {
        if (!active) return;
        if (result.success) {
          setState({ status: "ready", requestKey, result });
        } else if (result.redirectTo) {
          router.replace(result.redirectTo);
        } else {
          setState({ status: "error", requestKey, message: result.error });
        }
      })
      .catch((error: unknown) => {
        console.error("Papeca dashboard failed to load:", error);
        if (active) {
          setState({
            status: "error",
            requestKey,
            message: "Dashboard gagal dimuat. Silakan coba lagi.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [initialTab, requestKey, retry, router, searchParams]);

  if (state.requestKey !== requestKey || state.status === "loading") {
    return <main className="dashboard-load-state" role="status" aria-live="polite">Memuat dashboard...</main>;
  }

  if (state.status === "error") {
    return (
      <main className="dashboard-load-state">
        <div className="dashboard-load-error" role="alert">
          <p>{state.message}</p>
          <button
            className="button button-primary"
            type="button"
            onClick={() => {
              setState({ status: "loading", requestKey });
              setRetry((value) => value + 1);
            }}
          >
            Coba lagi
          </button>
        </div>
      </main>
    );
  }

  return (
    <Dashboard
      tenantName={state.result.tenantName}
      tenantCreatedAt={state.result.tenantCreatedAt}
      userName={state.result.userName}
      role={state.result.role}
      initialTab={initialTab}
      editId={editId}
      initialData={state.result.initialData}
    />
  );
}
