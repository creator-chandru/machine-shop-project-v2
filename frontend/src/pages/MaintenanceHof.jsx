import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../components/Header";
import {
  AlertTriangle,
  RefreshCw,
  X,
  Loader,
  Eye,
  Edit3,
  Users,
  FileText,
} from "lucide-react";
import { useLineSet } from "../context/LineSetContext.jsx";

const API_URL = process.env.REACT_APP_API_URL || "";

const MaintenanceHof = () => {
  const navigate = useNavigate();
  const { shopId } = useParams();
  const { clearLineSet, setLineSet } = useLineSet();

  const [isMonitorModalOpen, setIsMonitorModalOpen] = useState(false);
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | SUBMITTED | MAINTENANCE_DONE | COMPLETED
  const [isLoading, setIsLoading] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [isPdfLoading, setIsPdfLoading] = useState(false);
  const [previewReport, setPreviewReport] = useState(null);
  const [toast, setToast] = useState({ message: "", type: "success" });

  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const currentHof =
    currentUser.username ||
    currentUser.fullName ||
    currentUser.name ||
    currentUser.employeeId ||
    "Maintenance HOF";

  const showToast = (message, type = "success") => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (!toast.message) return;
    const timer = setTimeout(() => setToast({ message: "", type: "success" }), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  useEffect(() => {
    clearLineSet();
    setLineSet({
      machineShop: shopId,
      lineCode: "",
      partName: "",
      partNo: "",
      machineNo: "",
    });
  }, [shopId]);

  // Fetch all Breakdown Intimation reports for HOF supervisor monitoring
  const fetchMonitorReports = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_URL}/api/breakdown-intimation-report/maintenance/monitor?shopId=${shopId || 3}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setReports(Array.isArray(data) ? data : []);
      } else {
        showToast("Failed to load breakdown monitoring data.", "error");
      }
    } catch (err) {
      console.error("Failed to fetch monitor reports:", err);
      showToast("Error loading monitoring data.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMonitorReports();
  }, [shopId]);

  const handleOpenMonitor = () => {
    fetchMonitorReports();
    setIsMonitorModalOpen(true);
  };

  const handlePreviewPdf = async (report) => {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setPreviewReport(report);
    setPdfUrl(null);
    setIsPdfLoading(true);

    try {
      const token = localStorage.getItem("token");
      const params = new URLSearchParams({
        date: report.reportDate,
        lineCode: report.lineCode || "",
        shopId: String(report.machineShop || shopId || 3),
      });

      const res = await fetch(
        `${API_URL}/api/breakdown-intimation-report/report?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error("Failed to load PDF");
      const blob = await res.blob();
      setPdfUrl(URL.createObjectURL(blob));
    } catch (err) {
      showToast("Failed to load PDF preview.", "error");
      setPreviewReport(null);
    } finally {
      setIsPdfLoading(false);
    }
  };

  const filteredReports = reports.filter((r) => {
    if (statusFilter === "ALL") return true;
    if (statusFilter === "SUBMITTED") return r.status === "Submitted";
    if (statusFilter === "MAINTENANCE_DONE") return r.status === "Maintenance Completed";
    if (statusFilter === "COMPLETED") return r.status === "Completed";
    return true;
  });

  const pendingCount = reports.filter((r) => r.status === "Submitted").length;

  return (
    <div className="min-h-screen w-full bg-[#2d2d2d] flex flex-col relative font-sans">
      <Header />

      {toast.message && (
        <div
          role="status"
          className={`fixed top-6 right-6 z-[9000] flex items-center gap-3 rounded-lg px-5 py-3 text-sm font-bold text-white shadow-2xl ${
            toast.type === "error" ? "bg-red-600" : "bg-green-600"
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast({ message: "", type: "success" })}
            aria-label="Close notification"
            className="text-white hover:text-gray-200"
          >
            <X size={18} />
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col items-center px-6 py-12 relative z-10">
        <div className="mb-10 text-center relative max-w-[1400px] w-full">
          <p className="text-sm md:text-base font-black text-[#ff9100] tracking-[0.3em] uppercase mb-2">
            Machine Shop-{shopId || 3}
          </p>
          <h2 className="text-2xl md:text-3xl font-black text-white tracking-[0.2em] uppercase mb-3">
            Maintenance HOF Control Panel
          </h2>
          <div className="w-20 h-1.5 bg-gradient-to-r from-orange-600 via-[#ff9100] to-orange-600 mx-auto rounded-full mb-5"></div>
          <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">
            HOF: {currentHof}
          </p>
        </div>

        {/* Single Accessible Module Card */}
        <div className="grid grid-cols-1 max-w-md w-full pb-10">
          <button
            onClick={handleOpenMonitor}
            className="
              group relative flex flex-col items-center justify-center p-10 
              bg-[#383838] border border-[#4a4a4a] rounded-2xl
              shadow-[0_8px_20px_rgba(0,0,0,0.3)]
              hover:border-transparent hover:bg-gradient-to-br hover:from-[#ff9100] hover:to-[#e68200] 
              hover:shadow-[0_15px_30px_rgba(255,145,0,0.3)]
              hover:-translate-y-1.5 active:translate-y-0
              transition-all duration-300 ease-out cursor-pointer
            "
          >
            {pendingCount > 0 && (
              <span className="absolute top-4 right-4 bg-[#ff9100] group-hover:bg-white text-white group-hover:text-orange-600 px-2.5 py-1 rounded-full text-xs font-black shadow">
                {pendingCount} Pending
              </span>
            )}
            <div className="mb-5 p-4 bg-[#2d2d2d] group-hover:bg-white/20 rounded-full border border-[#4a4a4a] group-hover:border-white/30 shadow-inner transition-colors duration-300">
              <AlertTriangle
                className="w-9 h-9 text-[#ff9100] group-hover:text-white transition-colors duration-300"
                strokeWidth={2.5}
              />
            </div>
            <span className="text-[16px] font-bold text-gray-200 group-hover:text-white text-center tracking-wide leading-snug">
              Breakdown Intimation / Service Report
            </span>
            <span className="text-xs text-gray-400 group-hover:text-orange-100 mt-2 text-center">
              Monitor Maintenance Supervisors & Review Breakdown Reports
            </span>
          </button>
        </div>
      </div>

      {/* HOF SUPERVISOR MONITORING MODAL */}
      {isMonitorModalOpen && (
        <div className="fixed inset-0 z-[7000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-[#383838] border border-[#4a4a4a] w-full max-w-6xl rounded-2xl shadow-[0_15px_40px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col max-h-[88vh]">
            <div className="bg-gradient-to-r from-orange-600 to-[#ff9100] px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="bg-black/20 p-2 rounded-lg">
                  <Users size={20} className="text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white uppercase tracking-widest leading-tight">
                    Maintenance Supervisor Monitoring
                  </h2>
                  <p className="text-xs text-orange-100 font-semibold">
                    Track Shift Incharge Breakdowns & Maintenance Team Actions
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={fetchMonitorReports}
                  className="text-white/80 hover:text-white bg-black/20 p-2 rounded-lg transition-colors cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw size={18} className={isLoading ? "animate-spin" : ""} />
                </button>
                <button
                  onClick={() => setIsMonitorModalOpen(false)}
                  className="text-white/80 hover:text-white bg-black/20 p-2 rounded-lg transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="px-6 py-3 bg-[#242424] border-b border-[#4a4a4a] flex flex-wrap gap-2">
              {[
                { key: "ALL", label: `All (${reports.length})` },
                { key: "SUBMITTED", label: `Pending Maintenance (${pendingCount})` },
                {
                  key: "MAINTENANCE_DONE",
                  label: `Maintenance Done (${
                    reports.filter((r) => r.status === "Maintenance Completed").length
                  })`,
                },
                {
                  key: "COMPLETED",
                  label: `PE Completed (${
                    reports.filter((r) => r.status === "Completed").length
                  })`,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                    statusFilter === tab.key
                      ? "bg-[#ff9100] text-white"
                      : "bg-[#333] text-gray-300 hover:bg-[#444]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto bg-[#2d2d2d] flex-1">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-12 text-gray-400 gap-3">
                  <Loader className="w-8 h-8 animate-spin text-[#ff9100]" />
                  <span className="text-sm font-semibold">Loading monitoring records...</span>
                </div>
              ) : filteredReports.length === 0 ? (
                <p className="text-center text-gray-400 py-12 font-medium">
                  No breakdown reports found for this filter.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#4a4a4a]">
                  <table className="w-full text-left border-collapse bg-[#222]">
                    <thead className="bg-[#1a1a1a] text-gray-300 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="p-3 border-b border-[#3a3a3a]">ID</th>
                        <th className="p-3 border-b border-[#3a3a3a]">Date</th>
                        <th className="p-3 border-b border-[#3a3a3a]">Line / Machine</th>
                        <th className="p-3 border-b border-[#3a3a3a]">Shift Incharge</th>
                        <th className="p-3 border-b border-[#3a3a3a]">Attended By (Supervisors)</th>
                        <th className="p-3 border-b border-[#3a3a3a]">Status</th>
                        <th className="p-3 border-b border-[#3a3a3a] text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm divide-y divide-[#333]">
                      {filteredReports.map((report) => {
                        const workerNames = Array.isArray(report.workers)
                          ? report.workers
                              .map((w) => w.employeeName || w.empNo)
                              .filter(Boolean)
                              .join(", ")
                          : "";

                        return (
                          <tr key={report.id} className="hover:bg-[#2a2a2a] transition-colors">
                            <td className="p-3 font-mono text-xs font-bold text-gray-400">
                              #{report.id}
                            </td>
                            <td className="p-3 text-gray-300 text-xs">{report.reportDate}</td>
                            <td className="p-3 font-bold text-white">
                              {report.lineCode}
                              {report.machineNo ? ` / ${report.machineNo}` : ""}
                            </td>
                            <td className="p-3 text-gray-300 text-xs">
                              {report.inchargeSignature || "Shift Incharge"}
                            </td>
                            <td className="p-3 text-gray-300 text-xs">
                              {workerNames || (
                                <span className="italic text-gray-500">Not yet attended</span>
                              )}
                            </td>
                            <td className="p-3">
                              <span
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase ${
                                  report.status === "Completed"
                                    ? "bg-green-900/60 text-green-300"
                                    : report.status === "Maintenance Completed"
                                    ? "bg-blue-900/60 text-blue-300"
                                    : "bg-amber-900/60 text-amber-300"
                                }`}
                              >
                                {report.status === "Submitted"
                                  ? "Pending Maintenance"
                                  : report.status}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  onClick={() => handlePreviewPdf(report)}
                                  className="inline-flex items-center gap-1 bg-gray-700 hover:bg-gray-600 text-white px-2.5 py-1.5 rounded-lg font-bold text-xs cursor-pointer"
                                  title="Preview PDF"
                                >
                                  <Eye size={13} />
                                  PDF
                                </button>
                                <button
                                  onClick={() =>
                                    navigate(`/maintenancehof/${shopId || 3}/breakdown-intimation-service-report/${report.id}`)
                                  }
                                  className="inline-flex items-center gap-1 bg-[#ff9100] hover:bg-orange-600 text-white px-2.5 py-1.5 rounded-lg font-bold text-xs cursor-pointer"
                                  title="View / Edit Report"
                                >
                                  <Edit3 size={13} />
                                  Open
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PDF PREVIEW MODAL */}
      {previewReport && (
        <div className="fixed inset-0 z-[8500] bg-black/90 flex flex-col">
          <div className="bg-gray-900 text-white px-6 py-4 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <FileText className="text-[#ff9100] w-5 h-5" />
              <span className="font-bold uppercase tracking-wider text-sm">
                Breakdown Report #{previewReport.id} — {previewReport.lineCode}
              </span>
            </div>
            <button
              onClick={() => {
                if (pdfUrl) URL.revokeObjectURL(pdfUrl);
                setPreviewReport(null);
                setPdfUrl(null);
              }}
              className="text-gray-400 hover:text-white cursor-pointer"
            >
              <X size={22} />
            </button>
          </div>
          <div className="flex-1 bg-[#525659] flex items-center justify-center relative">
            {isPdfLoading && <Loader className="w-10 h-10 text-white animate-spin" />}
            {pdfUrl && (
              <iframe
                src={`${pdfUrl}#toolbar=0&view=FitH`}
                className="w-full h-full border-none"
                title="Breakdown PDF Preview"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MaintenanceHof;