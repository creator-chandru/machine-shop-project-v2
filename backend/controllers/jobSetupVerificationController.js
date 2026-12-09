const sql = require("../db");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

// Extract target username regardless of Express route param name
const extractTargetUser = (req) => {
  const paramEntries = Object.entries(req.params || {}).filter(([k]) => k !== "shopId");
  const raw =
    req.params?.name ||
    req.params?.username ||
    req.params?.qcUsername ||
    req.params?.hofUsername ||
    req.query?.username ||
    req.query?.name ||
    (paramEntries.length > 0 ? paramEntries[0][1] : "") ||
    req.user?.username ||
    req.user?.employeeId ||
    "";
  return String(raw).trim();
};

// Auto-ensure OperationNo column exists in JobSetupControlMaster table
(async () => {
  try {
    await sql.query(`
      IF NOT EXISTS (
        SELECT * FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_NAME = 'JobSetupControlMaster' AND COLUMN_NAME = 'OperationNo'
      )
      BEGIN
        ALTER TABLE dbo.JobSetupControlMaster ADD OperationNo NVARCHAR(100) NOT NULL DEFAULT '';
      END
    `);
    console.log("✅ JobSetupControlMaster table schema verified (OperationNo column present).");
  } catch (err) {
    console.error("Schema migration warning (JobSetupControlMaster):", err.message);
  }
})();

const isPendingValue = (v) =>
  !v || String(v).trim() === "" || String(v).trim().toLowerCase() === "pending";

const safeParse = (raw, fallback) => {
  if (raw === null || raw === undefined || raw === "") return fallback;
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
};

const MAX_IMAGE_CHARS = 3_000_000;
const cleanImage = (v) => {
  const s = typeof v === "string" ? v : "";
  return /^data:image\/(png|jpe?g|webp);base64,/i.test(s) && s.length <= MAX_IMAGE_CHARS ? s : "";
};

const toPageNo = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
};

// Sort by page (stable) and restart Sl.No on every page
const reindexByPage = (list) => {
  const counters = {};
  return list
    .map((s, i) => ({ s, i, p: toPageNo(s.pageNo) }))
    .sort((a, b) => a.p - b.p || a.i - b.i)
    .map(({ s, p }) => {
      counters[p] = (counters[p] || 0) + 1;
      return { ...s, pageNo: p, slNo: counters[p] };
    });
};

const cleanSpecs = (specs) =>
  reindexByPage(
    (Array.isArray(specs) ? specs : [])
      .map((s) => ({
        pageNo: toPageNo(s?.pageNo),
        controlName: String(s?.controlName || "").trim(),
        specification: String(s?.specification || "").trim(),
        image: cleanImage(s?.image),
      }))
      .filter((s) => s.controlName || s.specification || s.image)
  );

const getControlSpecifications = async (req, res) => {
  const { partName, operationNo } = req.query;
  if (!partName || !operationNo) {
    return res.status(400).json({ error: "partName and operationNo are required" });
  }
  try {
    const request = new sql.Request();
    request.input("partName", sql.NVarChar(255), String(partName).trim());
    request.input("operationNo", sql.NVarChar(100), String(operationNo).trim());
    const result = await request.query(`
      SELECT TOP 1 PartNo, ControlSpecifications, UpdatedBy, UpdatedAt
      FROM dbo.JobSetupControlMaster
      WHERE PartName = @partName AND OperationNo = @operationNo
    `);
    if (!result.recordset.length) {
      return res.status(200).json({ partName, operationNo, partNo: "", specifications: [] });
    }
    const row = result.recordset[0];
    return res.status(200).json({
      partName,
      operationNo,
      partNo: row.PartNo || "",
      specifications: safeParse(row.ControlSpecifications, []),
      updatedBy: row.UpdatedBy || "",
      updatedAt: row.UpdatedAt,
    });
  } catch (err) {
    console.error("Get specifications error:", err);
    return res.status(500).json({ error: "Failed to fetch control specifications" });
  }
};

const listMasterSpecifications = async (req, res) => {
  try {
    const result = await new sql.Request().query(`
      SELECT PartName, PartNo, OperationNo, ControlSpecifications, UpdatedBy, UpdatedAt
      FROM dbo.JobSetupControlMaster
      WHERE OperationNo <> ''
      ORDER BY PartName ASC, OperationNo ASC
    `);
    return res.status(200).json(
      result.recordset.map((r) => ({
        partName: r.PartName,
        partNo: r.PartNo || "",
        operationNo: r.OperationNo,
        controlCount: safeParse(r.ControlSpecifications, []).length,
        updatedBy: r.UpdatedBy || "",
        updatedAt: r.UpdatedAt,
      }))
    );
  } catch (err) {
    console.error("List master specs error:", err);
    return res.status(500).json({ error: "Failed to list master specifications" });
  }
};

const saveControlSpecifications = async (req, res) => {
  const { partName, partNo, operationNo, specifications, username } = req.body;
  if (!partName || !String(partName).trim()) {
    return res.status(400).json({ error: "partName is required" });
  }
  if (!operationNo || !String(operationNo).trim()) {
    return res.status(400).json({ error: "operationNo is required" });
  }
  const cleaned = cleanSpecs(specifications);
  if (cleaned.length === 0) {
    return res.status(400).json({ error: "At least one control / specification row is required" });
  }

  let transaction;
  try {
    transaction = new sql.Transaction();
    await transaction.begin();

    const checkReq = transaction.request();
    checkReq.input("partName", sql.NVarChar(255), String(partName).trim());
    checkReq.input("operationNo", sql.NVarChar(100), String(operationNo).trim());
    const checkRes = await checkReq.query(`
      SELECT Id FROM dbo.JobSetupControlMaster WITH (UPDLOCK, HOLDLOCK)
      WHERE PartName = @partName AND OperationNo = @operationNo
    `);

    const request = transaction.request();
    request.input("partName", sql.NVarChar(255), String(partName).trim());
    request.input("operationNo", sql.NVarChar(100), String(operationNo).trim());
    request.input("partNo", sql.NVarChar(100), partNo || "");
    request.input("controlSpecifications", sql.NVarChar(sql.MAX), JSON.stringify(cleaned));
    request.input("updatedBy", sql.NVarChar(100), username || "");

    if (checkRes.recordset.length > 0) {
      request.input("id", sql.Int, checkRes.recordset[0].Id);
      await request.query(`
        UPDATE dbo.JobSetupControlMaster SET
          PartNo = @partNo,
          ControlSpecifications = @controlSpecifications,
          UpdatedBy = @updatedBy,
          UpdatedAt = GETDATE()
        WHERE Id = @id
      `);
    } else {
      await request.query(`
        INSERT INTO dbo.JobSetupControlMaster (PartName, OperationNo, PartNo, ControlSpecifications, UpdatedBy)
        VALUES (@partName, @operationNo, @partNo, @controlSpecifications, @updatedBy)
      `);
    }

    await transaction.commit();
    return res.status(200).json({ success: true, count: cleaned.length, message: "Control specifications saved successfully" });
  } catch (err) {
    if (transaction) try { await transaction.rollback(); } catch (e) {}
    console.error("Save specs error:", err);
    return res.status(500).json({ error: "Failed to save control specifications" });
  }
};

const getJobSetupRecord = async (req, res) => {
  const { partName, date, shopId, shift, operationNo } = req.query;

  if (!partName || !date) {
    return res.status(400).json({ error: "partName and date are required" });
  }

  try {
    const request = new sql.Request();
    request.input("partName", sql.NVarChar(255), String(partName).trim());
    request.input("reportDate", sql.NVarChar(50), String(date).split("T")[0]);

    let query = `
      SELECT TOP 1 *, CONVERT(varchar(10), ReportDate, 23) AS ReportDateStr
      FROM dbo.JobSetupVerification
      WHERE IsMasterTemplate = 0
        AND PartName = @partName
        AND CONVERT(date, ReportDate) = CONVERT(date, @reportDate)
    `;

    if (shopId) {
      request.input("machineShop", sql.VarChar(50), String(shopId));
      query += ` AND MachineShop = @machineShop`;
    }

    if (shift) {
      request.input("shift", sql.NVarChar(50), String(shift));
      query += ` AND Shift = @shift`;
    }

    if (operationNo) {
      request.input("operationNo", sql.NVarChar(100), String(operationNo));
      query += ` AND OperationNo = @operationNo`;
    }

    query += ` ORDER BY Id DESC`;

    const result = await request.query(query);
    return res.status(200).json({ record: result.recordset[0] || null });
  } catch (err) {
    console.error("Get job setup record error:", err);
    return res.status(500).json({ error: "Failed to fetch job setup record" });
  }
};

const saveJobSetupVerification = async (req, res) => {
  const {
    machineShop,
    partName,
    partNo,
    operationNo,
    operationDescription,
    date,
    shift,
    setterName,
    reasonForSetup,
    settingStartedAt,
    inspectionTimeStage,
    settingFinishedAt,
    settingTime,
    inspectionTimeMetrology,
    totalTime,
    runningItem,
    runningMachineNo,
    runningFixtureNo,
    runningOperationChange,
    runningSignificantBreakdown,
    runningMcNo,
    runningDetail,
    changeToItem,
    changeToMachineNo,
    changeToFixtureNo,
    changeToOperationChange,
    changeToSignificantBreakdown,
    controlSpecifications,
    actualInspectionData,
    signatures,
    assignedQc,
    assignedHofInspection,
    assignedHof,
    username,
  } = req.body;

  if (!partName || !date) {
    return res.status(400).json({ error: "partName and date are required" });
  }
  if (!shift || !operationNo) {
    return res.status(400).json({ error: "Shift and Operation No are required" });
  }
  if (!Array.isArray(actualInspectionData) || actualInspectionData.length === 0) {
    return res.status(400).json({ error: "No inspection specifications entered." });
  }
  if (!assignedQc || !assignedHofInspection || !assignedHof) {
    return res.status(400).json({ error: "QC, HOF-INSPN and HOF must be assigned" });
  }
  if (isPendingValue(signatures?.shiftIncharge)) {
    return res.status(400).json({ error: "Shift Incharge must sign before submitting" });
  }

  let transaction;
  try {
    transaction = new sql.Transaction();
    await transaction.begin();

    const reportDate = String(date).split("T")[0];
    const shopVal = String(machineShop || "3");

    const existReq = transaction.request();
    existReq.input("machineShop", sql.VarChar(50), shopVal);
    existReq.input("partName", sql.NVarChar(255), String(partName).trim());
    existReq.input("reportDate", sql.NVarChar(50), reportDate);
    existReq.input("shift", sql.NVarChar(50), String(shift));
    existReq.input("operationNo", sql.NVarChar(100), String(operationNo));

    const existing = await existReq.query(`
      SELECT TOP 1 Id FROM dbo.JobSetupVerification WITH (UPDLOCK, HOLDLOCK)
      WHERE IsMasterTemplate = 0
        AND MachineShop = @machineShop
        AND PartName = @partName
        AND CONVERT(date, ReportDate) = CONVERT(date, @reportDate)
        AND Shift = @shift
        AND OperationNo = @operationNo
    `);

    if (existing.recordset.length > 0) {
      await transaction.rollback();
      return res.status(409).json({
        error: "A record already exists for this Part Name, Date, Shift, and Operation No.",
        id: existing.recordset[0].Id,
      });
    }

    const cleanedIncoming = cleanSpecs(controlSpecifications);
    const opKey = String(operationNo).trim();
    if (cleanedIncoming.length > 0) {
      const masterCheckReq = transaction.request();
      masterCheckReq.input("partName", sql.NVarChar(255), String(partName).trim());
      masterCheckReq.input("operationNo", sql.NVarChar(100), opKey);
      const masterCheckRes = await masterCheckReq.query(`
        SELECT Id, ControlSpecifications FROM dbo.JobSetupControlMaster WITH (UPDLOCK, HOLDLOCK)
        WHERE PartName = @partName AND OperationNo = @operationNo
      `);

      if (masterCheckRes.recordset.length > 0) {
        const existingMasterSpecs = safeParse(masterCheckRes.recordset[0].ControlSpecifications, []);
        const merged = [...existingMasterSpecs];
        const norm = (v) => String(v || "").toLowerCase().trim();

        cleanedIncoming.forEach((inc) => {
          const exists = merged.some(
            (m) =>
              toPageNo(m.pageNo) === inc.pageNo &&
              norm(m.controlName) === norm(inc.controlName) &&
              norm(m.specification) === norm(inc.specification) &&
              String(m.image || "") === String(inc.image || "")
          );
          if (!exists) {
            merged.push({
              pageNo: inc.pageNo,
              controlName: inc.controlName,
              specification: inc.specification,
              image: inc.image || "",
            });
          }
        });

        const reindexed = reindexByPage(merged);

        const updateMasterReq = transaction.request();
        updateMasterReq.input("id", sql.Int, masterCheckRes.recordset[0].Id);
        updateMasterReq.input("partNo", sql.NVarChar(100), partNo || "");
        updateMasterReq.input("controlSpecifications", sql.NVarChar(sql.MAX), JSON.stringify(reindexed));
        updateMasterReq.input("updatedBy", sql.NVarChar(100), username || setterName || "Shift Incharge");
        await updateMasterReq.query(`
          UPDATE dbo.JobSetupControlMaster SET
            PartNo = CASE WHEN @partNo <> '' THEN @partNo ELSE PartNo END,
            ControlSpecifications = @controlSpecifications,
            UpdatedBy = @updatedBy,
            UpdatedAt = GETDATE()
          WHERE Id = @id
        `);
      } else {
        const insertMasterReq = transaction.request();
        insertMasterReq.input("partName", sql.NVarChar(255), String(partName).trim());
        insertMasterReq.input("operationNo", sql.NVarChar(100), opKey);
        insertMasterReq.input("partNo", sql.NVarChar(100), partNo || "");
        insertMasterReq.input("controlSpecifications", sql.NVarChar(sql.MAX), JSON.stringify(cleanedIncoming));
        insertMasterReq.input("updatedBy", sql.NVarChar(100), username || setterName || "Shift Incharge");
        await insertMasterReq.query(`
          INSERT INTO dbo.JobSetupControlMaster (PartName, OperationNo, PartNo, ControlSpecifications, UpdatedBy)
          VALUES (@partName, @operationNo, @partNo, @controlSpecifications, @updatedBy)
        `);
      }
    }

    const request = transaction.request();
    request.input("machineShop", sql.VarChar(50), shopVal);
    request.input("partName", sql.NVarChar(255), String(partName).trim());
    request.input("partNo", sql.NVarChar(100), partNo || "");
    request.input("operationNo", sql.NVarChar(100), operationNo || "");
    request.input("operationDescription", sql.NVarChar(1000), operationDescription || "");

    request.input("reportDate", sql.Date, reportDate);
    request.input("shift", sql.NVarChar(50), shift || "1st");
    request.input("setterName", sql.NVarChar(255), setterName || "");
    request.input("reasonForSetup", sql.NVarChar(1000), reasonForSetup || "");

    request.input("settingStartedAt", sql.NVarChar(100), settingStartedAt || "");
    request.input("inspectionTimeStage", sql.NVarChar(100), inspectionTimeStage || "");
    request.input("settingFinishedAt", sql.NVarChar(100), settingFinishedAt || "");
    request.input("settingTime", sql.NVarChar(50), settingTime || "");
    request.input("inspectionTimeMetrology", sql.NVarChar(100), inspectionTimeMetrology || "");
    request.input("totalTime", sql.NVarChar(50), totalTime || "");

    request.input("runningItem", sql.NVarChar(255), runningItem || "");
    request.input("runningMachineNo", sql.NVarChar(100), runningMachineNo || "");
    request.input("runningFixtureNo", sql.NVarChar(100), runningFixtureNo || "");
    request.input("runningOperationChange", sql.NVarChar(255), runningOperationChange || "");
    request.input("runningSignificantBreakdown", sql.NVarChar(255), runningSignificantBreakdown || "");
    request.input("runningMcNo", sql.NVarChar(100), runningMcNo || "");
    request.input("runningDetail", sql.NVarChar(1000), runningDetail || "");

    request.input("changeToItem", sql.NVarChar(255), changeToItem || "");
    request.input("changeToMachineNo", sql.NVarChar(100), changeToMachineNo || "");
    request.input("changeToFixtureNo", sql.NVarChar(100), changeToFixtureNo || "");
    request.input("changeToOperationChange", sql.NVarChar(255), changeToOperationChange || "");
    request.input("changeToSignificantBreakdown", sql.NVarChar(255), changeToSignificantBreakdown || "");

    request.input("controlSpecifications", sql.NVarChar(sql.MAX), JSON.stringify(cleanedIncoming));
    request.input("actualInspectionData", sql.NVarChar(sql.MAX), JSON.stringify(actualInspectionData || []));

    request.input("signInspector", sql.NVarChar(100), "Pending");
    request.input("signShiftIncharge", sql.NVarChar(100), signatures.shiftIncharge);
    request.input("signHofInspection", sql.NVarChar(100), "Pending");
    request.input("signHofProduction", sql.NVarChar(100), "Pending");
    request.input("assignedQc", sql.NVarChar(100), String(assignedQc).trim());
    request.input("assignedHofInspection", sql.NVarChar(100), String(assignedHofInspection).trim());
    request.input("assignedHofProduction", sql.NVarChar(100), String(assignedHof).trim());
    request.input("status", sql.NVarChar(50), "Submitted");

    const insertResult = await request.query(`
      INSERT INTO dbo.JobSetupVerification (
        MachineShop, PartName, PartNo, OperationNo, OperationDescription,
        ReportDate, Shift, SetterName, ReasonForSetup,
        SettingStartedAt, InspectionTimeStage, SettingFinishedAt, SettingTime, InspectionTimeMetrology, TotalTime,
        RunningItem, RunningMachineNo, RunningFixtureNo, RunningOperationChange, RunningSignificantBreakdown, RunningMcNo, RunningDetail,
        ChangeToItem, ChangeToMachineNo, ChangeToFixtureNo, ChangeToOperationChange, ChangeToSignificantBreakdown,
        ControlSpecifications, ActualInspectionData, IsMasterTemplate,
        Sign_Inspector, Sign_ShiftIncharge, Sign_HofInspection, Sign_HofProduction,
        AssignedQc, AssignedHofInspection, AssignedHofProduction, Status
      ) VALUES (
        @machineShop, @partName, @partNo, @operationNo, @operationDescription,
        @reportDate, @shift, @setterName, @reasonForSetup,
        @settingStartedAt, @inspectionTimeStage, @settingFinishedAt, @settingTime, @inspectionTimeMetrology, @totalTime,
        @runningItem, @runningMachineNo, @runningFixtureNo, @runningOperationChange, @runningSignificantBreakdown, @runningMcNo, @runningDetail,
        @changeToItem, @changeToMachineNo, @changeToFixtureNo, @changeToOperationChange, @changeToSignificantBreakdown,
        @controlSpecifications, @actualInspectionData, 0,
        @signInspector, @signShiftIncharge, @signHofInspection, @signHofProduction,
        @assignedQc, @assignedHofInspection, @assignedHofProduction, @status
      );
      SELECT SCOPE_IDENTITY() AS NewId;
    `);

    const savedId = insertResult.recordset[0].NewId;
    await transaction.commit();
    return res.status(200).json({ success: true, id: savedId, message: "Job Setup Verification saved successfully" });
  } catch (err) {
    if (transaction) try { await transaction.rollback(); } catch (e) {}
    console.error("Save verification error:", err);
    return res.status(500).json({ error: "Failed to save Job Setup Verification" });
  }
};

const getJobSetupVerificationById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await sql.query`SELECT * FROM dbo.JobSetupVerification WHERE Id = ${id}`;
    if (!result.recordset.length) return res.status(404).json({ error: "Record not found" });
    return res.status(200).json(result.recordset[0]);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

const getHofInspectionUsers = async (req, res) => {
  try {
    const r = await sql.query`
      SELECT username AS name, username, employeeId
      FROM dbo.MachineShopUsers
      WHERE LOWER(role) IN ('hofinspection', 'hofinspn', 'hofinspector', 'hofinsp')
      ORDER BY username ASC
    `;

    const list = r.recordset.length > 0
      ? r.recordset
      : [{ name: "hofinspection", username: "hofinspection", employeeId: "hofinspection" }];

    return res.status(200).json({ hofInspectionList: list });
  } catch (err) {
    console.error("Error fetching HOF Inspection users:", err);
    return res.status(500).json({ error: "Failed to fetch HOF Inspection list" });
  }
};

const makePendingHandler = (signCol, assignedCol, label) => async (req, res) => {
  try {
    const assignedName = extractTargetUser(req);
    const shopId = req.query.shopId;

    if (!assignedName) {
      return res.status(200).json([]);
    }

    const request = new sql.Request();

    let userFilter = "";
    if (assignedName.toLowerCase() !== "all") {
      request.input("assignedName", sql.NVarChar(100), assignedName);
      userFilter = ` AND LTRIM(RTRIM(ISNULL(${assignedCol}, ''))) <> '' AND LOWER(LTRIM(RTRIM(${assignedCol}))) = LOWER(@assignedName)`;
    }

    let shopFilter = "";
    if (shopId) {
      request.input("machineShop", sql.VarChar(50), String(shopId));
      shopFilter = " AND MachineShop = @machineShop";
    }

    const result = await request.query(`
      SELECT
        Id AS id,
        MachineShop AS machineShop,
        PartName AS partName,
        PartNo AS partNo,
        OperationNo AS operationNo,
        CONVERT(varchar(10), ReportDate, 23) AS reportDate,
        Shift AS shift,
        SetterName AS shiftInchargeName,
        Sign_Inspector AS verifiedByQcSignature,
        Sign_HofInspection AS hofInspectionSignature,
        Sign_HofProduction AS hofProductionSignature,
        'Pending' AS status
      FROM dbo.JobSetupVerification
      WHERE IsMasterTemplate = 0
        AND ReportDate IS NOT NULL
        AND (${signCol} IS NULL OR LTRIM(RTRIM(${signCol})) = '' OR ${signCol} = 'Pending')
        ${userFilter}
        ${shopFilter}
      ORDER BY ReportDate DESC, Id DESC
    `);

    return res.status(200).json(result.recordset);
  } catch (err) {
    console.error(`${label} Job Setup Dashboard Fetch Error:`, err);
    return res.status(500).json({ message: "DB error" });
  }
};

const getQcPending = makePendingHandler("Sign_Inspector", "AssignedQc", "QC");
const getHofInspectionPending = makePendingHandler("Sign_HofInspection", "AssignedHofInspection", "HOF-INSPN");
const getHofProductionPending = makePendingHandler("Sign_HofProduction", "AssignedHofProduction", "HOF-PRODN");

const doneExpr = (col) => `(ISNULL(${col}, '') NOT IN ('', 'Pending'))`;

const makeSignHandler = ({ signCol, assignedCol, otherCols, label }) => async (req, res) => {
  try {
    const { id, signature, username, qcUsername, hofUsername } = req.body;

    if (!id) {
      return res.status(400).json({ message: "Missing record id" });
    }

    const signer = String(username || qcUsername || hofUsername || signature || "").trim();
    if (!signer) {
      return res.status(400).json({ message: "Missing signer username" });
    }
    const signVal = signature || signer;

    const request = new sql.Request();
    request.input("id", sql.Int, id);
    request.input("signature", sql.NVarChar(100), signVal);
    request.input("signer", sql.NVarChar(100), signer);

    const allOthersDone = otherCols.map(doneExpr).join(" AND ");

    const result = await request.query(`
      UPDATE dbo.JobSetupVerification
      SET ${signCol} = @signature,
          Status = CASE WHEN ${allOthersDone} THEN 'Completed' ELSE 'Submitted' END,
          UpdatedAt = GETDATE()
      WHERE Id = @id
        AND IsMasterTemplate = 0
        AND (${signCol} IS NULL OR LTRIM(RTRIM(${signCol})) = '' OR ${signCol} = 'Pending')
        AND LOWER(LTRIM(RTRIM(ISNULL(${assignedCol}, '')))) = LOWER(@signer)
    `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ message: `No pending record found for ${label} approval` });
    }

    return res.status(200).json({ success: true, message: `Job Setup Verification approved by ${label} successfully!` });
  } catch (err) {
    console.error(`Sign ${label} Error:`, err);
    return res.status(500).json({ message: "Failed to approve report" });
  }
};

const signQcApproval = makeSignHandler({
  signCol: "Sign_Inspector",
  assignedCol: "AssignedQc",
  otherCols: ["Sign_ShiftIncharge", "Sign_HofInspection", "Sign_HofProduction"],
  label: "QC",
});

const signHofInspectionApproval = makeSignHandler({
  signCol: "Sign_HofInspection",
  assignedCol: "AssignedHofInspection",
  otherCols: ["Sign_Inspector", "Sign_ShiftIncharge", "Sign_HofProduction"],
  label: "HOF-INSPN",
});

const signHofProductionApproval = makeSignHandler({
  signCol: "Sign_HofProduction",
  assignedCol: "AssignedHofProduction",
  otherCols: ["Sign_Inspector", "Sign_ShiftIncharge", "Sign_HofInspection"],
  label: "HOF-PRODN",
});

const generatePdfReport = async (req, res) => {
  try {
    const { partName, date, shopId, shift, operationNo } = req.query;

    if (!partName || !date) {
      return res.status(400).send("partName and date are required.");
    }

    const request = new sql.Request();
    request.input("partName", sql.NVarChar(255), String(partName).trim());
    request.input("reportDate", sql.NVarChar(50), String(date).split("T")[0]);

    let query = `
      SELECT TOP 1 *, CONVERT(varchar(10), ReportDate, 23) AS ReportDateStr
      FROM dbo.JobSetupVerification
      WHERE PartName = @partName
        AND IsMasterTemplate = 0
        AND CONVERT(date, ReportDate) = CONVERT(date, @reportDate)
    `;

    if (shopId) {
      request.input("machineShop", sql.VarChar(50), String(shopId));
      query += ` AND MachineShop = @machineShop`;
    }

    if (shift) {
      request.input("shift", sql.NVarChar(50), String(shift));
      query += ` AND Shift = @shift`;
    }

    if (operationNo) {
      request.input("operationNo", sql.NVarChar(100), String(operationNo));
      query += ` AND OperationNo = @operationNo`;
    }

    query += ` ORDER BY Id DESC`;

    const result = await request.query(query);
    const record = result.recordset.length > 0 ? result.recordset[0] : null;

    if (!record) {
      return res.status(404).send("No inspection record found to generate PDF.");
    }

    let qfHistory = [];
    try {
      const qfRes = await sql.query(`
        SELECT id, formName, qfValue, date 
        FROM JobSetupVerificationQFvalues 
        ORDER BY date DESC, id DESC
      `);
      qfHistory = qfRes.recordset || [];
    } catch (qfErr) {
      console.error("Warning: Could not fetch JobSetupVerificationQFvalues:", qfErr.message);
    }

    const getEffectiveQfValue = (recordDateStr) => {
      const fallback = "QF/07/MPD-03, Rev.No: 03 dt 31.01.2025";
      if (!qfHistory || qfHistory.length === 0) return fallback;

      if (recordDateStr) {
        const targetDate = new Date(recordDateStr);
        targetDate.setHours(0, 0, 0, 0);

        for (let qf of qfHistory) {
          if (!qf.date) continue;
          const qfDate = new Date(qf.date);
          qfDate.setHours(0, 0, 0, 0);

          if (qfDate <= targetDate) {
            return qf.qfValue;
          }
        }
      }
      return qfHistory[0]?.qfValue || fallback;
    };

    const effectiveQf = getEffectiveQfValue(record.ReportDateStr || record.ReportDate);

    let displayDate = "-";
    if (record.ReportDateStr) {
      const [yy, mm, dd] = String(record.ReportDateStr).split("-");
      displayDate = `${dd}/${mm}/${yy}`;
    }

    const safeName = String(partName).replace(/[^\w.-]+/g, "_");

    const doc = new PDFDocument({ margin: 20, size: "A4", layout: "landscape", bufferPages: true });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename=Job_Setup_Verification_${safeName}.pdf`);
    doc.pipe(res);

    const totalWidth = doc.page.width - 40;
    const startX = 20;

    // Title block - drawn at the top of every operation page
    const drawTopHeader = (pageNo, pageTotal) => {
      doc.lineWidth(1).strokeColor("black");
      doc.rect(startX, 20, 100, 35).stroke();

      const logoPath = path.join(__dirname, "logo.jpg");
      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, startX + 10, 25, { width: 80, height: 25 });
      } else {
        doc.font("Helvetica-Bold").fontSize(11).fillColor("black").text("SAKTHI\nAUTO", startX, 28, { width: 100, align: "center" });
      }

      doc.rect(startX + 100, 20, totalWidth - 240, 35).stroke();
      doc.font("Helvetica-Bold").fontSize(13).text("RECORD OF JOB SETUP VERIFICATION", startX + 100, 32, { width: totalWidth - 240, align: "center" });

      doc.rect(startX + totalWidth - 140, 20, 140, 35).stroke();
      doc.font("Helvetica-Bold").fontSize(8).text(`Date: ${displayDate} | Shift: ${record.Shift || "1st"}`, startX + totalWidth - 140, 26, { width: 140, align: "center" });
      doc.font("Helvetica").fontSize(7).text(effectiveQf, startX + totalWidth - 140, 40, { width: 140, align: "center" });
      if (pageTotal > 1) {
        doc.font("Helvetica").fontSize(6.5).text(`Page ${pageNo} of ${pageTotal}`, startX + totalWidth - 140, 48, { width: 140, align: "center" });
      }

      doc.rect(startX, 58, totalWidth, 40).stroke();
      doc.font("Helvetica-Bold").fontSize(7.5).fillColor("black");
      doc.text(`Part Name: ${record.PartName || "-"}`, startX + 5, 63);
      doc.text(`Operation No: ${record.OperationNo || "-"}`, startX + 5, 74);
      doc.text(`Description: ${record.OperationDescription || "-"}`, startX + 5, 85, { width: 450 });

      doc.text(`Setter Name: ${record.SetterName || "-"}`, startX + 500, 63);
      doc.text(`Setting Time: ${record.SettingTime || "-"}`, startX + 500, 74);
      doc.text(`Total Time: ${record.TotalTime || "-"}`, startX + 500, 85);

      return 104;
    };

    // Control & Specification are now ONE column
    const colWidths = [30, 360, 40, 40, 40, 40, 40, 40, 50, totalWidth - 680];
    const headers = ["Sl.No", "Control & Specification (Refer W.I)", "LH 1", "RH 1", "LH 2", "RH 2", "LH 3", "RH 3", "Status", "Remarks"];

    const drawHeader = (y) => {
      doc.rect(startX, y, totalWidth, 18).fillAndStroke("#f0f0f0", "black");
      let x = startX;
      doc.fillColor("black").font("Helvetica-Bold").fontSize(7);
      headers.forEach((h, i) => {
        doc.text(h, x + 2, y + 5, { width: colWidths[i] - 4, align: "center" });
        x += colWidths[i];
      });
      return y + 18;
    };

    // Group the saved rows by operation page
    const actualRows = safeParse(record.ActualInspectionData, []);
    const pageMap = new Map();
    actualRows.forEach((r) => {
      const p = toPageNo(r.pageNo);
      if (!pageMap.has(p)) pageMap.set(p, []);
      pageMap.get(p).push(r);
    });
    let pageKeys = [...pageMap.keys()].sort((a, b) => a - b);
    if (pageKeys.length === 0) pageKeys = [1];

    const textX = startX + colWidths[0] + 2;
    const textW = colWidths[1] - 4;
    const IMG_MAX_W = colWidths[1] - 8;
    const IMG_MAX_H = 70;
    let tableY = 104;

    pageKeys.forEach((pk, gi) => {
      if (gi > 0) doc.addPage();
      tableY = drawHeader(drawTopHeader(gi + 1, pageKeys.length));

      (pageMap.get(pk) || []).forEach((r, idx) => {
        let imgBuf = null, imgW = 0, imgH = 0;
        if (typeof r.image === "string" && r.image.startsWith("data:image/")) {
          try {
            imgBuf = Buffer.from(r.image.split(",")[1], "base64");
            const o = doc.openImage(imgBuf);
            const scale = Math.min(IMG_MAX_W / o.width, IMG_MAX_H / o.height, 1);
            imgW = o.width * scale;
            imgH = o.height * scale;
          } catch (e) {
            imgBuf = null;
          }
        }

        const ctrlTxt = r.controlName || "-";
        const specTxt = r.specification || "";
        doc.font("Helvetica-Bold").fontSize(6.5);
        const ctrlH = doc.heightOfString(ctrlTxt, { width: textW });
        doc.font("Helvetica").fontSize(6.5);
        const specH = specTxt ? doc.heightOfString(specTxt, { width: textW }) : 0;
        const textBlockH = ctrlH + (specH ? specH + 2 : 0);
        const rowH = Math.max(16, textBlockH + 8) + (imgBuf ? imgH + 4 : 0);

        if (tableY + rowH > doc.page.height - 70) {
          doc.addPage();
          tableY = drawHeader(20);
        }

        doc.lineWidth(0.5).strokeColor("black");
        doc.rect(startX, tableY, totalWidth, rowH).stroke();
        let x = startX;
        doc.fillColor("black").font("Helvetica").fontSize(6.5);

        const values = [
          String(r.slNo || idx + 1),
          null, // Control & Specification drawn separately below
          r.LH1 || "-", r.RH1 || "-", r.LH2 || "-", r.RH2 || "-", r.LH3 || "-", r.RH3 || "-",
          r.status || "OK",
          r.remarks || "-",
        ];

        values.forEach((v, i) => {
          if (v !== null) {
            doc.font("Helvetica").fontSize(6.5).text(v, x + 2, tableY + 4, { width: colWidths[i] - 4, height: 10, lineBreak: false, ellipsis: true, align: "center" });
          }
          x += colWidths[i];
        });

        // Combined Control + Specification cell
        doc.font("Helvetica-Bold").fontSize(6.5).text(ctrlTxt, textX, tableY + 4, { width: textW, align: "left" });
        if (specTxt) {
          doc.font("Helvetica").fontSize(6.5).text(specTxt, textX, tableY + 4 + ctrlH + 2, { width: textW, align: "left" });
        }
        if (imgBuf) {
          try { doc.image(imgBuf, textX + 2, tableY + 4 + textBlockH + 2, { width: imgW, height: imgH }); } catch (e) {}
        }

        tableY += rowH;
      });
    });

    let sigY = Math.max(tableY + 10, doc.page.height - 50);
    const sigColW = totalWidth / 4;

    doc.lineWidth(0.5).strokeColor("black");
    doc.rect(startX, sigY, totalWidth, 30).stroke();
    doc.font("Helvetica-Bold").fontSize(7).fillColor("black");

    const sigText = (label, val) => `${label}: ${isPendingValue(val) ? "Pending" : val}`;

    doc.text(sigText("INSPECTOR", record.Sign_Inspector), startX + 5, sigY + 10, { width: sigColW, align: "center" });
    doc.text(sigText("SHIFT INCHARGE", record.Sign_ShiftIncharge), startX + sigColW, sigY + 10, { width: sigColW, align: "center" });
    doc.text(sigText("HOF-INSPN", record.Sign_HofInspection), startX + sigColW * 2, sigY + 10, { width: sigColW, align: "center" });
    doc.text(sigText("HOF-PRODN", record.Sign_HofProduction), startX + sigColW * 3, sigY + 10, { width: sigColW, align: "center" });

    doc.end();
  } catch (err) {
    console.error("PDF generator error:", err);
    if (!res.headersSent) res.status(500).json({ error: "PDF generation failed" });
    else res.end();
  }
};

const getShopPartSets = async (req, res) => {
  const { shopId } = req.params;
  const shopIdClean = String(shopId || "3").replace(/[^a-zA-Z0-9]/g, "");
  const tableName = `M${shopIdClean}PartSets`;

  try {
    const request = new sql.Request();
    request.input("tblName", sql.NVarChar(128), tableName);

    const tableCheck = await request.query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = @tblName
    `);

    if (tableCheck.recordset.length === 0) {
      return res.status(200).json([]);
    }

    const result = await new sql.Request().query(`
      SELECT DISTINCT partId, partName
      FROM dbo.[${tableName}]
      WHERE partName IS NOT NULL AND LTRIM(RTRIM(partName)) <> ''
      ORDER BY partName ASC
    `);

    return res.status(200).json(result.recordset);
  } catch (err) {
    console.error(`Error fetching parts from ${tableName}:`, err);
    return res.status(500).json({ error: `Failed to fetch parts from ${tableName}` });
  }
};
// ============================================================
// ADMIN: GET FULL RECORDS FOR FORM EDITOR
// ============================================================
const getAdminJobSetupRecords = async (req, res) => {
  try {
    const { shopId, date } = req.query;
    if (!shopId || !date) {
      return res.status(400).json({ error: "shopId and date are required" });
    }

    const request = new sql.Request();
    request.input("machineShop", sql.VarChar(50), String(shopId));
    request.input("reportDate", sql.Date, String(date).split("T")[0]);

    const result = await request.query(`
      SELECT
        Id, MachineShop, PartName, PartNo, OperationNo, OperationDescription,
        CONVERT(varchar(10), ReportDate, 23) AS ReportDate,
        Shift, SetterName, ReasonForSetup,
        SettingStartedAt, InspectionTimeStage, SettingFinishedAt, SettingTime,
        InspectionTimeMetrology, TotalTime,
        RunningItem, RunningMachineNo, RunningFixtureNo, RunningOperationChange,
        RunningSignificantBreakdown, RunningMcNo, RunningDetail,
        ChangeToItem, ChangeToMachineNo, ChangeToFixtureNo, ChangeToOperationChange,
        ChangeToSignificantBreakdown,
        ActualInspectionData,
        Sign_Inspector, Sign_ShiftIncharge, Sign_HofInspection, Sign_HofProduction,
        AssignedQc, AssignedHofInspection, AssignedHofProduction,
        Status
      FROM dbo.JobSetupVerification
      WHERE IsMasterTemplate = 0
        AND MachineShop = @machineShop
        AND CONVERT(date, ReportDate) = CONVERT(date, @reportDate)
      ORDER BY Id DESC
    `);

    const records = (result.recordset || []).map((r) => ({
      key: r.Id,
      id: r.Id,
      checklistDate: r.ReportDate,
      lineCode: r.OperationNo || "-",
      machineNo: r.PartNo || "-",
      partName: r.PartName || "-",
      partNo: r.PartNo || "",
      operationNo: r.OperationNo || "",
      operationDescription: r.OperationDescription || "",
      reportDate: r.ReportDate,
      shift: r.Shift || "",
      setterName: r.SetterName || "",
      reasonForSetup: r.ReasonForSetup || "",
      settingStartedAt: r.SettingStartedAt || "",
      inspectionTimeStage: r.InspectionTimeStage || "",
      settingFinishedAt: r.SettingFinishedAt || "",
      settingTime: r.SettingTime || "",
      inspectionTimeMetrology: r.InspectionTimeMetrology || "",
      totalTime: r.TotalTime || "",
      runningItem: r.RunningItem || "",
      runningMachineNo: r.RunningMachineNo || "",
      runningFixtureNo: r.RunningFixtureNo || "",
      runningOperationChange: r.RunningOperationChange || "",
      runningSignificantBreakdown: r.RunningSignificantBreakdown || "",
      runningMcNo: r.RunningMcNo || "",
      runningDetail: r.RunningDetail || "",
      changeToItem: r.ChangeToItem || "",
      changeToMachineNo: r.ChangeToMachineNo || "",
      changeToFixtureNo: r.ChangeToFixtureNo || "",
      changeToOperationChange: r.ChangeToOperationChange || "",
      changeToSignificantBreakdown: r.ChangeToSignificantBreakdown || "",
      inspectionRows: safeParse(r.ActualInspectionData, []),
      assignedQc: r.AssignedQc || "",
      assignedHofInspection: r.AssignedHofInspection || "",
      assignedHofProduction: r.AssignedHofProduction || "",
      signInspector: r.Sign_Inspector || "",
      signShiftIncharge: r.Sign_ShiftIncharge || "",
      signHofInspection: r.Sign_HofInspection || "",
      signHofProduction: r.Sign_HofProduction || "",
      status: r.Status || "",
      items: [],
    }));

    return res.status(200).json(records);
  } catch (err) {
    console.error("Error fetching admin job setup records:", err);
    return res.status(500).json({ error: "Failed to fetch job setup records" });
  }
};

// ============================================================
// ADMIN: UPDATE FULL RECORD FROM FORM EDITOR
// ============================================================
const updateAdminJobSetupRecord = async (req, res) => {
  try {
    const b = req.body || {};
    const id = parseInt(b.id, 10);
    if (!id) return res.status(400).json({ error: "Record id is required" });
    if (!b.partName || !String(b.partName).trim()) {
      return res.status(400).json({ error: "partName is required" });
    }
    const reportDate = String(b.reportDate || "").split("T")[0];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reportDate)) {
      return res.status(400).json({ error: "Valid report date is required" });
    }

    let rowsJson = null;
    if (Array.isArray(b.inspectionRows)) {
      const cleaned = b.inspectionRows.map((r, idx) => ({
        ...r,
        pageNo: toPageNo(r.pageNo),
        slNo: Number(r.slNo) || idx + 1,
        controlName: String(r.controlName || ""),
        specification: String(r.specification || ""),
        image: typeof r.image === "string" ? r.image : "",
        LH1: r.LH1 ?? "", RH1: r.RH1 ?? "",
        LH2: r.LH2 ?? "", RH2: r.RH2 ?? "",
        LH3: r.LH3 ?? "", RH3: r.RH3 ?? "",
        status: r.status || "OK",
        remarks: r.remarks ?? "",
      }));
      rowsJson = JSON.stringify(cleaned);
    }

    const s = (v) => String(v ?? "");
    const request = new sql.Request();
    request.input("id", sql.Int, id);
    request.input("partName", sql.NVarChar(255), s(b.partName).trim());
    request.input("partNo", sql.NVarChar(100), s(b.partNo));
    request.input("operationNo", sql.NVarChar(100), s(b.operationNo));
    request.input("operationDescription", sql.NVarChar(1000), s(b.operationDescription));
    request.input("reportDate", sql.Date, reportDate);
    request.input("shift", sql.NVarChar(50), s(b.shift));
    request.input("setterName", sql.NVarChar(255), s(b.setterName));
    request.input("reasonForSetup", sql.NVarChar(1000), s(b.reasonForSetup));
    request.input("settingStartedAt", sql.NVarChar(100), s(b.settingStartedAt));
    request.input("inspectionTimeStage", sql.NVarChar(100), s(b.inspectionTimeStage));
    request.input("settingFinishedAt", sql.NVarChar(100), s(b.settingFinishedAt));
    request.input("settingTime", sql.NVarChar(50), s(b.settingTime));
    request.input("inspectionTimeMetrology", sql.NVarChar(100), s(b.inspectionTimeMetrology));
    request.input("totalTime", sql.NVarChar(50), s(b.totalTime));
    request.input("runningItem", sql.NVarChar(255), s(b.runningItem));
    request.input("runningMachineNo", sql.NVarChar(100), s(b.runningMachineNo));
    request.input("runningFixtureNo", sql.NVarChar(100), s(b.runningFixtureNo));
    request.input("runningOperationChange", sql.NVarChar(255), s(b.runningOperationChange));
    request.input("runningSignificantBreakdown", sql.NVarChar(255), s(b.runningSignificantBreakdown));
    request.input("runningMcNo", sql.NVarChar(100), s(b.runningMcNo));
    request.input("runningDetail", sql.NVarChar(1000), s(b.runningDetail));
    request.input("changeToItem", sql.NVarChar(255), s(b.changeToItem));
    request.input("changeToMachineNo", sql.NVarChar(100), s(b.changeToMachineNo));
    request.input("changeToFixtureNo", sql.NVarChar(100), s(b.changeToFixtureNo));
    request.input("changeToOperationChange", sql.NVarChar(255), s(b.changeToOperationChange));
    request.input("changeToSignificantBreakdown", sql.NVarChar(255), s(b.changeToSignificantBreakdown));
    request.input("actualInspectionData", sql.NVarChar(sql.MAX), rowsJson);
    request.input("signInspector", sql.NVarChar(100), s(b.signInspector));
    request.input("signShiftIncharge", sql.NVarChar(100), s(b.signShiftIncharge));
    request.input("signHofInspection", sql.NVarChar(100), s(b.signHofInspection));
    request.input("signHofProduction", sql.NVarChar(100), s(b.signHofProduction));
    request.input("assignedQc", sql.NVarChar(100), s(b.assignedQc).trim());
    request.input("assignedHofInspection", sql.NVarChar(100), s(b.assignedHofInspection).trim());
    request.input("assignedHofProduction", sql.NVarChar(100), s(b.assignedHofProduction).trim());
    request.input("status", sql.NVarChar(50), s(b.status) || "Submitted");

    const result = await request.query(`
      UPDATE dbo.JobSetupVerification
      SET
        PartName = @partName, PartNo = @partNo, OperationNo = @operationNo,
        OperationDescription = @operationDescription, ReportDate = @reportDate,
        Shift = @shift, SetterName = @setterName, ReasonForSetup = @reasonForSetup,
        SettingStartedAt = @settingStartedAt, InspectionTimeStage = @inspectionTimeStage,
        SettingFinishedAt = @settingFinishedAt, SettingTime = @settingTime,
        InspectionTimeMetrology = @inspectionTimeMetrology, TotalTime = @totalTime,
        RunningItem = @runningItem, RunningMachineNo = @runningMachineNo,
        RunningFixtureNo = @runningFixtureNo, RunningOperationChange = @runningOperationChange,
        RunningSignificantBreakdown = @runningSignificantBreakdown, RunningMcNo = @runningMcNo,
        RunningDetail = @runningDetail,
        ChangeToItem = @changeToItem, ChangeToMachineNo = @changeToMachineNo,
        ChangeToFixtureNo = @changeToFixtureNo, ChangeToOperationChange = @changeToOperationChange,
        ChangeToSignificantBreakdown = @changeToSignificantBreakdown,
        ActualInspectionData = COALESCE(@actualInspectionData, ActualInspectionData),
        Sign_Inspector = @signInspector, Sign_ShiftIncharge = @signShiftIncharge,
        Sign_HofInspection = @signHofInspection, Sign_HofProduction = @signHofProduction,
        AssignedQc = @assignedQc, AssignedHofInspection = @assignedHofInspection,
        AssignedHofProduction = @assignedHofProduction,
        Status = @status,
        UpdatedAt = GETDATE()
      WHERE Id = @id AND IsMasterTemplate = 0
    `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: "Record not found" });
    }
    return res.status(200).json({ message: "Job Setup Verification updated successfully" });
  } catch (err) {
    console.error("Error updating job setup record:", err);
    return res.status(500).json({ error: "Failed to update job setup record" });
  }
};
module.exports = {
  getControlSpecifications,
  listMasterSpecifications,
  saveControlSpecifications,
  getJobSetupRecord,
  saveJobSetupVerification,
  getJobSetupVerificationById,
  getHofInspectionUsers,
  getQcPending,
  getHofInspectionPending,
  getHofProductionPending,
  signQcApproval,
  signHofInspectionApproval,
  signHofProductionApproval,
  generatePdfReport,
  getShopPartSets,
  getAdminJobSetupRecords,
  updateAdminJobSetupRecord
};