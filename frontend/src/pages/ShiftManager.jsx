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
    FileText,
    ClipboardList,
    FileSearch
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

// ============================================================
// Helpers
// ============================================================

// Read the first non-empty value from a row, trying several possible column names
const pick = (row, candidates) => {
    if (!row) return "";
    const keys = Object.keys(row);
    for (const cand of candidates) {
        const k = keys.find((x) => x.toLowerCase() === cand.toLowerCase());
        if (k && row[k] !== null && row[k] !== undefined && String(row[k]).trim() !== "") {
            return row[k];
        }
    }
    return "";
};

// Normalise one database row into the fields the cards need
const normalise = (row) => ({
    id: pick(row, ["id"]),
    lineCode: pick(row, ["lineCode", "lineNo", "lineName", "line", "line_code"]),
    shift: pick(row, ["shift", "shiftName", "shiftNo"]),
    partName: pick(row, ["partName", "part_name", "partDescription", "part"]),
    partNo: pick(row, ["partNo", "partNumber", "part_no"]),
    produced: pick(row, ["totalProduced", "producedQty", "quantityProduced", "produced", "productionQty"]),
    rejected: pick(row, ["totalRejected", "rejectedQty", "quantityRejected", "rejected", "rejectionQty"]),
    machineShop: pick(row, ["machineShop", "shopId", "machine_shop"]),
    machineNo: pick(row, ["machineNo", "mcNo"]),
    event: pick(row, ["event", "eventName", "eventDescription"]),
    customer: pick(row, ["customer", "customerName"]),
    operationNo: pick(row, ["operationNo", "operation", "opNo"]),
    employeeCode: pick(row, ["employeeCode", "empCode", "empNo", "employeeNo"]),
    employeeName: pick(row, ["employeeName", "empName", "operatorName", "name"])
});

const q = (v) => encodeURIComponent(v === undefined || v === null ? "" : String(v));

// ============================================================
// PdfFrame: loads a protected PDF WITH the login token
// (an <iframe src> cannot send an Authorization header, so we
//  fetch it ourselves and show it from a blob URL)
// ============================================================
const PdfFrame = ({ url, title }) => {
    const [src, setSrc] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let objectUrl = null;
        let cancelled = false;
        const controller = new AbortController();

        const load = async () => {
            setLoading(true);
            setError("");
            setSrc(null);
            try {
                const token = localStorage.getItem("token");
                const res = await fetch(url, {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: controller.signal
                });

                if (!res.ok) {
                    let msg = `Server returned ${res.status}`;
                    try {
                        const text = await res.text();
                        try {
                            const j = JSON.parse(text);
                            msg = j.error || j.message || msg;
                        } catch (_) {
                            if (text) msg = text.slice(0, 200);
                        }
                    } catch (_) {}
                    throw new Error(msg);
                }

                const blob = await res.blob();
                const type = blob.type || "";

                // A 200 response that is really a JSON error message
                if (type.includes("json")) {
                    const text = await blob.text();
                    let msg = "Report could not be generated";
                    try {
                        const j = JSON.parse(text);
                        msg = j.error || j.message || msg;
                    } catch (_) {}
                    throw new Error(msg);
                }

                const finalBlob = type ? blob : new Blob([blob], { type: "application/pdf" });
                objectUrl = URL.createObjectURL(finalBlob);
                if (!cancelled) setSrc(objectUrl);
            } catch (err) {
                if (err.name !== "AbortError" && !cancelled) {
                    setError(err.message || "Failed to load report");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();

        return () => {
            cancelled = true;
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [url]);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-[200px] gap-2 text-sm font-semibold text-gray-500">
                <Loader className="w-4 h-4 animate-spin text-cyan-600" />
                Loading report...
            </div>
        );
    }

    if (error) {
        return (
            <div className="m-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
                <div className="font-black uppercase mb-1">Could not load this report</div>
                <div>{error}</div>
            </div>
        );
    }

    return <iframe title={title} src={src} className="w-full h-[650px] border-0" />;
};

// ============================================================
// FormCard: dark header + protected PDF viewer
// ============================================================
const FormCard = ({ title, subtitle, pdfUrl, frameTitle }) => (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-md overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-cyan-400" />
                <div>
                    <h3 className="text-sm font-bold">{title}</h3>
                    {subtitle && <p className="text-xs text-gray-300">{subtitle}</p>}
                </div>
            </div>
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 font-bold uppercase">
                Read-Only
            </span>
        </div>
        <PdfFrame url={pdfUrl} title={frameTitle} />
    </div>
);

// ============================================================
// One entry per form type. Add / change report URLs here only.
// ============================================================
const FORM_SECTIONS = [
    {
        key: "dailyProduction",
        prefix: "dpr",
        title: (f) => `Daily Production Report — Line ${f.lineCode || "-"} | Shift ${f.shift || "-"}`,
        subtitle: (f) =>
            `Part: ${f.partName || "-"} (${f.partNo || "-"}) | Produced: ${f.produced !== "" ? f.produced : "-"} | Rejected: ${f.rejected !== "" ? f.rejected : "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/daily-production-report/report?lineCode=${q(f.lineCode)}&date=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}&shift=${q(f.shift)}`
    },
    {
        key: "significantEvents",
        prefix: "sig",
        title: (f) => `Significant Event Record — Line ${f.lineCode || "-"} | Shift ${f.shift || "-"}`,
        subtitle: (f) => `Part: ${f.partName || "-"} | Event: ${f.event || "-"}`,
        url: (f, ctx) =>
            `${SIG_API_URL}/api/significant-event-report?lineCode=${q(f.lineCode)}&mcNo=${q(f.machineNo)}&date=${q(ctx.date)}&shift=${q(f.shift)}`
    },
    {
        key: "eightDReports",
        prefix: "8d",
        title: (f) => `8D Problem Solving Report — ${f.partNo || "-"} | ${f.customer || "-"}`,
        subtitle: (f) => `Shift: ${f.shift || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/8d-report/pdf?shopId=${q(f.machineShop || ctx.shopId)}&date=${q(ctx.date)}&shift=${q(f.shift)}&partNo=${q(f.partNo)}&customer=${q(f.customer)}`
    },
    {
        key: "jobSetupVerifications",
        prefix: "job",
        title: (f) => `Job Setup Verification — ${f.partName || "-"} (Op ${f.operationNo || "-"})`,
        subtitle: (f) => `Shift: ${f.shift || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/job-setup-verification/report?partName=${q(f.partName)}&date=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}&shift=${q(f.shift)}&operationNo=${q(f.operationNo)}`
    },
    {
        key: "operatorObservations",
        prefix: "obs",
        title: (f) => `Operator Observation Sheet — ${f.employeeName || "-"} (${f.employeeCode || "-"})`,
        subtitle: () => "",
        url: (f, ctx) =>
            `${API_URL}/api/operator-observation-sheet/report?machineShop=${q(f.machineShop || ctx.shopId)}&employeeCode=${q(f.employeeCode)}&testDate=${q(ctx.date)}`
    },
    {
        key: "lpaBottomLevel",
        prefix: "lpa",
        title: (f) => `LPA Bottom Level — Line ${f.lineCode || "-"}`,
        subtitle: () => "",
        url: (f, ctx) =>
            `${API_URL}/api/lpa-bottom/report?lineCode=${q(f.lineCode)}&date=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "airGapSensor",
        prefix: "air",
        title: (f) => `Air Gap Sensor Check Sheet — Line ${f.lineCode || "-"}`,
        subtitle: (f) => `Part: ${f.partName || "-"} (${f.partNo || "-"})`,
        url: (f, ctx) =>
            `${API_URL}/api/air-gap-sensor/report?lineCode=${q(f.lineCode)}&date=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "toolChange",
        prefix: "tcr",
        title: (f) => `Tool Change Record — Line ${f.lineCode || "-"}`,
        subtitle: (f) => `Part: ${f.partName || "-"} | M/C: ${f.machineNo || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/tool-change-record/report?lineCode=${q(f.lineCode)}&date=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "breakdownIntimation",
        prefix: "bdr",
        title: (f) => `Breakdown Intimation Report — Line ${f.lineCode || "-"}`,
        subtitle: (f) => `M/C: ${f.machineNo || "-"} | Shift: ${f.shift || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/breakdown-intimation-report/report?date=${q(ctx.date)}&lineCode=${q(f.lineCode)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "competencyEvaluation",
        prefix: "cef",
        title: (f) => `Competency Evaluation Form — ${f.employeeName || "-"} (${f.employeeCode || "-"})`,
        subtitle: (f) => `Line: ${f.lineCode || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/competency-evaluation-form/report?date=${q(ctx.date)}&employeeNo=${q(f.employeeCode)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "competencyExam",
        prefix: "cex",
        title: (f) => `Competency Qualification Exam — ${f.employeeName || "-"} (${f.employeeCode || "-"})`,
        subtitle: (f) => `Line: ${f.lineCode || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/competency-exam/report?employeeNo=${q(f.employeeCode)}&examDate=${q(ctx.date)}&line=${q(f.lineCode)}`
    },
    {
        key: "correctiveAction",
        prefix: "car",
        title: (f, ctx) => `Corrective Action Register — Machine Shop ${f.machineShop || ctx.shopId}`,
        subtitle: (f, ctx) => `All entries for ${ctx.date}`,
        url: (f, ctx) =>
            `${API_URL}/api/corrective-action-register/report?shopId=${q(f.machineShop || ctx.shopId)}&date=${q(ctx.date)}`
    },
    {
        key: "idleTime",
        prefix: "idle",
        title: (f) => `Daily Production & Idle Time — Line ${f.lineCode || "-"}`,
        subtitle: (f) => `Part: ${f.partName || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/daily-production-idle-time/report?date=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}&lineCode=${q(f.lineCode)}`
    },
    {
        key: "errorProofing",
        prefix: "epc",
        title: (f, ctx) => `Error Proofing Check Sheet — ${ctx.date}`,
        subtitle: () => "All lines for this date",
        url: (f, ctx) =>
            `${API_URL}/api/error-proofing-checksheet/report?fromDate=${q(ctx.date)}&toDate=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "fourMChange",
        prefix: "fourm",
        title: (f, ctx) => `4M Change Monitoring Check Sheet — ${ctx.date}`,
        subtitle: () => "All entries for this date",
        url: (f, ctx) =>
            `${API_URL}/api/four-m-change-monitoring/report?fromDate=${q(ctx.date)}&toDate=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "preOperation",
        prefix: "preop",
        title: (f, ctx) => `Pre-Operation Checklist — ${ctx.date}`,
        subtitle: () => "All entries for this date",
        url: (f, ctx) =>
            `${API_URL}/api/pre-operation-checklist/report?fromDate=${q(ctx.date)}&toDate=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "operatorObservationPlan",
        prefix: "oop",
        title: (f) => `Operator Observation Plan — ${f.employeeName || "-"} (${f.employeeCode || "-"})`,
        subtitle: () => "",
        url: (f, ctx) =>
            `${API_URL}/api/operator-observation-plan/report?empNo=${q(f.employeeCode)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "operatorAllotment",
        prefix: "oal",
        title: (f) => `Operator Allotment Sheet — Line ${f.lineCode || "-"}`,
        subtitle: (f) => `Shift: ${f.shift || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/operator-allotment/report?date=${q(ctx.date)}&lineCode=${q(f.lineCode)}`
    },
    {
        key: "robotControls",
        prefix: "rbc",
        title: (f) => `Robot Controls Verification — Line ${f.lineCode || "-"}`,
        subtitle: (f) => `M/C: ${f.machineNo || "-"} | Part: ${f.partName || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/robot-controls/report?lineCode=${q(f.lineCode)}&machineNo=${q(f.machineNo)}&date=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "robotManual",
        prefix: "rbm",
        title: (f) => `Robot Manual Transition — Line ${f.lineCode || "-"} | Shift ${f.shift || "-"}`,
        subtitle: (f) => `Part: ${f.partName || "-"}`,
        url: (f, ctx) =>
            `${API_URL}/api/robot-manual/report?lineCode=${q(f.lineCode)}&date=${q(ctx.date)}&shift=${q(f.shift)}&shopId=${q(f.machineShop || ctx.shopId)}`
    },
    {
        key: "jigFixtureIssue",
        prefix: "jfi",
        title: (f, ctx) => `Jig & Fixture Issue Intimation — ${ctx.date}`,
        subtitle: () => "All entries for this date",
        url: (f, ctx) =>
            `${API_URL}/api/jig-fixture-issue/report?fromDate=${q(ctx.date)}&toDate=${q(ctx.date)}&shopId=${q(f.machineShop || ctx.shopId)}`
    }
];

// ============================================================
// Main page
// ============================================================
const ShiftManager = () => {
    const { shopId } = useParams();
    const activeShopId = shopId || 3;

    // Segmented Section Tab: "forms" | "job-setup-master" | "part-mappings"
    const [activeTab, setActiveTab] = useState("forms");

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

    const fetchUserDailyForms = useCallback(async () => {
        if (!selectedUser || !selectedDate) return;
        setIsFormsLoading(true);
        try {
            const token = localStorage.getItem("token");
            const userObj = supervisedUsers.find((u) => u.username === selectedUser);

            const query = [
                `username=${encodeURIComponent(selectedUser)}`,
                `role=${encodeURIComponent(userObj?.role || "")}`,
                `date=${encodeURIComponent(selectedDate)}`,
                `shopId=${encodeURIComponent(String(activeShopId))}`,
                `scope=${showAll ? "all" : "user"}`
            ].join("&");

            const url = `${API_URL}/api/shift-manager/user-daily-forms?${query}`;
            console.log("[ShiftManager] requesting:", url);

            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${token}` }
            });

            if (!res.ok) {
                let msg = "Failed to load forms";
                try {
                    const body = await res.json();
                    msg = body.error || body.detail || body.message || msg;
                } catch (_) {}
                throw new Error(msg);
            }

            const data = await res.json();
            console.log("[ShiftManager] response:", data);
            setDailyFormsData(data);
            if (data.errors && Object.keys(data.errors).length > 0) {
                console.warn("Some forms failed:", data.errors);
            }
        } catch (err) {
            toast.error(err.message || "Failed to load forms for selected user and date.");
            setDailyFormsData(null);
        } finally {
            setIsFormsLoading(false);
        }
    }, [selectedUser, selectedDate, activeShopId, supervisedUsers, showAll]);

    useEffect(() => {
        if (!isUsersLoading && selectedUser && selectedDate) {
            fetchUserDailyForms();
        } else if (!selectedUser) {
            setDailyFormsData(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isUsersLoading, selectedUser, selectedDate, showAll]);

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

    const ctx = { date: selectedDate, shopId: activeShopId };

    return (
        <div className="min-h-screen w-full bg-[#1e232a] font-sans text-gray-100 pb-16 selection:bg-cyan-500/30 selection:text-white">
            <Header />
            <ToastContainer position="top-right" autoClose={2000} theme="dark" />

            <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8">
                {/* Primary Workspace Card */}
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
                                Select a section below to inspect daily forms, job setup configurations, or line and part mappings.
                            </p>
                        </div>

                        <div className="flex items-center gap-3 flex-wrap self-start md:self-auto">
                            <div className="flex items-center gap-2 bg-white border border-gray-300 px-3 py-1.5 rounded-xl shadow-sm text-xs">
                                <ShieldCheck className="w-4 h-4 text-cyan-600" />
                                <span className="font-semibold text-gray-500">Supervisor:</span>
                                <span className="font-extrabold text-gray-800 uppercase">{currentShiftManager}</span>
                            </div>

                            <button
                                type="button"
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

                    {/* Segmented Navigation Tab Bar */}
                    <div className="px-6 py-4 border-b border-gray-200 bg-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                        <div className="inline-flex p-1 bg-gray-100 rounded-xl gap-1 border border-gray-200 flex-wrap">
                            <button
                                type="button"
                                onClick={() => setActiveTab("forms")}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${
                                    activeTab === "forms"
                                        ? "bg-cyan-600 text-white shadow-md"
                                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                }`}
                            >
                                <ClipboardList className="w-4 h-4" />
                                Daily Forms &amp; Reports
                                {dailyFormsData?.totalForms > 0 && (
                                    <span
                                        className={`text-[11px] font-black px-2 py-0.5 rounded-full ml-1 ${
                                            activeTab === "forms"
                                                ? "bg-white text-cyan-700"
                                                : "bg-gray-300 text-gray-800"
                                        }`}
                                    >
                                        {dailyFormsData.totalForms}
                                    </span>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab("job-setup-master")}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${
                                    activeTab === "job-setup-master"
                                        ? "bg-cyan-600 text-white shadow-md"
                                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                }`}
                            >
                                <Settings2 className="w-4 h-4" />
                                Job Setup Config
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab("part-mappings")}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs md:text-sm transition-all cursor-pointer ${
                                    activeTab === "part-mappings"
                                        ? "bg-cyan-600 text-white shadow-md"
                                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/60"
                                }`}
                            >
                                <Layers className="w-4 h-4" />
                                Line &amp; Part Mappings
                            </button>
                        </div>
                    </div>

                    {/* TAB 1: User & Date Daily Forms */}
                    {activeTab === "forms" && (
                        <>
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
                                        className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm font-semibold bg-gray-50 focus:bg-white focus:border-cyan-600 outline-none disabled:opacity-60"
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
                                {!selectedUser ? (
                                    <div className="flex flex-col items-center justify-center py-16 px-4 bg-white rounded-2xl border border-dashed border-gray-300 text-center space-y-3">
                                        <div className="w-12 h-12 rounded-full bg-cyan-50 border border-cyan-100 flex items-center justify-center text-cyan-600">
                                            <Users className="w-6 h-6" />
                                        </div>
                                        <h4 className="text-base font-bold text-gray-800">
                                            Select a User to Inspect Forms
                                        </h4>
                                        <p className="text-xs text-gray-500 max-w-md">
                                            Choose a Shift Incharge, Product Engineer, or HOF from the dropdown above to view all forms they filled or approved on{" "}
                                            <span className="font-semibold text-gray-700">{selectedDate}</span>.
                                        </p>
                                    </div>
                                ) : isFormsLoading ? (
                                    <div className="flex items-center justify-center py-16 gap-3 text-sm font-bold text-gray-500">
                                        <Loader className="w-5 h-5 animate-spin text-cyan-600" />
                                        Loading forms for {selectedUser} on {selectedDate}...
                                    </div>
                                ) : dailyFormsData ? (
                                    <>
                                        {FORM_SECTIONS.map((section) =>
                                            (dailyFormsData.forms?.[section.key] || []).map((row, idx) => {
                                                const f = normalise(row);
                                                const id = f.id !== "" ? f.id : idx;
                                                return (
                                                    <FormCard
                                                        key={`${section.prefix}-${id}`}
                                                        title={section.title(f, ctx)}
                                                        subtitle={section.subtitle(f, ctx)}
                                                        pdfUrl={section.url(f, ctx)}
                                                        frameTitle={`${section.prefix}-${id}`}
                                                    />
                                                );
                                            })
                                        )}

                                        {!hasAnyForms && (
                                            <div className="flex flex-col items-center justify-center py-16 px-6 bg-white rounded-2xl border border-dashed border-gray-300 text-center space-y-3">
                                                <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shadow-sm">
                                                    <FileSearch className="w-7 h-7 text-cyan-600" />
                                                </div>
                                                <h4 className="text-base font-bold text-gray-900">
                                                    No Forms Recorded
                                                </h4>
                                                <p className="text-xs text-gray-500 max-w-md leading-relaxed">
                                                    {showAll ? (
                                                        <>
                                                            No forms were submitted in{" "}
                                                            <span className="font-bold text-gray-700">Machine Shop {activeShopId}</span> on{" "}
                                                            <span className="font-bold text-gray-700">{selectedDate}</span>.
                                                        </>
                                                    ) : (
                                                        <>
                                                            No forms found for{" "}
                                                            <span className="font-bold text-gray-800">{selectedUser}</span> in{" "}
                                                            <span className="font-bold text-gray-700">Machine Shop {activeShopId}</span> on{" "}
                                                            <span className="font-bold text-gray-700">{selectedDate}</span>.
                                                        </>
                                                    )}
                                                </p>

                                                {!showAll && (
                                                    <div className="pt-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowAll(true)}
                                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-700 border border-cyan-200 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" />
                                                            Show all forms on this date
                                                        </button>
                                                    </div>
                                                )}

                                                {dailyFormsData?.errors && Object.keys(dailyFormsData.errors).length > 0 && (
                                                    <div className="w-full max-w-2xl mt-4 bg-red-50 border border-red-200 rounded-xl p-4 text-left text-red-800 text-xs space-y-1">
                                                        <div className="font-black uppercase mb-1">Database errors (fix these first)</div>
                                                        {Object.entries(dailyFormsData.errors).map(([form, msg]) => (
                                                            <div key={form}>
                                                                <b>{form}:</b> {msg}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                {dailyFormsData?.diagnostics && Object.keys(dailyFormsData.diagnostics).length > 0 && (
                                                    <div className="w-full max-w-2xl mt-4 bg-amber-50 border border-amber-200 rounded-xl p-4 text-left text-amber-900 text-xs space-y-2">
                                                        <div className="font-black uppercase">Why nothing matched</div>
                                                        {Object.entries(dailyFormsData.diagnostics).map(([form, d]) => (
                                                            <div key={form}>
                                                                <b>{form}:</b>{" "}
                                                                {d.error
                                                                    ? d.error
                                                                    : d.totalOnDate > 0
                                                                        ? `${d.totalOnDate} form(s) exist on this date, but none match "${selectedUser}". Saved values: ${JSON.stringify(d.sampleTextValues || d.namesOnDate || [])}`
                                                                        : `No rows found on ${selectedDate}.`}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </>
                                ) : null}
                            </div>
                        </>
                    )}

                    {/* TAB 2: Job Setup Master Configuration (Read-Only) */}
                    {activeTab === "job-setup-master" && (
                        <div className="p-6 md:p-8 space-y-4">
                            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                                <div>
                                    <h3 className="text-base font-extrabold text-gray-900 uppercase tracking-wide flex items-center gap-2">
                                        <Settings2 className="w-5 h-5 text-cyan-600" />
                                        Job Setup Master Configuration (Read-Only)
                                    </h3>
                                    <p className="text-xs text-gray-500">
                                        View part operation setups and master parameters configured for Machine Shop - {activeShopId}.
                                    </p>
                                </div>
                                <span className="px-3 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                    View Only
                                </span>
                            </div>

                            <div className="pointer-events-none opacity-90">
                                <JobSetupMasterConfigurator shopId={activeShopId} />
                            </div>
                        </div>
                    )}

                    {/* TAB 3: Line & Part Mappings (Read-Only) */}
                    {activeTab === "part-mappings" && (
                        <div className="p-6 md:p-8 space-y-4">
                            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                                <div>
                                    <h3 className="text-base font-extrabold text-gray-900 uppercase tracking-wide flex items-center gap-2">
                                        <Layers className="w-5 h-5 text-cyan-600" />
                                        Line &amp; Part Mappings (Read-Only)
                                    </h3>
                                    <p className="text-xs text-gray-500">
                                        View active line-to-part assignments for Machine Shop - {activeShopId}.
                                    </p>
                                </div>
                                <span className="px-3 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                    View Only
                                </span>
                            </div>

                            <div className="pointer-events-none opacity-90">
                                <EditPartMapping shopId={activeShopId} />
                            </div>
                        </div>
                    )}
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