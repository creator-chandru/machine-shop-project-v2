import React, { useState } from "react";
import {
  ClipboardCheck,
  Wrench,
  ShieldAlert,
  Gauge,
  RefreshCw,
  AlertTriangle,
  Hammer,
  FileSpreadsheet,
  Clock,
  Activity,
  UserCheck,
  Award,
  CheckSquare,
  Layers,
  GitBranch,
  Users,
  Settings,
  ListChecks,
  Bot,
  ArrowLeftRight,
  CalendarCheck,
  FileDown,
  Edit3,
  Calendar,
  X,
  Search,
  ArrowLeft,
  Save,
} from "lucide-react";
import { EightDEditForm, JobSetupEditForm, JigFixtureEditForm } from "./AdminFormEditors";
const PRE_OP_PARAM_META = {
  1: { label: "System pressure", specEditable: true },
  2: { label: "Clamping pressure", specEditable: true },
  3: { label: "Orientation pressure", specEditable: true },
  4: { label: "PROGRAM NO", specEditable: true },
  5: { label: "Hydraulic oil level", specEditable: false },
  6: { label: "Coolant oil level", specEditable: false },
  7: { label: "Lub oil Level", specEditable: false },
  8: { label: "Coolant oil ratio", specEditable: false },
  9: { label: "Air pressure Level", specEditable: false },
  10: { label: "Fixture Condition", specEditable: false },
  11: { label: "Andon Tower Lamp Condition", specEditable: false },
  12: { label: "Double Hand switches, Limit switches, Safety sensors", specEditable: false },
};

const FORMS = [
  {
    id: "pre-operation",
    title: "Pre-Operation Checklist",
    code: "QF/07/MPD-13",
    description:
      "Download date-range PDF reports or edit submitted checklist entries by date and line code.",
    icon: ClipboardCheck,
    reportEndpoint: "/api/pre-operation-checklist/report",
    recordsEndpoint: "/api/pre-operation-checklist/admin/records",
    updateEndpoint: "/api/pre-operation-checklist/admin/update",
    pdfPrefix: "PreOperation",
  },
  {
    id: "level1-maintenance",
    title: "Level 1 Maintenance",
    code: "QF/07/MPD-47",
    description:
      "Download date-range PDF reports or edit submitted Level 1 maintenance checksheets by date and line code.",
    icon: Wrench,
    reportEndpoint: "/api/level1-maintenance-checklist/report",
    recordsEndpoint: "/api/level1-maintenance-checklist/admin/records",
    updateEndpoint: "/api/level1-maintenance-checklist/admin/update",
    pdfPrefix: "Level1_Maintenance",
  },
  {
    id: "error-proofing",
    title: "Error Proofing Check Sheet",
    code: "QF/07/MPD-09",
    description:
      "Download date-range PDF reports or edit submitted error proofing checksheets by date and line code.",
    icon: ShieldAlert,
    reportEndpoint: "/api/error-proofing-checksheet/report",
    recordsEndpoint: "/api/error-proofing-checksheet/admin/records",
    updateEndpoint: "/api/error-proofing-checksheet/admin/update",
    pdfPrefix: "ErrorProofing",
  },
  {
    id: "air-gap",
    title: "Air Gap Sensor Check Sheet",
    code: "QF/07/MPD-06",
    description:
      "Download date-range PDF reports or edit submitted air gap sensor checksheets by date and line code.",
    icon: Gauge,
    reportEndpoint: "/api/air-gap-sensor/report",
    recordsEndpoint: "/api/air-gap-sensor/admin/records",
    updateEndpoint: "/api/air-gap-sensor/admin/update",
    pdfPrefix: "AirGapSensor",
  },
  {
    id: "four-m",
    title: "4M Change Monitoring",
    code: "QF/07/MPD-36",
    description:
      "Download date-range PDF reports or edit submitted 4M change monitoring checksheets by date and line code.",
    icon: RefreshCw,
    reportEndpoint: "/api/four-m-change-monitoring/report",
    recordsEndpoint: "/api/four-m-change-monitoring/admin/records",
    updateEndpoint: "/api/four-m-change-monitoring/admin/update",
    pdfPrefix: "4M_Change",
  },
  {
    id: "significant-event",
    title: "Record of Significant Event",
    code: "QF/07/MPD-02",
    description:
      "Download date-range PDF reports or edit submitted significant event records by date and line code.",
    icon: AlertTriangle,
    reportEndpoint: "/api/significant-event-report",
    recordsEndpoint: "/api/significant-event-record/admin/records",
    updateEndpoint: "/api/significant-event-record/admin/update",
    pdfPrefix: "SignificantEvent",
  },
  {
    id: "tool-change",
    title: "Tool Change Record",
    code: "QF/07/MPD-32",
    description:
      "Download date-range PDF reports or edit submitted tool change records by date and line code.",
    icon: Hammer,
    reportEndpoint: "/api/tool-change-record/report",
    recordsEndpoint: "/api/tool-change-record/admin/records",
    updateEndpoint: "/api/tool-change-record/admin/update",
    pdfPrefix: "ToolChange",
  },
  {
    id: "daily-production",
    title: "Daily Production Report",
    code: "QF/07/MPD-10",
    description:
      "Download date-range PDF reports or edit submitted daily production reports by date and line code.",
    icon: FileSpreadsheet,
    reportEndpoint: "/api/daily-production-report/report",
    recordsEndpoint: "/api/daily-production-report/admin/records",
    updateEndpoint: "/api/daily-production-report/admin/update",
    pdfPrefix: "DailyProduction",
  },
  {
    id: "daily-production-idle-time",
    title: "Daily Production & Idle Time",
    code: "QF/07/MPD-10",
    description:
      "Download date-range PDF reports or edit submitted daily production & idle time reports by date and line code.",
    icon: Clock,
    reportEndpoint: "/api/daily-production-idle-time/report",
    recordsEndpoint: "/api/daily-production-idle-time/admin/records",
    updateEndpoint: "/api/daily-production-idle-time/admin/update",
    pdfPrefix: "DailyProductionIdleTime",
  },
  {
    id: "breakdown-intimation",
    title: "Breakdown Intimation Report",
    code: "QF/07/MRO-10",
    description:
      "Download date-range PDF reports or edit submitted breakdown intimation reports by date and line code.",
    icon: Activity,
    reportEndpoint: "/api/breakdown-intimation-report/report",
    recordsEndpoint: "/api/breakdown-intimation-report/admin/records",
    updateEndpoint: "/api/breakdown-intimation-report/admin/update",
    pdfPrefix: "BreakdownIntimation",
  },
  {
    id: "operator-observation",
    title: "Operator Observation Sheet",
    code: "QF/07/MPD-15",
    description: "Edit submitted operator observation sheets by date.",
    icon: UserCheck,
    reportEndpoint: "/api/operator-observation-sheet/report",
    recordsEndpoint: "/api/operator-observation-sheet/admin/records",
    updateEndpoint: "/api/operator-observation-sheet/admin/update",
    pdfPrefix: "OperatorObservation",
  },
  {
    id: "operator-observation-plan",
    title: "Operator Observation Plan",
    code: "QF/07/MPD-14",
    description: "Edit submitted operator observation plans by employee number and plan initiated date.",
    icon: CalendarCheck,
    reportEndpoint: "/api/operator-observation-plan/report",
    recordsEndpoint: "/api/operator-observation-plan/admin/records",
    updateEndpoint: "/api/operator-observation-plan/admin/update",
    pdfPrefix: "OperatorObservationPlan",
  },
  {
    id: "competency-evaluation",
    title: "Competency Evaluation Form",
    code: "QF/06/ADM-04",
    description:
      "Download date-range PDF reports or edit submitted competency evaluation forms by date.",
    icon: Award,
    reportEndpoint: "/api/competency-evaluation-form/report",
    recordsEndpoint: "/api/competency-evaluation-form/admin/records",
    updateEndpoint: "/api/competency-evaluation-form/admin/update",
    pdfPrefix: "CompetencyEvaluation",
  },
  {
    id: "corrective-action",
    title: "Corrective Action Register",
    code: "QF/08/MRO-04",
    description:
      "Download date-range PDF reports or edit submitted corrective action register entries by date.",
    icon: CheckSquare,
    reportEndpoint: "/api/corrective-action-register/report",
    recordsEndpoint: "/api/corrective-action-register/admin/records",
    updateEndpoint: "/api/corrective-action-register/admin/update",
    pdfPrefix: "CorrectiveActionRegister",
  },
  {
    id: "jig-fixture",
    title: "Jig & Fixture Issue Intimation",
    code: "QF/07/MPD-10",
    description:
      "Download date-range PDF reports or edit submitted jig & fixture issue intimations by date and line code.",
    icon: Layers,
    reportEndpoint: "/api/jig-fixture-issue/report",
    recordsEndpoint: "/api/jig-fixture-issue/admin/records",
    updateEndpoint: "/api/jig-fixture-issue/admin/update",
    pdfPrefix: "JigFixtureIssue",
  },
  {
    id: "eight-d",
    title: "8D Problem Solving Report",
    code: "QF/08/CAT-05",
    description: "Edit submitted 8D problem solving reports by date.",
    icon: GitBranch,
    reportEndpoint: "/api/8d-report/pdf",
    recordsEndpoint: "/api/8d-report/admin/records",
    updateEndpoint: "/api/8d-report/admin/update",
    pdfPrefix: "8D_Report",
  },
  {
    id: "operator-allotment",
    title: "Operator Allotment Sheet",
    code: "QF/07/MPD-06",
    description:
      "Edit submitted operator allotment sheets by date and line code.",
    icon: Users,
    reportEndpoint: "/api/operator-allotment/report",
    recordsEndpoint: "/api/operator-allotment/admin/records",
    updateEndpoint: "/api/operator-allotment/admin/update",
    pdfPrefix: "OperatorAllotment",
  },
  {
    id: "job-setup",
    title: "Job Setup Verification",
    code: "QF/07/MPD-03",
    description: "Edit submitted job setup verification records by date.",
    icon: Settings,
    reportEndpoint: "/api/job-setup-verification/report",
    recordsEndpoint: "/api/job-setup-verification/admin/records",
    updateEndpoint: "/api/job-setup-verification/admin/update",
    pdfPrefix: "JobSetupVerification",
  },
  {
    id: "lpa-bottom",
    title: "Layered Process Audit (Bottom)",
    code: "QF/08/MRO-18",
    description:
      "Download date-range PDF reports or edit submitted LPA bottom level records by date and line code.",
    icon: ListChecks,
    reportEndpoint: "/api/lpa-bottom/report",
    recordsEndpoint: "/api/lpa-bottom/admin/records",
    updateEndpoint: "/api/lpa-bottom/admin/update",
    pdfPrefix: "LPA_Bottom",
  },
  {
    id: "robot-controls",
    title: "Robot Controls Verification",
    code: "QF/07/MPD-46",
    description:
      "Download date-range PDF reports or edit submitted robot controls checksheets by date and line code.",
    icon: Bot,
    reportEndpoint: "/api/robot-controls/report",
    recordsEndpoint: "/api/robot-controls/admin/records",
    updateEndpoint: "/api/robot-controls/admin/update",
    pdfPrefix: "RobotControls",
  },
  {
    id: "robot-manual",
    title: "Robot Manual Transition",
    code: "QF/07/MPD-48",
    description:
      "Download date-range PDF reports or edit submitted robot-manual transition checksheets by date and line code.",
    icon: ArrowLeftRight,
    reportEndpoint: "/api/robot-manual/report",
    recordsEndpoint: "/api/robot-manual/admin/records",
    updateEndpoint: "/api/robot-manual/admin/update",
    pdfPrefix: "RobotManual",
  },
];
// Forms whose PDF endpoint works per record (not per date range)
const RECORD_PDF_FORMS = [
  "eight-d",
  "operator-allotment",
  "operator-observation",
  "operator-observation-plan",
  "job-setup",
];

// Forms where the admin can edit every field
const FULL_EDIT_FORMS = ["eight-d", "job-setup", "jig-fixture"];

const buildRecordPdfParams = (formId, rec, shopId) => {
  const q = new URLSearchParams();
  const add = (k, v) => {
    if (v !== undefined && v !== null && String(v) !== "") q.set(k, String(v));
  };
  switch (formId) {
    case "eight-d":
      add("shopId", shopId);
      add("date", rec.checklistDate);
      add("partNo", rec.partNo);
      add("shift", rec.shift);
      break;
    case "operator-allotment":
      add("date", rec.checklistDate);
      add("lineCode", rec.lineCode);
      break;
    case "operator-observation":
      add("machineShop", shopId);
      add("employeeCode", rec.employeeCode);
      add("testDate", rec.checklistDate);
      break;
    case "operator-observation-plan":
      add("empNo", rec.empNo);
      add("shopId", shopId);
      break;
    case "job-setup":
      add("shopId", shopId);
      add("partName", rec.partName);
      add("date", rec.checklistDate);
      add("shift", rec.shift);
      add("operationNo", rec.operationNo);
      break;
    default:
      break;
  }
  return q;
};
const EMP_PDF_FORM_ID = "operator-observation-plan";
const FormEditor = ({ shopId, lineCodes, triggerToast }) => {
  const API_BASE = process.env.REACT_APP_API_URL || "";

  // Active form for PDF modal
  const [activePdfForm, setActivePdfForm] = useState(null);
  const [pdfFromDate, setPdfFromDate] = useState("");
  const [pdfToDate, setPdfToDate] = useState("");
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfEmpNo, setPdfEmpNo] = useState("");
  const [empOptions, setEmpOptions] = useState([]);
  // Active form for Edit modal
  const [activeEditForm, setActiveEditForm] = useState(null);
  const [filterDate, setFilterDate] = useState("");
  const [filterLineCode, setFilterLineCode] = useState("");
  const [filterEmpNo, setFilterEmpNo] = useState("");
   const [filterSlNo, setFilterSlNo] = useState("");
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [recordsList, setRecordsList] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  // Selected submission for editing
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // ============================================================
  // PDF DOWNLOAD
  // ============================================================
  const loadEmpOptions = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/api/operator-observation-plan/employee-options?machineShop=${shopId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error();
      const data = await res.json();
      setEmpOptions((data.employeeNumbers || []).map((e) => e.empNo));
    } catch (e) {
      setEmpOptions([]);
    }
  };

  const handleDownloadEmployeePdf = async () => {
    const empNo = pdfEmpNo.trim();
    if (!empNo) {
      triggerToast("Please enter or select an Employee Number.", "error");
      return;
    }
    setIsDownloadingPdf(true);
    try {
      const token = localStorage.getItem("token");
      const params = new URLSearchParams({ empNo, shopId: String(shopId) });
      const res = await fetch(
        `${API_BASE}${activePdfForm.reportEndpoint}?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.status === 404) throw new Error("No records found for this Employee Number.");
      if (!res.ok) throw new Error("Failed to download PDF report.");

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `OperatorObservationPlan_Shop${shopId}_${empNo}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

      setActivePdfForm(null);
      setPdfEmpNo("");
      triggerToast("PDF downloaded successfully!", "success");
    } catch (err) {
      triggerToast(err.message || "Failed to generate PDF.", "error");
    } finally {
      setIsDownloadingPdf(false);
    }
  };
  const handleDownloadPdfRange = async () => {
    if (!activePdfForm) return;
    if (activePdfForm.id === EMP_PDF_FORM_ID) {
      return handleDownloadEmployeePdf();
    }
    if (!pdfFromDate || !pdfToDate) {
      triggerToast("Please select both From Date and To Date.", "error");
      return;
    }
    if (pdfFromDate > pdfToDate) {
      triggerToast("From Date cannot be later than To Date.", "error");
      return;
    }

    setIsDownloadingPdf(true);
    try {
      const token = localStorage.getItem("token");
      const params = new URLSearchParams({
        fromDate: pdfFromDate,
        toDate: pdfToDate,
        shopId: String(shopId),
      });

      const res = await fetch(
        `${API_BASE}${activePdfForm.reportEndpoint}?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.status === 404) {
        throw new Error("No records found for the selected date range.");
      }
      if (!res.ok) throw new Error("Failed to download PDF report.");

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${activePdfForm.pdfPrefix}_Shop${shopId}_${pdfFromDate}_to_${pdfToDate}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

      setActivePdfForm(null);
      triggerToast("PDF downloaded successfully!", "success");
    } catch (err) {
      triggerToast(err.message || "Failed to generate PDF.", "error");
    } finally {
      setIsDownloadingPdf(false);
    }
  };
  const triggerBlobDownload = (blob, filename) => {
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  };

  // Per-record PDF (8D, Job Setup, Allotment, Observation Sheet/Plan)
  const handleDownloadRecordPdf = async (rec) => {
    if (!activeEditForm) return;
    try {
      const token = localStorage.getItem("token");
      const params = buildRecordPdfParams(activeEditForm.id, rec, shopId);
      const res = await fetch(
        `${API_BASE}${activeEditForm.reportEndpoint}?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.status === 404) throw new Error("No PDF data found for this record.");
      if (!res.ok) throw new Error("Failed to download PDF report.");
      const blob = await res.blob();
      triggerBlobDownload(
        blob,
        `${activeEditForm.pdfPrefix}_Shop${shopId}_${rec.checklistDate || "record"}.pdf`
      );
      triggerToast("PDF downloaded successfully!", "success");
    } catch (err) {
      triggerToast(err.message || "Failed to generate PDF.", "error");
    }
  };

  const handleCardPdfClick = (form) => {
    if (form.id === EMP_PDF_FORM_ID) {
      setPdfEmpNo("");
      loadEmpOptions();
      setActivePdfForm(form);
    } else if (RECORD_PDF_FORMS.includes(form.id)) {
      openEditModal(form);
      triggerToast("Select the date, load records, then use the PDF button on a row.", "success");
    } else {
      setActivePdfForm(form);
    }
  };
  // ============================================================
  // LOAD SUBMISSIONS BY DATE & LINE CODE
  // ============================================================
   const handleLoadData = async () => {
    if (!activeEditForm) return;
    const isObsPlan = activeEditForm.id === "operator-observation-plan";
    const isJig = activeEditForm.id === "jig-fixture";
    const needsLineCode = ![
      "operator-observation",
      "operator-observation-plan",
      "competency-evaluation",
      "corrective-action",
      "jig-fixture",
      "eight-d",
      "job-setup",
    ].includes(activeEditForm.id);
    if (
      (isJig ? !filterDate && !filterSlNo.trim() : !filterDate) ||
      (needsLineCode && !filterLineCode) ||
      (isObsPlan && !filterEmpNo.trim())
    ) {
      triggerToast(
        isJig
          ? "Please enter Date or Sl No."
          : isObsPlan
          ? "Please select both Date of Plan Initiated and Employee Number."
          : needsLineCode
          ? "Please select both Date and Line Code."
          : "Please select Date.",
        "error"
      );
      return;
    }

    setIsLoadingRecords(true);
    setSelectedRecord(null);
    setHasSearched(true);

    try {
      const token = localStorage.getItem("token");
      const params = new URLSearchParams({
        shopId: String(shopId),
        ...(filterDate ? { date: filterDate } : {}),
        ...(!hideLineCodeFilter && filterLineCode ? { lineCode: filterLineCode } : {}),
        ...(isObsPlan ? { empNo: filterEmpNo.trim() } : {}),
        ...(isJig && filterSlNo.trim() ? { slNo: filterSlNo.trim() } : {}),
      });

      const res = await fetch(
        `${API_BASE}${activeEditForm.recordsEndpoint}?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || errData?.message || "Failed to load records.");
      }
      const data = await res.json();
      setRecordsList(Array.isArray(data) ? data : data.records || data.data || []);
    } catch (err) {
      triggerToast(err.message || "Error loading records.", "error");
      setRecordsList([]);
    } finally {
      setIsLoadingRecords(false);
    }
  };
  // ============================================================
  // EDIT & UPDATE RECORD
  // ============================================================
  const handleItemChange = (itemId, field, newValue) => {
    setSelectedRecord((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, [field]: newValue } : item
      ),
    }));
  };

  const handleAirGapSignatureChange = (sigField, shift, newValue) => {
    setSelectedRecord((prev) => ({
      ...prev,
      [sigField]: {
        ...(prev[sigField] || {}),
        [shift]: newValue,
      },
    }));
  };

  const handleUpdateRecord = async () => {
    if (!selectedRecord || !activeEditForm) return;
    setIsUpdating(true);

    try {
      const token = localStorage.getItem("token");
      let payload;

      if (FULL_EDIT_FORMS.includes(activeEditForm.id)) {
        payload = { ...selectedRecord };
      } else if (activeEditForm.id === "pre-operation") {
        payload = {
          opNo: selectedRecord.opNo,
          operatorSignature: selectedRecord.operatorSignature,
          shiftInchargeSignature: selectedRecord.shiftInchargeSignature,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "level1-maintenance") {
        payload = {
          opNo: selectedRecord.opNo,
          shiftInchargeSignature: selectedRecord.shiftInchargeSignature,
          peSignature: selectedRecord.peSignature,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "error-proofing") {
        payload = {
          shiftInchargeSignature: selectedRecord.shiftInchargeSignature,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "air-gap") {
        payload = {
          masterUniqueId: selectedRecord.masterUniqueId,
          errorProofNo: selectedRecord.errorProofNo,
          lineInchargeSignatures: selectedRecord.lineInchargeSignatures,
          productionSignatures: selectedRecord.productionSignatures,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "four-m") {
        payload = {
          hodSign: selectedRecord.hodSign,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "significant-event") {
        payload = {
          event: selectedRecord.event,
          opNo: selectedRecord.opNo,
          fromTime: selectedRecord.fromTime,
          toTime: selectedRecord.toTime,
          castingBeforePart1: selectedRecord.castingBeforePart1,
          castingBeforePart2: selectedRecord.castingBeforePart2,
          castingBeforePart3: selectedRecord.castingBeforePart3,
          castingAfterPart1: selectedRecord.castingAfterPart1,
          castingAfterPart2: selectedRecord.castingAfterPart2,
          castingAfterPart3: selectedRecord.castingAfterPart3,
          machiningBeforePart1: selectedRecord.machiningBeforePart1,
          machiningBeforePart2: selectedRecord.machiningBeforePart2,
          machiningBeforePart3: selectedRecord.machiningBeforePart3,
          machiningAfterPart1: selectedRecord.machiningAfterPart1,
          machiningAfterPart2: selectedRecord.machiningAfterPart2,
          machiningAfterPart3: selectedRecord.machiningAfterPart3,
          prodnIncharge: selectedRecord.prodnIncharge,
          qcIncharge: selectedRecord.qcIncharge,
          prodnHofSign: selectedRecord.prodnHofSign,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "tool-change") {
        payload = {
          partTraceability: selectedRecord.partTraceability,
          toolDescription: selectedRecord.toolDescription,
          opNo: selectedRecord.opNo,
          shift: selectedRecord.shift,
          fromTime: selectedRecord.fromTime,
          toTime: selectedRecord.toTime,
          toolChangedBySignature: selectedRecord.toolChangedBySignature,
          verifiedByQcSignature: selectedRecord.verifiedByQcSignature,
          assignedQc: selectedRecord.assignedQc,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "daily-production-idle-time") {
        payload = {
          id: selectedRecord.id,
          brakeType: selectedRecord.brakeType,
          capacity: selectedRecord.capacity,
          actualProd: selectedRecord.actualProd,
          manpower: selectedRecord.manpower,
          signatures: selectedRecord.signatures,
          assignedPe: selectedRecord.assignedPe,
          peSign: selectedRecord.peSign,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "breakdown-intimation") {
        payload = {
          id: selectedRecord.id,
          plantName: selectedRecord.plantName,
          machineNo: selectedRecord.machineNo,
          shift: selectedRecord.shift,
          reportTime: selectedRecord.reportTime,
          categoryMechanical: selectedRecord.categoryMechanical,
          categoryElectrical: selectedRecord.categoryElectrical,
          failureDescription: selectedRecord.failureDescription,
          inchargeSignature: selectedRecord.inchargeSignature,
          observationStartTime: selectedRecord.observationStartTime,
          observationDescription: selectedRecord.observationDescription,
          correctiveActionType: selectedRecord.correctiveActionType,
          correctiveActionDescription: selectedRecord.correctiveActionDescription,
          workCompletedDate: selectedRecord.workCompletedDate,
          workCompletedTime: selectedRecord.workCompletedTime,
          assignedPeWork: selectedRecord.assignedPeWork,
          workCompletedSignature: selectedRecord.workCompletedSignature,
          performanceReportDate: selectedRecord.performanceReportDate,
          performanceReportTime: selectedRecord.performanceReportTime,
          assignedPePerformance: selectedRecord.assignedPePerformance,
          performanceReportSignature: selectedRecord.performanceReportSignature,
          timeLossDetailsOt: selectedRecord.timeLossDetailsOt,
        };
      } else if (activeEditForm.id === "operator-observation") {
        payload = {
          employeeName: selectedRecord.employeeName,
          department: selectedRecord.department,
          marksPercentage: selectedRecord.marksPercentage,
          totalMarksObtained: selectedRecord.totalMarksObtained,
          method: selectedRecord.method,
          operatorFeedback: selectedRecord.operatorFeedback,
          reviewedBy: selectedRecord.reviewedBy,
          approvedBy: selectedRecord.approvedBy,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "operator-observation-plan") {
        payload = {
          empName: selectedRecord.empName,
          shiftInchargeSignature: selectedRecord.shiftInchargeSignature,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "competency-evaluation") {
        payload = {
          name: selectedRecord.name,
          qualification: selectedRecord.qualification,
          line: selectedRecord.line,
          levelBadge: selectedRecord.levelBadge,
          writtenExamMark: selectedRecord.writtenExamMark,
          writtenExamPercentage: selectedRecord.writtenExamPercentage,
          practicalExamMark: selectedRecord.practicalExamMark,
          practicalExamPercentage: selectedRecord.practicalExamPercentage,
          status: selectedRecord.status,
          inchargeSign: selectedRecord.inchargeSign,
          evaluatedBy: selectedRecord.evaluatedBy,
          hodSign: selectedRecord.hodSign,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "corrective-action") {
        payload = {
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "jig-fixture") {
        payload = {
          id: selectedRecord.id,
          departmentSection: selectedRecord.departmentSection,
          jfWhdReferenceNo: selectedRecord.jfWhdReferenceNo,
          shiftTime: selectedRecord.shiftTime,
          natureOfProblem: selectedRecord.natureOfProblem,
          receivedBy: selectedRecord.receivedBy,
          actionIntimatedBy: selectedRecord.actionIntimatedBy,
          actionTakenDetails: selectedRecord.actionTakenDetails,
          toolingObservation: selectedRecord.toolingObservation,
          actionTakenBy: selectedRecord.actionTakenBy,
          timeLost: selectedRecord.timeLost,
          correctiveActionFeedback: selectedRecord.correctiveActionFeedback,
          feedbackGivenBy: selectedRecord.feedbackGivenBy,
          reasonForUndueDelay: selectedRecord.reasonForUndueDelay,
          workAndSparesDetails: selectedRecord.workAndSparesDetails,
          mexMydouJf: selectedRecord.mexMydouJf,
          preventiveAction: selectedRecord.preventiveAction,
          shiftInchargeSignature: selectedRecord.shiftInchargeSignature,
        };
      } else if (activeEditForm.id === "eight-d") {
        payload = {
          id: selectedRecord.id,
          customer: selectedRecord.customer,
          partName: selectedRecord.partName,
          partNo: selectedRecord.partNo,
          shift: selectedRecord.shift,
          category: selectedRecord.category,
          problemFoundBy: selectedRecord.problemFoundBy,
          problemDescription: selectedRecord.problemDescription,
          developingSolution: selectedRecord.developingSolution,
          trialRunDetails: selectedRecord.trialRunDetails,
          signShiftIncharge: selectedRecord.signShiftIncharge,
          signQualityHead: selectedRecord.signQualityHead,
          signProductionHead: selectedRecord.signProductionHead,
          signHofProduction: selectedRecord.signHofProduction,
          status: selectedRecord.status,
        };
      } else if (activeEditForm.id === "operator-allotment") {
        payload = {
          id: selectedRecord.id,
          shift: selectedRecord.shift,
          oprNo1: selectedRecord.oprNo1,
          oprNo2: selectedRecord.oprNo2,
          oprNo3: selectedRecord.oprNo3,
          oprNo4: selectedRecord.oprNo4,
          oprNo5: selectedRecord.oprNo5,
          proQty: selectedRecord.proQty,
          incNo: selectedRecord.incNo,
          productEngineer: selectedRecord.productEngineer,
          peStatus: selectedRecord.peStatus,
          peSignature: selectedRecord.peSignature,
        };
      } else if (activeEditForm.id === "job-setup") {
        payload = {
          id: selectedRecord.id,
          operationDescription: selectedRecord.operationDescription,
          shift: selectedRecord.shift,
          setterName: selectedRecord.setterName,
          settingTime: selectedRecord.settingTime,
          totalTime: selectedRecord.totalTime,
          signInspector: selectedRecord.signInspector,
          signShiftIncharge: selectedRecord.signShiftIncharge,
          signHofInspection: selectedRecord.signHofInspection,
          signHofProduction: selectedRecord.signHofProduction,
          status: selectedRecord.status,
        };
      } else if (activeEditForm.id === "lpa-bottom") {
        payload = {
          supervisorSignature: selectedRecord.supervisorSignature,
          hofSignature: selectedRecord.hofSignature,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "robot-controls") {
        payload = {
          lineInchargeSignature: selectedRecord.lineInchargeSignature,
          hofSignature: selectedRecord.hofSignature,
          items: selectedRecord.items,
        };
      } else if (activeEditForm.id === "robot-manual") {
        payload = {
          verifiedBy: selectedRecord.verifiedBy,
          approvedBy: selectedRecord.approvedBy,
          items: selectedRecord.items,
        };
      } else {
        payload = {
          shiftInchargeName: selectedRecord.shiftInchargeName,
          partTraceabilityMachining: selectedRecord.partTraceabilityMachining,
          assignedQc: selectedRecord.assignedQc,
          assignedPe: selectedRecord.assignedPe,
          assignedHof: selectedRecord.assignedHof,
          signSupervisorProduction: selectedRecord.signSupervisorProduction,
          signSupervisorQuality: selectedRecord.signSupervisorQuality,
          signProductionEngineer: selectedRecord.signProductionEngineer,
          signHofProduction: selectedRecord.signHofProduction,
          items: selectedRecord.items,
        };
      }

      const res = await fetch(`${API_BASE}${activeEditForm.updateEndpoint}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || errData?.message || "Failed to update record.");
      }

      triggerToast("Record updated successfully!", "success");
      setSelectedRecord(null);
      handleLoadData();
    } catch (err) {
      triggerToast(err.message || "Update failed.", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  const openEditModal = (form) => {
    setActiveEditForm(form);
    setSelectedRecord(null);
    setRecordsList([]);
    setHasSearched(false);
    setFilterEmpNo("");
    setFilterSlNo("");
    if (form.id === EMP_PDF_FORM_ID) {
      loadEmpOptions();
    }
  };

  const closeEditModal = () => {
    setActiveEditForm(null);
    setSelectedRecord(null);
    setRecordsList([]);
    setHasSearched(false);
    setFilterEmpNo("");
    setFilterSlNo("");
  };

  const isPreOp = activeEditForm?.id === "pre-operation";
  const isLevel1 = activeEditForm?.id === "level1-maintenance";
  const isErrorProofing = activeEditForm?.id === "error-proofing";
  const isAirGap = activeEditForm?.id === "air-gap";
  const isFourM = activeEditForm?.id === "four-m";
  const isSignificantEvent = activeEditForm?.id === "significant-event";
  const isToolChange = activeEditForm?.id === "tool-change";
  const isDailyProduction = activeEditForm?.id === "daily-production";
  const isIdleTime = activeEditForm?.id === "daily-production-idle-time";
  const isBreakdown = activeEditForm?.id === "breakdown-intimation";
  const isObservation = activeEditForm?.id === "operator-observation";
  const isObservationPlan = activeEditForm?.id === "operator-observation-plan";
  const isCompetency = activeEditForm?.id === "competency-evaluation";
  const isCorrectiveAction = activeEditForm?.id === "corrective-action";
  const isJigFixture = activeEditForm?.id === "jig-fixture";
  const isEightD = activeEditForm?.id === "eight-d";
  const isAllotment = activeEditForm?.id === "operator-allotment";
  const isJobSetup = activeEditForm?.id === "job-setup";
  const isLpa = activeEditForm?.id === "lpa-bottom";
  const isRobotControls = activeEditForm?.id === "robot-controls";
  const isRobotManual = activeEditForm?.id === "robot-manual";
    const hideLineCodeFilter =
    isObservation ||
    isObservationPlan ||
    isCompetency ||
    isCorrectiveAction ||
    isJigFixture ||
    isEightD ||
    isJobSetup;

  const getAirGapMatrix = () => {
    if (!selectedRecord?.items) return [];
    const paramOrder = [];
    const paramMap = new Map();

    selectedRecord.items.forEach((item) => {
      if (!paramMap.has(item.parameter)) {
        paramOrder.push(item.parameter);
        paramMap.set(item.parameter, {
          parameter: item.parameter,
          expectedStatus: item.expectedStatus,
          shifts: {},
        });
      }
      paramMap.get(item.parameter).shifts[item.shift] = item;
    });

    return paramOrder.map((p) => paramMap.get(p));
  };

  return (
    <>
      {/* ============================================================
          FORM CARDS GRID
      ============================================================ */}
      <div className="w-full max-w-[1200px] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {FORMS.map((form) => {
          const Icon = form.icon;
          return (
            <div
              key={form.id}
              className="bg-[#383838] border border-[#4a4a4a] rounded-2xl p-6 shadow-[0_8px_20px_rgba(0,0,0,0.3)] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 bg-[#2d2d2d] rounded-xl border border-[#4a4a4a]">
                    <Icon className="w-6 h-6 text-[#ff9100]" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white uppercase tracking-wide">
                      {form.title}
                    </h3>
                    <p className="text-xs text-gray-400 font-semibold">
                      {form.code} — Shop {shopId}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-gray-300 mb-6 leading-relaxed">
                  {form.description}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => handleCardPdfClick(form)}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#2d2d2d] hover:bg-gray-900 text-white border border-[#4a4a4a] py-2.5 px-3 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-[#ff9100]" />
                  Download PDF
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(form)}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#ff9100] hover:bg-orange-600 text-white py-2.5 px-3 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  Edit Data
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ============================================================
          SHARED PDF DOWNLOAD MODAL
      ============================================================ */}
      {activePdfForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md border-2 border-gray-100">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-orange-500" />
                <h3 className="text-base font-bold text-gray-800 uppercase tracking-wide">
                  {activePdfForm.title} PDF (Shop-{shopId})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePdfForm(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activePdfForm.id === EMP_PDF_FORM_ID ? (
              <div className="space-y-4 mb-6">
                <div>
                  <label className="font-bold text-gray-700 block mb-1 text-xs uppercase tracking-wider">
                    Employee Number
                  </label>
                  <input
                    type="text"
                    list="obs-plan-emp-options"
                    placeholder="Type or select Emp No"
                    className="w-full border border-gray-300 p-2.5 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 text-sm font-semibold bg-white"
                    value={pdfEmpNo}
                    onChange={(e) => setPdfEmpNo(e.target.value)}
                  />
                  <datalist id="obs-plan-emp-options">
                    {empOptions.map((emp) => (
                      <option key={emp} value={emp} />
                    ))}
                  </datalist>
                  <p className="text-[11px] text-gray-500 mt-1">
                    The PDF contains all observation plans for this employee.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4 mb-6">
                <div>
                  <label className="font-bold text-gray-700 block mb-1 text-xs uppercase tracking-wider">
                    From Date
                  </label>
                  <input
                    type="date"
                    className="w-full border border-gray-300 p-2.5 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 text-sm font-semibold bg-white"
                    value={pdfFromDate}
                    onChange={(e) => setPdfFromDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1 text-xs uppercase tracking-wider">
                    To Date
                  </label>
                  <input
                    type="date"
                    className="w-full border border-gray-300 p-2.5 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 text-sm font-semibold bg-white"
                    value={pdfToDate}
                    onChange={(e) => setPdfToDate(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActivePdfForm(null)}
                className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-600 hover:bg-gray-100 rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDownloadPdfRange}
                disabled={isDownloadingPdf}
                className="flex items-center gap-2 bg-gray-800 hover:bg-gray-900 disabled:bg-gray-400 text-white px-5 py-2 rounded font-bold text-xs uppercase tracking-wider shadow cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                {isDownloadingPdf ? "Downloading..." : "Download PDF"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          SHARED EDIT DATA MODAL
      ============================================================ */}
      {activeEditForm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div
            className={`bg-white rounded-xl shadow-2xl w-full ${
              isDailyProduction ? "max-w-[95vw]" : "max-w-6xl"
            } max-h-[90vh] flex flex-col overflow-hidden`}
          >
            {/* Modal Header */}
            <div className="flex justify-between items-center px-6 py-4 bg-gray-900 text-white">
              <div>
                <h3 className="text-lg font-black uppercase tracking-wider">
                  Edit {activeEditForm.title} — Machine Shop {shopId}
                </h3>
                <p className="text-xs text-gray-400">
                  {selectedRecord
                    ? isErrorProofing || isIdleTime || isJigFixture || isAllotment || isLpa || isRobotManual
                      ? `Editing Line: ${selectedRecord.lineCode} (${selectedRecord.checklistDate})`
                      : isObservation
                      ? `Editing Employee: ${selectedRecord.employeeName} (${selectedRecord.employeeCode}) — ${selectedRecord.checklistDate}`
                      : isObservationPlan
                      ? `Editing Employee: ${selectedRecord.empName} (${selectedRecord.empNo}) — ${selectedRecord.checklistDate}`
                      : isCompetency
                      ? `Editing Employee: ${selectedRecord.name} (${selectedRecord.employeeNo}) — ${selectedRecord.checklistDate}`
                      : isCorrectiveAction
                      ? `Editing Corrective Action Register — ${selectedRecord.checklistDate}`
                      : isEightD || isJobSetup
                      ? `Editing Part: ${selectedRecord.partNo} — ${selectedRecord.checklistDate}`
                      : isDailyProduction
                      ? `Editing Line: ${selectedRecord.lineCode} | Shift ${selectedRecord.shift} (${selectedRecord.checklistDate})`
                      : isFourM || isSignificantEvent || isToolChange || isBreakdown
                      ? `Editing Machine: ${selectedRecord.machineNo} | Shift ${selectedRecord.shift} (${selectedRecord.checklistDate})`
                      : `Editing Machine: ${selectedRecord.machineNo} (${selectedRecord.checklistDate})`
                    : isJigFixture
                    ? "Select Date or enter Sl No to load submitted records"
                    : isObservationPlan
                    ? "Select Date of Plan Initiated & Employee Number to load submitted records"
                    : hideLineCodeFilter
                    ? "Select Date to load submitted records"
                    : "Select Date & Line Code to load submitted records"}
                </p>
              </div>
              <button
                onClick={closeEditModal}
                className="text-gray-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1">
              {!selectedRecord ? (
                <>
                  {/* Step 1: Date & Line Code Filter */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 bg-gray-50 p-4 rounded-xl border border-gray-200 items-end">
                    <div>
                      <label className="font-bold text-gray-700 block mb-1 text-xs uppercase tracking-wider">
                        {isObservationPlan ? "Date of Plan Initiated" : "Date"}
                      </label>
                      <input
                        type="date"
                        value={filterDate}
                        onChange={(e) => setFilterDate(e.target.value)}
                        className="w-full border border-gray-300 p-2.5 rounded text-sm font-semibold bg-white"
                      />
                    </div>

                    {isObservationPlan && (
                      <div>
                        <label className="font-bold text-gray-700 block mb-1 text-xs uppercase tracking-wider">
                          Employee Number
                        </label>
                        <input
                          type="text"
                          list="obs-plan-edit-emp-options"
                          placeholder="Type or select Emp No"
                          value={filterEmpNo}
                          onChange={(e) => setFilterEmpNo(e.target.value)}
                          className="w-full border border-gray-300 p-2.5 rounded text-sm font-semibold bg-white"
                        />
                        <datalist id="obs-plan-edit-emp-options">
                          {empOptions.map((emp) => (
                            <option key={emp} value={emp} />
                          ))}
                        </datalist>
                      </div>
                    )}

                    {!hideLineCodeFilter && (
                      <div>
                        <label className="font-bold text-gray-700 block mb-1 text-xs uppercase tracking-wider">
                          Line Code
                        </label>
                        <select
                          value={filterLineCode}
                          onChange={(e) => setFilterLineCode(e.target.value)}
                          className="w-full border border-gray-300 p-2.5 rounded text-sm font-semibold bg-white"
                        >
                          <option value="">Select Line Code</option>
                          {lineCodes.map((code) => (
                            <option key={code} value={code}>
                              {code}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleLoadData}
                      disabled={isLoadingRecords}
                      className="flex items-center justify-center gap-2 bg-[#ff9100] hover:bg-orange-600 disabled:bg-gray-400 text-white px-5 py-2.5 rounded font-bold text-xs uppercase tracking-wider shadow cursor-pointer"
                    >
                      <Search className="w-4 h-4" />
                      {isLoadingRecords ? "Loading..." : "Load Data"}
                    </button>
                  </div>

                  {/* Step 2: Row-by-Row Submission Preview */}
                  {hasSearched && !isLoadingRecords && recordsList.length === 0 && (
                    <div className="text-center py-10 text-gray-500 font-semibold">
                      No submissions found for Date {filterDate}
                      {isObservationPlan && ` and Emp No ${filterEmpNo}`}
                      {!hideLineCodeFilter && ` and Line ${filterLineCode}`}.
                    </div>
                  )}

                  {recordsList.length > 0 && (
                    <div className="overflow-x-auto border border-gray-200 rounded-lg">
                      <table className="w-full text-sm text-left border-collapse">
                        <thead className="bg-gray-100 text-gray-700 uppercase text-xs font-bold">
                          <tr>
                            <th className="p-3 border-b">
                              {isErrorProofing || isDailyProduction
                                ? "Machines"
                                : isIdleTime || isJigFixture || isAllotment || isLpa || isRobotManual
                                ? "Line Code"
                                : isObservation || isObservationPlan || isCompetency
                                ? "Emp No"
                                : isCorrectiveAction
                                ? "Shop"
                                : isEightD || isJobSetup
                                ? "Part No"
                                : "Machine No"}
                            </th>
                                                        {isJigFixture && <th className="p-3 border-b">Line Code</th>}
                            {(isPreOp || isLevel1 || isSignificantEvent || isToolChange) && (
                              <th className="p-3 border-b">OP No</th>
                            )}
                            {(isFourM ||
                              isSignificantEvent ||
                              isToolChange ||
                              isDailyProduction ||
                              isBreakdown ||
                              isEightD ||
                              isAllotment ||
                              isJobSetup ||
                              isRobotManual) && <th className="p-3 border-b">Shift</th>}
                            {isSignificantEvent && <th className="p-3 border-b">Event</th>}
                            {isToolChange && <th className="p-3 border-b">Tool Description</th>}
                            {isAirGap && (
                              <>
                                <th className="p-3 border-b">Master Unique ID</th>
                                <th className="p-3 border-b">Error Proof No</th>
                                <th className="p-3 border-b">Shifts Recorded</th>
                              </>
                            )}
                            <th className="p-3 border-b">
                              {isObservation || isObservationPlan || isCompetency
                                ? "Employee Name"
                                : isBreakdown
                                ? "Plant Name"
                                : isCorrectiveAction
                                ? "Entries"
                                : isJigFixture
                                ? "Dept / Section"
                                : "Part Name"}
                            </th>
                            {isIdleTime && (
                              <>
                                <th className="p-3 border-b">Brake Type</th>
                                <th className="p-3 border-b">Shift Incharge (I / II / III)</th>
                                <th className="p-3 border-b">PE Status (I / II / III)</th>
                              </>
                            )}
                            {isBreakdown && (
                              <>
                                <th className="p-3 border-b">Failure Description</th>
                                <th className="p-3 border-b">Status</th>
                              </>
                            )}
                            {isObservation && (
                              <>
                                <th className="p-3 border-b">Department</th>
                                <th className="p-3 border-b">Marks %</th>
                                <th className="p-3 border-b">Approved By</th>
                              </>
                            )}
                            {isObservationPlan && (
                              <>
                                <th className="p-3 border-b">DOJ</th>
                                <th className="p-3 border-b">Plans</th>
                                <th className="p-3 border-b">Shift Incharge</th>
                              </>
                            )}
                            {isCompetency && (
                              <>
                                <th className="p-3 border-b">Line</th>
                                <th className="p-3 border-b">Status</th>
                                <th className="p-3 border-b">HOD Sign</th>
                              </>
                            )}
                                               {isJigFixture && (
                      <div>
                        <label className="font-bold text-gray-700 block mb-1 text-xs uppercase tracking-wider">
                          Sl No
                        </label>
                        <input
                          type="number"
                          placeholder="Enter Sl No (optional if Date set)"
                          value={filterSlNo}
                          onChange={(e) => setFilterSlNo(e.target.value)}
                          className="w-full border border-gray-300 p-2.5 rounded text-sm font-semibold bg-white"
                        />
                      </div>
                    )}
                            {isEightD && (
                              <>
                                <th className="p-3 border-b">Customer</th>
                                <th className="p-3 border-b">Status</th>
                              </>
                            )}
                            {isAllotment && (
                              <>
                                <th className="p-3 border-b">Product Engineer</th>
                                <th className="p-3 border-b">PE Status</th>
                              </>
                            )}
                            {isJobSetup && (
                              <>
                                <th className="p-3 border-b">Op No</th>
                                <th className="p-3 border-b">Status</th>
                              </>
                            )}
                            {isLpa && (
                              <>
                                <th className="p-3 border-b">Supervisor</th>
                                <th className="p-3 border-b">HOF Sign</th>
                              </>
                            )}
                            {isRobotControls && (
                              <>
                                <th className="p-3 border-b">Line Incharge</th>
                                <th className="p-3 border-b">HOF Sign</th>
                              </>
                            )}
                            {isRobotManual && (
                              <>
                                <th className="p-3 border-b">Verified By</th>
                                <th className="p-3 border-b">Approved By</th>
                              </>
                            )}
                            {(isErrorProofing || isFourM || isDailyProduction) && (
                              <th className="p-3 border-b">Rows</th>
                            )}
                            {isPreOp && <th className="p-3 border-b">Submitted At</th>}
                            {!isAirGap &&
                              !isFourM &&
                              !isSignificantEvent &&
                              !isToolChange &&
                              !isDailyProduction &&
                              !isIdleTime &&
                              !isBreakdown &&
                              !isObservation &&
                              !isObservationPlan &&
                              !isCompetency &&
                              !isCorrectiveAction &&
                              !isJigFixture &&
                              !isEightD &&
                              !isAllotment &&
                              !isJobSetup &&
                              !isLpa &&
                              !isRobotControls &&
                              !isRobotManual && (
                                <th className="p-3 border-b">
                                  {isPreOp ? "Operator" : "Shift Incharge"}
                                </th>
                              )}
                            {(isPreOp || isLevel1) && (
                              <th className="p-3 border-b">
                                {isPreOp ? "Shift Incharge" : "PE Status"}
                              </th>
                            )}
                            {isFourM && <th className="p-3 border-b">HOD Status</th>}
                            {isSignificantEvent && <th className="p-3 border-b">HOF Status</th>}
                            {isToolChange && (
                              <>
                                <th className="p-3 border-b">Tool Changed By</th>
                                <th className="p-3 border-b">QC Status</th>
                              </>
                            )}
                            {isDailyProduction && (
                              <>
                                <th className="p-3 border-b">Shift Incharge</th>
                                <th className="p-3 border-b">Approvals (QC / PE / HOF)</th>
                              </>
                            )}
                            <th className="p-3 border-b text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recordsList.map((rec) => {
                            const isPeApproved = /^Approved\s*\(/i.test(rec.peSignature || "");
                            const isHodApproved = /^Approved\s*\(/i.test(rec.hodSign || "");
                            const isHofApproved = /^Approved\s*\(/i.test(rec.prodnHofSign || "");
                            const isQcVerified =
                              Boolean(rec.verifiedByQcSignature) &&
                              rec.verifiedByQcSignature.toLowerCase() !== "pending";

                            const isDprSigned = (val) =>
                              Boolean(val) &&
                              val.trim() !== "" &&
                              val.trim().toLowerCase() !== "pending";

                            return (
                              <tr
                                key={rec.key}
                                onClick={() => setSelectedRecord(rec)}
                                className="hover:bg-orange-50 border-b cursor-pointer transition-colors"
                              >
                                <td className="p-3 font-bold text-gray-900">
                                  {isJigFixture ? rec.lineCode || rec.machineNo || "-" : rec.machineNo}
                                </td>
                                                                {isJigFixture && <td className="p-3">{rec.lineCode || "-"}</td>}
                                {(isPreOp || isLevel1 || isSignificantEvent || isToolChange) && (
                                  <td className="p-3">{rec.opNo || "-"}</td>
                                )}
                                {(isFourM ||
                                  isSignificantEvent ||
                                  isToolChange ||
                                  isDailyProduction ||
                                  isBreakdown ||
                                  isEightD ||
                                  isAllotment ||
                                  isJobSetup ||
                                  isRobotManual) && (
                                  <td className="p-3 font-bold text-orange-600">
                                    Shift {rec.shift}
                                  </td>
                                )}
                                {isSignificantEvent && (
                                  <td className="p-3 max-w-[220px] truncate">{rec.event || "-"}</td>
                                )}
                                {isToolChange && (
                                  <td className="p-3 max-w-[220px] truncate">
                                    {rec.toolDescription || "-"}
                                  </td>
                                )}
                                {isAirGap && (
                                  <>
                                    <td className="p-3">{rec.masterUniqueId || "-"}</td>
                                    <td className="p-3">{rec.errorProofNo || "-"}</td>
                                    <td className="p-3 font-bold text-orange-600">
                                      {rec.shifts?.length > 0
                                        ? rec.shifts.map((s) => `Shift ${s}`).join(", ")
                                        : "-"}
                                    </td>
                                  </>
                                )}
                                <td className="p-3">{rec.partName || "-"}</td>
                                {isIdleTime && (
                                  <>
                                    <td className="p-3 font-semibold">{rec.brakeType || "-"}</td>
                                    <td className="p-3 text-xs font-semibold text-green-700">
                                      {[1, 2, 3]
                                        .map((n) => rec.signatures?.[`shift${n}`] || "-")
                                        .join(" / ")}
                                    </td>
                                    <td className="p-3 text-xs font-semibold text-gray-700">
                                      {[1, 2, 3]
                                        .map((n) => rec.peSign?.[`shift${n}`] || "Pending")
                                        .join(" / ")}
                                    </td>
                                  </>
                                )}
                                {isBreakdown && (
                                  <>
                                    <td className="p-3 max-w-[220px] truncate">
                                      {rec.failureDescription || "-"}
                                    </td>
                                    <td className="p-3 font-semibold text-orange-600">
                                      {rec.status || "-"}
                                    </td>
                                  </>
                                )}
                                {isObservation && (
                                  <>
                                    <td className="p-3">{rec.department || "-"}</td>
                                    <td className="p-3 font-bold">{rec.marksPercentage || "-"}</td>
                                    <td className="p-3 font-semibold text-green-700">
                                      {rec.approvedBy || "Pending"}
                                    </td>
                                  </>
                                )}
                                {isObservationPlan && (
                                  <>
                                    <td className="p-3">{rec.doj || "-"}</td>
                                    <td className="p-3 font-semibold">{rec.items?.length || 0} plans</td>
                                    <td className="p-3 font-semibold text-green-700">
                                      {rec.shiftInchargeSignature || "Pending"}
                                    </td>
                                  </>
                                )}
                                {isCompetency && (
                                  <>
                                    <td className="p-3">{rec.line || "-"}</td>
                                    <td className="p-3 font-bold">{rec.status || "-"}</td>
                                    <td className="p-3 font-semibold text-green-700">
                                      {rec.hodSign || "Pending"}
                                    </td>
                                  </>
                                )}
                                {isJigFixture && (
                                  <>
                                    <td className="p-3">{rec.jfWhdReferenceNo || "-"}</td>
                                    <td className="p-3 font-semibold text-green-700">
                                      {rec.shiftInchargeSignature || "Pending"}
                                    </td>
                                  </>
                                )}
                                {isEightD && (
                                  <>
                                    <td className="p-3">{rec.customer || "-"}</td>
                                    <td className="p-3 font-semibold text-orange-600">
                                      {rec.status || "-"}
                                    </td>
                                  </>
                                )}
                                {isAllotment && (
                                  <>
                                    <td className="p-3">{rec.productEngineer || "-"}</td>
                                    <td className="p-3 font-semibold text-orange-600">
                                      {rec.peStatus || "Pending"}
                                    </td>
                                  </>
                                )}
                                {isJobSetup && (
                                  <>
                                    <td className="p-3">{rec.operationNo || "-"}</td>
                                    <td className="p-3 font-semibold text-orange-600">
                                      {rec.status || "-"}
                                    </td>
                                  </>
                                )}
                                {isLpa && (
                                  <>
                                    <td className="p-3 text-green-700 font-semibold">
                                      {rec.supervisorSignature || "Pending"}
                                    </td>
                                    <td className="p-3 font-semibold">
                                      {rec.hofSignature || "Pending"}
                                    </td>
                                  </>
                                )}
                                {isRobotControls && (
                                  <>
                                    <td className="p-3 text-green-700 font-semibold">
                                      {rec.lineInchargeSignature || "Pending"}
                                    </td>
                                    <td className="p-3 font-semibold">
                                      {rec.hofSignature || "Pending"}
                                    </td>
                                  </>
                                )}
                                {isRobotManual && (
                                  <>
                                    <td className="p-3 text-green-700 font-semibold">
                                      {rec.verifiedBy || "Pending"}
                                    </td>
                                    <td className="p-3 font-semibold">
                                      {rec.approvedBy || "Pending"}
                                    </td>
                                  </>
                                )}
                                {(isErrorProofing || isFourM || isDailyProduction) && (
                                  <td className="p-3 font-semibold text-gray-700">
                                    {rec.items?.length || 0} items
                                  </td>
                                )}
                                {isPreOp && <td className="p-3 text-gray-600">{rec.createdAt}</td>}
                                {!isAirGap &&
                                  !isFourM &&
                                  !isSignificantEvent &&
                                  !isToolChange &&
                                  !isDailyProduction &&
                                  !isIdleTime &&
                                  !isBreakdown &&
                                  !isObservation &&
                                  !isObservationPlan &&
                                  !isCompetency &&
                                  !isCorrectiveAction &&
                                  !isJigFixture &&
                                  !isEightD &&
                                  !isAllotment &&
                                  !isJobSetup &&
                                  !isLpa &&
                                  !isRobotControls &&
                                  !isRobotManual && (
                                    <td className="p-3 text-green-700 font-semibold">
                                      {isPreOp
                                        ? rec.operatorSignature || "Pending"
                                        : rec.shiftInchargeSignature || "Pending"}
                                    </td>
                                  )}
                                {(isPreOp || isLevel1) && (
                                  <td
                                    className={`p-3 font-semibold ${
                                      isPreOp || isPeApproved
                                        ? "text-green-700"
                                        : "text-orange-600"
                                    }`}
                                  >
                                    {isPreOp
                                      ? rec.shiftInchargeSignature || "Pending"
                                      : rec.peSignature || "Pending"}
                                  </td>
                                )}
                                {isFourM && (
                                  <td
                                    className={`p-3 font-semibold ${
                                      isHodApproved ? "text-green-700" : "text-orange-600"
                                    }`}
                                  >
                                    {rec.hodSign || "Pending"}
                                  </td>
                                )}
                                {isSignificantEvent && (
                                  <td
                                    className={`p-3 font-semibold ${
                                      isHofApproved ? "text-green-700" : "text-orange-600"
                                    }`}
                                  >
                                    {rec.prodnHofSign || "Pending"}
                                  </td>
                                )}
                                {isToolChange && (
                                  <>
                                    <td className="p-3 text-green-700 font-semibold">
                                      {rec.toolChangedBySignature || "Pending"}
                                    </td>
                                    <td
                                      className={`p-3 font-semibold ${
                                        isQcVerified ? "text-green-700" : "text-orange-600"
                                      }`}
                                    >
                                      {isQcVerified
                                        ? `Verified (${rec.verifiedByQcSignature})`
                                        : `Pending${rec.assignedQc ? ` [${rec.assignedQc}]` : ""}`}
                                    </td>
                                  </>
                                )}
                                {isDailyProduction && (
                                  <>
                                    <td className="p-3 font-semibold text-gray-800">
                                      {rec.shiftInchargeName || "-"}
                                    </td>
                                    <td className="p-3 text-xs font-bold">
                                      <span
                                        className={
                                          isDprSigned(rec.signSupervisorQuality)
                                            ? "text-green-700"
                                            : "text-orange-600"
                                        }
                                      >
                                        QC: {isDprSigned(rec.signSupervisorQuality) ? "✓" : "Pending"}
                                      </span>
                                      {" | "}
                                      <span
                                        className={
                                          isDprSigned(rec.signProductionEngineer)
                                            ? "text-green-700"
                                            : "text-orange-600"
                                        }
                                      >
                                        PE: {isDprSigned(rec.signProductionEngineer) ? "✓" : "Pending"}
                                      </span>
                                      {" | "}
                                      <span
                                        className={
                                          isDprSigned(rec.signHofProduction)
                                            ? "text-green-700"
                                            : "text-orange-600"
                                        }
                                      >
                                        HOF: {isDprSigned(rec.signHofProduction) ? "✓" : "Pending"}
                                      </span>
                                    </td>
                                  </>
                                )}
                                <td className="p-3 text-center whitespace-nowrap">
                                  {RECORD_PDF_FORMS.includes(activeEditForm.id) && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDownloadRecordPdf(rec);
                                      }}
                                      className="inline-flex items-center gap-1 bg-[#2d2d2d] hover:bg-gray-700 text-white px-3 py-1.5 rounded text-xs font-bold uppercase mr-2"
                                    >
                                      <FileDown className="w-3.5 h-3.5" /> PDF
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedRecord(rec);
                                    }}
                                    className="inline-flex items-center gap-1 bg-gray-800 hover:bg-[#ff9100] text-white px-3 py-1.5 rounded text-xs font-bold uppercase"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" /> Edit
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              ) : (
                /* Step 3: Edit Selected Record Form */
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-3 border-b">
                    <button
                      type="button"
                      onClick={() => setSelectedRecord(null)}
                      className="flex items-center gap-1.5 text-xs font-bold uppercase text-gray-600 hover:text-gray-900 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" /> Back to List
                    </button>

                    <div className="flex flex-wrap gap-4 text-xs font-bold text-gray-700">
                      <span>LINE: {selectedRecord.lineCode}</span>
                      {!isErrorProofing &&
                        !isDailyProduction &&
                        !isIdleTime &&
                        !isObservation &&
                        !isObservationPlan &&
                        !isCompetency &&
                        !isCorrectiveAction &&
                        !isJigFixture &&
                        !isEightD &&
                        !isAllotment &&
                        !isJobSetup &&
                        !isLpa &&
                        !isRobotManual && <span>M/C: {selectedRecord.machineNo}</span>}
                      {(isFourM ||
                        isSignificantEvent ||
                        isToolChange ||
                        isDailyProduction ||
                        isBreakdown ||
                        isEightD ||
                        isAllotment ||
                        isJobSetup ||
                        isRobotManual) && <span>SHIFT: {selectedRecord.shift}</span>}
                      <span>
                        {isObservation
                          ? `EMP: ${selectedRecord.employeeName}`
                          : isObservationPlan
                          ? `EMP: ${selectedRecord.empName}`
                          : isCompetency
                          ? `EMP: ${selectedRecord.name}`
                          : `PART: ${selectedRecord.partName}`}
                      </span>
                    </div>
                  </div>

                  {/* Editable Header Fields */}
                  {isEightD ? (
                    <EightDEditForm record={selectedRecord} setRecord={setSelectedRecord} />
                  ) : isJobSetup ? (
                    <JobSetupEditForm record={selectedRecord} setRecord={setSelectedRecord} />
                  ) : isJigFixture ? (
                    <JigFixtureEditForm record={selectedRecord} setRecord={setSelectedRecord} />
                  ) : isAirGap ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Master Unique ID
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.masterUniqueId || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              masterUniqueId: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Error Proof No
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.errorProofNo || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              errorProofNo: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isFourM ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          HOD Signature
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.hodSign || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, hodSign: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isObservationPlan ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Employee Name
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.empName || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, empName: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Shift Incharge Signature
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.shiftInchargeSignature || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              shiftInchargeSignature: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isSignificantEvent ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            OP No
                          </label>
                          <select
                            value={selectedRecord.opNo || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, opNo: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          >
                            <option value="">Select OP</option>
                            {["20", "30", "40", "50", "60", "70"].map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            From Time
                          </label>
                          <input
                            type="time"
                            value={selectedRecord.fromTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, fromTime: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            To Time
                          </label>
                          <input
                            type="time"
                            value={selectedRecord.toTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, toTime: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Event
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.event || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, event: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Prodn Incharge
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.prodnIncharge || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                prodnIncharge: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            QC Incharge
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.qcIncharge || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, qcIncharge: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Prodn HOF Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.prodnHofSign || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                prodnHofSign: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </>
                  ) : isToolChange ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            OP No
                          </label>
                          <select
                            value={selectedRecord.opNo || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, opNo: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          >
                            <option value="">Select OP</option>
                            {["20", "30", "40", "50", "60", "70"].map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Shift
                          </label>
                          <select
                            value={selectedRecord.shift || "I"}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, shift: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          >
                            <option value="I">I</option>
                            <option value="II">II</option>
                            <option value="III">III</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            From Time
                          </label>
                          <input
                            type="time"
                            value={selectedRecord.fromTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, fromTime: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            To Time
                          </label>
                          <input
                            type="time"
                            value={selectedRecord.toTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, toTime: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Part Traceability
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.partTraceability || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                partTraceability: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Tool Description
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.toolDescription || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                toolDescription: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Tool Changed By
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.toolChangedBySignature || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                toolChangedBySignature: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Assigned QC
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.assignedQc || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, assignedQc: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Verified By QC
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.verifiedByQcSignature || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                verifiedByQcSignature: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </>
                  ) : isDailyProduction ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Shift Incharge Name
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.shiftInchargeName || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                shiftInchargeName: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Part Traceability
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.partTraceabilityMachining || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                partTraceabilityMachining: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Assigned QC
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.assignedQc || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, assignedQc: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Assigned PE
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.assignedPe || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, assignedPe: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Assigned HOF
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.assignedHof || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, assignedHof: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Supervisor (Production) Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.signSupervisorProduction || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                signSupervisorProduction: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Supervisor (Quality) Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.signSupervisorQuality || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                signSupervisorQuality: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Production Engineer Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.signProductionEngineer || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                signProductionEngineer: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            HOF - Production Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.signHofProduction || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                signHofProduction: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </>
                  ) : isIdleTime ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Brake Type (ABS / NABS)
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.brakeType || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, brakeType: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isBreakdown ? (
                    <div className="space-y-4 mb-4">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Plant Name
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.plantName || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, plantName: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Machine No
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.machineNo || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, machineNo: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Shift
                          </label>
                          <select
                            value={selectedRecord.shift || "I"}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, shift: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          >
                            <option value="I">I</option>
                            <option value="II">II</option>
                            <option value="III">III</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Report Time
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.reportTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, reportTime: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="flex gap-6 items-center">
                        <label className="flex items-center gap-2 text-xs font-bold text-gray-700 uppercase">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedRecord.categoryMechanical)}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                categoryMechanical: e.target.checked,
                              }))
                            }
                          />
                          Mechanical
                        </label>
                        <label className="flex items-center gap-2 text-xs font-bold text-gray-700 uppercase">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedRecord.categoryElectrical)}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                categoryElectrical: e.target.checked,
                              }))
                            }
                          />
                          Electrical
                        </label>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Failure Description
                          </label>
                          <textarea
                            rows={2}
                            value={selectedRecord.failureDescription || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                failureDescription: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Incharge Signature
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.inchargeSignature || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                inchargeSignature: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Observation Start Time
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.observationStartTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                observationStartTime: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Observation Description
                          </label>
                          <textarea
                            rows={2}
                            value={selectedRecord.observationDescription || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                observationDescription: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Corrective Action Type
                          </label>
                          <select
                            value={selectedRecord.correctiveActionType || "Electrical"}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                correctiveActionType: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          >
                            <option value="Electrical">Electrical</option>
                            <option value="Mechanical">Mechanical</option>
                            <option value="Service">Service</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Corrective Action Description
                          </label>
                          <textarea
                            rows={2}
                            value={selectedRecord.correctiveActionDescription || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                correctiveActionDescription: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Work Completed Date
                          </label>
                          <input
                            type="date"
                            value={selectedRecord.workCompletedDate || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                workCompletedDate: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Work Completed Time
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.workCompletedTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                workCompletedTime: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Assigned PE (Work)
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.assignedPeWork || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                assignedPeWork: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Work Completed PE Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.workCompletedSignature || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                workCompletedSignature: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Performance Date
                          </label>
                          <input
                            type="date"
                            value={selectedRecord.performanceReportDate || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                performanceReportDate: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Performance Time
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.performanceReportTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                performanceReportTime: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Assigned PE (Perf)
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.assignedPePerformance || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                assignedPePerformance: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Performance PE Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.performanceReportSignature || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                performanceReportSignature: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Details of OT
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.timeLossDetailsOt || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              timeLossDetailsOt: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isObservation ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Employee Name
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.employeeName || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, employeeName: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Department
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.department || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, department: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Marks %
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.marksPercentage || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              marksPercentage: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Reviewed By
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.reviewedBy || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, reviewedBy: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Approved By
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.approvedBy || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, approvedBy: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Operator Feedback
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.operatorFeedback || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              operatorFeedback: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isCompetency ? (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Employee Name
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.name || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, name: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Qualification
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.qualification || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              qualification: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Line
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.line || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, line: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Status
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.status || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, status: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Written Mark
                        </label>
                        <input
                          type="number"
                          value={selectedRecord.writtenExamMark ?? ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              writtenExamMark: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Practical Mark
                        </label>
                        <input
                          type="number"
                          value={selectedRecord.practicalExamMark ?? ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              practicalExamMark: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Incharge Sign
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.inchargeSign || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, inchargeSign: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          HOD Sign
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.hodSign || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, hodSign: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isJigFixture ? (
                    <div className="space-y-4 mb-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Department / Section
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.departmentSection || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                departmentSection: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            JF/WHD Reference No
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.jfWhdReferenceNo || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                jfWhdReferenceNo: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Shift Time
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.shiftTime || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, shiftTime: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Nature of Problem
                          </label>
                          <textarea
                            rows={2}
                            value={selectedRecord.natureOfProblem || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                natureOfProblem: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Action Taken Details
                          </label>
                          <textarea
                            rows={2}
                            value={selectedRecord.actionTakenDetails || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                actionTakenDetails: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Action Taken By
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.actionTakenBy || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                actionTakenBy: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Time Lost
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.timeLost || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, timeLost: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Shift Incharge Signature
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.shiftInchargeSignature || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                shiftInchargeSignature: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </div>
                  ) : isEightD ? (
                    <div className="space-y-4 mb-4">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Customer
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.customer || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, customer: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Part Name
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.partName || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, partName: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Part No
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.partNo || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, partNo: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Category
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.category || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, category: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Problem Description
                        </label>
                        <textarea
                          rows={2}
                          value={selectedRecord.problemDescription || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              problemDescription: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Shift Incharge Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.signShiftIncharge || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                signShiftIncharge: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            QC Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.signQualityHead || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                signQualityHead: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            PE Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.signProductionHead || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                signProductionHead: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            HOF Sign
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.signHofProduction || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                signHofProduction: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </div>
                  ) : isAllotment ? (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Shift
                        </label>
                        <select
                          value={selectedRecord.shift || "1"}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, shift: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        >
                          <option value="1">1</option>
                          <option value="2">2</option>
                          <option value="3">3</option>
                        </select>
                      </div>
                      {["oprNo1", "oprNo2", "oprNo3", "oprNo4", "oprNo5"].map((field, i) => (
                        <div key={field}>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Operator {i + 1}
                          </label>
                          <input
                            type="text"
                            value={selectedRecord[field] || ""}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, [field]: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      ))}
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Pro Qty
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.proQty || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, proQty: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Inc No
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.incNo || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, incNo: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Product Engineer
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.productEngineer || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              productEngineer: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          PE Status
                        </label>
                        <select
                          value={selectedRecord.peStatus || "Pending"}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, peStatus: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Approved">Approved</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          PE Signature
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.peSignature || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, peSignature: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isJobSetup ? (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Shift
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.shift || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, shift: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Setter Name
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.setterName || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, setterName: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Setting Time
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.settingTime || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, settingTime: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Total Time
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.totalTime || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, totalTime: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Inspector Sign
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.signInspector || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              signInspector: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Shift Incharge Sign
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.signShiftIncharge || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              signShiftIncharge: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          HOF-INSPN Sign
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.signHofInspection || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              signHofInspection: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          HOF-PRODN Sign
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.signHofProduction || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              signHofProduction: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isLpa ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Supervisor Signature
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.supervisorSignature || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              supervisorSignature: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          HOF Signature
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.hofSignature || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, hofSignature: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isRobotControls ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Line Incharge Signature
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.lineInchargeSignature || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              lineInchargeSignature: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          HOF Signature
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.hofSignature || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, hofSignature: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isRobotManual ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Verified By
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.verifiedBy || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, verifiedBy: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Approved By
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.approvedBy || ""}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({ ...prev, approvedBy: e.target.value }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>
                    </div>
                  ) : isCorrectiveAction ? null : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                      {!isErrorProofing && (
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            OP No
                          </label>
                          <select
                            value={selectedRecord.opNo}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({ ...prev, opNo: e.target.value }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          >
                            <option value="">Select OP</option>
                            {(isPreOp
                              ? ["20", "30", "40", "50", "60", "70"]
                              : ["20", "30", "40", "50"]
                            ).map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {isPreOp && (
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Operator Signature
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.operatorSignature}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                operatorSignature: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                          Shift Incharge Signature
                        </label>
                        <input
                          type="text"
                          value={selectedRecord.shiftInchargeSignature}
                          onChange={(e) =>
                            setSelectedRecord((prev) => ({
                              ...prev,
                              shiftInchargeSignature: e.target.value,
                            }))
                          }
                          className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                        />
                      </div>

                      {isLevel1 && (
                        <div>
                          <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                            Product Engineer Signature
                          </label>
                          <input
                            type="text"
                            value={selectedRecord.peSignature}
                            onChange={(e) =>
                              setSelectedRecord((prev) => ({
                                ...prev,
                                peSignature: e.target.value,
                              }))
                            }
                            className="w-full border border-gray-300 p-2 rounded text-sm font-semibold"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Editable Parameters Table */}
                  <div className="overflow-x-auto">
                    {isPreOp && (
                      <table className="w-full border-collapse border border-gray-800 text-sm text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">Sl</th>
                            <th className="border border-gray-800 p-2 text-left">Parameter</th>
                            <th className="border border-gray-800 p-2">Specification</th>
                            <th className="border border-gray-800 p-2 w-24">Condition</th>
                            <th className="border border-gray-800 p-2 w-40">Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => {
                            const meta = PRE_OP_PARAM_META[item.slNo] || {
                              label: `Param ${item.slNo}`,
                              specEditable: false,
                            };
                            return (
                              <tr key={item.id}>
                                <td className="border border-gray-800 p-2 font-medium">
                                  {item.slNo}
                                </td>
                                <td className="border border-gray-800 p-2 text-left font-medium">
                                  {meta.label}
                                </td>
                                <td className="border border-gray-800 p-1">
                                  {meta.specEditable ? (
                                    <input
                                      type="text"
                                      value={item.specification}
                                      onChange={(e) =>
                                        handleItemChange(item.id, "specification", e.target.value)
                                      }
                                      className="w-full text-center border border-gray-300 rounded py-1 px-2 text-sm"
                                    />
                                  ) : (
                                    <span className="text-gray-600">
                                      {item.specification || "-"}
                                    </span>
                                  )}
                                </td>
                                <td className="border border-gray-800 p-2 bg-gray-50 font-semibold text-gray-600">
                                  {item.subRow || "-"}
                                </td>
                                <td className="border border-gray-800 p-1">
                                  {[5, 6, 7].includes(item.slNo) ? (
                                    <select
                                      value={item.value}
                                      onChange={(e) =>
                                        handleItemChange(item.id, "value", e.target.value)
                                      }
                                      className="w-full text-center border border-gray-300 rounded py-1"
                                    >
                                      <option value=""></option>
                                      <option value="MIN">MIN</option>
                                      <option value="MID">MID</option>
                                      <option value="MAX">MAX</option>
                                    </select>
                                  ) : [4, 10, 11, 12].includes(item.slNo) ? (
                                    <select
                                      value={item.value}
                                      onChange={(e) =>
                                        handleItemChange(item.id, "value", e.target.value)
                                      }
                                      className="w-full text-center border border-gray-300 rounded py-1"
                                    >
                                      <option value=""></option>
                                      <option value="OK">OK</option>
                                      <option value="NOT OK">NOT OK</option>
                                    </select>
                                  ) : (
                                    <input
                                      type="text"
                                      value={item.value}
                                      onChange={(e) =>
                                        handleItemChange(item.id, "value", e.target.value)
                                      }
                                      className="w-full text-center border border-gray-300 rounded py-1 px-2"
                                    />
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}

                    {isLevel1 && (
                      <table className="w-full border-collapse border border-gray-800 text-sm text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">Sl</th>
                            <th className="border border-gray-800 p-2 text-left">
                              Checking Parameters
                            </th>
                            <th className="border border-gray-800 p-2 text-left">
                              Specification
                            </th>
                            <th className="border border-gray-800 p-2 w-36">Check Method</th>
                            <th className="border border-gray-800 p-2 w-36">Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">{item.slNo}</td>
                              <td className="border border-gray-800 p-2 text-left font-medium">
                                {item.parameterName}
                              </td>
                              <td className="border border-gray-800 p-2 text-left text-gray-700 whitespace-pre-line">
                                {item.specification}
                              </td>
                              <td className="border border-gray-800 p-2 text-gray-700">
                                {item.checkMethod}
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.value}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "value", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1.5 font-bold"
                                >
                                  <option value=""></option>
                                  <option value="OK">OK</option>
                                  <option value="NOT OK">NOT OK</option>
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isErrorProofing && (
                      <table className="w-full border-collapse border border-gray-800 text-sm text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">Sl</th>
                            <th className="border border-gray-800 p-2 w-36">Machine No</th>
                            <th className="border border-gray-800 p-2 w-40">Error Proof No</th>
                            <th className="border border-gray-800 p-2 text-left">Error Proof Name</th>
                            <th className="border border-gray-800 p-2 w-28">Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item, idx) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">
                                {item.slNo || idx + 1}
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.machineNo}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "machineNo", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-2 text-sm"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.errorProofNo}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "errorProofNo", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-2 text-sm"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.errorProofName}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "errorProofName", e.target.value)
                                  }
                                  className="w-full text-left border border-gray-300 rounded py-1 px-2 text-sm"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.value}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "value", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1.5 font-bold"
                                >
                                  <option value=""></option>
                                  <option value="✓">✓</option>
                                  <option value="X">X</option>
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isAirGap && (
                      <table className="w-full border-collapse border border-gray-800 text-sm text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 text-left">
                              Parameter (Master Position)
                            </th>
                            <th className="border border-gray-800 p-2 text-left">
                              Expected Status
                            </th>
                            {["I", "II", "III"].map((shift) => (
                              <th key={shift} className="border border-gray-800 p-2 w-28">
                                Shift {shift}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {getAirGapMatrix().map((row, idx) => (
                            <tr key={idx}>
                              <td className="border border-gray-800 p-2 text-left font-medium">
                                {row.parameter}
                              </td>
                              <td className="border border-gray-800 p-2 text-left text-gray-700">
                                {row.expectedStatus}
                              </td>
                              {["I", "II", "III"].map((shift) => {
                                const shiftItem = row.shifts[shift];
                                return (
                                  <td key={shift} className="border border-gray-800 p-1">
                                    {shiftItem ? (
                                      <select
                                        value={shiftItem.status}
                                        onChange={(e) =>
                                          handleItemChange(shiftItem.id, "status", e.target.value)
                                        }
                                        className="w-full text-center border border-gray-300 rounded py-1.5 font-bold"
                                      >
                                        <option value=""></option>
                                        <option value="✓">✓</option>
                                        <option value="X">X</option>
                                      </select>
                                    ) : (
                                      <span className="text-gray-400 text-xs">-</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}

                          <tr className="bg-gray-50">
                            <td
                              colSpan={2}
                              className="border border-gray-800 p-2 text-left font-bold text-gray-700"
                            >
                              Line Incharge Signature
                            </td>
                            {["I", "II", "III"].map((shift) => {
                              const hasShift = selectedRecord.shifts?.includes(shift);
                              return (
                                <td key={shift} className="border border-gray-800 p-1">
                                  {hasShift ? (
                                    <input
                                      type="text"
                                      value={selectedRecord.lineInchargeSignatures?.[shift] || ""}
                                      onChange={(e) =>
                                        handleAirGapSignatureChange(
                                          "lineInchargeSignatures",
                                          shift,
                                          e.target.value
                                        )
                                      }
                                      className="w-full text-center border border-gray-300 rounded py-1 px-1.5 text-xs font-semibold"
                                    />
                                  ) : (
                                    <span className="text-gray-400 text-xs">-</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>

                          <tr className="bg-gray-50">
                            <td
                              colSpan={2}
                              className="border border-gray-800 p-2 text-left font-bold text-gray-700"
                            >
                              Shift Production Incharge Signature (PE)
                            </td>
                            {["I", "II", "III"].map((shift) => {
                              const hasShift = selectedRecord.shifts?.includes(shift);
                              return (
                                <td key={shift} className="border border-gray-800 p-1">
                                  {hasShift ? (
                                    <input
                                      type="text"
                                      value={selectedRecord.productionSignatures?.[shift] || ""}
                                      onChange={(e) =>
                                        handleAirGapSignatureChange(
                                          "productionSignatures",
                                          shift,
                                          e.target.value
                                        )
                                      }
                                      className="w-full text-center border border-gray-300 rounded py-1 px-1.5 text-xs font-semibold"
                                    />
                                  ) : (
                                    <span className="text-gray-400 text-xs">-</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        </tbody>
                      </table>
                    )}

                    {isFourM && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-10">Sl</th>
                            <th className="border border-gray-800 p-2 w-28">Type of 4M</th>
                            <th className="border border-gray-800 p-2 text-left min-w-[180px]">
                              Description
                            </th>
                            <th className="border border-gray-800 p-2 w-16">First Part</th>
                            <th className="border border-gray-800 p-2 w-16">Last Part</th>
                            <th className="border border-gray-800 p-2 w-20">Insp. Freq</th>
                            <th className="border border-gray-800 p-2 w-16">Retro</th>
                            <th className="border border-gray-800 p-2 w-20">Quarantine</th>
                            <th className="border border-gray-800 p-2 w-16">Part ID</th>
                            <th className="border border-gray-800 p-2 w-20">Int. Comm</th>
                            <th className="border border-gray-800 p-2 w-28">Incharge Sign</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item, idx) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">
                                {item.slNo || idx + 1}
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.typeOf4M}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "typeOf4M", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-semibold"
                                >
                                  <option value="">Select</option>
                                  <option value="Man">Man</option>
                                  <option value="Machine">Machine</option>
                                  <option value="Method">Method</option>
                                  <option value="Material">Material</option>
                                </select>
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "description", e.target.value)
                                  }
                                  className="w-full text-left border border-gray-300 rounded py-1 px-2"
                                />
                              </td>
                              {["firstPart", "lastPart"].map((field) => (
                                <td key={field} className="border border-gray-800 p-1">
                                  <select
                                    value={item[field]}
                                    onChange={(e) =>
                                      handleItemChange(item.id, field, e.target.value)
                                    }
                                    className="w-full text-center border border-gray-300 rounded py-1 font-bold"
                                  >
                                    <option value=""></option>
                                    <option value="✓">✓</option>
                                    <option value="X">X</option>
                                  </select>
                                </td>
                              ))}
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.inspectionFrequency}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "inspectionFrequency", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-bold"
                                >
                                  <option value=""></option>
                                  <option value="N">N</option>
                                  <option value="I">I</option>
                                </select>
                              </td>
                              {[
                                "retroChecking",
                                "quarantine",
                                "partIdentification",
                                "internalCommunication",
                              ].map((field) => (
                                <td key={field} className="border border-gray-800 p-1">
                                  <select
                                    value={item[field]}
                                    onChange={(e) =>
                                      handleItemChange(item.id, field, e.target.value)
                                    }
                                    className="w-full text-center border border-gray-300 rounded py-1 font-bold"
                                  >
                                    <option value=""></option>
                                    <option value="✓">✓</option>
                                    <option value="X">X</option>
                                  </select>
                                </td>
                              ))}
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.inchargeSign}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "inchargeSign", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1.5 font-semibold"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isSignificantEvent && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th rowSpan={2} className="border border-gray-800 p-2 w-44">
                              Control Spec
                            </th>
                            <th rowSpan={2} className="border border-gray-800 p-2 w-40">
                              Inspection Gauge
                            </th>
                            <th colSpan={3} className="border border-gray-800 p-1 bg-gray-200">
                              Before Occurrence
                            </th>
                            <th colSpan={3} className="border border-gray-800 p-1 bg-gray-200">
                              After Correction
                            </th>
                          </tr>
                          <tr className="bg-gray-50">
                            <th className="border border-gray-800 p-1">Part 1</th>
                            <th className="border border-gray-800 p-1">Part 2</th>
                            <th className="border border-gray-800 p-1">Part 3</th>
                            <th className="border border-gray-800 p-1">Part 1</th>
                            <th className="border border-gray-800 p-1">Part 2</th>
                            <th className="border border-gray-800 p-1">Part 3</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="bg-gray-50">
                            <td colSpan={2} className="border border-gray-800 p-2 text-left font-bold">
                              1) Part Traceability - Casting
                            </td>
                            {[
                              "castingBeforePart1",
                              "castingBeforePart2",
                              "castingBeforePart3",
                              "castingAfterPart1",
                              "castingAfterPart2",
                              "castingAfterPart3",
                            ].map((field) => (
                              <td key={field} className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={selectedRecord[field] || ""}
                                  onChange={(e) =>
                                    setSelectedRecord((prev) => ({
                                      ...prev,
                                      [field]: e.target.value,
                                    }))
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                            ))}
                          </tr>
                          <tr className="bg-gray-50">
                            <td colSpan={2} className="border border-gray-800 p-2 text-left font-bold">
                              2) Part Traceability - Machining
                            </td>
                            {[
                              "machiningBeforePart1",
                              "machiningBeforePart2",
                              "machiningBeforePart3",
                              "machiningAfterPart1",
                              "machiningAfterPart2",
                              "machiningAfterPart3",
                            ].map((field) => (
                              <td key={field} className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={selectedRecord[field] || ""}
                                  onChange={(e) =>
                                    setSelectedRecord((prev) => ({
                                      ...prev,
                                      [field]: e.target.value,
                                    }))
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                            ))}
                          </tr>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.controlSpec}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "controlSpec", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1.5"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.inspectionGauge}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "inspectionGauge", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1.5"
                                />
                              </td>
                              {[
                                "beforePart1",
                                "beforePart2",
                                "beforePart3",
                                "afterPart1",
                                "afterPart2",
                                "afterPart3",
                              ].map((field) => (
                                <td key={field} className="border border-gray-800 p-1">
                                  <input
                                    type="text"
                                    value={item[field] || ""}
                                    onChange={(e) =>
                                      handleItemChange(item.id, field, e.target.value)
                                    }
                                    className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isToolChange && (
                      <table className="w-full border-collapse border border-gray-800 text-sm text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">Sl</th>
                            <th className="border border-gray-800 p-2 w-36">Type</th>
                            <th className="border border-gray-800 p-2">Control Spec</th>
                            <th className="border border-gray-800 p-2 w-28">Units</th>
                            <th className="border border-gray-800 p-2 w-32">Before</th>
                            <th className="border border-gray-800 p-2 w-32">After</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item, idx) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">
                                {item.slNo || idx + 1}
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.unitType || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "unitType", e.target.value)
                                  }
                                  placeholder="e.g. Dia"
                                  className="w-full text-center border border-gray-300 rounded py-1 px-2 text-sm"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.controlSpec || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "controlSpec", e.target.value)
                                  }
                                  placeholder="e.g. 100.5 ± 5.3"
                                  className="w-full text-center border border-gray-300 rounded py-1 px-2 text-sm"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.units || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "units", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 text-sm"
                                >
                                  <option value="">Select</option>
                                  <option value="mm">mm</option>
                                  <option value="cm">cm</option>
                                  <option value="radians">radians</option>
                                </select>
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.beforeValue || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "beforeValue", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-2 text-sm"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.afterValue || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "afterValue", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-2 text-sm"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isDailyProduction && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center min-w-[1300px]">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-24">M/C No</th>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-24">M/C Name</th>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-36">Part Name / No</th>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-32">Op Description</th>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-28">Operator</th>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-16">Prod</th>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-16">Acc</th>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-20">Hold</th>
                            <th colSpan={4} className="border border-gray-800 p-1 bg-gray-200">
                              Reason for Hold
                            </th>
                            <th rowSpan={2} className="border border-gray-800 p-1.5 w-36">
                              M/C Stop Reason
                            </th>
                            <th colSpan={2} className="border border-gray-800 p-1 bg-gray-200">
                              Time
                            </th>
                          </tr>
                          <tr className="bg-gray-50">
                            <th className="border border-gray-800 p-1 w-24">Casting</th>
                            <th className="border border-gray-800 p-1 w-14">Qty</th>
                            <th className="border border-gray-800 p-1 w-24">Machining</th>
                            <th className="border border-gray-800 p-1 w-14">Qty</th>
                            <th className="border border-gray-800 p-1 w-20">From</th>
                            <th className="border border-gray-800 p-1 w-20">To</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.machineNo || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "machineNo", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.machineName || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "machineName", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.partNameNo || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "partNameNo", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.operationDescription || ""}
                                  onChange={(e) =>
                                    handleItemChange(
                                      item.id,
                                      "operationDescription",
                                      e.target.value
                                    )
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.operatorName || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "operatorName", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="number"
                                  value={item.produced}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "produced", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="number"
                                  value={item.accepted}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "accepted", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.holdNonConformance || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "holdNonConformance", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.castingReason || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "castingReason", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="number"
                                  value={item.castingQty}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "castingQty", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.machiningReason || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "machiningReason", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="number"
                                  value={item.machiningQty}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "machiningQty", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.mcStopTimeReason || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "mcStopTimeReason", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="time"
                                  value={item.timeFrom || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "timeFrom", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-0.5"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="time"
                                  value={item.timeTo || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "timeTo", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-0.5"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isIdleTime && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 text-left">Parameter</th>
                            <th className="border border-gray-800 p-2 w-32">Shift I</th>
                            <th className="border border-gray-800 p-2 w-32">Shift II</th>
                            <th className="border border-gray-800 p-2 w-32">Shift III</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            { label: "Capacity Qty (Sets)", group: "capacity" },
                            { label: "Actual Prod Qty (LH)", group: "actualProd", sub: "lh" },
                            { label: "Actual Prod Qty (RH)", group: "actualProd", sub: "rh" },
                            { label: "No of Manpower", group: "manpower" },
                          ].map((row) => (
                            <tr key={row.label}>
                              <td className="border border-gray-800 p-2 text-left font-bold bg-gray-50">
                                {row.label}
                              </td>
                              {["shift1", "shift2", "shift3"].map((sh) => {
                                const val = row.sub
                                  ? selectedRecord[row.group]?.[row.sub]?.[sh] ?? ""
                                  : selectedRecord[row.group]?.[sh] ?? "";
                                return (
                                  <td key={sh} className="border border-gray-800 p-1">
                                    <input
                                      type="number"
                                      value={val}
                                      onChange={(e) =>
                                        setSelectedRecord((prev) => ({
                                          ...prev,
                                          [row.group]: row.sub
                                            ? {
                                                ...prev[row.group],
                                                [row.sub]: {
                                                  ...prev[row.group]?.[row.sub],
                                                  [sh]: e.target.value,
                                                },
                                              }
                                            : {
                                                ...prev[row.group],
                                                [sh]: e.target.value,
                                              },
                                        }))
                                      }
                                      className="w-full text-center border border-gray-300 rounded py-1 px-1.5"
                                    />
                                  </td>
                                );
                              })}
                            </tr>
                          ))}

                          {[
                            { label: "Section Incharge Sign", group: "signatures" },
                            { label: "Assigned PE", group: "assignedPe" },
                            { label: "PE Sign", group: "peSign" },
                          ].map((row) => (
                            <tr key={row.label}>
                              <td className="border border-gray-800 p-2 text-left font-bold bg-gray-50">
                                {row.label}
                              </td>
                              {["shift1", "shift2", "shift3"].map((sh) => (
                                <td key={sh} className="border border-gray-800 p-1">
                                  <input
                                    type="text"
                                    value={selectedRecord[row.group]?.[sh] ?? ""}
                                    onChange={(e) =>
                                      setSelectedRecord((prev) => ({
                                        ...prev,
                                        [row.group]: {
                                          ...prev[row.group],
                                          [sh]: e.target.value,
                                        },
                                      }))
                                    }
                                    className="w-full text-center border border-gray-300 rounded py-1 px-1.5"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}

                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 text-left font-medium">
                                {item.id}. [{item.category}] {item.name}
                              </td>
                              {["shift1", "shift2", "shift3"].map((sh) => (
                                <td key={sh} className="border border-gray-800 p-1">
                                  <input
                                    type="number"
                                    step="any"
                                    value={item[sh] ?? ""}
                                    onChange={(e) => handleItemChange(item.id, sh, e.target.value)}
                                    className="w-full text-center border border-gray-300 rounded py-1 px-1.5"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isObservation && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">Sl</th>
                            <th className="border border-gray-800 p-2 text-left">Section</th>
                            <th className="border border-gray-800 p-2 text-left">Parameter</th>
                            <th className="border border-gray-800 p-2 w-36">Rating</th>
                            <th className="border border-gray-800 p-2 w-20">Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">{item.slNo}</td>
                              <td className="border border-gray-800 p-2 text-left text-gray-600">
                                {item.sectionName}
                              </td>
                              <td className="border border-gray-800 p-2 text-left font-medium">
                                {item.parameterText}
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.rating || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "rating", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-semibold"
                                >
                                  <option value="">Select</option>
                                  <option value="followed">Followed</option>
                                  <option value="partiallyFollowed">Partially Followed</option>
                                  <option value="notFollowed">Not Followed</option>
                                  <option value="notAware">Not Aware</option>
                                </select>
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="number"
                                  value={item.score ?? 0}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "score", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isObservationPlan && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-20">Plan No</th>
                            <th className="border border-gray-800 p-2">Plan (Date & Time)</th>
                            <th className="border border-gray-800 p-2 w-48">Actual Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">{item.planNo}</td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="datetime-local"
                                  value={item.planDateTime || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "planDateTime", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-2"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.actualStatus || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "actualStatus", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-bold"
                                >
                                  <option value="">Pending</option>
                                  <option value="COMPLETED">COMPLETED</option>
                                  <option value="NOT COMPLETED">NOT COMPLETED</option>
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isCompetency && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">Q.No</th>
                            <th className="border border-gray-800 p-2 text-left">Question</th>
                            <th className="border border-gray-800 p-2 w-32">Rating</th>
                            <th className="border border-gray-800 p-2 w-20">Mark</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">{item.qNo}</td>
                              <td className="border border-gray-800 p-2 text-left font-medium">
                                {item.questionText}
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.rating || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "rating", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-semibold"
                                >
                                  <option value="">Select</option>
                                  <option value="OK">OK</option>
                                  <option value="PARTIAL">PARTIAL</option>
                                  <option value="NOT OK">NOT OK</option>
                                  <option value="FAIL">FAIL</option>
                                </select>
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="number"
                                  value={item.mark ?? ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "mark", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isCorrectiveAction && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center min-w-[1100px]">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-10">Sl</th>
                            <th className="border border-gray-800 p-2 w-36">Part Name</th>
                            <th className="border border-gray-800 p-2">Problem Description</th>
                            <th className="border border-gray-800 p-2 w-20">Cat (A-E)</th>
                            <th className="border border-gray-800 p-2 w-16">Qty</th>
                            <th className="border border-gray-800 p-2">Root Cause</th>
                            <th className="border border-gray-800 p-2">Corrective Action</th>
                            <th className="border border-gray-800 p-2 w-24">Result</th>
                            <th className="border border-gray-800 p-2 w-28">PE Sign</th>
                            <th className="border border-gray-800 p-2 w-28">Assigned PE</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item, idx) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">{idx + 1}</td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.partName || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "partName", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.problemDescription || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "problemDescription", e.target.value)
                                  }
                                  className="w-full text-left border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.problemCategory || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "problemCategory", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-bold"
                                >
                                  <option value="A">A</option>
                                  <option value="B">B</option>
                                  <option value="C">C</option>
                                  <option value="D">D</option>
                                  <option value="E">E</option>
                                </select>
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="number"
                                  value={item.quantity ?? 1}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "quantity", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.rootCause || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "rootCause", e.target.value)
                                  }
                                  className="w-full text-left border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.correctiveAction || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "correctiveAction", e.target.value)
                                  }
                                  className="w-full text-left border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.result || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "result", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.operatorSignature || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "operatorSignature", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.shiftInchargeSignature || ""}
                                  onChange={(e) =>
                                    handleItemChange(
                                      item.id,
                                      "shiftInchargeSignature",
                                      e.target.value
                                    )
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 px-1"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isLpa && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">S.No</th>
                            <th className="border border-gray-800 p-2 text-left">Check Point</th>
                            <th className="border border-gray-800 p-2 w-28">Status</th>
                            <th className="border border-gray-800 p-2 w-48">Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">{item.sNo}</td>
                              <td className="border border-gray-800 p-2 text-left">{item.checkPoint}</td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.status || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "status", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-bold"
                                >
                                  <option value=""></option>
                                  <option value="✓">✓</option>
                                  <option value="X">X</option>
                                  <option value="CA">CA</option>
                                  <option value="NA">NA</option>
                                </select>
                              </td>
                              <td className="border border-gray-800 p-1">
                                <input
                                  type="text"
                                  value={item.remarks || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "remarks", e.target.value)
                                  }
                                  className="w-full text-left border border-gray-300 rounded py-1 px-2"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isRobotControls && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">S.No</th>
                            <th className="border border-gray-800 p-2 text-left">
                              Checking Parameter
                            </th>
                            <th className="border border-gray-800 p-2 text-left">Specification</th>
                            <th className="border border-gray-800 p-2 w-28">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">{item.sNo}</td>
                              <td className="border border-gray-800 p-2 text-left">
                                {item.checkingParameter}
                              </td>
                              <td className="border border-gray-800 p-2 text-left">
                                {item.specification}
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.status || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "status", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-bold"
                                >
                                  <option value=""></option>
                                  <option value="✓">✓</option>
                                  <option value="X">X</option>
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isRobotManual && (
                      <table className="w-full border-collapse border border-gray-800 text-xs text-center">
                        <thead className="bg-gray-100 text-gray-800 font-bold">
                          <tr>
                            <th className="border border-gray-800 p-2 w-12">S.No</th>
                            <th className="border border-gray-800 p-2 w-40">Section</th>
                            <th className="border border-gray-800 p-2 text-left">Check Point</th>
                            <th className="border border-gray-800 p-2 w-28">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.items.map((item) => (
                            <tr key={item.id}>
                              <td className="border border-gray-800 p-2 font-medium">{item.sNo}</td>
                              <td className="border border-gray-800 p-2 text-gray-600">
                                {item.sectionType}
                              </td>
                              <td className="border border-gray-800 p-2 text-left">
                                {item.checkPoint}
                              </td>
                              <td className="border border-gray-800 p-1">
                                <select
                                  value={item.status || ""}
                                  onChange={(e) =>
                                    handleItemChange(item.id, "status", e.target.value)
                                  }
                                  className="w-full text-center border border-gray-300 rounded py-1 font-bold"
                                >
                                  <option value=""></option>
                                  <option value="✓">✓</option>
                                  <option value="X">X</option>
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  <div className="flex justify-end gap-3 mt-6">
                    <button
                      type="button"
                      onClick={() => setSelectedRecord(null)}
                      className="px-5 py-2.5 text-xs font-bold uppercase text-gray-600 hover:bg-gray-100 rounded"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleUpdateRecord}
                      disabled={isUpdating}
                      className="flex items-center gap-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-6 py-2.5 rounded font-bold text-xs uppercase tracking-wider shadow cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      {isUpdating ? "Updating..." : "Update Record"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default FormEditor;