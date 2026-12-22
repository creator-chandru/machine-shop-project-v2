import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../components/Header";
import { AlertTriangle, RefreshCw, X, Loader, Eye, Edit3, Users, FileText } from "lucide-react";
import { useLineSet } from "../context/LineSetContext.jsx";

const API_URL = process.env.REACT_APP_API_URL || "";
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const JigFixtureHof = () => {
  const navigate = useNavigate();
  const { shopId = 3 } = useParams();
  const { clearLineSet, setLineSet } = useLineSet();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [previewReport, setPreviewReport] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const userName = user.username || user.fullName || user.name || user.employeeId || "Jig & Fixture HOF";

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    clearLineSet();
    setLineSet({ machineShop: shopId, lineCode: "", partName: "", partNo: "", machineNo: "" });
  }, [shopId]);

  const fetchReports = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/jig-fixture-issue/hof/monitor?shopId=${shopId}`, {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setReports(Array.isArray(data) ? data : []);
    } catch {
      setToast("Failed to load Jig & Fixture reports.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [shopId]);

  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);

  const handlePreviewPdf = async (report) => {
    setPreviewReport(report);
    setPdfUrl(null);
    try {
      const params = new URLSearchParams({
        fromDate: report.reportDate, toDate: report.reportDate, shopId, id: report.id,
      });
      const res = await fetch(`${API_URL}/api/jig-fixture-issue/report?${params}`, { headers: authHeaders() });
      if (!res.ok) throw new Error();
      setPdfUrl(URL.createObjectURL(await res.blob()));
    } catch {
      setToast("Failed to load PDF preview.");
      setPreviewReport(null);
    }
  };

  const count = (status) => reports.filter((r) => r.status === status).length;
  const pendingCount = count("Pending");
  const rows = reports.filter((r) => statusFilter === "ALL" || r.status === statusFilter);

  const openReport = (id) => navigate(`/jighof/${shopId}/jig-fixture-report/${id}`);

  return (
    <div className="min-h-screen w-full bg-[#2d2d2d] flex flex-col relative font-sans">
      <Header />

      {toast && (
        <div role="alert" className="fixed top-4 inset-x-4 sm:inset-x-auto sm:right-6 z-[9000] flex items-center justify-between gap-3 rounded-lg px-5 py-3 text-sm font-bold text-white bg-red-600 shadow-2xl">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast("")} aria-label="Close notification">
            <X size={18} />
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col items-center px-4 sm:px-6 py-8 md:py-12">
        <div className="mb-10 text-center w-full">
          <p className="text-sm md:text-base font-black text-[#ff9100] tracking-[0.3em] uppercase mb-2">
            Machine Shop-{shopId}
          </p>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-wider md:tracking-[0.2em] uppercase mb-3">
            Jig &amp; Fixture HOF Control Panel
          </h2>
          <div className="w-20 h-1.5 bg-gradient-to-r from-orange-600 via-[#ff9100] to-orange-600 mx-auto rounded-full mb-5"></div>
          <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider break-words">
            Logged In: {userName}
          </p>
        </div>

        <button
          onClick={() => { fetchReports(); setIsModalOpen(true); }}
          className="group relative w-full max-w-md flex flex-col items-center p-8 sm:p-10 bg-[#383838] border border-[#4a4a4a] rounded-2xl shadow-[0_8px_20px_rgba(0,0,0,0.3)] hover:border-transparent hover:bg-gradient-to-br hover:from-[#ff9100] hover:to-[#e68200] hover:-translate-y-1.5 transition-all duration-300 cursor-pointer"
        >
          {pendingCount > 0 && (
            <span className="absolute top-3 right-3 bg-[#ff9100] group-hover:bg-white text-white group-hover:text-orange-600 px-2.5 py-1 rounded-full text-xs font-black shadow">
              {pendingCount} Pending
            </span>
          )}
          <div className="mt-2 mb-5 p-4 bg-[#2d2d2d] group-hover:bg-white/20 rounded-full border border-[#4a4a4a]">
            <AlertTriangle className="w-9 h-9 text-[#ff9100] group-hover:text-white" strokeWidth={2.5} />
          </div>
          <span className="text-[16px] font-bold text-gray-200 group-hover:text-white text-center">
            Jig &amp; Fixture Issue Intimation
          </span>
          <span className="text-xs text-gray-400 group-hover:text-orange-100 mt-2 text-center">
            Monitor supervisors and review reports
          </span>
        </button>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[7000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4">
          <div className="bg-[#383838] border border-[#4a4a4a] w-full max-w-6xl rounded-2xl overflow-hidden flex flex-col max-h-[92vh] md:max-h-[88vh]">
            <div className="bg-gradient-to-r from-orange-600 to-[#ff9100] px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <Users size={20} className="text-white shrink-0" />
                <h2 className="text-sm sm:text-lg font-black text-white uppercase tracking-widest">
                  Jig &amp; Fixture Monitoring
                </h2>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={fetchReports} title="Refresh" className="text-white bg-black/20 p-2 rounded-lg cursor-pointer">
                  <RefreshCw size={18} className={isLoading ? "animate-spin" : ""} />
                </button>
                <button onClick={() => setIsModalOpen(false)} aria-label="Close" className="text-white bg-black/20 p-2 rounded-lg cursor-pointer">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="px-4 sm:px-6 py-3 bg-[#242424] border-b border-[#4a4a4a] flex flex-wrap gap-2 shrink-0">
              {[
                ["ALL", "All", reports.length],
                ["Pending", "Pending Action", pendingCount],
                ["Action Completed", "Action Done", count("Action Completed")],
                ["Completed", "Completed", count("Completed")],
              ].map(([key, label, total]) => (
                <button
                  key={key}
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer ${
                    statusFilter === key ? "bg-[#ff9100] text-white" : "bg-[#333] text-gray-300 hover:bg-[#444]"
                  }`}
                >
                  {label} ({total})
                </button>
              ))}
            </div>

            <div className="p-3 sm:p-6 overflow-y-auto bg-[#2d2d2d] flex-1">
              {isLoading ? (
                <Loader className="w-8 h-8 mx-auto my-12 animate-spin text-[#ff9100]" />
              ) : rows.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-gray-400">
                  <p className="font-medium">No Jig &amp; Fixture reports found.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#4a4a4a]">
                  <table className="w-full min-w-[760px] text-left bg-[#222]">
                    <thead className="bg-[#1a1a1a] text-gray-300 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="p-3">ID</th>
                        <th className="p-3">Date</th>
                        <th className="p-3">Line</th>
                        <th className="p-3">Shift / Time</th>
                        <th className="p-3">Shift Incharge</th>
                        <th className="p-3">Problem</th>
                        <th className="p-3">Attended By</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs text-gray-300 divide-y divide-[#333]">
                      {rows.map((r) => (
                        <tr key={r.id} className="hover:bg-[#2a2a2a]">
                          <td className="p-3 font-mono font-bold text-gray-400">#{r.id}</td>
                          <td className="p-3 whitespace-nowrap">{r.reportDate}</td>
                          <td className="p-3 text-sm font-bold text-white">{r.lineCode}</td>
                          <td className="p-3">{r.shiftTime || "-"}</td>
                          <td className="p-3">{r.inchargeSignature || "-"}</td>
                          <td className="p-3 max-w-[220px] truncate">{r.natureOfProblem || "-"}</td>
                          <td className="p-3">{r.actionTakenBy || <span className="italic text-gray-500">Not yet attended</span>}</td>
                          <td className="p-3">
                            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase whitespace-nowrap ${
                              r.status === "Completed" ? "bg-green-900/60 text-green-300"
                                : r.status === "Action Completed" ? "bg-blue-900/60 text-blue-300"
                                : "bg-amber-900/60 text-amber-300"
                            }`}>
                              {r.status}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="flex justify-center gap-2">
                              <button onClick={() => handlePreviewPdf(r)} className="inline-flex items-center gap-1 bg-gray-700 hover:bg-gray-600 text-white px-2.5 py-1.5 rounded-lg font-bold cursor-pointer">
                                <Eye size={13} /> PDF
                              </button>
                              <button onClick={() => openReport(r.id)} className="inline-flex items-center gap-1 bg-[#ff9100] hover:bg-orange-600 text-white px-2.5 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap">
                                <Edit3 size={13} /> Open
                              </button>
                            </div>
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

      {previewReport && (
        <div className="fixed inset-0 z-[8500] bg-black/90 flex flex-col">
          <div className="bg-gray-900 text-white px-4 sm:px-6 py-4 flex justify-between items-center gap-3">
            <div className="flex items-center gap-2">
              <FileText className="text-[#ff9100] w-5 h-5 shrink-0" />
              <span className="font-bold uppercase tracking-wider text-sm">
                Report #{previewReport.id}: {previewReport.lineCode}
              </span>
            </div>
            <button onClick={() => { setPreviewReport(null); setPdfUrl(null); }} aria-label="Close preview">
              <X size={22} />
            </button>
          </div>
          <div className="flex-1 bg-[#525659] flex items-center justify-center">
            {pdfUrl ? (
              <iframe src={`${pdfUrl}#toolbar=0&view=FitH`} className="w-full h-full border-none" title="Jig and Fixture PDF preview" />
            ) : (
              <Loader className="w-10 h-10 text-white animate-spin" />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default JigFixtureHof;