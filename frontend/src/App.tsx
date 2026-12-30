import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";

const AnalyticsPage = lazy(() =>
  import("./pages/Analytics").then((module) => ({
    default: module.AnalyticsPage,
  })),
);
const Dashboard = lazy(() =>
  import("./pages/Dashboard").then((module) => ({ default: module.Dashboard })),
);
const Enrollment = lazy(() =>
  import("./pages/Enrollment").then((module) => ({
    default: module.Enrollment,
  })),
);
const ModelInfo = lazy(() =>
  import("./pages/ModelInfo").then((module) => ({ default: module.ModelInfo })),
);
const Recognition = lazy(() =>
  import("./pages/Recognition").then((module) => ({
    default: module.Recognition,
  })),
);
const Users = lazy(() =>
  import("./pages/Users").then((module) => ({ default: module.Users })),
);

export default function App() {
  return (
    <Suspense fallback={<div className="state-panel">Loading module…</div>}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="recognition" element={<Recognition />} />
          <Route path="enrollment" element={<Enrollment />} />
          <Route path="users" element={<Users />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="model" element={<ModelInfo />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
