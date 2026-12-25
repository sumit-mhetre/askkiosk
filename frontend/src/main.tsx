import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./index.css";

import LandingPage from "./pages/LandingPage";
import PhoneFlow from "./pages/PhoneFlow";
import KioskScreen from "./pages/KioskScreen";
import FindKioskPage from "./pages/FindKioskPage";
import TemplatesPage from "./pages/TemplatesPage";
import TemplateFillPage from "./pages/TemplateFillPage";
import PhotoPresetPage from "./pages/PhotoPresetPage";

import OperatorLogin from "./pages/operator/Login";
import OperatorSignup from "./pages/operator/Signup";
import OperatorDashboard from "./pages/operator/Dashboard";

import CustomerLogin from "./pages/customer/Login";
import CustomerLibrary from "./pages/customer/Library";

import PlatformLogin from "./pages/platform/Login";
import PlatformDashboard from "./pages/platform/Dashboard";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/find" element={<FindKioskPage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/templates/:id/fill" element={<TemplateFillPage />} />
        <Route path="/photo" element={<PhotoPresetPage />} />

        {/* Customer phone flow (QR entry point) */}
        <Route path="/print" element={<PhoneFlow />} />

        {/* Kiosk tablet screen */}
        <Route path="/kiosk" element={<KioskScreen />} />

        {/* Customer accounts (for saved documents + reprint) */}
        <Route path="/account/login" element={<CustomerLogin />} />
        <Route path="/account/library" element={<CustomerLibrary />} />

        {/* Operator portal */}
        <Route path="/operator/login" element={<OperatorLogin />} />
        <Route path="/operator/signup" element={<OperatorSignup />} />
        <Route path="/operator/*" element={<OperatorDashboard />} />

        {/* Platform admin */}
        <Route path="/platform/login" element={<PlatformLogin />} />
        <Route path="/platform/*" element={<PlatformDashboard />} />

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
