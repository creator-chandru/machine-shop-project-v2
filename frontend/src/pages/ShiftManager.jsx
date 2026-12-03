import React, { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import Header from "../components/Header";
import EditPartMapping from "../components/EditPartMapping";
import JobSetupMasterConfigurator from "../components/jobSetupMasterConfigurator.jsx";
import {
    RefreshCw,
    Loader,
    X,
    Settings2,
    Layers,
    Building2,
    SlidersHorizontal,
    History,
    Eye,
    ShieldCheck,
    Users,
    Calendar,
    FileText
} from "lucide-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const API_URL = process.env.REACT_APP_API_URL || "";
const SIG_API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

const REASON_ENABLED_FORMS = [
    "pre-operation-checklist",
    "error-proofing-checksheet",
    "air-gap-sensor",
    "level1-maintenance-checklist",
    "four-m-change-monitoring",
    "significant-event-record",
    "daily-production-report",
    "daily-production-idle-time",
    "breakdown-intimation-report",
    "operator-observation-sheet",
    "competency-evaluation-form",
    "corrective-action-register",
    "eight-d-report",
    "job-setup-verification",
    "operator-allotment",
    "operator-observation-plan",
    "tool-change-record",
    "lpa-bottom",
    "robot-controls",
    "robot-manual"
];

// Strictly only these 3 roles
const ROLE_ORDER = ["shiftincharge", "productengineer", "hof"];
const ROLE_LABELS = {
    shiftincharge: "Shift Incharge",
    productengineer: "Product Engineer",
    hof: "HOF"
};

const ShiftManager = () => {
    const { shopId } = useParams();
    const activeShopId = shopId || 3;

    // User + Date Supervisory Filter
    const [supervisedUsers, setSupervisedUsers] = useState([]);
    const [isUsersLoading, setIsUsersLoading] = useState(true);
    const [selectedUser, setSelectedUser] = useState("");
const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
});
const [showAll, setShowAll] = useState(false);
    // Inline Daily Forms Data
    const [dailyFormsData, setDailyFormsData] = useState(null);
    const [isFormsLoading, setIsFormsLoading] = useState(false);

    // QF Manager States (Read-Only Inspection)
    const [isQfManagerOpen, setIsQfManagerOpen] = useState(false);
    const [qfSettings, setQfSettings] = useState([]);

    // QF History Modal States
    const [isQfHistoryOpen, setIsQfHistoryOpen] = useState(false);
    const [qfHistoryList, setQfHistoryList] = useState([]);
    const [qfHistoryFormName, setQfHistoryFormName] = useState("");
    const [isQfHistoryLoading, setIsQfHistoryLoading] = useState(false);

    const currentUser = (() => {
        try {
            return JSON.parse(localStorage.getItem("user") || "{}");
        } catch {
            return {};
        }
    })();
    const currentShiftManager = currentUser.username || currentUser.employeeId || "Shift Manager";

    // Fetch ONLY shiftincharge, productengineer, hof
    useEffect(() => {
        const fetchUsers = async () => {
            setIsUsersLoading(true);
            try {
                const token = localStorage.getItem("token");
                const res = await fetch(`${API_URL}/api/shift-manager/users`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (!res.ok) throw new Error("Failed to load users");
                const data = await res.json();
                const filtered = (Array.isArray(data) ? data : []).filter((u) =>
                    ROLE_ORDER.includes(String(u.role || "").trim().toLowerCase())
                );
                setSupervisedUsers(filtered);
                if (filtered.length > 0) {
                    setSelectedUser((prev) => prev || filtered[0].username);
                }
            } catch (err) {
                toast.error("Failed to load supervised users.");
                setSupervisedUsers([]);
            } finally {
                setIsUsersLoading(false);
            }
        };
        fetchUsers();
    }, []);

    // Fetch all forms for selected user + date
    const fetchUserDailyForms = useCallback(async () => {
        if (!selectedUser || !selectedDate) return;
        setIsFormsLoading(true);
        try {
            const token = localStorage.getItem("token");
            const userObj = supervisedUsers.find((u) => u.username === selectedUser);
            const params = new URLSearchParams({
    username: selectedUser,
    role: userObj?.role || "",
    date: selectedDate,
    shopId: String(activeShopId),
    scope: showAll ? "all" : "user"
}[selectedUser, selectedDate, activeShopId, supervisedUsers, showAll]);

            const res = await fetch(`${API_URL}/api/shift-manager/user-daily-forms?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) {
    let msg = "Failed to load forms";
    try {
        const body = await res.json();
        msg = body.error || body.detail || msg;
    } catch (_) {}
    throw new Error(msg);
}
            const data = await res.json();
            setDailyFormsData(data);
        } catch (err) {
            toast.error("Failed to load forms for selected user and date.");
            setDailyFormsData(null);
        } finally {
            setIsFormsLoading(false);
        }
    }, [selectedUser, selectedDate, activeShopId, supervisedUsers]);

    useEffect(() => {
        if (!isUsersLoading && selectedUser && selectedDate) {
            fetchUserDailyForms();
        }
    }, [isUsersLoading, selectedUser, selectedDate, fetchUserDailyForms]);

    const fetchQfSettings = async () => {
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_URL}/api/qf-values`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setQfSettings(data.map((item) => ({ ...item, reason: "" })));
            }
        } catch (error) {
            toast.error("Failed to load QF values.");
        }
    };

    const handleOpenQfHistory = async (formName) => {
        setQfHistoryFormName(formName);
        setIsQfHistoryOpen(true);
        setIsQfHistoryLoading(true);
        setQfHistoryList([]);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_URL}/api/qf-values/history/${formName}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setQfHistoryList(Array.isArray(data) ? data : []);
            } else {
                toast.error("Failed to load QF history.");
            }
        } catch (err) {
            toast.error("Failed to load QF history.");
        } finally {
            setIsQfHistoryLoading(false);
        }
    };

    const hasAnyForms =
        dailyFormsData &&
        Object.values(dailyFormsData.forms || {}).some((arr) => Array.isArray(arr) && arr.length > 0);

    return (
        <div className="min-h-screen w-full bg-[#1e232a] font-sans text-gray-100 pb-16 selection:bg-cyan-500/30 selection:text-white">
            <Header />
            <ToastContainer position="top-right" autoClose={2000} theme="dark" />

            <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8">
                {/* Primary Supervisory Workspace Card */}
                <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden text-gray-800">
                    {/* Topbar */}
                    <div className="px-6 py-5 border-b border-gray-200 bg-gray-50 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2.5 flex-wrap">
                                <h1 className="text-xl md:text-2xl font-black text-gray-900 uppercase tracking-tight flex items-center gap-2">
                                    <ShieldCheck className="w-6 h-6 text-cyan-600" />
                                    Shift Manager Supervisory Portal
                                </h1>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase bg-cyan-100 text-cyan-800 border border-cyan-300 shadow-sm">
                                    <Building2 className="w-3.5 h-3.5" />
                                    Machine Shop - {activeShopId}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300">
                                    <Eye className="w-3.5 h-3.5" /> Read-Only (Cannot Edit)
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 font-medium">
                                Select a Shift Incharge, Product Engineer, or HOF and a date to view all their forms directly on screen.
                            </p>
                        </div>

                        <div className="flex items-center gap-3 flex-wrap">
                            <div className="flex items-center gap-2 bg-white border border-gray-300 px-3 py-1.5 rounded-xl shadow-sm text-xs">
                                <ShieldCheck className="w-4 h-4 text-cyan-600" />
                                <span className="font-semibold text-gray-500">Supervisor:</span>
                                <span className="font-extrabold text-gray-800 uppercase">{currentShiftManager}</span>
                            </div>

                            <button
                                onClick={() => {
                                    fetchQfSettings();
                                    setIsQfManagerOpen(true);
                                }}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-300 hover:border-cyan-600 hover:text-cyan-700 shadow-sm transition-all cursor-pointer"
                            >
                                <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-600" />
                                Inspect QF Standards
                            </button>
                        </div>
                    </div>

                    {/* User + Date Filter Bar */}
                    <div className="px-6 py-4 border-b border-gray-200 bg-white flex flex-wrap items-end gap-4">
                        <div className="flex-1 min-w-[260px]">
                            <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                                <Users className="w-3.5 h-3.5 text-cyan-600" />
                                Select User (Shift Incharge / Product Engineer / HOF)
                            </label>
                            <select
                                value={selectedUser}
                                onChange={(e) => setSelectedUser(e.target.value)}
                                disabled={isUsersLoading}
                                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm font-semibold bg-gray-50 focus:bg-white focus:border-cyan-600 outline-none"
                            >
                                <option value="">-- Select User --</option>
                                {ROLE_ORDER.map((roleKey) => {
                                    const group = supervisedUsers.filter((u) => u.role === roleKey);
                                    if (group.length === 0) return null;
                                    return (
                                        <optgroup key={roleKey} label={ROLE_LABELS[roleKey]}>
                                            {group.map((u) => (
                                                <option key={u.id || u.username} value={u.username}>
                                                    {u.username} ({ROLE_LABELS[u.role]})
                                                </option>
                                            ))}
                                        </optgroup>
                                    );
                                })}
                            </select>
                        </div>

                        <div className="w-48">
                            <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                                <Calendar className="w-3.5 h-3.5 text-cyan-600" />
                                Date
                            </label>
                            <input
                                type="date"
                                value={selectedDate}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm font-semibold bg-gray-50 focus:bg-white focus:border-cyan-600 outline-none"
                            />
                        </div>
                        <label className="flex items-center gap-2 text-xs font-bold text-gray-600 uppercase cursor-pointer pb-2.5">
    <input
        type="checkbox"
        checked={showAll}
        onChange={(e) => setShowAll(e.target.checked)}
        className="w-4 h-4 accent-cyan-600"
    />
    Show all forms on this date
</label>
                        <button
                            type="button"
                            onClick={fetchUserDailyForms}
                            disabled={isFormsLoading || !selectedUser || !selectedDate}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold uppercase tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-50"
                        >
                            {isFormsLoading ? <Loader className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                            Load Forms
                        </button>
                    </div>

                    {/* Inline On-Screen Forms & PDF Reports */}
                    <div className="p-6 md:p-8 space-y-6 bg-gray-50/50">
                        {isFormsLoading ? (
                            <div className="flex items-center justify-center py-16 gap-3 text-sm font-bold text-gray-500">
                                <Loader className="w-5 h-5 animate-spin text-cyan-600" />
                                Loading forms for {selectedUser} on {selectedDate}...
                            </div>
                        ) : dailyFormsData ? (
                            <>
                                {/* 1. Daily Production Reports */}
                                {dailyFormsData.forms?.dailyProduction?.map((item) => {
                                    const pdfUrl = `${API_URL}/api/daily-production-report/report?lineCode=${encodeURIComponent(
                                        item.lineCode || ""
                                    )}&date=${encodeURIComponent(selectedDate)}&shopId=${encodeURIComponent(
                                        item.machineShop || activeShopId
                                    )}&shift=${encodeURIComponent(item.shift || "")}`;

                                    return (
                                        <div key={`dpr-${item.id}`} className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
                                            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                                                <div className="flex items-center gap-2.5">
                                                    <FileText className="w-4 h-4 text-cyan-400" />
                                                    <div>
                                                        <h3 className="text-sm font-bold">
                                                            Daily Production Report — Line {item.lineCode} | Shift {item.shift}
                                                        </h3>
                                                        <p className="text-xs text-gray-300">
                                                            Part: {item.partName} ({item.partNo}) | Produced: {item.totalProduced ?? "-"} | Rejected: {item.totalRejected ?? "-"}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 font-bold uppercase">
                                                    Read-Only
                                                </span>
                                            </div>
                                            <iframe title={`DPR-${item.id}`} src={pdfUrl} className="w-full h-[650px] border-0" />
                                        </div>
                                    );
                                })}

                                {/* 2. Significant Event Records */}
                                {dailyFormsData.forms?.significantEvents?.map((item) => {
                                    const pdfUrl = `${SIG_API_URL}/api/significant-event-report?lineCode=${encodeURIComponent(
                                        item.lineCode || ""
                                    )}&partName=${encodeURIComponent(
                                        item.partName || ""
                                    )}&date=${encodeURIComponent(selectedDate)}&event=${encodeURIComponent(
                                        item.event || ""
                                    )}&shift=${encodeURIComponent(item.shift || "")}`;

                                    return (
                                        <div key={`sig-${item.id}`} className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
                                            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                                                <div>
                                                    <h3 className="text-sm font-bold">
                                                        Significant Event Record — Line {item.lineCode} | Shift {item.shift}
                                                    </h3>
                                                    <p className="text-xs text-gray-300">Part: {item.partName} | Event: {item.event}</p>
                                                </div>
                                                <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 font-bold uppercase">
                                                    Read-Only
                                                </span>
                                            </div>
                                            <iframe title={`SIG-${item.id}`} src={pdfUrl} className="w-full h-[650px] border-0" />
                                        </div>
                                    );
                                })}

                                {/* 3. 8D Reports */}
                                {dailyFormsData.forms?.eightDReports?.map((item) => {
                                    const pdfUrl = `${API_URL}/api/8d-report/pdf?shopId=${encodeURIComponent(
                                        item.machineShop || activeShopId
                                    )}&date=${encodeURIComponent(selectedDate)}&shift=${encodeURIComponent(
                                        item.shift || ""
                                    )}&partNo=${encodeURIComponent(item.partNo || "")}&customer=${encodeURIComponent(
                                        item.customer || ""
                                    )}`;

                                    return (
                                        <div key={`8d-${item.id}`} className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
                                            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                                                <div>
                                                    <h3 className="text-sm font-bold">
                                                        8D Problem Solving Report — {item.partNo} | {item.customer}
                                                    </h3>
                                                    <p className="text-xs text-gray-300">Shift: {item.shift}</p>
                                                </div>
                                                <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 font-bold uppercase">
                                                    Read-Only
                                                </span>
                                            </div>
                                            <iframe title={`8D-${item.id}`} src={pdfUrl} className="w-full h-[650px] border-0" />
                                        </div>
                                    );
                                })}

                                {/* 4. Job Setup Verification */}
                                {dailyFormsData.forms?.jobSetupVerifications?.map((item) => {
                                    const pdfUrl = `${API_URL}/api/job-setup-verification/report?partName=${encodeURIComponent(
                                        item.partName || ""
                                    )}&date=${encodeURIComponent(selectedDate)}&shopId=${encodeURIComponent(
                                        item.machineShop || activeShopId
                                    )}&shift=${encodeURIComponent(item.shift || "")}&operationNo=${encodeURIComponent(
                                        item.operationNo || ""
                                    )}`;

                                    return (
                                        <div key={`job-${item.id}`} className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
                                            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                                                <div>
                                                    <h3 className="text-sm font-bold">
                                                        Job Setup Verification — {item.partName} (Op {item.operationNo})
                                                    </h3>
                                                    <p className="text-xs text-gray-300">Shift: {item.shift}</p>
                                                </div>
                                                <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 font-bold uppercase">
                                                    Read-Only
                                                </span>
                                            </div>
                                            <iframe title={`JOB-${item.id}`} src={pdfUrl} className="w-full h-[650px] border-0" />
                                        </div>
                                    );
                                })}

                                {/* 5. Operator Observation Sheet */}
                                {dailyFormsData.forms?.operatorObservations?.map((item) => {
                                    const pdfUrl = `${API_URL}/api/operator-observation-sheet/report?machineShop=${encodeURIComponent(
                                        item.machineShop || activeShopId
                                    )}&employeeCode=${encodeURIComponent(
                                        item.employeeCode || ""
                                    )}&testDate=${encodeURIComponent(selectedDate)}`;

                                    return (
                                        <div key={`obs-${item.id}`} className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
                                            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                                                <div>
                                                    <h3 className="text-sm font-bold">
                                                        Operator Observation Sheet — {item.employeeName} ({item.employeeCode})
                                                    </h3>
                                                </div>
                                                <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 font-bold uppercase">
                                                    Read-Only
                                                </span>
                                            </div>
                                            <iframe title={`OBS-${item.id}`} src={pdfUrl} className="w-full h-[650px] border-0" />
                                        </div>
                                    );
                                })}

                                {/* 6. LPA Bottom Level */}
                                {dailyFormsData.forms?.lpaBottomLevel?.map((item) => {
                                    const pdfUrl = `${API_URL}/api/lpa-bottom/report?lineCode=${encodeURIComponent(
                                        item.lineCode || ""
                                    )}&date=${encodeURIComponent(selectedDate)}&shopId=${encodeURIComponent(
                                        item.machineShop || activeShopId
                                    )}`;

                                    return (
                                        <div key={`lpa-${item.id}`} className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
                                            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                                                <div>
                                                    <h3 className="text-sm font-bold">
                                                        LPA Bottom Level — Line {item.lineCode}
                                                    </h3>
                                                </div>
                                                <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 font-bold uppercase">
                                                    Read-Only
                                                </span>
                                            </div>
                                            <iframe title={`LPA-${item.id}`} src={pdfUrl} className="w-full h-[650px] border-0" />
                                        </div>
                                    );
                                })}
{!hasAnyForms && (
    <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-8 text-sm space-y-4">
        <div className="text-center text-gray-500 font-semibold">
            No forms found for <span className="text-gray-800 font-bold">{selectedUser}</span> on{" "}
            <span className="text-gray-800 font-bold">{selectedDate}</span>.
        </div>

        {dailyFormsData?.errors && Object.keys(dailyFormsData.errors).length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-800 text-xs">
                <div className="font-black uppercase mb-2">Database errors (fix these first)</div>
                {Object.entries(dailyFormsData.errors).map(([form, msg]) => (
                    <div key={form}><b>{form}:</b> {msg}</div>
                ))}
            </div>
        )}

        {dailyFormsData?.diagnostics && Object.keys(dailyFormsData.diagnostics).length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-900 text-xs space-y-2">
                <div className="font-black uppercase">Why nothing matched</div>
                {Object.entries(dailyFormsData.diagnostics).map(([form, d]) => (
                    <div key={form}>
                        <b>{form}:</b>{" "}
                        {d.error
                            ? d.error
                            : d.totalOnDate > 0
                                ? `${d.totalOnDate} form(s) exist on this date, but none match "${selectedUser}". Names saved in them: ${d.namesOnDate.join(", ")}`
                                : `No rows on ${selectedDate} for shop ${activeShopId}. Latest saved row: date ${d.latestSavedDate || "none"}, shop ${d.latestSavedShop ?? "none"}.`}
                    </div>
                ))}
            </div>
        )}
    </div>
)}
                            </>
                        ) : null}
                    </div>
                </div>

                {/* Read-Only Job Setup Master & Line/Part Mappings */}
                <div className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden text-gray-800">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <Settings2 className="w-5 h-5 text-cyan-600" />
                                <h2 className="text-base font-extrabold text-gray-900 uppercase">
                                    Job Setup Master Configuration (Read-Only)
                                </h2>
                            </div>
                            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                View Only
                            </span>
                        </div>
                        <div className="p-6 pointer-events-none opacity-90">
                            <JobSetupMasterConfigurator shopId={activeShopId} />
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden text-gray-800">
                        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <Layers className="w-5 h-5 text-cyan-600" />
                                <h2 className="text-base font-extrabold text-gray-900 uppercase">
                                    Line & Part Mappings (Read-Only)
                                </h2>
                            </div>
                            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                View Only
                            </span>
                        </div>
                        <div className="p-6 pointer-events-none opacity-90">
                            <EditPartMapping shopId={activeShopId} />
                        </div>
                    </div>
                </div>
            </div>

            {/* QF MANAGER INSPECTION MODAL (READ-ONLY) */}
            {isQfManagerOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
                    <div className="bg-[#2a2a2a] border border-[#444] w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
                        <div className="bg-gradient-to-r from-cyan-700 to-blue-700 px-6 py-4 flex items-center justify-between">
                            <h2 className="text-base font-black text-white uppercase tracking-wider">
                                Supervisory Review: QF Document Standards (Read-Only)
                            </h2>
                            <button
                                onClick={() => setIsQfManagerOpen(false)}
                                className="text-white/70 hover:text-white bg-black/20 p-2 rounded-xl cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto bg-[#222] flex-1 space-y-4">
                            {qfSettings.map((setting) => {
                                const isReasonEnabled = REASON_ENABLED_FORMS.includes(setting.formName);
                                return (
                                    <div key={setting.formName} className="bg-[#2c2c2c] p-4 rounded-xl border border-[#404040] flex flex-col md:flex-row gap-4 items-end">
                                        <div className="flex-1 w-full">
                                            <label className="block text-[11px] font-black uppercase text-cyan-400 mb-1">
                                                {setting.formName.replace(/-/g, " ")} - QF Code
                                            </label>
                                            <input
                                                type="text"
                                                readOnly
                                                disabled
                                                value={setting.qfValue}
                                                className="w-full bg-[#1b1b1b] border border-[#444] p-2.5 rounded-lg text-gray-300 font-mono text-sm"
                                            />
                                        </div>
                                        {isReasonEnabled && (
                                            <button
                                                type="button"
                                                onClick={() => handleOpenQfHistory(setting.formName)}
                                                className="bg-[#3a3a3a] hover:bg-[#4a4a4a] text-gray-200 border border-[#555] font-bold text-xs uppercase px-4 py-2.5 rounded-lg flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <History className="w-4 h-4 text-cyan-400" />
                                                View History
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* QF HISTORY MODAL (READ-ONLY) */}
            {isQfHistoryOpen && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
                    <div className="bg-[#2a2a2a] border border-[#444] w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
                        <div className="bg-gradient-to-r from-cyan-700 to-blue-700 px-6 py-4 flex items-center justify-between">
                            <h2 className="text-base font-black text-white uppercase tracking-wider">
                                QF Revision History: {qfHistoryFormName.replace(/-/g, " ")}
                            </h2>
                            <button
                                onClick={() => setIsQfHistoryOpen(false)}
                                className="text-white/70 hover:text-white bg-black/20 p-2 rounded-xl cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto bg-[#222] flex-1">
                            {isQfHistoryLoading ? (
                                <div className="flex justify-center py-12">
                                    <Loader className="w-8 h-8 animate-spin text-cyan-400" />
                                </div>
                            ) : qfHistoryList.length === 0 ? (
                                <div className="text-center text-gray-500 py-12 font-bold uppercase text-sm">
                                    No QF History Found.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {qfHistoryList.map((item, index) => (
                                        <div key={item.id || index} className="bg-[#2c2c2c] p-4 rounded-xl border border-[#404040]">
                                            <div className="flex justify-between items-center border-b border-[#3a3a3a] pb-2 mb-2">
                                                <span className="font-mono text-sm font-bold text-white">{item.qfValue}</span>
                                                <span className="text-xs font-mono text-gray-400">
                                                    {item.date ? String(item.date).split("T")[0] : ""}
                                                </span>
                                            </div>
                                            <div className="text-xs text-gray-300">
                                                <span className="font-bold text-cyan-400 uppercase mr-2">Reason:</span>
                                                {item.reason || "Initial / No reason recorded"}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ShiftManager;