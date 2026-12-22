import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../components/Header";
import { AlertTriangle, RefreshCw, X, Loader, Edit3, Wrench, CheckCircle2 } from "lucide-react";
import { useLineSet } from "../context/LineSetContext.jsx";

const API_URL = process.env.REACT_APP_API_URL || "";
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const JigFixtureSupervisor = () => {
  const navigate = useNavigate();
  const { shopId = 3 } = useParams();
  const { clearLineSet, setLineSet } = useLineSet();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState("");

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const userName = user.username || user.fullName || user.name || user.employeeId || "Jig & Fixture Supervisor";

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
      const res = await fetch(`${API_URL}/api/jig-fixture-issue/supervisor/pending?shopId=${shopId}`, {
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

  const pendingCount = reports.length;
  const rows = reports;

  const openReport = (id) => navigate(`/jigsupervisor/${shopId}/jig-fixture-report/${id}`);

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
            Jig &amp; Fixture Supervisor Control Panel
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
            View and complete Shift Incharge submissions
          </span>
        </button>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[7000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4">
          <div className="bg-[#383838] border border-[#4a4a4a] w-full max-w-6xl rounded-2xl overflow-hidden flex flex-col max-h-[92vh] md:max-h-[88vh]">
            <div className="bg-gradient-to-r from-orange-600 to-[#ff9100] px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <Wrench size={20} className="text-white shrink-0" />
                <h2 className="text-sm sm:text-lg font-black text-white uppercase tracking-widest">
                  Pending Jig &amp; Fixture Reports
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

            <div className="p-3 sm:p-6 overflow-y-auto bg-[#2d2d2d] flex-1">
              {isLoading ? (
                <Loader className="w-8 h-8 mx-auto my-12 animate-spin text-[#ff9100]" />
              ) : rows.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-gray-400">
                  <CheckCircle2 className="w-10 h-10 text-green-500" />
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
                          <td className="p-3">
                            <div className="flex justify-center gap-2">
                              <button onClick={() => openReport(r.id)} className="inline-flex items-center gap-1 bg-[#ff9100] hover:bg-orange-600 text-white px-2.5 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap">
                                <Edit3 size={13} /> Edit &amp; Submit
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
    </div>
  );
};

export default JigFixtureSupervisor;