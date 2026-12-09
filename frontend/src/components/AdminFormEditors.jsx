import React from "react";
import { Plus, Trash2 } from "lucide-react";

const inputCls = "w-full border border-gray-300 p-2 rounded text-sm font-semibold bg-white";
const cellCls = "w-full min-w-[90px] border border-gray-300 rounded py-1 px-1.5 text-xs bg-white";

const getIn = (obj, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
const setIn = (obj, path, val) => {
  if (!path.length) return val;
  const [k, ...rest] = path;
  const base = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  base[k] = setIn(obj == null ? undefined : obj[k], rest, val);
  return base;
};
const makeSet = (setRecord) => (path, val) => setRecord((prev) => setIn(prev, path, val));

const Control = ({ spec, value, onChange, small }) => {
  const cls = small ? cellCls : inputCls;
  const v = value ?? "";
  if (spec.type === "check") {
    return (
      <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
    );
  }
  if (spec.type === "area") {
    return (
      <textarea rows={spec.rows || 2} className={cls} value={v} onChange={(e) => onChange(e.target.value)} />
    );
  }
  if (spec.options) {
    const opts = v === "" || spec.options.includes(v) ? spec.options : [...spec.options, v];
    return (
      <select className={cls} value={v} onChange={(e) => onChange(e.target.value)}>
        <option value=""></option>
        {opts.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  }
  if (spec.type === "date") {
    return (
      <input type="date" className={cls} value={String(v).slice(0, 10)} onChange={(e) => onChange(e.target.value)} />
    );
  }
  if (spec.type === "datetime") {
    return (
      <input
        type="datetime-local"
        className={cls}
        value={String(v).slice(0, 16)}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return (
    <input type={spec.type || "text"} className={cls} value={v} onChange={(e) => onChange(e.target.value)} />
  );
};

const FieldGrid = ({ rec, set, fields, cols = "sm:grid-cols-3" }) => (
  <div className={`grid grid-cols-1 ${cols} gap-4 mb-2`}>
    {fields.map((f) => (
      <div key={f.path.join(".")} className={f.type === "area" ? "sm:col-span-full" : ""}>
        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{f.label}</label>
        <Control spec={f} value={getIn(rec, f.path)} onChange={(v) => set(f.path, v)} />
      </div>
    ))}
  </div>
);

const Section = ({ title, children }) => (
  <div className="border border-gray-200 rounded-xl p-4 mb-5 bg-gray-50">
    <h4 className="text-xs font-black uppercase tracking-wider text-gray-800 mb-3">{title}</h4>
    {children}
  </div>
);

const AddBtn = ({ onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    className="mt-2 inline-flex items-center gap-1 text-xs font-bold uppercase text-orange-600 hover:text-orange-800"
  >
    <Plus className="w-3.5 h-3.5" /> {label}
  </button>
);

const DelBtn = ({ onClick }) => (
  <button type="button" onClick={onClick} className="text-red-500 hover:text-red-700">
    <Trash2 className="w-4 h-4" />
  </button>
);

const RowsTable = ({ rec, setRecord, path, columns, blank, addLabel = "Add Row" }) => {
  const set = makeSet(setRecord);
  const rows = getIn(rec, path) || [];
  const add = () => setRecord((p) => setIn(p, path, [...(getIn(p, path) || []), { ...blank }]));
  const del = (i) => setRecord((p) => setIn(p, path, (getIn(p, path) || []).filter((_, x) => x !== i)));
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-gray-300 text-xs">
          <thead className="bg-gray-100 font-bold text-gray-700">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className="border border-gray-300 p-1.5 text-left">
                  {c.label}
                </th>
              ))}
              <th className="border border-gray-300 p-1.5 w-8"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {columns.map((c) => (
                  <td key={c.key} className="border border-gray-300 p-1">
                    <Control small spec={c} value={row?.[c.key]} onChange={(v) => set([...path, i, c.key], v)} />
                  </td>
                ))}
                <td className="border border-gray-300 p-1 text-center">
                  <DelBtn onClick={() => del(i)} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="p-2 text-center text-gray-400">
                  No rows
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <AddBtn onClick={add} label={addLabel} />
    </div>
  );
};

const StringList = ({ rec, setRecord, path, addLabel }) => {
  const set = makeSet(setRecord);
  const rows = getIn(rec, path) || [];
  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {rows.map((val, i) => (
          <div key={i} className="flex items-center gap-2">
            <input className={inputCls} value={val ?? ""} onChange={(e) => set([...path, i], e.target.value)} />
            <DelBtn onClick={() => setRecord((p) => setIn(p, path, (getIn(p, path) || []).filter((_, x) => x !== i)))} />
          </div>
        ))}
      </div>
      <AddBtn onClick={() => setRecord((p) => setIn(p, path, [...(getIn(p, path) || []), ""]))} label={addLabel} />
    </div>
  );
};

/* ===================================================================
   8D PROBLEM SOLVING REPORT
=================================================================== */
const SIDE = ["left", "right"];
const FISH_COLS = [
  { key: "text", label: "Cause" },
  { key: "side", label: "Side", options: SIDE },
];
const WHY_BLOCKS = [
  ["occurrence", "Occurrence"],
  ["detection", "Detection"],
  ["system", "System"],
];
const VQ = [
  ["q1", "Has the Drawing been updated?"],
  ["q2", "Has the Work instruction, SOP/PFD been updated?"],
  ["q3", "Has the Product Quality Standard been updated?"],
  ["q4", "Have Prints, Check Sheets or other forms been updated?"],
  ["q5", "Have the PFMEA and Control Plans been updated?"],
  ["q6", "Results/changes communicated to affected Team Members?"],
];

export const EightDEditForm = ({ record, setRecord }) => {
  const set = makeSet(setRecord);
  const t = (label, path, extra = {}) => ({ label, path, ...extra });
  const common = { rec: record, set, setRecord };

  return (
    <div>
      <Section title="Header">
        <FieldGrid
          {...common}
          fields={[
            t("Date", ["header", "date"], { type: "date" }),
            t("Shift", ["header", "shift"]),
            t("Customer", ["header", "customer"]),
            t("Part Name", ["header", "partName"]),
            t("Part No", ["header", "partNo"]),
            t("Category", ["header", "category"]),
            t("Problem Found By", ["header", "problemFoundBy"]),
            t("Problem Found By (Other)", ["header", "problemFoundByOther"]),
            t("Assigned QC", ["header", "assignedQc"]),
            t("Assigned PE", ["header", "assignedPe"]),
            t("Assigned HOF", ["header", "assignedHof"]),
          ]}
        />
      </Section>

      <Section title="(1) Team Members">
        <StringList {...common} path={["teamMembers"]} addLabel="Add Member" />
      </Section>

      <Section title="(2) Problem Scope & Emergency Response">
        <FieldGrid
          {...common}
          fields={[
            t("Problem Scope", ["problemScope"]),
            t("Quality Alert", ["emergencyActions", "qualityAlert"], { type: "check" }),
            t("Customer Visit Required", ["emergencyActions", "customerVisitRequired"]),
            t("Customer Qty", ["emergencyActions", "segregationCustomerQty"]),
            t("Customer Not OK", ["emergencyActions", "segregationCustomerNotOk"]),
            t("FG Qty", ["emergencyActions", "segregationFGQty"]),
            t("FG Not OK", ["emergencyActions", "segregationFGNotOk"]),
            t("WIP Qty", ["emergencyActions", "segregationWIPQty"]),
            t("WIP Not OK", ["emergencyActions", "segregationWIPNotOk"]),
            t("(2a) Problem Description", ["problemDescription"], { type: "area", rows: 3 }),
          ]}
        />
      </Section>

      <Section title="(2b) Process Flow Sketch">
        <RowsTable
          {...common}
          path={["processFlow"]}
          columns={[
            { key: "text", label: "Step" },
            { key: "highlight", label: "Highlight", type: "check" },
          ]}
          blank={{ text: "", highlight: false }}
          addLabel="Add Step"
        />
      </Section>

      <Section title="(3) Interim Containment Actions">
        <RowsTable
          {...common}
          path={["interimActions"]}
          columns={[
            { key: "action", label: "Action" },
            { key: "who", label: "Who" },
            { key: "dueDate", label: "Due Date", type: "date" },
            { key: "breakPoint", label: "Break Point", type: "date" },
          ]}
          blank={{ action: "", who: "", dueDate: "", breakPoint: "" }}
        />
      </Section>

      <Section title="(4) Fishbone (4M)">
        <FieldGrid {...common} cols="sm:grid-cols-1" fields={[t("Problem Statement", ["fishbone", "problem"])]} />
        {["man", "machine", "method", "material"].map((k) => (
          <div key={k} className="mb-3">
            <p className="text-xs font-bold uppercase text-orange-600 mb-1">{k}</p>
            <RowsTable
              {...common}
              path={["fishbone", k]}
              columns={FISH_COLS}
              blank={{ text: "", side: "left" }}
              addLabel="Add Cause"
            />
          </div>
        ))}
      </Section>

      <Section title="(4a) Validation of Potential Causes">
        <RowsTable
          {...common}
          path={["validationRows"]}
          columns={[
            { key: "category", label: "Category" },
            { key: "testSimulation", label: "Test / Simulation" },
            { key: "verification", label: "Verification" },
            { key: "date", label: "Date", type: "date" },
            { key: "significant", label: "Significant", options: ["SIGNIFICANT", "NOT SIGNIFICANT"] },
            { key: "remarks", label: "Remarks" },
          ]}
          blank={{ category: "", testSimulation: "", verification: "", date: "", significant: "", remarks: "" }}
        />
      </Section>

      <Section title="(4b) 5-Why Analysis">
        {WHY_BLOCKS.map(([k, label]) => (
          <div key={k} className="mb-3">
            <p className="text-xs font-bold uppercase text-orange-600 mb-1">{label}</p>
            <FieldGrid
              {...common}
              fields={[
                t("Why 1", ["fiveWhy", k, "why1"]),
                t("Why 2", ["fiveWhy", k, "why2"]),
                t("Why 3", ["fiveWhy", k, "why3"]),
                t("Why 4", ["fiveWhy", k, "why4"]),
                t("Why 5", ["fiveWhy", k, "why5"]),
                t("Root Cause", ["fiveWhy", k, "rootCause"]),
              ]}
            />
          </div>
        ))}
        <FieldGrid
          {...common}
          fields={[t("Included in PFMEA?", ["fiveWhy", "pfmeaIncluded"]), t("RPN #", ["fiveWhy", "pfmeaRpn"])]}
        />
      </Section>

      <Section title="(5) Developing Solution & (5a) Trial Run">
        <FieldGrid
          {...common}
          fields={[
            t("Developing Solution", ["solution", "developingSolution"], { type: "area" }),
            t("Trial Run Details", ["solution", "trialRun"], { type: "area" }),
            t("Trial Run Date", ["solution", "trialRunDate"], { type: "date" }),
            t("Trial Run Sequence", ["solution", "trialRunSequence"]),
          ]}
        />
      </Section>

      <Section title="(6) Permanent Corrective Actions">
        <RowsTable
          {...common}
          path={["correctiveActions"]}
          columns={[
            { key: "type", label: "Type" },
            { key: "action", label: "Action Plan" },
            { key: "who", label: "Who" },
            { key: "dueDate", label: "Due Date", type: "date" },
            { key: "breakPoint", label: "Break Point", type: "date" },
            { key: "status", label: "Status (1-5)", options: ["1", "2", "3", "4", "5"] },
          ]}
          blank={{ type: "", action: "", who: "", dueDate: "", breakPoint: "", status: "1" }}
        />
      </Section>

      <Section title="(7) Verification & Resolution">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          {VQ.map(([k, label]) => (
            <div key={k}>
              <label className="block text-xs font-bold text-gray-600 mb-1">{label}</label>
              <Control
                spec={{ options: ["Y", "N", "N/A"] }}
                value={getIn(record, ["verification", k])}
                onChange={(v) => set(["verification", k], v)}
              />
            </div>
          ))}
        </div>
        <FieldGrid
          {...common}
          fields={[
            t("(7a) Lessons Learned", ["verification", "lessonsLearned"], { type: "area" }),
            t("Issue Resolved?", ["verification", "issueResolved"]),
            t("Date Closed", ["verification", "dateClosed"], { type: "date" }),
            t("Assigned To", ["verification", "assignedTo"]),
            t("Tracking #", ["verification", "trackingNo"]),
            t("(7c) Horizontal Deployment", ["verification", "horizontalDeployment"], { type: "area" }),
          ]}
        />
        <p className="text-xs font-bold uppercase text-orange-600 mb-1">(7b) Effectiveness Monitoring</p>
        <RowsTable
          {...common}
          path={["verification", "effectiveness"]}
          columns={[
            { key: "month", label: "Month" },
            { key: "rejQty", label: "Rej Qty" },
            { key: "rejPct", label: "Rej %" },
          ]}
          blank={{ month: "", rejQty: "", rejPct: "" }}
        />
        <p className="text-xs font-bold uppercase text-orange-600 mt-4 mb-1">(8) Closure Sign-off Matrix</p>
        <RowsTable
          {...common}
          path={["verification", "closureSignOff"]}
          columns={[
            { key: "teamMembers", label: "Team Members" },
            { key: "teamLeader", label: "Team Leader" },
            { key: "prodQualityHead", label: "Prod / Quality Head" },
          ]}
          blank={{ teamMembers: "", teamLeader: "", prodQualityHead: "" }}
        />
      </Section>

      <Section title="Signatures & Status">
        <FieldGrid
          {...common}
          fields={[
            t("Shift Supervisor (Production)", ["signatures", "shiftSupervisorProduction"]),
            t("Team Leader", ["signatures", "teamLeader"]),
            t("Shift Supervisor (Quality / QC)", ["signatures", "shiftSupervisorQuality"]),
            t("Production Engineer (PE)", ["signatures", "productionEngineer"]),
            t("HOF Production", ["signatures", "hofProduction"]),
            t("Status", ["status"], { options: ["Draft", "Submitted", "Completed"] }),
          ]}
        />
      </Section>
    </div>
  );
};

/* ===================================================================
   JOB SETUP VERIFICATION
=================================================================== */
export const JobSetupEditForm = ({ record, setRecord }) => {
  const set = makeSet(setRecord);
  const t = (label, path, extra = {}) => ({ label, path, ...extra });
  const common = { rec: record, set, setRecord };

  return (
    <div>
      <Section title="Part / Operation">
        <FieldGrid
          {...common}
          fields={[
            t("Date", ["reportDate"], { type: "date" }),
            t("Shift", ["shift"]),
            t("Part Name", ["partName"]),
            t("Part No", ["partNo"]),
            t("Operation No", ["operationNo"]),
            t("Setter Name", ["setterName"]),
            t("Operation Description", ["operationDescription"], { type: "area" }),
            t("Reason For Setup", ["reasonForSetup"], { type: "area" }),
          ]}
        />
      </Section>

      <Section title="Timing">
        <FieldGrid
          {...common}
          fields={[
            t("Setting Started At", ["settingStartedAt"]),
            t("Inspection Time (Stage)", ["inspectionTimeStage"]),
            t("Setting Finished At", ["settingFinishedAt"]),
            t("Setting Time", ["settingTime"]),
            t("Inspection Time (Metrology)", ["inspectionTimeMetrology"]),
            t("Total Time", ["totalTime"]),
          ]}
        />
      </Section>

      <Section title="Running / Change-To Details">
        <FieldGrid
          {...common}
          fields={[
            t("Running Item", ["runningItem"]),
            t("Running M/C No", ["runningMachineNo"]),
            t("Running Fixture No", ["runningFixtureNo"]),
            t("Running Operation Change", ["runningOperationChange"]),
            t("Running Significant Breakdown", ["runningSignificantBreakdown"]),
            t("Running MC No (2)", ["runningMcNo"]),
            t("Running Detail", ["runningDetail"], { type: "area" }),
            t("Change To Item", ["changeToItem"]),
            t("Change To M/C No", ["changeToMachineNo"]),
            t("Change To Fixture No", ["changeToFixtureNo"]),
            t("Change To Operation Change", ["changeToOperationChange"]),
            t("Change To Significant Breakdown", ["changeToSignificantBreakdown"]),
          ]}
        />
      </Section>

      <Section title="Inspection Data (Control & Specification)">
        <RowsTable
          {...common}
          path={["inspectionRows"]}
          columns={[
            { key: "pageNo", label: "Page", type: "number" },
            { key: "slNo", label: "Sl", type: "number" },
            { key: "controlName", label: "Control" },
            { key: "specification", label: "Specification" },
            { key: "LH1", label: "LH 1" },
            { key: "RH1", label: "RH 1" },
            { key: "LH2", label: "LH 2" },
            { key: "RH2", label: "RH 2" },
            { key: "LH3", label: "LH 3" },
            { key: "RH3", label: "RH 3" },
            { key: "status", label: "Status", options: ["OK", "NOT OK"] },
            { key: "remarks", label: "Remarks" },
          ]}
          blank={{
            pageNo: 1, slNo: "", controlName: "", specification: "",
            LH1: "", RH1: "", LH2: "", RH2: "", LH3: "", RH3: "",
            status: "OK", remarks: "", image: "",
          }}
          addLabel="Add Inspection Row"
        />
        <p className="text-[11px] text-gray-500 mt-1">Images attached to a row are preserved automatically.</p>
      </Section>

      <Section title="Assignments, Signatures & Status">
        <FieldGrid
          {...common}
          fields={[
            t("Assigned QC", ["assignedQc"]),
            t("Assigned HOF-INSPN", ["assignedHofInspection"]),
            t("Assigned HOF-PRODN", ["assignedHofProduction"]),
            t("Inspector Sign", ["signInspector"]),
            t("Shift Incharge Sign", ["signShiftIncharge"]),
            t("HOF-INSPN Sign", ["signHofInspection"]),
            t("HOF-PRODN Sign", ["signHofProduction"]),
            t("Status", ["status"], { options: ["Submitted", "Completed"] }),
          ]}
        />
      </Section>
    </div>
  );
};

/* ===================================================================
   JIG & FIXTURE ISSUE INTIMATION
=================================================================== */
export const JigFixtureEditForm = ({ record, setRecord }) => {
  const set = makeSet(setRecord);
  const t = (label, path, extra = {}) => ({ label, path, ...extra });
  const common = { rec: record, set, setRecord };

  return (
    <div>
      <Section title="Header">
        <FieldGrid
          {...common}
          fields={[
            t("Line Code", ["lineCode"]),
            t("Date", ["reportDate"], { type: "date" }),
            t("Department / Section", ["departmentSection"]),
            t("JF/WHD Reference No", ["jfWhdReferenceNo"]),
            t("Shift Time", ["shiftTime"]),
            t("Received By", ["receivedBy"]),
            t("Action Intimated By", ["actionIntimatedBy"]),
            t("Nature of Problem", ["natureOfProblem"], { type: "area" }),
            t("Details of Action Taken", ["actionTakenDetails"], { type: "area" }),
            t("Observation of the Toolings", ["toolingObservation"], { type: "area" }),
          ]}
        />
      </Section>

      <Section title="Work Timings & Feedback">
        <FieldGrid
          {...common}
          fields={[
            t("Action Taken By", ["actionTakenBy"]),
            t("Work Started At", ["workStartedAt"], { type: "datetime" }),
            t("Work Completed At", ["workCompletedAt"], { type: "datetime" }),
            t("Time Lost", ["timeLost"]),
            t("Feedback Given By", ["feedbackGivenBy"]),
            t("M.Ex / MYDOU / J&F", ["mexMydouJf"]),
            t("Corrective Action Feedback", ["correctiveActionFeedback"], { type: "area" }),
            t("Reason for Undue Delay", ["reasonForUndueDelay"], { type: "area" }),
            t("Work Attended & Spares Consumed", ["workAndSparesDetails"], { type: "area" }),
            t("Preventive Action Required & Taken", ["preventiveAction"], { type: "area" }),
            t("Shift Incharge Signature", ["shiftInchargeSignature"]),
          ]}
        />
      </Section>

      <Section title="Stock Cards">
        <RowsTable
          {...common}
          path={["stockCards"]}
          columns={[
            { key: "tableNo", label: "Table No", type: "number" },
            { key: "slNo", label: "Sl No", type: "number" },
            { key: "stockCardNo", label: "Stock Card No" },
            { key: "qty", label: "Qty" },
            { key: "sign", label: "Sign" },
          ]}
          blank={{ tableNo: 1, slNo: "", stockCardNo: "", qty: "", sign: "" }}
          addLabel="Add Stock Card"
        />
      </Section>

      <Section title="Check List For Data Entry">
        <RowsTable
          {...common}
          path={["checklist"]}
          columns={[
            { key: "slNo", label: "Sl No", type: "number" },
            { key: "checklistItem", label: "Checklist Item" },
            { key: "status", label: "Status" },
          ]}
          blank={{ slNo: "", checklistItem: "", status: "" }}
          addLabel="Add Checklist Item"
        />
      </Section>
    </div>
  );
};