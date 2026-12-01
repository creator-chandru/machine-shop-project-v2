import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useParams } from "react-router-dom";
import Header from "../components/Header";
import EditPartMapping from "../components/EditPartMapping";
import JobSetupMasterConfigurator from "../components/jobSetupMasterConfigurator.jsx";
import {
    RefreshCw,
    Loader,
    X,
    FileSpreadsheet,
    FileText,
    FileSearch,
    ClipboardCheck,
    Settings2,
    Layers,
    Building2,
    SlidersHorizontal,
    CheckCircle2,
    ClipboardList,
    History,
    Eye,
    ShieldCheck,
    Users,
    UserCheck,
    Search,
    AlertCircle
} from "lucide-react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const API_URL = process.env.REACT_APP_API_URL || "";
const SIG_API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

// Forms configured to extract date from QF value, require a reason, and show history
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

const ShiftManager = () => {
    const { shopId } = useParams();
    const activeShopId = shopId || 3;

    const [activeFormType, setActiveFormType] = useState("daily-production");
    // "daily-production" | "significant" | "8d-report" | "job-setup" | "operator-observation" | "lpa-bottom" | "job-setup-master"

    // Supervisory HOF roster & filter
    const [hofUsers, setHofUsers] = useState([]);
    const [isHofsLoading, setIsHofsLoading] = useState(true);
    const [selectedHofFilter, setSelectedHofFilter] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");

    const [pendingReports, setPendingReports] = useState([]);
    const [pendingSignificantReports, setPendingSignificantReports] = useState([]);
    const [pendingEightDReports, setPendingEightDReports] = useState([]);
    const [pendingJobSetupReports, setPendingJobSetupReports] = useState([]);
    const [pendingObservationReports, setPendingObservationReports] = useState([]);
    const [pendingLpaBottomReports, setPendingLpaBottomReports] = useState([]);

    const [selectedReport, setSelectedReport] = useState(null);
    const [pdfUrl, setPdfUrl] = useState(null);
    const [isPdfLoading, setIsPdfLoading] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // QF Manager States (Read-Only Inspection for Shift Manager)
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

    useEffect(() => {
        return () => {
            if (pdfUrl) URL.revokeObjectURL(pdfUrl);
        };
    }, [pdfUrl]);

    const formatDate = (dateStr) => {
        if (!dateStr) return "";
        return new Date(dateStr).toLocaleDateString("en-GB");
    };

    // Fetch all registered HOF users so Shift Manager can supervise every HOF
    const fetchAllHofUsers = useCallback(async () => {
        setIsHofsLoading(true);
        try {
            const token = localStorage.getItem("token");
            const headers = { Authorization: `Bearer ${token}` };

            const [inchargeRes, usersRes] = await Promise.allSettled([
                fetch(`${API_URL}/api/daily-production-report/hof-incharges`, { headers }),
                fetch(`${API_URL}/api/users/hof`, { headers })
            ]);

            const hofMap = new Map();

            if (inchargeRes.status === "fulfilled" && inchargeRes.value.ok) {
                const data = await inchargeRes.value.json();
                const list = Array.isArray(data?.hofList) ? data.hofList : [];
                list.forEach((h) => {
                    const key = (h.username || h.name || "").trim();
                    if (key) {
                        hofMap.set(key.toLowerCase(), {
                            username: key,
                            name: h.name || key,
                            employeeId: h.employeeId || ""
                        });
                    }
                });
            }

            if (usersRes.status === "fulfilled" && usersRes.value.ok) {
                const data = await usersRes.value.json();
                const list = Array.isArray(data) ? data : [];
                list.forEach((h) => {
                    const key = (h.username || "").trim();
                    if (key && !hofMap.has(key.toLowerCase())) {
                        hofMap.set(key.toLowerCase(), {
                            username: key,
                            name: key,
                            employeeId: h.employeeId || ""
                        });
                    }
                });
            }

            setHofUsers(Array.from(hofMap.values()));
        } catch (err) {
            toast.error("Failed to load HOF roster.");
            setHofUsers([]);
        } finally {
            setIsHofsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAllHofUsers();
    }, [fetchAllHofUsers]);

    // Helper: fetch a HOF-scoped endpoint across either the selected HOF or all HOFs
    const fetchAcrossHofs = useCallback(async (buildUrl, getKey) => {
        const token = localStorage.getItem("token");
        const headers = { Authorization: `Bearer ${token}` };
        const targets = selectedHofFilter === "all"
            ? hofUsers.map((h) => h.username)
            : [selectedHofFilter];

        if (targets.length === 0) return [];

        const results = await Promise.allSettled(
            targets.map(async (hofName) => {
                const res = await fetch(buildUrl(encodeURIComponent(hofName)), { headers });
                if (!res.ok) return [];
                const data = await res.json();
                const list = Array.isArray(data) ? data : [];
                return list.map((item) => ({
                    ...item,
                    assignedHof: item.assignedHof || item.approvedBy || hofName
                }));
            })
        );

        const merged = [];
        const seen = new Set();
        results.forEach((r) => {
            if (r.status === "fulfilled") {
                r.value.forEach((item) => {
                    const dedupKey = getKey ? getKey(item) : JSON.stringify(item);
                    if (!seen.has(dedupKey)) {
                        seen.add(dedupKey);
                        merged.push(item);
                    }
                });
            }
        });
        return merged;
    }, [hofUsers, selectedHofFilter]);

    const fetchPendingReports = useCallback(async () => {
        try {
            const token = localStorage.getItem("token");
            const targetParam = selectedHofFilter === "all" ? "all" : encodeURIComponent(selectedHofFilter);
            const res = await fetch(
                `${API_URL}/api/daily-production-report/hof/${targetParam}?shopId=${activeShopId}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.ok) {
                const data = await res.json();
                const list = Array.isArray(data) ? data : [];
                setPendingReports(
                    list.map((r) => ({
                        ...r,
                        assignedHof: r.hofUsername || (r.hofSignature && r.hofSignature !== "Pending" ? r.hofSignature : "All HOFs (Shop-wide)")
                    }))
                );
            } else {
                setPendingReports([]);
            }
        } catch (err) {
            toast.error("Failed to load daily production reports.");
            setPendingReports([]);
        }
    }, [activeShopId, selectedHofFilter]);

    const fetchPendingSignificantReports = useCallback(async () => {
        try {
            const list = await fetchAcrossHofs(
                (hof) => `${SIG_API_URL}/api/significant-event-pending/hof/${hof}`,
                (r) => `${r.recordDate || ""}-${r.lineCode || ""}-${r.partName || ""}-${r.event || ""}-${r.shift || ""}`
            );
            setPendingSignificantReports(list);
        } catch (err) {
            toast.error("Failed to load significant event reports.");
            setPendingSignificantReports([]);
        }
    }, [fetchAcrossHofs]);

    const fetchPendingEightDReports = useCallback(async () => {
        try {
            const list = await fetchAcrossHofs(
                (hof) => `${API_URL}/api/8d-report/hof/${hof}?shopId=${activeShopId}`,
                (r) => `8d-${r.id}`
            );
            setPendingEightDReports(list);
        } catch (err) {
            toast.error("Failed to load 8D reports.");
            setPendingEightDReports([]);
        }
    }, [activeShopId, fetchAcrossHofs]);

    const fetchPendingJobSetupReports = useCallback(async () => {
        try {
            const list = await fetchAcrossHofs(
                (hof) => `${API_URL}/api/job-setup-verification/hof/${hof}?shopId=${activeShopId}`,
                (r) => `js-${r.id}`
            );
            setPendingJobSetupReports(list);
        } catch (err) {
            toast.error("Failed to load job setup verifications.");
            setPendingJobSetupReports([]);
        }
    }, [activeShopId, fetchAcrossHofs]);

    const fetchPendingObservationReports = useCallback(async () => {
        try {
            const list = await fetchAcrossHofs(
                (hof) => `${API_URL}/api/operator-observation-sheet/pending/hof/${hof}?shopId=${activeShopId}`,
                (r) => `obs-${r.employeeCode}-${r.reportDate}-${r.machineShop}`
            );
            setPendingObservationReports(list);
        } catch (err) {
            toast.error("Failed to load operator observation reports.");
            setPendingObservationReports([]);
        }
    }, [activeShopId, fetchAcrossHofs]);

    const fetchPendingLpaBottomReports = useCallback(async () => {
        try {
            const list = await fetchAcrossHofs(
                (hof) => `${API_URL}/api/lpa-bottom/hof/pending/${hof}?shopId=${activeShopId}`,
                (r) => `lpa-${r.lineCode}-${r.reportDate || r.date}-${r.machineShop}`
            );
            setPendingLpaBottomReports(list);
        } catch (err) {
            toast.error("Failed to load LPA bottom level reports.");
            setPendingLpaBottomReports([]);
        }
    }, [activeShopId, fetchAcrossHofs]);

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

    const handleRefreshAll = useCallback(async () => {
        setIsRefreshing(true);
        await Promise.all([
            fetchPendingReports(),
            fetchPendingSignificantReports(),
            fetchPendingEightDReports(),
            fetchPendingJobSetupReports(),
            fetchPendingObservationReports(),
            fetchPendingLpaBottomReports()
        ]);
        setTimeout(() => setIsRefreshing(false), 400);
    }, [
        fetchPendingReports,
        fetchPendingSignificantReports,
        fetchPendingEightDReports,
        fetchPendingJobSetupReports,
        fetchPendingObservationReports,
        fetchPendingLpaBottomReports
    ]);

    // Load all form queues whenever shopId, HOF roster, or selected HOF filter changes
    useEffect(() => {
        if (!isHofsLoading) {
            handleRefreshAll();
        }
    }, [isHofsLoading, handleRefreshAll]);

    // Compute per-HOF pending counts for supervisory roster cards
    const hofWorkloadMap = useMemo(() => {
        const counts = {};
        hofUsers.forEach((h) => {
            counts[h.username.toLowerCase()] = {
                significant: 0,
                eightD: 0,
                jobSetup: 0,
                observation: 0,
                lpaBottom: 0,
                total: 0
            };
        });

        const tally = (list, field) => {
            list.forEach((item) => {
                const key = (item.assignedHof || "").toLowerCase();
                if (counts[key]) {
                    counts[key][field] += 1;
                    counts[key].total += 1;
                }
            });
        };

        tally(pendingSignificantReports, "significant");
        tally(pendingEightDReports, "eightD");
        tally(pendingJobSetupReports, "jobSetup");
        tally(pendingObservationReports, "observation");
        tally(pendingLpaBottomReports, "lpaBottom");

        return counts;
    }, [
        hofUsers,
        pendingSignificantReports,
        pendingEightDReports,
        pendingJobSetupReports,
        pendingObservationReports,
        pendingLpaBottomReports
    ]);

    // Client-side search filter for quick supervisory lookup
    const filterBySearch = (list) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return list;
        return list.filter((r) =>
            [
                r.lineCode,
                r.partName,
                r.partNo,
                r.customer,
                r.event,
                r.employeeCode,
                r.employeeName,
                r.shiftInchargeName,
                r.assignedHof,
                r.operationNo
            ]
                .filter(Boolean)
                .some((val) => String(val).toLowerCase().includes(q))
        );
    };

    const filteredDailyReports = filterBySearch(pendingReports);
    const filteredSignificantReports = filterBySearch(pendingSignificantReports);
    const filteredEightDReports = filterBySearch(pendingEightDReports);
    const filteredJobSetupReports = filterBySearch(pendingJobSetupReports);
    const filteredObservationReports = filterBySearch(pendingObservationReports);
    const filteredLpaBottomReports = filterBySearch(pendingLpaBottomReports);

    const handleOpenReviewModal = async (report) => {
        if (pdfUrl) URL.revokeObjectURL(pdfUrl);
        setSelectedReport(report);
        setPdfUrl(null);
        setIsPdfLoading(true);

        try {
            const rawDate = report.reportDate || report.checkDate || report.recordDate || report.date;
            let isoDate = rawDate;
            if (rawDate && rawDate.includes("/")) {
                const parts = rawDate.split("/");
                if (parts.length === 3) {
                    isoDate = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
                }
            } else if (rawDate && rawDate.includes("T")) {
                isoDate = rawDate.split("T")[0];
            }

            const token = localStorage.getItem("token");
            let reportPath = "";
            const params = new URLSearchParams();

            if (activeFormType === "significant") {
                params.append("lineCode", report.lineCode || "");
                params.append("partName", report.partName || "");
                params.append("date", isoDate);
                params.append("event", report.event || "");
                params.append("shift", report.shift || "I");
                reportPath = `${SIG_API_URL}/api/significant-event-report?${params.toString()}`;
            } else if (activeFormType === "8d-report") {
                params.append("shopId", String(report.machineShop || activeShopId));
                params.append("date", isoDate);
                params.append("shift", report.shift || "1ST");
                params.append("partNo", report.partNo || "");
                params.append("customer", report.customer || "");
                reportPath = `${API_URL}/api/8d-report/pdf?${params.toString()}`;
            } else if (activeFormType === "job-setup") {
                params.append("partName", report.partName || "");
                params.append("date", isoDate);
                params.append("shopId", String(report.machineShop || activeShopId));
                params.append("shift", report.shift || "");
                params.append("operationNo", report.operationNo || "");
                reportPath = `${API_URL}/api/job-setup-verification/report?${params.toString()}`;
            } else if (activeFormType === "operator-observation") {
                params.append("machineShop", String(report.machineShop || activeShopId));
                params.append("employeeCode", report.employeeCode);
                params.append("testDate", isoDate);
                reportPath = `${API_URL}/api/operator-observation-sheet/report?${params.toString()}`;
            } else if (activeFormType === "lpa-bottom") {
                params.append("lineCode", report.lineCode || "");
                params.append("date", isoDate);
                params.append("shopId", String(report.machineShop || activeShopId));
                reportPath = `${API_URL}/api/lpa-bottom/report?${params.toString()}`;
            } else {
                params.append("lineCode", report.lineCode);
                params.append("date", isoDate);
                params.append("shopId", String(report.machineShop || activeShopId));
                if (report.shift) {
                    params.append("shift", report.shift);
                }
                reportPath = `${API_URL}/api/daily-production-report/report?${params.toString()}`;
            }

            const res = await fetch(reportPath, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!res.ok) throw new Error("Report request failed");

            const blob = await res.blob();
            setPdfUrl(URL.createObjectURL(blob));
        } catch (err) {
            toast.error("Failed to generate report preview.");
        }
        setIsPdfLoading(false);
    };

    const totalPendingAllForms =
        pendingReports.length +
        pendingSignificantReports.length +
        pendingEightDReports.length +
        pendingJobSetupReports.length +
        pendingObservationReports.length +
        pendingLpaBottomReports.length;

    return (
        <div className="min-h-screen w-full bg-[#1e232a] font-sans text-gray-100 pb-16 selection:bg-cyan-500/30 selection:text-white">
            <Header />
            <ToastContainer position="top-right" autoClose={2000} theme="dark" />

            {/* Main Page Content */}
            <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8">

                {/* HOF SUPERVISION ROSTER CARD */}
                <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden text-gray-800">
                    <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700">
                                <Users className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-sm md:text-base font-black text-gray-900 uppercase tracking-wide">
                                    HOF Supervision Roster ({hofUsers.length} {hofUsers.length === 1 ? "HOF" : "HOFs"})
                                </h2>
                                <p className="text-xs text-gray-500">
                                    Click any HOF card below to filter and supervise their assigned pending approvals, or view all HOFs together.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                <AlertCircle className="w-3.5 h-3.5" />
                                Total Pending Across Shop: {totalPendingAllForms}
                            </span>
                            {selectedHofFilter !== "all" && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedHofFilter("all")}
                                    className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-600 text-white hover:bg-cyan-700 transition-colors cursor-pointer"
                                >
                                    Show All HOFs
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="p-5">
                        {isHofsLoading ? (
                            <div className="flex items-center justify-center py-6 gap-2 text-xs font-bold text-gray-500 uppercase">
                                <Loader className="w-4 h-4 animate-spin text-cyan-600" />
                                Loading HOF Roster...
                            </div>
                        ) : hofUsers.length === 0 ? (
                            <div className="text-center py-6 text-xs font-semibold text-gray-500">
                                No HOF accounts found in the system.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                {hofUsers.map((hof) => {
                                    const isSelected = selectedHofFilter.toLowerCase() === hof.username.toLowerCase();
                                    const stats = hofWorkloadMap[hof.username.toLowerCase()] || { total: 0 };

                                    return (
                                        <button
                                            key={hof.username}
                                            type="button"
                                            onClick={() =>
                                                setSelectedHofFilter(isSelected ? "all" : hof.username)
                                            }
                                            className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${isSelected
                                                    ? "bg-cyan-50 border-cyan-500 ring-2 ring-cyan-500/20 shadow-md"
                                                    : "bg-gray-50/70 border-gray-200 hover:border-cyan-400 hover:bg-white shadow-sm"
                                                }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className={`p-1.5 rounded-lg ${isSelected ? "bg-cyan-600 text-white" : "bg-slate-800 text-cyan-400"}`}>
                                                        <UserCheck className="w-4 h-4" />
                                                    </div>
                                                    <div className="truncate">
                                                        <div className="font-extrabold text-sm text-gray-900 uppercase truncate">
                                                            {hof.name || hof.username}
                                                        </div>
                                                        {hof.employeeId && (
                                                            <div className="text-[11px] font-mono text-gray-500">
                                                                ID: {hof.employeeId}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <span
                                                    className={`px-2.5 py-0.5 rounded-full text-xs font-black shrink-0 ${stats.total > 0
                                                            ? "bg-amber-100 text-amber-800 border border-amber-300"
                                                            : "bg-emerald-100 text-emerald-700 border border-emerald-300"
                                                        }`}
                                                >
                                                    {stats.total} Pending
                                                </span>
                                            </div>

                                            <div className="text-[11px] text-gray-500 font-medium flex items-center justify-between pt-1 border-t border-gray-200/70">
                                                <span>{isSelected ? "Currently Supervising" : "Click to Filter"}</span>
                                                <span className="font-mono text-cyan-700 font-bold">
                                                    @{hof.username}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Primary Verification Workspace Card */}
                <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden text-gray-800">

                    {/* Card Topbar: Header, Logged In Info, Supervisory HOF Selector */}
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
                                    <Eye className="w-3.5 h-3.5" /> Read-Only Supervisor View
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 font-medium">
                                Supervise, monitor, and inspect all HOF verification records across daily production, significant events, 8D analyses, job setups, and LPA sheets.
                            </p>
                        </div>

                        <div className="flex items-center gap-3 self-start md:self-auto flex-wrap">
                            {/* Supervisor Identity */}
                            <div className="flex items-center gap-2 bg-white border border-gray-300 px-3 py-1.5 rounded-xl shadow-sm text-xs">
                                <ShieldCheck className="w-4 h-4 text-cyan-600" />
                                <span className="font-semibold text-gray-500">Supervisor:</span>
                                <span className="font-extrabold text-gray-800 uppercase">{currentShiftManager}</span>
                            </div>

                            {/* HOF Scope Selector */}
                            <div className="flex items-center gap-1.5 bg-white border border-gray-300 px-3 py-1.5 rounded-xl shadow-sm text-xs">
                                <Users className="w-4 h-4 text-blue-600" />
                                <span className="font-semibold text-gray-500">HOF Scope:</span>
                                <select
                                    value={selectedHofFilter}
                                    onChange={(e) => setSelectedHofFilter(e.target.value)}
                                    className="bg-transparent font-bold text-gray-800 outline-none cursor-pointer uppercase text-xs"
                                >
                                    <option value="all">All HOFs ({hofUsers.length})</option>
                                    {hofUsers.map((hof) => (
                                        <option key={hof.username} value={hof.username}>
                                            {(hof.name || hof.username).toUpperCase()}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <button
                                type="button"
                                onClick={handleRefreshAll}
                                className="p-2.5 bg-white hover:bg-gray-100 text-gray-600 hover:text-cyan-600 rounded-xl border border-gray-300 shadow-sm transition-all cursor-pointer group"
                                title="Refresh All HOF Records"
                            >
                                <RefreshCw className={`w-4 h-4 transition-transform duration-500 ${isRefreshing ? "animate-spin text-cyan-600" : ""}`} />
                            </button>
                        </div>
                    </div>

                    {/* Navigation Tab Bar and Management Actions */}
                    <div className="px-6 py-4 border-b border-gray-200 bg-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">

                        {/* Segmented Form Selection Tabs */}
                        <div className="inline-flex p-1 bg-gray-100 rounded-xl gap-1 border border-gray-200 flex-wrap">
                            <button
                                onClick={() => setActiveFormType("daily-production")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${activeFormType === "daily-production"
                                    ? "bg-cyan-600 text-white shadow-md"
                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                    }`}
                            >
                                <FileSpreadsheet className="w-4 h-4" />
                                Daily Production
                                {pendingReports.length > 0 && (
                                    <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ml-1 ${activeFormType === "daily-production" ? "bg-white text-cyan-700" : "bg-gray-300 text-gray-800"
                                        }`}>
                                        {pendingReports.length}
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveFormType("significant")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${activeFormType === "significant"
                                    ? "bg-cyan-600 text-white shadow-md"
                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                    }`}
                            >
                                <FileText className="w-4 h-4" />
                                Significant Events
                                {pendingSignificantReports.length > 0 && (
                                    <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ml-1 ${activeFormType === "significant" ? "bg-white text-cyan-700" : "bg-gray-300 text-gray-800"
                                        }`}>
                                        {pendingSignificantReports.length}
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveFormType("8d-report")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${activeFormType === "8d-report"
                                    ? "bg-cyan-600 text-white shadow-md"
                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                    }`}
                            >
                                <FileSearch className="w-4 h-4" />
                                8D Problem Solving
                                {pendingEightDReports.length > 0 && (
                                    <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ml-1 ${activeFormType === "8d-report" ? "bg-white text-cyan-700" : "bg-gray-300 text-gray-800"
                                        }`}>
                                        {pendingEightDReports.length}
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveFormType("job-setup")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${activeFormType === "job-setup"
                                    ? "bg-cyan-600 text-white shadow-md"
                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                    }`}
                            >
                                <ClipboardCheck className="w-4 h-4" />
                                Job Setup
                                {pendingJobSetupReports.length > 0 && (
                                    <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ml-1 ${activeFormType === "job-setup" ? "bg-white text-cyan-700" : "bg-gray-300 text-gray-800"
                                        }`}>
                                        {pendingJobSetupReports.length}
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveFormType("operator-observation")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${activeFormType === "operator-observation"
                                    ? "bg-cyan-600 text-white shadow-md"
                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                    }`}
                            >
                                <Eye className="w-4 h-4" />
                                Operator Observations
                                {pendingObservationReports.length > 0 && (
                                    <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ml-1 ${activeFormType === "operator-observation" ? "bg-white text-cyan-700" : "bg-gray-300 text-gray-800"
                                        }`}>
                                        {pendingObservationReports.length}
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveFormType("lpa-bottom")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${activeFormType === "lpa-bottom"
                                    ? "bg-cyan-600 text-white shadow-md"
                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                    }`}
                            >
                                <ClipboardList className="w-4 h-4" />
                                LPA Bottom Level
                                {pendingLpaBottomReports.length > 0 && (
                                    <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ml-1 ${activeFormType === "lpa-bottom" ? "bg-white text-cyan-700" : "bg-gray-300 text-gray-800"
                                        }`}>
                                        {pendingLpaBottomReports.length}
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveFormType("job-setup-master")}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${activeFormType === "job-setup-master"
                                    ? "bg-cyan-600 text-white shadow-md"
                                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                    }`}
                            >
                                <Settings2 className="w-4 h-4" />
                                Job Setup Config
                            </button>
                        </div>

                        {/* Search & QF Status Actions */}
                        <div className="flex items-center gap-2.5 flex-wrap">
                            {activeFormType !== "job-setup-master" && (
                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Filter by HOF, line, part..."
                                        className="pl-8 pr-3 py-2 rounded-xl text-xs border border-gray-300 bg-gray-50 focus:bg-white focus:border-cyan-600 outline-none text-gray-800 w-52"
                                    />
                                </div>
                            )}

                            <button
                                onClick={() => {
                                    fetchQfSettings();
                                    setIsQfManagerOpen(true);
                                }}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-gray-700 bg-gray-50 border border-gray-300 hover:border-cyan-600 hover:text-cyan-700 hover:bg-cyan-50/50 shadow-sm transition-all cursor-pointer"
                            >
                                <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-600" />
                                Inspect QF Standards & History
                            </button>
                        </div>
                    </div>

                    {/* Section Body */}
                    <div className="p-6 md:p-8">

                        {/* TAB CONTENT: Daily Production */}
                        {activeFormType === "daily-production" && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center pb-2">
                                    <div>
                                        <h3 className="text-base font-extrabold text-gray-900 uppercase tracking-wide">
                                            Supervisory Overview: Daily Production Reports
                                        </h3>
                                        <p className="text-xs text-gray-500">Supervisory monitor for HOF verification and sign-off status.</p>
                                    </div>
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                        Total: {filteredDailyReports.length}
                                    </span>
                                </div>

                                {filteredDailyReports.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 px-4 bg-gray-50/70 rounded-2xl border border-dashed border-gray-300 text-center space-y-3">
                                        <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                                            <CheckCircle2 className="w-7 h-7" />
                                        </div>
                                        <h4 className="text-base font-bold text-gray-800">No Daily Production Reports Pending</h4>
                                        <p className="text-xs text-gray-500 max-w-sm">All daily production records for this shop are verified or cleared.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-gray-200 shadow-sm bg-white">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-900 text-slate-200 text-xs uppercase tracking-wider font-semibold">
                                                        <th className="py-3.5 px-4 font-bold w-16 text-center">ID</th>
                                                        <th className="py-3.5 px-4 font-bold">Date</th>
                                                        <th className="py-3.5 px-4 font-bold">Line Code</th>
                                                        <th className="py-3.5 px-4 font-bold">Shift</th>
                                                        <th className="py-3.5 px-4 font-bold">Part Details</th>
                                                        <th className="py-3.5 px-4 font-bold">Shift Incharge</th>
                                                        <th className="py-3.5 px-4 font-bold">HOF Scope / Status</th>
                                                        <th className="py-3.5 px-4 font-bold text-right pr-6">Supervise</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200 text-sm">
                                                    {filteredDailyReports.map((report) => (
                                                        <tr key={report.id} className="hover:bg-cyan-50/30 transition-colors">
                                                            <td className="py-4 px-4 text-center font-bold text-gray-400 font-mono text-xs">
                                                                #{report.id}
                                                            </td>
                                                            <td className="py-4 px-4 font-medium text-gray-800 text-xs">
                                                                {formatDate(report.reportDate)}
                                                            </td>
                                                            <td className="py-4 px-4 font-extrabold text-gray-900">
                                                                <span className="px-2.5 py-1 rounded-md bg-gray-100 border border-gray-300 font-mono text-xs">
                                                                    {report.lineCode}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 px-4 font-semibold text-gray-700 text-xs">
                                                                {report.shift || "I"}
                                                            </td>
                                                            <td className="py-4 px-4 font-semibold text-gray-800">
                                                                {report.partName || "N/A"}
                                                            </td>
                                                            <td className="py-4 px-4 text-gray-600 text-xs">
                                                                {report.shiftInchargeName || "Shift Incharge"}
                                                            </td>
                                                            <td className="py-4 px-4">
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="inline-flex items-center w-fit px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                                                        Awaiting HOF
                                                                    </span>
                                                                    <span className="text-[11px] font-semibold text-gray-500">
                                                                        {report.assignedHof}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="py-4 px-4 text-right pr-6">
                                                                <button
                                                                    onClick={() => handleOpenReviewModal(report)}
                                                                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white px-4 py-2 rounded-xl font-bold text-xs tracking-wider uppercase shadow-md transition-all cursor-pointer"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                                                                    Inspect
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB CONTENT: Significant Event Records */}
                        {activeFormType === "significant" && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center pb-2">
                                    <div>
                                        <h3 className="text-base font-extrabold text-gray-900 uppercase tracking-wide">
                                            Supervisory Overview: Significant Event Records
                                        </h3>
                                        <p className="text-xs text-gray-500">Floor incidents, breakdown records, and tooling change logs under HOF review.</p>
                                    </div>
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                        Total: {filteredSignificantReports.length}
                                    </span>
                                </div>

                                {filteredSignificantReports.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 px-4 bg-gray-50/70 rounded-2xl border border-dashed border-gray-300 text-center space-y-3">
                                        <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                                            <CheckCircle2 className="w-7 h-7" />
                                        </div>
                                        <h4 className="text-base font-bold text-gray-800">No Significant Events Pending</h4>
                                        <p className="text-xs text-gray-500 max-w-sm">No unresolved significant event records requiring HOF approval.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-gray-200 shadow-sm bg-white">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-900 text-slate-200 text-xs uppercase tracking-wider font-semibold">
                                                        <th className="py-3.5 px-4 font-bold">Date</th>
                                                        <th className="py-3.5 px-4 font-bold">Line Code</th>
                                                        <th className="py-3.5 px-4 font-bold">Part Name</th>
                                                        <th className="py-3.5 px-4 font-bold">Event Details</th>
                                                        <th className="py-3.5 px-4 font-bold">Assigned HOF</th>
                                                        <th className="py-3.5 px-4 font-bold text-right pr-6">Supervise</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200 text-sm">
                                                    {filteredSignificantReports.map((report, idx) => (
                                                        <tr key={`sig-${idx}`} className="hover:bg-cyan-50/30 transition-colors">
                                                            <td className="py-4 px-4 font-medium text-gray-800 text-xs">
                                                                {formatDate(report.recordDate)}
                                                            </td>
                                                            <td className="py-4 px-4 font-extrabold text-cyan-700">
                                                                <span className="px-2.5 py-1 rounded-md bg-cyan-50 border border-cyan-200 font-mono text-xs">
                                                                    {report.lineCode}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 px-4 font-semibold text-gray-800">
                                                                {report.partName || "N/A"}
                                                            </td>
                                                            <td className="py-4 px-4 text-gray-600 text-xs">
                                                                {report.event || "N/A"}
                                                            </td>
                                                            <td className="py-4 px-4">
                                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 uppercase">
                                                                    {report.assignedHof || "HOF"}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 px-4 text-right pr-6">
                                                                <button
                                                                    onClick={() => handleOpenReviewModal(report)}
                                                                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white px-4 py-2 rounded-xl font-bold text-xs tracking-wider uppercase shadow-md transition-all cursor-pointer"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                                                                    Inspect
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB CONTENT: 8D Problem Solving Reports */}
                        {activeFormType === "8d-report" && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center pb-2">
                                    <div>
                                        <h3 className="text-base font-extrabold text-gray-900 uppercase tracking-wide">
                                            Supervisory Overview: 8D Problem Solving Reports
                                        </h3>
                                        <p className="text-xs text-gray-500">Corrective action reports pending HOF managerial sign-off.</p>
                                    </div>
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                        Total: {filteredEightDReports.length}
                                    </span>
                                </div>

                                {filteredEightDReports.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 px-4 bg-gray-50/70 rounded-2xl border border-dashed border-gray-300 text-center space-y-3">
                                        <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                                            <CheckCircle2 className="w-7 h-7" />
                                        </div>
                                        <h4 className="text-base font-bold text-gray-800">No 8D Reports Pending</h4>
                                        <p className="text-xs text-gray-500 max-w-sm">All 8D problem solving workflows for this facility are cleared.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-gray-200 shadow-sm bg-white">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-900 text-slate-200 text-xs uppercase tracking-wider font-semibold">
                                                        <th className="py-3.5 px-4 font-bold w-16 text-center">ID</th>
                                                        <th className="py-3.5 px-4 font-bold">Date</th>
                                                        <th className="py-3.5 px-4 font-bold">Customer</th>
                                                        <th className="py-3.5 px-4 font-bold">Part No</th>
                                                        <th className="py-3.5 px-4 font-bold">Part Name</th>
                                                        <th className="py-3.5 px-4 font-bold">Shift</th>
                                                        <th className="py-3.5 px-4 font-bold">Assigned HOF / Status</th>
                                                        <th className="py-3.5 px-4 font-bold text-right pr-6">Supervise</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200 text-sm">
                                                    {filteredEightDReports.map((report) => (
                                                        <tr key={`8d-${report.id}`} className="hover:bg-cyan-50/30 transition-colors">
                                                            <td className="py-4 px-4 text-center font-bold text-gray-400 font-mono text-xs">
                                                                #{report.id}
                                                            </td>
                                                            <td className="py-4 px-4 font-medium text-gray-800 text-xs">
                                                                {formatDate(report.reportDate)}
                                                            </td>
                                                            <td className="py-4 px-4 font-bold text-gray-800">
                                                                {report.customer || "N/A"}
                                                            </td>
                                                            <td className="py-4 px-4 font-mono text-xs font-semibold text-gray-700">
                                                                {report.partNo || "N/A"}
                                                            </td>
                                                            <td className="py-4 px-4 text-gray-800 font-medium">
                                                                {report.partName || "N/A"}
                                                            </td>
                                                            <td className="py-4 px-4 font-semibold text-gray-700 text-xs">
                                                                Shift {report.shift || "1ST"}
                                                            </td>
                                                            <td className="py-4 px-4">
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="inline-flex items-center w-fit px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                                                        Pending HOF Sign
                                                                    </span>
                                                                    <span className="text-[11px] font-bold text-blue-700 uppercase">
                                                                        {report.assignedHof || "HOF"}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="py-4 px-4 text-right pr-6">
                                                                <button
                                                                    onClick={() => handleOpenReviewModal(report)}
                                                                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white px-4 py-2 rounded-xl font-bold text-xs tracking-wider uppercase shadow-md transition-all cursor-pointer"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                                                                    Inspect
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB CONTENT: Job Setup Verification */}
                        {activeFormType === "job-setup" && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center pb-2">
                                    <div>
                                        <h3 className="text-base font-extrabold text-gray-900 uppercase tracking-wide">
                                            Supervisory Overview: Job Setup Verifications
                                        </h3>
                                        <p className="text-xs text-gray-500">Machine setup, setter validations, and HOF inspections.</p>
                                    </div>
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                        Total: {filteredJobSetupReports.length}
                                    </span>
                                </div>

                                {filteredJobSetupReports.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 px-4 bg-gray-50/70 rounded-2xl border border-dashed border-gray-300 text-center space-y-3">
                                        <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                                            <CheckCircle2 className="w-7 h-7" />
                                        </div>
                                        <h4 className="text-base font-bold text-gray-800">No Job Setup Reports Pending</h4>
                                        <p className="text-xs text-gray-500 max-w-sm">All line machine tooling and setup checklists are current.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-gray-200 shadow-sm bg-white">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-900 text-slate-200 text-xs uppercase tracking-wider font-semibold">
                                                        <th className="py-3.5 px-4 font-bold w-16 text-center">ID</th>
                                                        <th className="py-3.5 px-4 font-bold">Date</th>
                                                        <th className="py-3.5 px-4 font-bold">Part Name</th>
                                                        <th className="py-3.5 px-4 font-bold">Operation No</th>
                                                        <th className="py-3.5 px-4 font-bold">Shift</th>
                                                        <th className="py-3.5 px-4 font-bold">Setter</th>
                                                        <th className="py-3.5 px-4 font-bold">Assigned HOF & Status</th>
                                                        <th className="py-3.5 px-4 font-bold text-right pr-6">Supervise</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200 text-sm">
                                                    {filteredJobSetupReports.map((report) => (
                                                        <tr key={`js-${report.id}`} className="hover:bg-cyan-50/30 transition-colors">
                                                            <td className="py-4 px-4 text-center font-bold text-gray-400 font-mono text-xs">
                                                                #{report.id}
                                                            </td>
                                                            <td className="py-4 px-4 font-medium text-gray-800 text-xs">
                                                                {formatDate(report.reportDate)}
                                                            </td>
                                                            <td className="py-4 px-4 font-bold text-gray-800">
                                                                {report.partName || "N/A"}
                                                            </td>
                                                            <td className="py-4 px-4 font-semibold text-gray-700 text-xs">
                                                                {report.operationNo || "N/A"}
                                                            </td>
                                                            <td className="py-4 px-4 font-semibold text-gray-700 text-xs">
                                                                {report.shift || "1st"}
                                                            </td>
                                                            <td className="py-4 px-4 text-gray-600 text-xs">
                                                                {report.shiftInchargeName || "Shift Incharge"}
                                                            </td>
                                                            <td className="py-4 px-4">
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="text-[11px] font-bold text-blue-700 uppercase">
                                                                        HOF: {report.assignedHof || "HOF"}
                                                                    </span>
                                                                    <div className="flex flex-wrap gap-1.5">
                                                                        {report.verifiedByQcSignature && report.verifiedByQcSignature !== "Pending" ? (
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-green-100 text-green-700 border border-green-300">
                                                                                ✓ QC
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-yellow-100 text-yellow-800 border border-yellow-300">
                                                                                Pending QC
                                                                            </span>
                                                                        )}
                                                                        {report.hofInspectionSignature && report.hofInspectionSignature !== "Pending" ? (
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-green-100 text-green-700 border border-green-300">
                                                                                ✓ HOF-INSPN
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-yellow-100 text-yellow-800 border border-yellow-300">
                                                                                Pending HOF-INSPN
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="py-4 px-4 text-right pr-6">
                                                                <button
                                                                    onClick={() => handleOpenReviewModal(report)}
                                                                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white px-4 py-2 rounded-xl font-bold text-xs tracking-wider uppercase shadow-md transition-all cursor-pointer"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                                                                    Inspect
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB CONTENT: Operator Observations */}
                        {activeFormType === "operator-observation" && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center pb-2">
                                    <div>
                                        <h3 className="text-base font-extrabold text-gray-900 uppercase tracking-wide">
                                            Supervisory Overview: Operator Observations
                                        </h3>
                                        <p className="text-xs text-gray-500">Observation adherence and skill evaluations awaiting facility sign-off.</p>
                                    </div>
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                        Total: {filteredObservationReports.length}
                                    </span>
                                </div>

                                {filteredObservationReports.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 px-4 bg-gray-50/70 rounded-2xl border border-dashed border-gray-300 text-center space-y-3">
                                        <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                                            <CheckCircle2 className="w-7 h-7" />
                                        </div>
                                        <h4 className="text-base font-bold text-gray-800">No Operator Observations Pending</h4>
                                        <p className="text-xs text-gray-500 max-w-sm">All operator observation sheets have been reviewed.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-gray-200 shadow-sm bg-white">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-900 text-slate-200 text-xs uppercase tracking-wider font-semibold">
                                                        <th className="py-3.5 px-4 font-bold">Date</th>
                                                        <th className="py-3.5 px-4 font-bold">Employee Code</th>
                                                        <th className="py-3.5 px-4 font-bold">Employee Name</th>
                                                        <th className="py-3.5 px-4 font-bold">Shop ID</th>
                                                        <th className="py-3.5 px-4 font-bold">Assigned HOF</th>
                                                        <th className="py-3.5 px-4 font-bold text-right pr-6">Supervise</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200 text-sm">
                                                    {filteredObservationReports.map((report, idx) => (
                                                        <tr key={`obs-${idx}`} className="hover:bg-cyan-50/30 transition-colors">
                                                            <td className="py-4 px-4 font-medium text-gray-800 text-xs">
                                                                {formatDate(report.reportDate)}
                                                            </td>
                                                            <td className="py-4 px-4 font-mono text-xs font-bold text-cyan-700">
                                                                {report.employeeCode}
                                                            </td>
                                                            <td className="py-4 px-4 font-bold text-gray-800">
                                                                {report.employeeName}
                                                            </td>
                                                            <td className="py-4 px-4 text-gray-600 text-xs font-semibold">
                                                                Shop {report.machineShop}
                                                            </td>
                                                            <td className="py-4 px-4">
                                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 uppercase">
                                                                    {report.assignedHof || report.approvedBy || "HOF"}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 px-4 text-right pr-6">
                                                                <button
                                                                    onClick={() => handleOpenReviewModal(report)}
                                                                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white px-4 py-2 rounded-xl font-bold text-xs tracking-wider uppercase shadow-md transition-all cursor-pointer"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                                                                    Inspect
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB CONTENT: LPA Bottom Level Reports */}
                        {activeFormType === "lpa-bottom" && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center pb-2">
                                    <div>
                                        <h3 className="text-base font-extrabold text-gray-900 uppercase tracking-wide">
                                            Supervisory Overview: LPA Bottom Level Reports
                                        </h3>
                                        <p className="text-xs text-gray-500">Floor level audit adherence and supervisor sign-offs under HOF purview.</p>
                                    </div>
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                        Total: {filteredLpaBottomReports.length}
                                    </span>
                                </div>

                                {filteredLpaBottomReports.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 px-4 bg-gray-50/70 rounded-2xl border border-dashed border-gray-300 text-center space-y-3">
                                        <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                                            <CheckCircle2 className="w-7 h-7" />
                                        </div>
                                        <h4 className="text-base font-bold text-gray-800">No LPA Bottom Level Reports Pending</h4>
                                        <p className="text-xs text-gray-500 max-w-sm">All Bottom Level LPA sheets for this shop have been verified.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-gray-200 shadow-sm bg-white">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-900 text-slate-200 text-xs uppercase tracking-wider font-semibold">
                                                        <th className="py-3.5 px-4 font-bold">Date</th>
                                                        <th className="py-3.5 px-4 font-bold">Line Code</th>
                                                        <th className="py-3.5 px-4 font-bold">Part Details</th>
                                                        <th className="py-3.5 px-4 font-bold">Supervisor Sign</th>
                                                        <th className="py-3.5 px-4 font-bold">Assigned HOF / Status</th>
                                                        <th className="py-3.5 px-4 font-bold text-right pr-6">Supervise</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200 text-sm">
                                                    {filteredLpaBottomReports.map((report, idx) => (
                                                        <tr key={`lpa-bot-${idx}`} className="hover:bg-cyan-50/30 transition-colors">
                                                            <td className="py-4 px-4 font-medium text-gray-800 text-xs">
                                                                {formatDate(report.date || report.reportDate)}
                                                            </td>
                                                            <td className="py-4 px-4 font-extrabold text-gray-900">
                                                                <span className="px-2.5 py-1 rounded-md bg-gray-100 border border-gray-300 font-mono text-xs">
                                                                    {report.lineCode}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 px-4">
                                                                <div className="flex flex-col">
                                                                    <span className="font-semibold text-gray-800 text-xs">{report.partName || "N/A"}</span>
                                                                    {report.partNo && <span className="font-mono text-[10px] text-gray-500">{report.partNo}</span>}
                                                                </div>
                                                            </td>
                                                            <td className="py-4 px-4 text-xs font-semibold text-gray-700">
                                                                {report.supervisorSignature ? (
                                                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                                                        ✓ {report.supervisorSignature}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-gray-400 italic">None</span>
                                                                )}
                                                            </td>
                                                            <td className="py-4 px-4">
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="inline-flex items-center w-fit px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                                                        Pending HOF Verification
                                                                    </span>
                                                                    <span className="text-[11px] font-bold text-blue-700 uppercase">
                                                                        {report.assignedHof || "HOF"}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="py-4 px-4 text-right pr-6">
                                                                <button
                                                                    onClick={() => handleOpenReviewModal(report)}
                                                                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white px-4 py-2 rounded-xl font-bold text-xs tracking-wider uppercase shadow-md transition-all cursor-pointer"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                                                                    Inspect
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB CONTENT: Job Setup Master Configuration (Audit / View Mode) */}
                        {activeFormType === "job-setup-master" && (
                            <div className="pt-2 pointer-events-none opacity-90 relative">
                                <div className="bg-amber-50 border border-amber-300 p-3 rounded-xl mb-4 text-amber-900 text-xs font-semibold flex items-center gap-2">
                                    <ShieldCheck className="w-4 h-4 text-amber-700" />
                                    Supervisory Mode: Shift Manager can inspect master configurations in read-only mode.
                                </div>
                                <JobSetupMasterConfigurator shopId={activeShopId} />
                            </div>
                        )}
                    </div>
                </div>

                {/* BOTTOM SECTION: Line & Part Configurations & Part Set Registration Overview */}
                <div className="space-y-6">

                    {/* Component 1: Line & Part Mappings Container (Read Only Preview) */}
                    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden text-gray-800">
                        <div className="px-6 py-5 border-b border-gray-100 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-100 text-cyan-600 shadow-sm">
                                    <Settings2 className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-extrabold text-gray-900 tracking-wide uppercase">
                                        Line & Part Mappings (Supervisory Overview)
                                    </h2>
                                    <p className="text-xs text-gray-500">
                                        Audit active tooling and part mappings configured across HOF setups for Machine Shop - {activeShopId}
                                    </p>
                                </div>
                            </div>
                            <span className="self-start sm:self-auto px-3 py-1 text-xs font-semibold rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200">
                                Supervisor Audit Mode
                            </span>
                        </div>

                        <div className="p-6 md:p-8 pointer-events-none opacity-95">
                            <EditPartMapping shopId={activeShopId} />
                        </div>
                    </div>

                    {/* Component 2: Part Set Registration Inspection Card */}
                    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden text-gray-800">
                        <div className="px-6 py-5 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 shadow-sm">
                                    <Layers className="w-5 h-5" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-base font-extrabold text-gray-900 tracking-wide uppercase">
                                            Part Set Registrations
                                        </h2>
                                        <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase rounded-full bg-cyan-100 text-cyan-800 border border-cyan-200">
                                            Shop - {activeShopId}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        Registered Part IDs and inspection setups managed by HOFs.
                                    </p>
                                </div>
                            </div>

                            <div className="text-xs text-gray-400 italic font-medium px-4 py-2 bg-gray-100 rounded-xl border border-gray-200">
                                Registration requires HOF or Admin permissions
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* QF MANAGER INSPECTION MODAL (READ-ONLY) */}
            {isQfManagerOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
                    <div className="bg-[#2a2a2a] border border-[#444] w-full max-w-4xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col max-h-[85vh]">

                        <div className="bg-gradient-to-r from-cyan-700 to-blue-700 px-6 py-4 flex items-center justify-between shrink-0 shadow-md">
                            <div className="flex items-center gap-3">
                                <div className="bg-black/25 p-2 rounded-lg shadow-inner">
                                    <SlidersHorizontal size={20} className="text-white" />
                                </div>
                                <div>
                                    <h2 className="text-base font-black text-white uppercase tracking-wider leading-tight">
                                        Supervisory Review: QF Document Standards
                                    </h2>
                                    <p className="text-[11px] text-white/80 font-medium">Read-only inspection of active revision dates and codes</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsQfManagerOpen(false)}
                                className="text-white/70 hover:text-white bg-black/20 hover:bg-black/40 p-2 rounded-xl transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto bg-[#222] flex-1">
                            {qfSettings.length === 0 ? (
                                <div className="text-center text-gray-500 py-12 font-bold uppercase tracking-wider text-sm">
                                    No QF Settings Found.
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {qfSettings.map((setting) => {
                                        const isReasonEnabled = REASON_ENABLED_FORMS.includes(setting.formName);

                                        return (
                                            <div key={setting.formName} className="bg-[#2c2c2c] p-5 rounded-2xl border border-[#404040] flex flex-col md:flex-row gap-4 items-end">
                                                <div className="flex-1 w-full">
                                                    <label className="block text-[11px] font-black uppercase tracking-wider text-cyan-400 mb-2">
                                                        {setting.formName.replace(/-/g, " ")} - QF Code
                                                    </label>
                                                    <input
                                                        type="text"
                                                        readOnly
                                                        disabled
                                                        value={setting.qfValue}
                                                        className="w-full bg-[#1b1b1b] border border-[#444] p-3 rounded-xl text-gray-300 font-mono text-sm opacity-80 cursor-not-allowed shadow-inner"
                                                    />
                                                </div>

                                                {isReasonEnabled ? (
                                                    <div className="w-full md:w-1/3">
                                                        <label className="block text-[11px] font-black uppercase tracking-wider text-cyan-400 mb-2">
                                                            Recorded Reason
                                                        </label>
                                                        <input
                                                            type="text"
                                                            readOnly
                                                            disabled
                                                            value={setting.reason || "N/A"}
                                                            className="w-full bg-[#1b1b1b] border border-[#444] p-3 rounded-xl text-gray-300 text-sm opacity-80 cursor-not-allowed shadow-inner"
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="w-full md:w-1/4">
                                                        <label className="block text-[11px] font-black uppercase tracking-wider text-cyan-400 mb-2">
                                                            Effective Date
                                                        </label>
                                                        <input
                                                            type="text"
                                                            readOnly
                                                            disabled
                                                            value={setting.date ? setting.date.split("T")[0] : "N/A"}
                                                            className="w-full bg-[#1b1b1b] border border-[#444] p-3 rounded-xl text-gray-300 font-mono text-sm opacity-80 cursor-not-allowed shadow-inner"
                                                        />
                                                    </div>
                                                )}

                                                <div className="flex items-center gap-2 shrink-0">
                                                    {isReasonEnabled && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenQfHistory(setting.formName)}
                                                            className="bg-[#3a3a3a] hover:bg-[#4a4a4a] active:scale-95 text-gray-200 border border-[#555] font-black text-xs uppercase tracking-wider px-4 py-3 rounded-xl transition-all shadow-md flex justify-center items-center gap-1.5 cursor-pointer shrink-0"
                                                        >
                                                            <History className="w-4 h-4 text-cyan-400" />
                                                            View History
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* QF HISTORY MODAL */}
            {isQfHistoryOpen && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
                    <div className="bg-[#2a2a2a] border border-[#444] w-full max-w-2xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col max-h-[80vh]">
                        <div className="bg-gradient-to-r from-cyan-700 to-blue-700 px-6 py-4 flex items-center justify-between shrink-0 shadow-md">
                            <div className="flex items-center gap-3">
                                <div className="bg-black/25 p-2 rounded-lg shadow-inner">
                                    <History size={20} className="text-white" />
                                </div>
                                <div>
                                    <h2 className="text-base font-black text-white uppercase tracking-wider leading-tight">
                                        QF Revision History (Audit)
                                    </h2>
                                    <p className="text-[11px] text-white/80 font-medium uppercase">
                                        {qfHistoryFormName.replace(/-/g, " ")}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsQfHistoryOpen(false)}
                                className="text-white/70 hover:text-white bg-black/20 hover:bg-black/40 p-2 rounded-xl transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto bg-[#222] flex-1">
                            {isQfHistoryLoading ? (
                                <div className="flex justify-center items-center py-12">
                                    <Loader className="w-8 h-8 animate-spin text-cyan-400" />
                                </div>
                            ) : qfHistoryList.length === 0 ? (
                                <div className="text-center text-gray-500 py-12 font-bold uppercase tracking-wider text-sm">
                                    No QF History Found.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {qfHistoryList.map((item, index) => (
                                        <div
                                            key={item.id || index}
                                            className="bg-[#2c2c2c] p-4 rounded-xl border border-[#404040] flex flex-col gap-2"
                                        >
                                            <div className="flex items-center justify-between border-b border-[#3a3a3a] pb-2">
                                                <span className="font-mono text-sm font-bold text-white">
                                                    {item.qfValue}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    {index === 0 && (
                                                        <span className="px-2 py-0.5 text-[10px] font-black uppercase rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                                                            Current
                                                        </span>
                                                    )}
                                                    {item.date && (
                                                        <span className="text-xs font-mono text-gray-400">
                                                            {String(item.date).split("T")[0]}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="text-xs text-gray-300">
                                                <span className="font-bold text-cyan-400 uppercase mr-2">Reason:</span>
                                                {item.reason ? item.reason : <span className="italic text-gray-500">Initial / No reason recorded</span>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* FULL-SCREEN SPLIT INSPECTION MODAL (READ-ONLY) */}
            {selectedReport && (
                <div className="fixed inset-0 z-[8000] bg-slate-950/90 backdrop-blur-md flex flex-col overflow-hidden animate-fade-in">
                    <div className="bg-slate-900 text-white px-8 py-4 flex justify-between items-center shrink-0 border-b border-slate-800 shadow-xl z-10">
                        <div className="flex items-center gap-3">
                            <span className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400">
                                <Eye className="w-5 h-5" />
                            </span>
                            <div>
                                <h3 className="font-extrabold text-lg tracking-wide uppercase text-cyan-400 leading-tight">
                                    Supervisory Inspection: {
                                        activeFormType === "significant"
                                            ? "Significant Event Record"
                                            : activeFormType === "8d-report"
                                                ? "8D Problem Solving Report"
                                                : activeFormType === "job-setup"
                                                    ? "Job Setup Verification"
                                                    : activeFormType === "operator-observation"
                                                        ? "Operator Observation Sheet"
                                                        : activeFormType === "lpa-bottom"
                                                            ? "Layered Process Audit - Bottom Level"
                                                            : "Daily Production Report"
                                    }
                                </h3>
                                <p className="text-xs text-gray-400">Review document details and verification status (Supervisor mode: Read-Only)</p>
                            </div>
                        </div>
                        <button
                            onClick={() => {
                                if (pdfUrl) URL.revokeObjectURL(pdfUrl);
                                setSelectedReport(null);
                                setPdfUrl(null);
                            }}
                            className="text-gray-400 hover:text-white bg-slate-800 hover:bg-slate-700 p-2 rounded-xl transition-colors cursor-pointer"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
                        <div className="flex-1 h-full bg-[#3d4144] relative flex items-center justify-center">
                            {isPdfLoading && (
                                <Loader className="animate-spin text-white w-10 h-10 absolute" />
                            )}
                            {pdfUrl && (
                                <iframe
                                    src={`${pdfUrl}#toolbar=0&view=FitH`}
                                    className="w-full h-full border-none relative z-10"
                                    title="PDF Preview"
                                />
                            )}
                        </div>

                        <div className="w-full lg:w-[420px] bg-slate-900 text-gray-100 border-l border-slate-800 flex flex-col shrink-0 shadow-2xl z-10 overflow-y-auto">
                            <div className="p-7 flex-1 flex flex-col justify-between">
                                <div className="space-y-5">
                                    <h4 className="text-xs font-black text-cyan-400 tracking-widest uppercase">Report Metadata</h4>

                                    <div className="bg-slate-800/80 p-5 rounded-2xl border border-slate-700/80 shadow-inner flex flex-col gap-3 text-sm">
                                        {selectedReport.assignedHof && (
                                            <div className="flex justify-between items-center border-b border-slate-700/60 pb-2">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Assigned HOF</span>
                                                <span className="font-bold text-cyan-400 uppercase text-xs">{selectedReport.assignedHof}</span>
                                            </div>
                                        )}
                                        {selectedReport.lineCode && (
                                            <div className="flex justify-between items-center border-b border-slate-700/60 pb-2">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Line Code</span>
                                                <span className="font-mono font-bold text-white bg-slate-700/50 px-2 py-0.5 rounded text-xs">{selectedReport.lineCode}</span>
                                            </div>
                                        )}
                                        {selectedReport.customer && (
                                            <div className="flex justify-between items-center border-b border-slate-700/60 pb-2">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Customer</span>
                                                <span className="font-bold text-white">{selectedReport.customer}</span>
                                            </div>
                                        )}
                                        {selectedReport.partNo && (
                                            <div className="flex justify-between items-center border-b border-slate-700/60 pb-2">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Part No</span>
                                                <span className="font-mono text-xs font-bold text-gray-200">{selectedReport.partNo}</span>
                                            </div>
                                        )}
                                        <div className="flex flex-col gap-1 border-b border-slate-700/60 pb-2">
                                            <span className="text-xs font-bold text-gray-400 uppercase">Part Details</span>
                                            <span className="font-bold text-gray-100 text-xs leading-relaxed">{selectedReport.partName || "N/A"}</span>
                                        </div>
                                        {activeFormType === "job-setup" && selectedReport.operationNo && (
                                            <div className="flex justify-between items-center border-b border-slate-700/60 pb-2">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Operation No</span>
                                                <span className="font-bold text-white">{selectedReport.operationNo}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between items-center border-b border-slate-700/60 pb-2">
                                            <span className="text-xs font-bold text-gray-400 uppercase">Date</span>
                                            <span className="text-gray-300 font-medium">
                                                {formatDate(selectedReport.reportDate || selectedReport.recordDate || selectedReport.date)}
                                            </span>
                                        </div>
                                        {selectedReport.shift && (
                                            <div className="flex justify-between items-center border-b border-slate-700/60 pb-2">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Shift</span>
                                                <span className="text-white font-bold">{selectedReport.shift}</span>
                                            </div>
                                        )}
                                        {activeFormType === "significant" && selectedReport.event && (
                                            <div className="flex flex-col gap-1 border-b border-slate-700/60 pb-2">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Event</span>
                                                <span className="text-gray-200 text-xs leading-relaxed">{selectedReport.event}</span>
                                            </div>
                                        )}
                                        {activeFormType === "lpa-bottom" && (
                                            <div className="flex justify-between items-center border-b border-slate-700/60 pb-2">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Supervisor Sign</span>
                                                <span className="font-bold text-emerald-400 text-xs">{selectedReport.supervisorSignature || "Signed"}</span>
                                            </div>
                                        )}
                                        {activeFormType !== "significant" && activeFormType !== "lpa-bottom" && (
                                            <div className="flex justify-between items-center pt-1">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Shift Incharge</span>
                                                <span className="text-gray-300 font-medium">{selectedReport.shiftInchargeName || "Shift Incharge"}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Supervisor Read-Only Advisory Footer */}
                                <div className="pt-6">
                                    <div className="w-full bg-slate-800 border border-slate-700 text-slate-300 py-3.5 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2">
                                        <ShieldCheck className="w-4 h-4 text-cyan-400" />
                                        Read-Only Supervisory View
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ShiftManager;
