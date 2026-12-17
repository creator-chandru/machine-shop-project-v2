const sql = require('../db');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Extract target username regardless of Express route param name
const extractTargetUser = (req) => {
  const paramEntries = Object.entries(req.params || {}).filter(([k]) => k !== 'shopId');
  const raw =
    req.params?.name ||
    req.params?.username ||
    req.params?.peName ||
    req.params?.peUsername ||
    req.params?.pe ||
    req.query?.username ||
    req.query?.name ||
    (paramEntries.length > 0 ? paramEntries[0][1] : '') ||
    req.user?.username ||
    req.user?.employeeId ||
    '';
  return String(raw).trim();
};

// ============================================================
// 1. SAVE / SUBMIT BREAKDOWN INTIMATION REPORT
// ============================================================
const saveBreakdownIntimationReport = async (req, res) => {
  const {
    basicInfo,
    natureOfFailure,
    observation,
    correctiveAction,
    workCompleted,
    performanceReport,
    timeLoss,
    workers,
    spares,
    shopId,
  } = req.body;

  let transaction;
  try {
    transaction = new sql.Transaction();
    await transaction.begin();

    const machineShopId = parseInt(shopId || basicInfo?.machineShop || 3, 10);
    const lineCode = basicInfo?.lineNo || basicInfo?.lineCode || '';
    const reportDate = basicInfo?.date ? String(basicInfo.date).split('T')[0] : null;
    const workCompletedDate = workCompleted?.date ? String(workCompleted.date).split('T')[0] : null;
    const perfDate = performanceReport?.date ? String(performanceReport.date).split('T')[0] : null;

    const inchargeSig = natureOfFailure?.inchargeSignature || '';
    const peWorkSig = workCompleted?.signature || 'Pending';
    const pePerfSig = performanceReport?.signature || 'Pending';

    const isFullyApproved =
      peWorkSig &&
      peWorkSig !== 'Pending' &&
      pePerfSig &&
      pePerfSig !== 'Pending';

    const status = isFullyApproved ? 'Completed' : 'Submitted';

    const insertResult = await transaction
      .request()
      .input('machineShop', sql.Int, machineShopId)
      .input('lineCode', sql.NVarChar(100), lineCode)
      .input('plantName', sql.NVarChar(100), basicInfo?.plantName || '')
      .input('machineNo', sql.NVarChar(100), basicInfo?.machineNo || '')
      .input('reportDate', sql.Date, reportDate)
      .input('shift', sql.NVarChar(20), basicInfo?.shift || 'I')
      .input('reportTime', sql.NVarChar(50), basicInfo?.time || '')
      .input('categoryMechanical', sql.Bit, basicInfo?.category?.mechanical ? 1 : 0)
      .input('categoryElectrical', sql.Bit, basicInfo?.category?.electrical ? 1 : 0)

      .input('failureDescription', sql.NVarChar(sql.MAX), natureOfFailure?.description || '')
      .input('inchargeSignature', sql.NVarChar(200), inchargeSig)

      .input('observationStartTime', sql.NVarChar(50), observation?.workStartTime || '')
      .input('observationDescription', sql.NVarChar(sql.MAX), observation?.description || '')

      .input('correctiveActionType', sql.NVarChar(50), correctiveAction?.actionType || 'Electrical')
      .input('correctiveActionDescription', sql.NVarChar(sql.MAX), correctiveAction?.description || '')

      .input('workCompletedDate', sql.Date, workCompletedDate)
      .input('workCompletedTime', sql.NVarChar(50), workCompleted?.time || '')
      .input('assignedPeWork', sql.NVarChar(100), String(workCompleted?.assignedPe || '').trim())
      .input('workCompletedSignature', sql.NVarChar(200), peWorkSig)

      .input('performanceReportDate', sql.Date, perfDate)
      .input('performanceReportTime', sql.NVarChar(50), performanceReport?.time || '')
      .input('assignedPePerformance', sql.NVarChar(100), String(performanceReport?.assignedPe || '').trim())
      .input('performanceReportSignature', sql.NVarChar(200), pePerfSig)

      .input('timeLossDetailsOt', sql.NVarChar(sql.MAX), timeLoss?.detailsOfOt || '')
      .input('timeLossData', sql.NVarChar(sql.MAX), timeLoss ? JSON.stringify(timeLoss) : '')
      .input('workersData', sql.NVarChar(sql.MAX), workers ? JSON.stringify(workers) : '')
      .input('sparesData', sql.NVarChar(sql.MAX), spares ? JSON.stringify(spares) : '')
      .input('status', sql.NVarChar(50), status)
      .query(`
        INSERT INTO BreakdownIntimationReport (
          machineShop, lineCode, plantName, machineNo,
          reportDate, shift, reportTime, categoryMechanical, categoryElectrical,
          failureDescription, inchargeSignature,
          observationStartTime, observationDescription,
          correctiveActionType, correctiveActionDescription,
          workCompletedDate, workCompletedTime, assignedPeWork, workCompletedSignature,
          performanceReportDate, performanceReportTime, assignedPePerformance, performanceReportSignature,
          timeLossDetailsOt, timeLossData, workersData, sparesData, status
        )
        OUTPUT INSERTED.id
        VALUES (
          @machineShop, @lineCode, @plantName, @machineNo,
          @reportDate, @shift, @reportTime, @categoryMechanical, @categoryElectrical,
          @failureDescription, @inchargeSignature,
          @observationStartTime, @observationDescription,
          @correctiveActionType, @correctiveActionDescription,
          @workCompletedDate, @workCompletedTime, @assignedPeWork, @workCompletedSignature,
          @performanceReportDate, @performanceReportTime, @assignedPePerformance, @performanceReportSignature,
          @timeLossDetailsOt, @timeLossData, @workersData, @sparesData, @status
        )
      `);

    await transaction.commit();
    const newId = insertResult.recordset[0].id;

    return res.status(201).json({
      message: 'Breakdown Intimation / Service Report saved successfully!',
      reportId: newId,
    });
  } catch (err) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) {}
    }
    console.error('Error saving Breakdown Intimation Report:', err);
    return res.status(500).json({ error: 'Failed to save Breakdown Intimation Report' });
  }
};

// ============================================================
// 2. GET BREAKDOWN REPORTS (FILTERING)
// ============================================================
const getBreakdownIntimationReports = async (req, res) => {
  const { lineCode, machineNo, date, shift, shopId } = req.query;

  try {
    let query = `SELECT * FROM BreakdownIntimationReport WHERE 1=1`;
    const request = new sql.Request();

    if (shopId) {
      request.input('machineShop', sql.Int, parseInt(shopId, 10));
      query += ` AND machineShop = @machineShop`;
    }
    if (lineCode) {
      request.input('lineCode', sql.NVarChar(100), lineCode);
      query += ` AND lineCode = @lineCode`;
    }
    if (machineNo) {
      request.input('machineNo', sql.NVarChar(100), machineNo);
      query += ` AND machineNo = @machineNo`;
    }
    if (date) {
      request.input('reportDate', sql.Date, String(date).split('T')[0]);
      query += ` AND reportDate = @reportDate`;
    }
    if (shift) {
      request.input('shift', sql.NVarChar(20), shift);
      query += ` AND shift = @shift`;
    }

    query += ` ORDER BY id DESC`;

    const result = await request.query(query);
    const records = result.recordset.map((r) => ({
      ...r,
      timeLoss: r.timeLossData ? JSON.parse(r.timeLossData) : null,
      workers: r.workersData ? JSON.parse(r.workersData) : [],
      spares: r.sparesData ? JSON.parse(r.sparesData) : [],
    }));

    return res.status(200).json(records);
  } catch (err) {
    console.error('Error fetching Breakdown Reports:', err);
    return res.status(500).json({ error: 'Failed to fetch Breakdown Reports' });
  }
};

// ============================================================
// 3. GET PE PENDING BREAKDOWN REPORTS
// ============================================================
const getPePendingBreakdownReports = async (req, res) => {
  try {
    const peName = extractTargetUser(req);
    const { shopId } = req.query;

    if (!peName) {
      return res.status(200).json([]);
    }

    const request = new sql.Request();

    let shopFilter = '';
    if (shopId) {
      request.input('machineShop', sql.Int, parseInt(shopId, 10));
      shopFilter = ' AND machineShop = @machineShop';
    }

    let pendingFilter = '';
    if (peName.toLowerCase() === 'all') {
      pendingFilter = `
        (workCompletedSignature IS NULL OR LTRIM(RTRIM(workCompletedSignature)) = '' OR workCompletedSignature = 'Pending'
         OR performanceReportSignature IS NULL OR LTRIM(RTRIM(performanceReportSignature)) = '' OR performanceReportSignature = 'Pending')
      `;
    } else {
      request.input('peName', sql.NVarChar(100), peName);
      pendingFilter = `
        (
          (
            (workCompletedSignature IS NULL OR LTRIM(RTRIM(workCompletedSignature)) = '' OR workCompletedSignature = 'Pending')
            AND (
              (assignedPeWork IS NOT NULL AND LTRIM(RTRIM(assignedPeWork)) <> '' AND LOWER(LTRIM(RTRIM(assignedPeWork))) = LOWER(@peName))
              OR (
                (assignedPeWork IS NULL OR LTRIM(RTRIM(assignedPeWork)) = '')
                AND (assignedPePerformance IS NULL OR LTRIM(RTRIM(assignedPePerformance)) = '')
              )
            )
          )
          OR
          (
            (performanceReportSignature IS NULL OR LTRIM(RTRIM(performanceReportSignature)) = '' OR performanceReportSignature = 'Pending')
            AND (
              (assignedPePerformance IS NOT NULL AND LTRIM(RTRIM(assignedPePerformance)) <> '' AND LOWER(LTRIM(RTRIM(assignedPePerformance))) = LOWER(@peName))
              OR (
                (assignedPeWork IS NULL OR LTRIM(RTRIM(assignedPeWork)) = '')
                AND (assignedPePerformance IS NULL OR LTRIM(RTRIM(assignedPePerformance)) = '')
              )
            )
          )
        )
      `;
    }

    const result = await request.query(`
      SELECT 
        id,
        machineShop,
        lineCode,
        plantName,
        machineNo,
        FORMAT(reportDate, 'yyyy-MM-dd') AS reportDate,
        shift,
        inchargeSignature AS shiftInchargeName,
        assignedPeWork,
        assignedPePerformance,
        workCompletedSignature,
        performanceReportSignature,
        status
      FROM BreakdownIntimationReport
      WHERE ${pendingFilter}
        ${shopFilter}
      ORDER BY reportDate DESC, id DESC
    `);

    return res.status(200).json(result.recordset);
  } catch (err) {
    console.error('PE Breakdown Pending Fetch Error:', err);
    return res.status(500).json({ message: 'DB error' });
  }
};

// ============================================================
// 4. SIGN PE APPROVAL
// ============================================================
const signPeBreakdownReport = async (req, res) => {
  try {
    const { id, lineCode, date, signature, peUsername } = req.body;
    const signVal = String(signature || peUsername || 'Approved').trim();
    const peIdentity = String(peUsername || signature || '').trim();

    if (!id && (!lineCode || !date)) {
      return res.status(400).json({ message: 'id or (lineCode and date) are required' });
    }

    const request = new sql.Request();
    request.input('signature', sql.NVarChar(200), signVal);
    request.input('peIdentity', sql.NVarChar(100), peIdentity);

    let whereFilter = '';
    if (id) {
      request.input('id', sql.Int, id);
      whereFilter = ` AND id = @id`;
    } else if (lineCode && date) {
      request.input('lineCode', sql.NVarChar(100), lineCode);
      request.input('reportDate', sql.Date, String(date).split('T')[0]);
      whereFilter = ` AND lineCode = @lineCode AND reportDate = @reportDate`;
    }

    const query = `
      UPDATE BreakdownIntimationReport
      SET 
        workCompletedSignature = CASE
          WHEN (workCompletedSignature IS NULL OR LTRIM(RTRIM(workCompletedSignature)) = '' OR workCompletedSignature = 'Pending')
           AND (
             (assignedPeWork IS NOT NULL AND LTRIM(RTRIM(assignedPeWork)) <> '' AND LOWER(LTRIM(RTRIM(assignedPeWork))) = LOWER(@peIdentity))
             OR ((assignedPeWork IS NULL OR LTRIM(RTRIM(assignedPeWork)) = '') AND (assignedPePerformance IS NULL OR LTRIM(RTRIM(assignedPePerformance)) = ''))
           )
          THEN @signature
          ELSE workCompletedSignature
        END,
        performanceReportSignature = CASE
          WHEN (performanceReportSignature IS NULL OR LTRIM(RTRIM(performanceReportSignature)) = '' OR performanceReportSignature = 'Pending')
           AND (
             (assignedPePerformance IS NOT NULL AND LTRIM(RTRIM(assignedPePerformance)) <> '' AND LOWER(LTRIM(RTRIM(assignedPePerformance))) = LOWER(@peIdentity))
             OR ((assignedPeWork IS NULL OR LTRIM(RTRIM(assignedPeWork)) = '') AND (assignedPePerformance IS NULL OR LTRIM(RTRIM(assignedPePerformance)) = ''))
           )
          THEN @signature
          ELSE performanceReportSignature
        END,
        status = CASE
          WHEN (
            (CASE
              WHEN (workCompletedSignature IS NULL OR LTRIM(RTRIM(workCompletedSignature)) = '' OR workCompletedSignature = 'Pending')
               AND ((assignedPeWork IS NOT NULL AND LTRIM(RTRIM(assignedPeWork)) <> '' AND LOWER(LTRIM(RTRIM(assignedPeWork))) = LOWER(@peIdentity))
                    OR ((assignedPeWork IS NULL OR LTRIM(RTRIM(assignedPeWork)) = '') AND (assignedPePerformance IS NULL OR LTRIM(RTRIM(assignedPePerformance)) = '')))
              THEN @signature ELSE workCompletedSignature END) NOT IN ('', 'Pending')
            AND
            (CASE
              WHEN (performanceReportSignature IS NULL OR LTRIM(RTRIM(performanceReportSignature)) = '' OR performanceReportSignature = 'Pending')
               AND ((assignedPePerformance IS NOT NULL AND LTRIM(RTRIM(assignedPePerformance)) <> '' AND LOWER(LTRIM(RTRIM(assignedPePerformance))) = LOWER(@peIdentity))
                    OR ((assignedPeWork IS NULL OR LTRIM(RTRIM(assignedPeWork)) = '') AND (assignedPePerformance IS NULL OR LTRIM(RTRIM(assignedPePerformance)) = '')))
              THEN @signature ELSE performanceReportSignature END) NOT IN ('', 'Pending')
          )
          THEN 'Completed'
          ELSE status
        END
      WHERE 1=1
        AND (
          (
            (workCompletedSignature IS NULL OR LTRIM(RTRIM(workCompletedSignature)) = '' OR workCompletedSignature = 'Pending')
            AND ((assignedPeWork IS NOT NULL AND LTRIM(RTRIM(assignedPeWork)) <> '' AND LOWER(LTRIM(RTRIM(assignedPeWork))) = LOWER(@peIdentity))
                 OR ((assignedPeWork IS NULL OR LTRIM(RTRIM(assignedPeWork)) = '') AND (assignedPePerformance IS NULL OR LTRIM(RTRIM(assignedPePerformance)) = '')))
          )
          OR
          (
            (performanceReportSignature IS NULL OR LTRIM(RTRIM(performanceReportSignature)) = '' OR performanceReportSignature = 'Pending')
            AND ((assignedPePerformance IS NOT NULL AND LTRIM(RTRIM(assignedPePerformance)) <> '' AND LOWER(LTRIM(RTRIM(assignedPePerformance))) = LOWER(@peIdentity))
                 OR ((assignedPeWork IS NULL OR LTRIM(RTRIM(assignedPeWork)) = '') AND (assignedPePerformance IS NULL OR LTRIM(RTRIM(assignedPePerformance)) = '')))
          )
        )
        ${whereFilter}
    `;

    const result = await request.query(query);
    if (!result.rowsAffected[0]) {
      return res.status(404).json({ message: 'No pending record found for your assignment' });
    }

    return res.status(200).json({ success: true, message: 'Breakdown Report approved by PE successfully!' });
  } catch (err) {
    console.error('Sign PE Breakdown Error:', err);
    return res.status(500).json({ message: 'Failed to approve Breakdown Report' });
  }
};

// ============================================================
// 5. GENERATE PDF REPORT (WITH HISTORICAL QF EFFECTIVE DATES)
// ============================================================
const generateBreakdownPdfReport = async (req, res) => {
  try {
    const { fromDate, toDate, shopId, lineCode, date } = req.query;

    const request = new sql.Request();
    let query = `
      SELECT 
        id, machineShop, lineCode, plantName, machineNo,
        FORMAT(reportDate, 'yyyy-MM-dd') AS reportDate,
        shift, reportTime, categoryMechanical, categoryElectrical,
        failureDescription, inchargeSignature,
        observationStartTime, observationDescription,
        correctiveActionType, correctiveActionDescription,
        FORMAT(workCompletedDate, 'yyyy-MM-dd') AS workCompletedDate,
        workCompletedTime, assignedPeWork, workCompletedSignature,
        FORMAT(performanceReportDate, 'yyyy-MM-dd') AS performanceReportDate,
        performanceReportTime, assignedPePerformance, performanceReportSignature,
        timeLossDetailsOt, timeLossData, workersData, sparesData
      FROM BreakdownIntimationReport
      WHERE 1=1
    `;

    if (fromDate && toDate) {
      const cleanFrom = String(fromDate).split('T')[0];
      const cleanTo = String(toDate).split('T')[0];
      request.input('fromDate', sql.Date, cleanFrom);
      request.input('toDate', sql.Date, cleanTo);
      query += ` AND reportDate >= @fromDate AND reportDate <= @toDate`;
    } else if (date) {
      const cleanDate = String(date).split('T')[0];
      request.input('reportDate', sql.Date, cleanDate);
      query += ` AND reportDate = @reportDate`;
    } else {
      return res.status(400).send("fromDate and toDate (or date) are required.");
    }

    if (lineCode) {
      request.input('lineCode', sql.NVarChar(100), lineCode);
      query += ` AND lineCode = @lineCode`;
    }

    if (shopId) {
      request.input('machineShop', sql.Int, parseInt(shopId, 10));
      query += ` AND machineShop = @machineShop`;
    }

    query += ` ORDER BY reportDate ASC, lineCode ASC, shift ASC, id ASC`;

    const result = await request.query(query);
    const records = result.recordset;

    if (!records || records.length === 0) {
      return res.status(404).send("No records found for the selected parameters.");
    }

    let qfHistory = [];
    try {
      const qfRes = await sql.query(`
        SELECT id, formName, qfValue, FORMAT(date, 'yyyy-MM-dd') AS date 
        FROM BreakdownIntimationQFvalues 
        ORDER BY date DESC, id DESC
      `);
      qfHistory = qfRes.recordset || [];
    } catch (qfErr) {
      console.error("Warning: Could not fetch BreakdownIntimationQFvalues:", qfErr.message);
    }

    const getEffectiveQfValue = (recordDateStr) => {
      const fallback = "QF/07/MRO-10, Rev. No.:01 dt 01.04.2022";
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

    const doc = new PDFDocument({ margin: 25, size: "A4", layout: "portrait", bufferPages: true });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=Breakdown_Report_${fromDate || date}_to_${toDate || date}.pdf`
    );
    doc.pipe(res);

    const startX = 25;
    const pageWidth = doc.page.width - 50;
    const pad = 3;

    records.forEach((r, idx) => {
      if (idx > 0) doc.addPage();

      let currY = 25;
      const effectiveQf = getEffectiveQfValue(r.reportDate);

      doc.font("Helvetica-Bold").fontSize(15).fillColor("black").text("SAKTHI", startX, currY);
      doc.fontSize(13).text("AUTO", startX, currY + 15);

      const titleBoxW = 280;
      const titleBoxX = startX + (pageWidth - titleBoxW) / 2;
      doc.lineWidth(1).strokeColor("black").roundedRect(titleBoxX, currY + 10, titleBoxW, 20, 4).stroke();
      doc.font("Helvetica-Bold").fontSize(9).text("BREAKDOWN INTIMATION / SERVICE REPORT", titleBoxX, currY + 16, { width: titleBoxW, align: "center" });

      currY += 38;

      const infoBoxH = 60;
      doc.lineWidth(0.8).rect(startX, currY, pageWidth, infoBoxH).stroke();

      const [yy, mm, dd] = String(r.reportDate || '').split('-');
      const displayDate = dd && mm && yy ? `${dd}/${mm}/${yy}` : (r.reportDate || '-');

      doc.font("Helvetica-Bold").fontSize(8);
      doc.text("Plant Name :", startX + 6, currY + 6);
      doc.font("Helvetica").text(r.plantName || "-", startX + 65, currY + 6);

      doc.font("Helvetica-Bold").text("Line No :", startX + 6, currY + 20);
      doc.font("Helvetica").text(r.lineCode || "-", startX + 65, currY + 20);

      doc.font("Helvetica-Bold").text("Machine No :", startX + 6, currY + 34);
      doc.font("Helvetica").text(r.machineNo || "-", startX + 65, currY + 34);

      const col2X = startX + 310;
      doc.font("Helvetica-Bold").text("Date :", col2X, currY + 6);
      doc.font("Helvetica").text(displayDate, col2X + 38, currY + 6);

      doc.font("Helvetica-Bold").text("Shift :", col2X, currY + 20);
      doc.font("Helvetica").text(r.shift || "-", col2X + 38, currY + 20);

      doc.font("Helvetica-Bold").text("Time :", col2X, currY + 34);
      doc.font("Helvetica").text(r.reportTime || "-", col2X + 38, currY + 34);

      doc.font("Helvetica-Bold").text("Category of Complaint :", startX + 6, currY + 47);

      const mechBoxX = startX + 115;
      doc.rect(mechBoxX, currY + 47, 7, 7).stroke();
      if (r.categoryMechanical) doc.font("Helvetica-Bold").fontSize(7).text("✓", mechBoxX + 1, currY + 47);
      doc.font("Helvetica").fontSize(8).text("Mechanical", mechBoxX + 12, currY + 47);

      const elecBoxX = mechBoxX + 85;
      doc.rect(elecBoxX, currY + 47, 7, 7).stroke();
      if (r.categoryElectrical) doc.font("Helvetica-Bold").fontSize(7).text("✓", elecBoxX + 1, currY + 47);
      doc.font("Helvetica").fontSize(8).text("Electrical", elecBoxX + 12, currY + 47);

      currY += infoBoxH + 4;

      const nofH = 46;
      doc.lineWidth(0.8).rect(startX, currY, pageWidth, nofH).stroke();
      doc.font("Helvetica-Bold").fontSize(8).text("Nature of Failure :", startX + 6, currY + 4);
      doc.font("Helvetica").fontSize(8).text(r.failureDescription || "-", startX + 16, currY + 16, { width: pageWidth - 200, height: 26 });

      const inchargeApproved = r.inchargeSignature && !String(r.inchargeSignature).toLowerCase().includes("pending");
      doc.font("Helvetica-Bold").fontSize(7.5).text("Incharge Signature :", pageWidth - 145, currY + 14);
      doc.rect(pageWidth - 55, currY + 10, 75, 18).stroke();
      if (inchargeApproved) {
        doc.fillColor("#16a34a").font("Helvetica-Bold").fontSize(6.5).text(`✓ ${String(r.inchargeSignature).toUpperCase()}`, pageWidth - 55, currY + 15, { width: 75, align: "center" }).fillColor("black");
      } else {
        doc.fillColor("red").font("Helvetica").fontSize(7).text("Pending", pageWidth - 55, currY + 15, { width: 75, align: "center" }).fillColor("black");
      }

      currY += nofH + 4;

      const obsH = 46;
      doc.lineWidth(0.8).rect(startX, currY, pageWidth, obsH).stroke();
      doc.font("Helvetica-Bold").fontSize(8).text("Maintenance Team Observation :", startX + 6, currY + 4);
      doc.font("Helvetica-Bold").text(`Work Start Time :  ${r.observationStartTime || '-'}`, pageWidth - 150, currY + 4);
      doc.font("Helvetica").fontSize(8).text(r.observationDescription || "-", startX + 16, currY + 16, { width: pageWidth - 32, height: 26 });

      currY += obsH + 4;

      const caH = 54;
      doc.lineWidth(0.8).rect(startX, currY, pageWidth, caH).stroke();
      doc.font("Helvetica-Bold").fontSize(8).text("Corrective action :", startX + 6, currY + 4);

      const actionTypes = ["Electrical", "Mechanical", "Service"];
      const actBtnW = 60;
      let actBtnX = startX + 220;
      actionTypes.forEach((act) => {
        const isSelected = String(r.correctiveActionType || "").toLowerCase() === act.toLowerCase();
        doc.rect(actBtnX, currY + 3, actBtnW, 14).stroke();
        if (isSelected) {
          doc.rect(actBtnX, currY + 3, actBtnW, 14).fillAndStroke("#e5e7eb", "black");
          doc.fillColor("black").font("Helvetica-Bold").fontSize(7.5).text(act, actBtnX, currY + 6, { width: actBtnW, align: "center" });
        } else {
          doc.font("Helvetica").fontSize(7.5).text(act, actBtnX, currY + 6, { width: actBtnW, align: "center" });
        }
        actBtnX += actBtnW;
      });

      doc.font("Helvetica").fontSize(8).text(r.correctiveActionDescription || "-", startX + 16, currY + 22, { width: pageWidth - 32, height: 28 });

      currY += caH + 4;

      const dualH = 46;
      const halfW = (pageWidth - 4) / 2;

      doc.lineWidth(0.8).rect(startX, currY, halfW, dualH).stroke();
      doc.font("Helvetica-Bold").fontSize(8).text("Work Completed status :", startX + 6, currY + 4);
      doc.font("Helvetica").fontSize(7.5).text(`Date : ${r.workCompletedDate || '-'}`, startX + 10, currY + 16);
      doc.text(`Time : ${r.workCompletedTime || '-'}`, startX + 10, currY + 28);

      const workPeApproved = r.workCompletedSignature && !String(r.workCompletedSignature).toLowerCase().includes("pending");
      doc.font("Helvetica-Bold").fontSize(7).text("PE Sign :", startX + halfW - 110, currY + 22);
      doc.rect(startX + halfW - 75, currY + 18, 70, 16).stroke();
      if (workPeApproved) {
        doc.fillColor("#16a34a").font("Helvetica-Bold").fontSize(6.5).text(`✓ ${String(r.workCompletedSignature).toUpperCase()}`, startX + halfW - 75, currY + 22, { width: 70, align: "center" }).fillColor("black");
      } else {
        doc.fillColor("red").font("Helvetica").fontSize(6.5).text("Pending", startX + halfW - 75, currY + 22, { width: 70, align: "center" }).fillColor("black");
      }

      const rightBoxX = startX + halfW + 4;
      doc.lineWidth(0.8).rect(rightBoxX, currY, halfW, dualH).stroke();
      doc.font("Helvetica-Bold").fontSize(8).text("Machine Performance Report :", rightBoxX + 6, currY + 4);
      doc.font("Helvetica").fontSize(7.5).text(`Date : ${r.performanceReportDate || '-'}`, rightBoxX + 10, currY + 16);
      doc.text(`Time : ${r.performanceReportTime || '-'}`, rightBoxX + 10, currY + 28);

      const perfPeApproved = r.performanceReportSignature && !String(r.performanceReportSignature).toLowerCase().includes("pending");
      doc.font("Helvetica-Bold").fontSize(7).text("PE Sign :", rightBoxX + halfW - 110, currY + 22);
      doc.rect(rightBoxX + halfW - 75, currY + 18, 70, 16).stroke();
      if (perfPeApproved) {
        doc.fillColor("#16a34a").font("Helvetica-Bold").fontSize(6.5).text(`✓ ${String(r.performanceReportSignature).toUpperCase()}`, rightBoxX + halfW - 75, currY + 22, { width: 70, align: "center" }).fillColor("black");
      } else {
        doc.fillColor("red").font("Helvetica").fontSize(6.5).text("Pending", rightBoxX + halfW - 75, currY + 22, { width: 70, align: "center" }).fillColor("black");
      }

      currY += dualH + 4;

      doc.font("Helvetica-Bold").fontSize(8).text("Time Loss in Minutes :", startX, currY);
      currY += 10;

      let tlParsed = { from: {}, to: {}, timeLoss: {}, detailsOfOt: "" };
      try { tlParsed = r.timeLossData ? JSON.parse(r.timeLossData) : tlParsed; } catch (_) {}

      const tlCols = ["TD", "WM", "SS", "SP", "OT", "AT", "TT"];
      const metricColW = 85;
      const dataColW = (pageWidth - metricColW) / tlCols.length;
      const cellH = 13;

      doc.rect(startX, currY, metricColW, cellH).fillAndStroke("#f3f4f6", "black");
      doc.fillColor("black").font("Helvetica-Bold").fontSize(7.5).text("", startX, currY + 3);

      tlCols.forEach((col, i) => {
        const xPos = startX + metricColW + i * dataColW;
        doc.rect(xPos, currY, dataColW, cellH).fillAndStroke("#f3f4f6", "black");
        doc.fillColor("black").font("Helvetica-Bold").fontSize(7.5).text(col, xPos, currY + 3, { width: dataColW, align: "center" });
      });
      currY += cellH;

      doc.rect(startX, currY, metricColW, cellH).stroke();
      doc.font("Helvetica-Bold").fontSize(7.5).text("From", startX + pad, currY + 3);
      tlCols.forEach((col, i) => {
        const xPos = startX + metricColW + i * dataColW;
        doc.rect(xPos, currY, dataColW, cellH).stroke();
        doc.font("Helvetica").fontSize(7.5).text(tlParsed.from?.[col.toLowerCase()] || "-", xPos, currY + 3, { width: dataColW, align: "center" });
      });
      currY += cellH;

      doc.rect(startX, currY, metricColW, cellH).stroke();
      doc.font("Helvetica-Bold").fontSize(7.5).text("To", startX + pad, currY + 3);
      tlCols.forEach((col, i) => {
        const xPos = startX + metricColW + i * dataColW;
        doc.rect(xPos, currY, dataColW, cellH).stroke();
        doc.font("Helvetica").fontSize(7.5).text(tlParsed.to?.[col.toLowerCase()] || "-", xPos, currY + 3, { width: dataColW, align: "center" });
      });
      currY += cellH;

      doc.rect(startX, currY, metricColW, cellH).stroke();
      doc.font("Helvetica-Bold").fontSize(7.5).text("Time Loss (Mins)", startX + pad, currY + 3);
      tlCols.forEach((col, i) => {
        const xPos = startX + metricColW + i * dataColW;
        doc.rect(xPos, currY, dataColW, cellH).stroke();
        doc.font("Helvetica-Bold").fontSize(7.5).text(String(tlParsed.timeLoss?.[col.toLowerCase()] || "-"), xPos, currY + 3, { width: dataColW, align: "center" });
      });
      currY += cellH;

      doc.font("Helvetica-Bold").fontSize(7.5).text("Details of OT :", startX, currY + 3);
      doc.font("Helvetica").text(r.timeLossDetailsOt || tlParsed.detailsOfOt || "-", startX + 65, currY + 3);
      currY += 13;

      doc.font("Helvetica-Bold").fontSize(8).text("Work attended by :", startX, currY);
      currY += 10;

      let workersParsed = [];
      try { workersParsed = r.workersData ? JSON.parse(r.workersData) : []; } catch (_) {}
      if (!Array.isArray(workersParsed) || workersParsed.length === 0) {
        workersParsed = [{ empNo: "-", employeeName: "-", from: "-", to: "-", time: "-" }];
      }

      const wCols = [
        { title: "EMP. NO.", width: 80, align: "center" },
        { title: "EMPLOYEE NAME", width: 225, align: "left" },
        { title: "FROM", width: 80, align: "center" },
        { title: "TO", width: 80, align: "center" },
        { title: "TIME", width: 80, align: "center" }
      ];

      let curWX = startX;
      wCols.forEach((c) => {
        doc.rect(curWX, currY, c.width, cellH).fillAndStroke("#f3f4f6", "black");
        doc.fillColor("black").font("Helvetica-Bold").fontSize(7.5).text(c.title, curWX, currY + 3, { width: c.width, align: "center" });
        curWX += c.width;
      });
      currY += cellH;

      workersParsed.slice(0, 3).forEach((w) => {
        curWX = startX;
        const vals = [w.empNo || "-", w.employeeName || "-", w.from || "-", w.to || "-", w.time || "-"];
        wCols.forEach((c, i) => {
          doc.rect(curWX, currY, c.width, cellH).stroke();
          doc.font("Helvetica").fontSize(7.5).text(vals[i], curWX + (c.align === "left" ? 6 : 0), currY + 3, { width: c.width - (c.align === "left" ? 12 : 0), align: c.align });
          curWX += c.width;
        });
        currY += cellH;
      });

      currY += 4;

      doc.font("Helvetica-Bold").fontSize(8).text("Spares Consumed :", startX, currY);
      currY += 10;

      let sparesParsed = [];
      try { sparesParsed = r.sparesData ? JSON.parse(r.sparesData) : []; } catch (_) {}
      if (!Array.isArray(sparesParsed) || sparesParsed.length === 0) {
        sparesParsed = [{ slNo: "1", itemCode: "-", description: "-", quantity: "-" }];
      }

      const sCols = [
        { title: "SL. NO.", width: 55, align: "center" },
        { title: "ITEM CODE", width: 130, align: "center" },
        { title: "DESCRIPTION", width: 270, align: "left" },
        { title: "QUANTITY", width: 90, align: "center" }
      ];

      let curSX = startX;
      sCols.forEach((c) => {
        doc.rect(curSX, currY, c.width, cellH).fillAndStroke("#f3f4f6", "black");
        doc.fillColor("black").font("Helvetica-Bold").fontSize(7.5).text(c.title, curSX, currY + 3, { width: c.width, align: "center" });
        curSX += c.width;
      });
      currY += cellH;

      sparesParsed.slice(0, 3).forEach((s, sIdx) => {
        curSX = startX;
        const vals = [String(s.slNo || sIdx + 1), s.itemCode || "-", s.description || "-", String(s.quantity || "-")];
        sCols.forEach((c, i) => {
          doc.rect(curSX, currY, c.width, cellH).stroke();
          doc.font("Helvetica").fontSize(7.5).text(vals[i], curSX + (c.align === "left" ? 6 : 0), currY + 3, { width: c.width - (c.align === "left" ? 12 : 0), align: c.align });
          curSX += c.width;
        });
        currY += cellH;
      });

      currY += 4;

      const legH = 46;
      doc.lineWidth(0.8).rect(startX, currY, pageWidth, legH).stroke();
      doc.font("Helvetica-Bold").fontSize(7).text("LEGEND FOR ABBREVIATIONS :", startX + 6, currY + 4);

      doc.font("Helvetica").fontSize(6.5);
      doc.text("TD  - TRANSITION DELAY", startX + 12, currY + 16);
      doc.text("WM - MANPOWER SHORTAGE", startX + 12, currY + 26);
      doc.text("SS   - DELAY IN STORES SERVICES", startX + 12, currY + 36);

      doc.text("SP  - DOWN FOR SPARES", startX + 190, currY + 16);
      doc.text("OT  - OTHERS", startX + 190, currY + 26);

      doc.text("AT  - ACTUAL TIME (WORKED)", startX + 350, currY + 16);
      doc.text("TT  - TOTAL DOWN TIME", startX + 350, currY + 26);

      doc.font("Helvetica").fontSize(6.5).fillColor("#4b5563").text(effectiveQf, startX, currY + legH + 4);
    });

    doc.end();
  } catch (err) {
    console.error("PDF generation error:", err);
    if (!res.headersSent) {
      res.status(500).json({ message: "PDF generation failed" });
    } else {
      res.end();
    }
  }
};

// ============================================================
// 6. ADMIN: GET RECORDS FOR FORM EDITOR
// ============================================================
const getAdminBreakdownRecords = async (req, res) => {
  try {
    const { shopId, date, lineCode } = req.query;
    if (!shopId || !date || !lineCode) {
      return res.status(400).json({ error: 'shopId, date, and lineCode are required' });
    }

    const request = new sql.Request();
    request.input('machineShop', sql.Int, parseInt(shopId, 10));
    request.input('reportDate', sql.Date, String(date).split('T')[0]);
    request.input('lineCode', sql.NVarChar(100), lineCode);

    const result = await request.query(`
      SELECT * FROM BreakdownIntimationReport
      WHERE machineShop = @machineShop
        AND reportDate = @reportDate
        AND lineCode = @lineCode
      ORDER BY id DESC
    `);

    const records = (result.recordset || []).map((r) => ({
      key: r.id,
      id: r.id,
      checklistDate: r.reportDate ? new Date(r.reportDate).toISOString().split('T')[0] : '',
      lineCode: r.lineCode || '',
      machineNo: r.machineNo || '',
      plantName: r.plantName || '',
      shift: r.shift || 'I',
      reportTime: r.reportTime || '',
      categoryMechanical: Boolean(r.categoryMechanical),
      categoryElectrical: Boolean(r.categoryElectrical),
      failureDescription: r.failureDescription || '',
      inchargeSignature: r.inchargeSignature || '',
      observationStartTime: r.observationStartTime || '',
      observationDescription: r.observationDescription || '',
      correctiveActionType: r.correctiveActionType || 'Electrical',
      correctiveActionDescription: r.correctiveActionDescription || '',
      workCompletedDate: r.workCompletedDate ? new Date(r.workCompletedDate).toISOString().split('T')[0] : '',
      workCompletedTime: r.workCompletedTime || '',
      assignedPeWork: r.assignedPeWork || '',
      workCompletedSignature: r.workCompletedSignature || '',
      performanceReportDate: r.performanceReportDate ? new Date(r.performanceReportDate).toISOString().split('T')[0] : '',
      performanceReportTime: r.performanceReportTime || '',
      assignedPePerformance: r.assignedPePerformance || '',
      performanceReportSignature: r.performanceReportSignature || '',
      timeLossDetailsOt: r.timeLossDetailsOt || '',
      status: r.status || '',
      partName: r.plantName || '-',
      items: [],
    }));

    return res.status(200).json(records);
  } catch (err) {
    console.error('Error fetching admin breakdown records:', err);
    return res.status(500).json({ error: 'Failed to fetch breakdown records' });
  }
};

// ============================================================
// 7. ADMIN: UPDATE RECORD FROM FORM EDITOR
// ============================================================
const updateAdminBreakdownRecord = async (req, res) => {
  try {
    const {
      id,
      plantName,
      machineNo,
      shift,
      reportTime,
      categoryMechanical,
      categoryElectrical,
      failureDescription,
      inchargeSignature,
      observationStartTime,
      observationDescription,
      correctiveActionType,
      correctiveActionDescription,
      workCompletedDate,
      workCompletedTime,
      assignedPeWork,
      workCompletedSignature,
      performanceReportDate,
      performanceReportTime,
      assignedPePerformance,
      performanceReportSignature,
      timeLossDetailsOt,
    } = req.body;

    if (!id) return res.status(400).json({ error: 'Record id is required' });

    const request = new sql.Request();
    request.input('id', sql.Int, parseInt(id, 10));
    request.input('plantName', sql.NVarChar(100), plantName || '');
    request.input('machineNo', sql.NVarChar(100), machineNo || '');
    request.input('shift', sql.NVarChar(20), shift || 'I');
    request.input('reportTime', sql.NVarChar(50), reportTime || '');
    request.input('categoryMechanical', sql.Bit, categoryMechanical ? 1 : 0);
    request.input('categoryElectrical', sql.Bit, categoryElectrical ? 1 : 0);
    request.input('failureDescription', sql.NVarChar(sql.MAX), failureDescription || '');
    request.input('inchargeSignature', sql.NVarChar(200), inchargeSignature || '');
    request.input('observationStartTime', sql.NVarChar(50), observationStartTime || '');
    request.input('observationDescription', sql.NVarChar(sql.MAX), observationDescription || '');
    request.input('correctiveActionType', sql.NVarChar(50), correctiveActionType || 'Electrical');
    request.input('correctiveActionDescription', sql.NVarChar(sql.MAX), correctiveActionDescription || '');
    request.input('workCompletedDate', sql.Date, workCompletedDate || null);
    request.input('workCompletedTime', sql.NVarChar(50), workCompletedTime || '');
    request.input('assignedPeWork', sql.NVarChar(100), assignedPeWork || '');
    request.input('workCompletedSignature', sql.NVarChar(200), workCompletedSignature || '');
    request.input('performanceReportDate', sql.Date, performanceReportDate || null);
    request.input('performanceReportTime', sql.NVarChar(50), performanceReportTime || '');
    request.input('assignedPePerformance', sql.NVarChar(100), assignedPePerformance || '');
    request.input('performanceReportSignature', sql.NVarChar(200), performanceReportSignature || '');
    request.input('timeLossDetailsOt', sql.NVarChar(sql.MAX), timeLossDetailsOt || '');

    const result = await request.query(`
      UPDATE BreakdownIntimationReport
      SET
        plantName = @plantName,
        machineNo = @machineNo,
        shift = @shift,
        reportTime = @reportTime,
        categoryMechanical = @categoryMechanical,
        categoryElectrical = @categoryElectrical,
        failureDescription = @failureDescription,
        inchargeSignature = @inchargeSignature,
        observationStartTime = @observationStartTime,
        observationDescription = @observationDescription,
        correctiveActionType = @correctiveActionType,
        correctiveActionDescription = @correctiveActionDescription,
        workCompletedDate = @workCompletedDate,
        workCompletedTime = @workCompletedTime,
        assignedPeWork = @assignedPeWork,
        workCompletedSignature = @workCompletedSignature,
        performanceReportDate = @performanceReportDate,
        performanceReportTime = @performanceReportTime,
        assignedPePerformance = @assignedPePerformance,
        performanceReportSignature = @performanceReportSignature,
        timeLossDetailsOt = @timeLossDetailsOt
      WHERE id = @id
    `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Record not found' });
    }

    return res.status(200).json({ message: 'Record updated successfully' });
  } catch (err) {
    console.error('Error updating admin breakdown record:', err);
    return res.status(500).json({ error: 'Failed to update breakdown record' });
  }
};

// ============================================================
// 8. GET SINGLE REPORT BY ID (FOR MAINTENANCE EDITING)
// ============================================================
const getBreakdownIntimationReportById = async (req, res) => {
  try {
    const { id } = req.params;
    const request = new sql.Request();
    request.input('id', sql.Int, parseInt(id, 10));

    const result = await request.query(`
      SELECT 
        id, machineShop, lineCode, plantName, machineNo,
        FORMAT(reportDate, 'yyyy-MM-dd') AS reportDate,
        shift, reportTime, categoryMechanical, categoryElectrical,
        failureDescription, inchargeSignature,
        observationStartTime, observationDescription,
        correctiveActionType, correctiveActionDescription,
        FORMAT(workCompletedDate, 'yyyy-MM-dd') AS workCompletedDate,
        workCompletedTime, assignedPeWork, workCompletedSignature,
        FORMAT(performanceReportDate, 'yyyy-MM-dd') AS performanceReportDate,
        performanceReportTime, assignedPePerformance, performanceReportSignature,
        timeLossDetailsOt, timeLossData, workersData, sparesData, status
      FROM BreakdownIntimationReport
      WHERE id = @id
    `);

    if (!result.recordset.length) {
      return res.status(404).json({ error: 'Report not found' });
    }

    const r = result.recordset[0];
    return res.status(200).json({
      ...r,
      timeLoss: r.timeLossData ? JSON.parse(r.timeLossData) : null,
      workers: r.workersData ? JSON.parse(r.workersData) : [],
      spares: r.sparesData ? JSON.parse(r.sparesData) : [],
    });
  } catch (err) {
    console.error('Error fetching breakdown report by ID:', err);
    return res.status(500).json({ error: 'Failed to fetch breakdown report' });
  }
};

// ============================================================
// 9. UPDATE EXISTING REPORT (MAINTENANCE TEAM SUBMIT)
// ============================================================
const updateBreakdownIntimationReport = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      basicInfo,
      natureOfFailure,
      observation,
      correctiveAction,
      workCompleted,
      performanceReport,
      timeLoss,
      workers,
      spares,
      status,
    } = req.body;

    const request = new sql.Request();
    request.input('id', sql.Int, parseInt(id, 10));
    request.input('plantName', sql.NVarChar(100), basicInfo?.plantName || '');
    request.input('lineCode', sql.NVarChar(100), basicInfo?.lineNo || basicInfo?.lineCode || '');
    request.input('machineNo', sql.NVarChar(100), basicInfo?.machineNo || '');
    request.input('shift', sql.NVarChar(20), basicInfo?.shift || 'I');
    request.input('reportTime', sql.NVarChar(50), basicInfo?.time || '');
    request.input('categoryMechanical', sql.Bit, basicInfo?.category?.mechanical ? 1 : 0);
    request.input('categoryElectrical', sql.Bit, basicInfo?.category?.electrical ? 1 : 0);
    request.input('failureDescription', sql.NVarChar(sql.MAX), natureOfFailure?.description || '');
    request.input('observationStartTime', sql.NVarChar(50), observation?.workStartTime || '');
    request.input('observationDescription', sql.NVarChar(sql.MAX), observation?.description || '');
    request.input('correctiveActionType', sql.NVarChar(50), correctiveAction?.actionType || 'Electrical');
    request.input('correctiveActionDescription', sql.NVarChar(sql.MAX), correctiveAction?.description || '');
    request.input('workCompletedDate', sql.Date, workCompleted?.date ? String(workCompleted.date).split('T')[0] : null);
    request.input('workCompletedTime', sql.NVarChar(50), workCompleted?.time || '');
    request.input('assignedPeWork', sql.NVarChar(100), String(workCompleted?.assignedPe || '').trim());
    request.input('performanceReportDate', sql.Date, performanceReport?.date ? String(performanceReport.date).split('T')[0] : null);
    request.input('performanceReportTime', sql.NVarChar(50), performanceReport?.time || '');
    request.input('assignedPePerformance', sql.NVarChar(100), String(performanceReport?.assignedPe || '').trim());
    request.input('timeLossDetailsOt', sql.NVarChar(sql.MAX), timeLoss?.detailsOfOt || '');
    request.input('timeLossData', sql.NVarChar(sql.MAX), timeLoss ? JSON.stringify(timeLoss) : '');
    request.input('workersData', sql.NVarChar(sql.MAX), workers ? JSON.stringify(workers) : '');
    request.input('sparesData', sql.NVarChar(sql.MAX), spares ? JSON.stringify(spares) : '');
    request.input('status', sql.NVarChar(50), status || 'Maintenance Completed');

    const result = await request.query(`
      UPDATE BreakdownIntimationReport
      SET
        plantName = @plantName,
        lineCode = @lineCode,
        machineNo = @machineNo,
        shift = @shift,
        reportTime = @reportTime,
        categoryMechanical = @categoryMechanical,
        categoryElectrical = @categoryElectrical,
        failureDescription = @failureDescription,
        observationStartTime = @observationStartTime,
        observationDescription = @observationDescription,
        correctiveActionType = @correctiveActionType,
        correctiveActionDescription = @correctiveActionDescription,
        workCompletedDate = @workCompletedDate,
        workCompletedTime = @workCompletedTime,
        assignedPeWork = @assignedPeWork,
        performanceReportDate = @performanceReportDate,
        performanceReportTime = @performanceReportTime,
        assignedPePerformance = @assignedPePerformance,
        timeLossDetailsOt = @timeLossDetailsOt,
        timeLossData = @timeLossData,
        workersData = @workersData,
        sparesData = @sparesData,
        status = @status
      WHERE id = @id
    `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Report not found' });
    }

    return res.status(200).json({ message: 'Breakdown report updated successfully!' });
  } catch (err) {
    console.error('Error updating breakdown report:', err);
    return res.status(500).json({ error: 'Failed to update breakdown report' });
  }
};

// ============================================================
// 10. MAINTENANCE SUPERVISOR: GET HALF-COMPLETED REPORTS
// ============================================================
const getMaintenancePendingReports = async (req, res) => {
  try {
    const { shopId } = req.query;
    const request = new sql.Request();
    let shopFilter = '';
    if (shopId) {
      request.input('machineShop', sql.Int, parseInt(shopId, 10));
      shopFilter = ' AND machineShop = @machineShop';
    }

    const result = await request.query(`
      SELECT 
        id, machineShop, lineCode, plantName, machineNo,
        FORMAT(reportDate, 'yyyy-MM-dd') AS reportDate,
        shift, reportTime, failureDescription, inchargeSignature, status
      FROM BreakdownIntimationReport
      WHERE status = 'Submitted' ${shopFilter}
      ORDER BY reportDate DESC, id DESC
    `);

    return res.status(200).json(result.recordset);
  } catch (err) {
    console.error('Error fetching maintenance pending reports:', err);
    return res.status(500).json({ error: 'Failed to fetch pending reports' });
  }
};

// ============================================================
// 11. MAINTENANCE HOF: MONITOR SUPERVISORS & ALL REPORTS
// ============================================================
const getMaintenanceMonitorReports = async (req, res) => {
  try {
    const { shopId } = req.query;
    const request = new sql.Request();
    let shopFilter = '';
    if (shopId) {
      request.input('machineShop', sql.Int, parseInt(shopId, 10));
      shopFilter = ' AND machineShop = @machineShop';
    }

    const result = await request.query(`
      SELECT 
        id, machineShop, lineCode, plantName, machineNo,
        FORMAT(reportDate, 'yyyy-MM-dd') AS reportDate,
        shift, inchargeSignature, workersData, status
      FROM BreakdownIntimationReport
      WHERE 1=1 ${shopFilter}
      ORDER BY reportDate DESC, id DESC
    `);

    const records = result.recordset.map((r) => ({
      ...r,
      workers: r.workersData ? JSON.parse(r.workersData) : [],
    }));

    return res.status(200).json(records);
  } catch (err) {
    console.error('Error fetching maintenance monitor reports:', err);
    return res.status(500).json({ error: 'Failed to fetch monitoring reports' });
  }
};

module.exports = {
  saveBreakdownIntimationReport,
  getBreakdownIntimationReports,
  getPePendingBreakdownReports,
  signPeBreakdownReport,
  generateBreakdownPdfReport,
  getAdminBreakdownRecords,
  updateAdminBreakdownRecord,
  getBreakdownIntimationReportById,
  updateBreakdownIntimationReport,
  getMaintenancePendingReports,
  getMaintenanceMonitorReports,
};