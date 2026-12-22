import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../components/Header";
import { AlertTriangle, RefreshCw, X, Loader, Edit3, CheckCircle2, Wrench } from "lucide-react";
import { useLineSet } from "../context/LineSetContext.jsx";

const API_URL = process.env.REACT_APP_API_URL || "";

// Table cell: a labelled row on phones, a normal cell from md up
const cell =
  "grid grid-cols-[7rem_minmax(0,1fr)] gap-2 px-3 py-1.5 break-words md:table-cell md:p-3 before:content-[attr(data-label)] before:text-xs before:font-bold before:text-gray-500 md:before:content-none";
const th = "p-3 border-b border-[#3a3a3a]";

const MaintenanceSupervisor = () => {
  const navigate = useNavigate();
  const { shopId } = useParams();
  const { clearLineSet, setLineSet } = useLineSet();

  const [isQueueModalOpen, setIsQueueModalOpen] = useState(false);
  const [pendingReports, setPendingReports] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "success" });

  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const currentSupervisor =
    currentUser.username || currentUser.fullName || currentUser.name || currentUser.employeeId || "Maintenance Supervisor";

  const showToast = (message, type = "success") => setToast({ message, type });

  useEffect(() => {
    if (!toast.message) return;
    const timer = setTimeout(() => setToast({ message: "", type: "success" }), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    clearLineSet();
    setLineSet({ machineShop: shopId, lineCode: "", partName: "", partNo: "", machineNo: "" });
  }, [shopId]);

  // Fetch half-completed Breakdown Intimation reports submitted by Shift Incharge
  const fetchPendingBreakdowns = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_URL}/api/breakdown-intimation-report/maintenance/pending?shopId=${shopId || 3}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setPendingReports(Array.isArray(data) ? data : []);
      } else {
        showToast("Failed to load pending breakdown reports.", "error");
      }
    } catch (err) {
      console.error("Failed to fetch pending breakdowns:", err);
      showToast("Error loading pending breakdown reports.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingBreakdowns();
  }, [shopId]);

  const handleOpenQueue = () => {
    fetchPendingBreakdowns();
    setIsQueueModalOpen(true);
  };

  const handleEditReport = (reportId) => {
    navigate(`/maintenancesupervisor/${shopId || 3}/breakdown-intimation-service-report/${reportId}`);
  };

  return (
    <div className="min-h-screen w-full bg-[#2d2d2d] flex flex-col relative font-sans">
      <Header />

      {toast.message && (
        <div
          role="status"
          className={`fixed top-3 left-3 right-3 sm:left-auto sm:top-6 sm:right-6 z-[9000] flex items-center justify-between gap-3 rounded-lg px-5 py-3 text-sm font-bold text-white shadow-2xl ${
            toast.type === "error" ? "bg-red-600" : "bg-green-600"
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast({ message: "", type: "success" })} aria-label="Close notification" className="text-white hover:text-gray-200">
            <X size={18} />
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col items-center px-4 py-6 sm:px-6 sm:py-8 2xl:py-12 relative z-10">
        <div className="mb-6 sm:mb-10 text-center relative max-w-[1400px] w-full">
          <p className="text-xs md:text-base font-black text-[#ff9100] tracking-[0.2em] sm:tracking-[0.3em] uppercase mb-2">
            Machine Shop-{shopId || 3}
          </p>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-wider sm:tracking-[0.2em] uppercase mb-3">
            Maintenance Supervisor Control Panel
          </h2>
          <div className="w-20 h-1.5 bg-gradient-to-r from-orange-600 via-[#ff9100] to-orange-600 mx-auto rounded-full mb-5"></div>
          <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider break-words">Logged In: {currentSupervisor}</p>
        </div>

        <div className="grid grid-cols-1 max-w-md w-full pb-10">
          <button
            onClick={handleOpenQueue}
            className="group relative flex flex-col items-center justify-center px-6 pt-12 pb-8 sm:p-10 bg-[#383838] border border-[#4a4a4a] rounded-2xl shadow-[0_8px_20px_rgba(0,0,0,0.3)] hover:border-transparent hover:bg-gradient-to-br hover:from-[#ff9100] hover:to-[#e68200] hover:shadow-[0_15px_30px_rgba(255,145,0,0.3)] hover:-translate-y-1.5 active:translate-y-0 transition-all duration-300 ease-out cursor-pointer"
          >
            {pendingReports.length > 0 && (
              <span className="absolute top-4 right-4 bg-[#ff9100] group-hover:bg-white text-white group-hover:text-orange-600 px-2.5 py-1 rounded-full text-xs font-black shadow">
                {pendingReports.length} Pending
              </span>
            )}
            <div className="mb-5 p-4 bg-[#2d2d2d] group-hover:bg-white/20 rounded-full border border-[#4a4a4a] group-hover:border-white/30 shadow-inner transition-colors duration-300">
              <AlertTriangle className="w-9 h-9 text-[#ff9100] group-hover:text-white transition-colors duration-300" strokeWidth={2.5} />
            </div>
            <span className="text-[16px] font-bold text-gray-200 group-hover:text-white text-center tracking-wide leading-snug">
              Breakdown Intimation / Service Report
            </span>
            <span className="text-xs text-gray-400 group-hover:text-orange-100 mt-2 text-center">
              View & complete half-filled Shift Incharge submissions
            </span>
          </button>
        </div>
      </div>

      {isQueueModalOpen && (
        <div className="fixed inset-0 z-[7000] flex items-center justify-center bg-black/80 backdrop-blur-sm md:p-4">
          <div className="bg-[#383838] border border-[#4a4a4a] w-full max-w-5xl h-[100dvh] md:h-auto md:max-h-[90vh] md:rounded-2xl shadow-[0_15px_40px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-orange-600 to-[#ff9100] px-3 py-3 sm:px-6 sm:py-4 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="hidden sm:block bg-black/20 p-2 rounded-lg">
                  <Wrench size={20} className="text-white" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-lg font-black text-white uppercase sm:tracking-widest leading-tight">
                    Pending Breakdown Intimation Reports
                  </h2>
                  <p className="text-xs text-orange-100 font-semibold">Submitted by Shift Incharge — Awaiting Maintenance Action</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button onClick={fetchPendingBreakdowns} className="text-white/80 hover:text-white bg-black/20 p-2 rounded-lg cursor-pointer" title="Refresh Reports">
                  <RefreshCw size={18} className={isLoading ? "animate-spin" : ""} />
                </button>
                <button onClick={() => setIsQueueModalOpen(false)} className="text-white/80 hover:text-white bg-black/20 p-2 rounded-lg cursor-pointer" aria-label="Close">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-3 lg:p-6 overflow-y-auto bg-[#2d2d2d] flex-1 min-h-0">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-12 text-gray-400 gap-3">
                  <Loader className="w-8 h-8 animate-spin text-[#ff9100]" />
                  <span className="text-sm font-semibold">Loading pending breakdown reports...</span>
                </div>
              ) : pendingReports.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-gray-400 gap-2 text-center">
                  <CheckCircle2 className="w-10 h-10 text-green-500" />
                  <p className="font-medium">No half-completed breakdown reports pending.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#4a4a4a]">
                  <table className="block md:table w-full text-left border-collapse bg-[#222]">
                    <thead className="hidden md:table-header-group bg-[#1a1a1a] text-gray-300 text-xs uppercase tracking-wider">
                      <tr>
                        <th className={th}>ID</th>
                        <th className={th}>Date</th>
                        <th className={th}>Line / Machine</th>
                        <th className={th}>Shift</th>
                        <th className={th}>Shift Incharge</th>
                        <th className={th}>Failure</th>
                        <th className={`${th} text-center`}>Action</th>
                      </tr>
                    </thead>
                    <tbody className="block md:table-row-group text-sm divide-y divide-[#333]">
                      {pendingReports.map((report) => (
                        <tr key={report.id} className="block md:table-row py-2 md:py-0 hover:bg-[#2a2a2a] transition-colors">
                          <td data-label="ID" className={`${cell} font-mono text-xs font-bold text-gray-400`}>#{report.id}</td>
                          <td data-label="Date" className={`${cell} text-gray-300 text-xs`}>{report.reportDate}</td>
                          <td data-label="Line / Machine" className={`${cell} font-bold text-white`}>
                            {report.lineCode}
                            {report.machineNo ? ` / ${report.machineNo}` : ""}
                          </td>
                          <td data-label="Shift" className={`${cell} text-gray-300`}>{report.shift}</td>
                          <td data-label="Shift Incharge" className={`${cell} text-gray-300 text-xs`}>
                            {report.inchargeSignature || "Shift Incharge"}
                          </td>
                          <td data-label="Failure" className={`${cell} text-gray-400 text-xs md:max-w-[220px] md:truncate`}>
                            {report.failureDescription || "-"}
                          </td>
                          <td className="block md:table-cell px-3 py-2 md:p-3 text-center">
                            <button
                              onClick={() => handleEditReport(report.id)}
                              className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 bg-[#ff9100] hover:bg-orange-600 text-white px-3.5 py-2.5 md:py-1.5 rounded-lg font-bold text-xs uppercase tracking-wider shadow md:whitespace-nowrap cursor-pointer"
                            >
                              <Edit3 size={14} />
                              Edit & Submit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaintenanceSupervisor;