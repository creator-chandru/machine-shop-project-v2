import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LineSetProvider } from "./context/LineSetContext.jsx";
import BreakdownIntimationServiceReport from "./pages/breakdown_intimation_service_report.jsx"; // adjust path if needed
import Login from "./pages/Login";
import ShiftIncharge from "./pages/ShiftIncharge";
import Operator from "./pages/Operator";
import Hod from "./pages/Hod";
import Hof from "./pages/Hof";
import ProtectedRoute from "./components/ProtectedRoutes";
import ProductEngineer from "./pages/ProductEngineer";
import GM from "./pages/GM";
import MachineShopDashboard from "./pages/MachineShopDashboard";
import FormPlaceholder from "./pages/FormPlaceholder";
import QC from "./pages/qc";
import QCHof from "./pages/QCHof.jsx";
import Admin from "./pages/Admin";
import ShiftManager from "./pages/ShiftManager.jsx";
import QCSupervisor from "./pages/QCSupervisor.jsx";
import MaintenanceSupervisor from "./pages/MaintenanceSupervisor.jsx";
import MaintenanceHof from "./pages/MaintenanceHof.jsx";
import MaintenanceHod from "./pages/MaintenanceHod.jsx";
import JigFixtureHof from "./pages/jigFixtureHof.jsx";
import JigFixtureSupervisor from "./pages/jigFixtureSupervisor.jsx";
import JigFixtureIssueIntimation from "./pages/jig_fixture_intimation_report.jsx";

function App() {
  return (
    <BrowserRouter>
      <LineSetProvider>
        <Routes>
          <Route path="/" element={<Login />} />

          {/* 2. Replace "hofinspection" with "qchof" in /machine-shops */}
          <Route
            path="/machine-shops"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "operator",
                  "shiftincharge",
                  "hod",
                  "hof",
                  "productengineer",
                  "gm",
                  "admin",
                  "qc",
                  "QC",
                  "qualitycontroller",
                  "qchof", // <-- Renamed from "hofinspection"
                  "shiftmanager",
                  "qcsupervisor",
                  "maintenancesupervisor",
                  "maintenancehof",
                  "maintenancehod",
                  "jighof",
                  "jigsupervisor"
                ]}
              >
                <MachineShopDashboard />
              </ProtectedRoute>
            }
          />

          {/* 3. Add the QC Supervisor Dashboard route */}
          <Route
            path="/qc-supervisor/:shopId"
            element={
              <ProtectedRoute allowedRoles={["qcsupervisor"]}>
                <QCSupervisor />
              </ProtectedRoute>
            }
          />

          {/* QC Route */}
          <Route
            path="/qc/:shopId"
            element={
              <ProtectedRoute allowedRoles={["qc", "QC", "qualitycontroller"]}>
                <QC />
              </ProtectedRoute>
            }
          />

          {/* QC Forms Route */}
          <Route
            path="/qc/:shopId/:formName"
            element={
              <ProtectedRoute allowedRoles={["qc", "QC", "qualitycontroller"]}>
                <FormPlaceholder />
              </ProtectedRoute>
            }
          />

          {/* Shift Incharge Route */}
          <Route
            path="/shift-incharge/:shopId"
            element={
              <ProtectedRoute allowedRoles={["shiftincharge"]}>
                <ShiftIncharge />
              </ProtectedRoute>
            }
          />

          {/* Shift Incharge Forms Route */}
          <Route
            path="/shift-incharge/:shopId/:formName"
            element={
              <ProtectedRoute allowedRoles={["shiftincharge"]}>
                <FormPlaceholder />
              </ProtectedRoute>
            }
          />

          {/* Operator dashboard */}
          <Route
            path="/operator/:shopId"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "operator",
                  "shiftincharge",
                  "hod",
                  "hof",
                  "productengineer",
                  "gm",
                  "admin",
                  "qc",
                  "QC",
                  "shiftmanager",
                  "maintenancesupervisor",
                  "maintenancehof",
                  "maintenancehod"
                ]}
              >
                <Operator />
              </ProtectedRoute>
            }
          />

          <Route
            path="/operator/:shopId/:formName"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "operator",
                  "shiftincharge",
                  "hod",
                  "hof",
                  "productengineer",
                  "gm",
                  "admin",
                  "qc",
                  "QC",
                  "shiftmanager"
                ]}
              >
                <FormPlaceholder />
              </ProtectedRoute>
            }
          />

          <Route
            path="/qc-hof/:shopId"
            element={
              <ProtectedRoute allowedRoles={["qchof"]}>
                <QCHof />
              </ProtectedRoute>
            }
          />

          <Route
            path="/hod/:shopId"
            element={
              <ProtectedRoute allowedRoles={["hod"]}>
                <Hod />
              </ProtectedRoute>
            }
          />

          <Route
            path="/hof/:shopId"
            element={
              <ProtectedRoute allowedRoles={["hof"]}>
                <Hof />
              </ProtectedRoute>
            }
          />

          <Route
            path="/product-engineer/:shopId"
            element={
              <ProtectedRoute allowedRoles={["productengineer"]}>
                <ProductEngineer />
              </ProtectedRoute>
            }
          />

          <Route
            path="/gm/:shopId"
            element={
              <ProtectedRoute allowedRoles={["gm"]}>
                <GM />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/:shopId"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <Admin />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shiftmanager/:shopId"
            element={
              <ProtectedRoute allowedRoles={["shiftmanager"]}><ShiftManager /></ProtectedRoute>
            } />
          <Route
            path="/maintenancesupervisor/:shopId"
            element={
              <ProtectedRoute allowedRoles={["maintenancesupervisor"]}>
                <MaintenanceSupervisor />
              </ProtectedRoute>
            }
          />
          <Route
            path="/maintenancehof/:shopId"
            element={
              <ProtectedRoute allowedRoles={["maintenancehof"]}>
                <MaintenanceHof />
              </ProtectedRoute>
            }
          />
          <Route
            path="/maintenancesupervisor/:shopId/breakdown-intimation-service-report/:reportId"
            element={
              <ProtectedRoute allowedRoles={["maintenancesupervisor"]}>
                <BreakdownIntimationServiceReport />
              </ProtectedRoute>
            }
          />

          <Route
            path="/maintenancehof/:shopId/breakdown-intimation-service-report/:reportId"
            element={
              <ProtectedRoute allowedRoles={["maintenancehof"]}>
                <BreakdownIntimationServiceReport />
              </ProtectedRoute>
            }
          />

          <Route
            path="/maintenancehod/:shopId"
            element={
              <ProtectedRoute allowedRoles={["maintenancehod"]}>
                <MaintenanceHod />
              </ProtectedRoute>
            }
          />

          <Route
            path="/maintenancehod/:shopId/breakdown-intimation-service-report/:reportId"
            element={
              <ProtectedRoute allowedRoles={["maintenancehod"]}>
                <BreakdownIntimationServiceReport />
              </ProtectedRoute>
            }
          />

          
          <Route 
            path="/jigsupervisor/:shopId" 
            element={
              <ProtectedRoute allowedRoles={["jigsupervisor"]}>
                <JigFixtureSupervisor />
              </ProtectedRoute>}
          />


          <Route 
            path="/jighof/:shopId" 
            element={
              <ProtectedRoute allowedRoles={["jighof"]}>
                <JigFixtureHof />
              </ProtectedRoute>} 
          />
          <Route 
            path="/jigsupervisor/:shopId/jig-fixture-report/:reportId" 
            element={
              <ProtectedRoute allowedRoles={["jigsupervisor"]}>
                <JigFixtureIssueIntimation />
              </ProtectedRoute>} 
          />

          <Route 
            path="/jighof/:shopId/jig-fixture-report/:reportId" 
            element={
              <ProtectedRoute allowedRoles={["jighof"]}>
                <JigFixtureIssueIntimation />
              </ProtectedRoute>} 
          />

          <Route
            path="/unauthorized"
            element={<h1>Unauthorized Access</h1>}
          />

          <Route path="*" element={<Login />} />
        </Routes>
      </LineSetProvider>
    </BrowserRouter>
  );
}

export default App;