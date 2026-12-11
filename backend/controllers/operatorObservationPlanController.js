const sql = require('../db');
const PDFDocument = require("pdfkit");
const fs = require('fs');
const path = require('path');

const VALID_ACTUAL = ['COMPLETED', 'NOT COMPLETED'];

// Helpers
const normalizeActual = (v) => {
  const s = String(v || '').trim().toUpperCase();
  return VALID_ACTUAL.includes(s) ? s : null;
};

const toSqlDateTime = (v) => {
  const m = String(v || '').trim().match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  return m ? `${m[1]}T${m[2]}:00` : null;
};

const toSqlDate = (v) => {
  const m = String(v || '').match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : null;
};

const displayDateTime = (v) => {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : '-';
};

const displayDate = (v) => {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '-';
};

// 1. GET EMPLOYEE PLANS
const getEmployeePlans = async (req, res) => {
  const { machineShop, empNo } = req.query;

  if (!machineShop || !empNo || !String(empNo).trim()) {
    return res.status(400).json({ error: 'machineShop and empNo are required' });
  }

  try {
    const request = new sql.Request();
    request.input('machineShop', sql.Int, parseInt(machineShop, 10));
    request.input('empNo', sql.NVarChar(50), String(empNo).trim());

    const result = await request.query(`
      SELECT
        planNo,
        empName,
        CONVERT(VARCHAR(10), doj, 23) AS doj,
        CONVERT(VARCHAR(16), planDateTime, 126) AS planDateTime,
        actualStatus
      FROM OperatorObservationPlan
      WHERE machineShop = @machineShop AND empNo = @empNo
      ORDER BY planNo ASC
    `);

    const records = result.recordset;
    if (records.length === 0) {
      return res.status(200).json({ found: false, plans: [] });
    }

    return res.status(200).json({
      found: true,
      empNo: String(empNo).trim(),
      empName: records[0].empName,
      doj: records[0].doj,
      plans: records.map((r) => ({
        planNo: r.planNo,
        planDateTime: r.planDateTime,
        actualStatus: r.actualStatus || '',
      })),
    });
  } catch (err) {
    console.error('Error fetching employee plans:', err);
    return res.status(500).json({ error: 'Failed to fetch employee plans' });
  }
};

// 2. SAVE PLAN
const saveOperatorObservationPlan = async (req, res) => {
  const { machineShop, rows, signature } = req.body;

  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ error: 'No rows to save' });
  }
  if (!signature) {
    return res.status(400).json({ error: 'Shift incharge approval is required' });
  }

  const shop = parseInt(machineShop, 10) || 3;

  const seenEmp = new Set();
  for (const row of rows) {
    const empNo = String(row.empNo || '').trim();
    if (!empNo || !String(row.empName || '').trim() || !toSqlDate(row.doj)) {
      return res.status(400).json({ error: 'Name, Emp No and DOJ are required for every row' });
    }
    if (seenEmp.has(empNo.toLowerCase())) {
      return res.status(400).json({ error: `Duplicate Emp No in the form: ${empNo}` });
    }
    seenEmp.add(empNo.toLowerCase());
  }

  let transaction;
  try {
    transaction = new sql.Transaction();
    await transaction.begin();

    for (const row of rows) {
      const empNo = String(row.empNo).trim();
      const empName = String(row.empName).trim();
      const doj = toSqlDate(row.doj);
      const plans = Array.isArray(row.plans) ? row.plans : [];

      for (const plan of plans) {
        const planDateTime = toSqlDateTime(plan.planDateTime);
        const planNo = parseInt(plan.planNo, 10);
        if (!planDateTime || !planNo) continue;

        const actual = normalizeActual(plan.actualStatus);

        const existing = await transaction.request()
          .input('machineShop', sql.Int, shop)
          .input('empNo', sql.NVarChar(50), empNo)
          .input('planNo', sql.Int, planNo)
          .query(`
            SELECT id, actualStatus
            FROM OperatorObservationPlan
            WHERE machineShop = @machineShop AND empNo = @empNo AND planNo = @planNo
          `);

        if (existing.recordset.length === 0) {
          await transaction.request()
            .input('machineShop', sql.Int, shop)
            .input('empName', sql.NVarChar(100), empName)
            .input('empNo', sql.NVarChar(50), empNo)
            .input('doj', sql.VarChar(10), doj)
            .input('planNo', sql.Int, planNo)
            .input('planDateTime', sql.VarChar(25), planDateTime)
            .input('actualStatus', sql.NVarChar(20), actual)
            .input('signature', sql.NVarChar(100), String(signature))
            .query(`
              INSERT INTO OperatorObservationPlan (
                machineShop, empName, empNo, doj, planNo, planDateTime, actualStatus, shiftInchargeSignature
              ) VALUES (
                @machineShop, @empName, @empNo, CONVERT(date, @doj), @planNo,
                CONVERT(datetime, @planDateTime, 126), @actualStatus, @signature
              )
            `);
        } else if (!existing.recordset[0].actualStatus && actual) {
          await transaction.request()
            .input('id', sql.Int, existing.recordset[0].id)
            .input('actualStatus', sql.NVarChar(20), actual)
            .input('signature', sql.NVarChar(100), String(signature))
            .query(`
              UPDATE OperatorObservationPlan
              SET actualStatus = @actualStatus,
                  shiftInchargeSignature = @signature,
                  updatedAt = GETDATE()
              WHERE id = @id AND actualStatus IS NULL
            `);
        }
      }
    }

    await transaction.commit();

    for (const row of rows) {
      const empNo = String(row.empNo || '').trim();
      if (!empNo) continue;

      try {
        const request = new sql.Request();
        request.input('machineShop', sql.Int, shop);
        request.input('empNo', sql.NVarChar(50), empNo);

        await request.query(`
          IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='OperatorObservationEmployeeOptions' AND xtype='U')
          BEGIN
            CREATE TABLE OperatorObservationEmployeeOptions (
              id INT IDENTITY(1,1) PRIMARY KEY,
              machineShop INT NOT NULL,
              empNo NVARCHAR(50) NOT NULL,
              createdAt DATETIME DEFAULT GETDATE()
            );
          END

          IF EXISTS (
            SELECT 1
            FROM OperatorObservationEmployeeOptions
            WHERE machineShop = @machineShop
              AND empNo = @empNo
          )
          BEGIN
            UPDATE OperatorObservationEmployeeOptions
            SET createdAt = GETDATE()
            WHERE machineShop = @machineShop
              AND empNo = @empNo;
          END
          ELSE
          BEGIN
            INSERT INTO OperatorObservationEmployeeOptions (
              machineShop,
              empNo
            )
            VALUES (
              @machineShop,
              @empNo
            );
          END
        `);
      } catch (optionError) {
        console.error('Failed to update employee-number dropdown:', optionError);
      }
    }

    try {
      const cleanup = new sql.Request();
      cleanup.input('machineShop', sql.Int, shop);

      await cleanup.query(`
        ;WITH RankedOptions AS (
          SELECT
            id,
            ROW_NUMBER() OVER (
              PARTITION BY machineShop
              ORDER BY createdAt DESC, id DESC
            ) AS rn
          FROM OperatorObservationEmployeeOptions
          WHERE machineShop = @machineShop
        )
        DELETE FROM RankedOptions
        WHERE rn > 10;
      `);
    } catch (cleanupError) {
      console.error('Failed to trim employee-number dropdown:', cleanupError);
    }

    return res.status(201).json({
      message: 'Operator Observation Plan saved successfully'
    });
  } catch (err) {
    console.error('Error saving Operator Observation Plan:', err);
    if (transaction) {
      try { await transaction.rollback(); } catch (e) {}
    }
    return res.status(500).json({ error: 'Failed to save Operator Observation Plan' });
  }
};

// 3. PDF REPORT GENERATOR WITH FIXED QF TABLE LOOKUP
const generateReport = async (req, res) => {
  try {
    const { empNo, shopId } = req.query;

    if (!empNo || !String(empNo).trim()) {
      return res.status(400).send("empNo is required.");
    }

    const request = new sql.Request();
    request.input('empNo', sql.NVarChar(50), String(empNo).trim());

    let query = `
      SELECT
        MachineShop, empName, empNo,
        CONVERT(VARCHAR(10), doj, 23) AS doj,
        planNo,
        CONVERT(VARCHAR(16), planDateTime, 126) AS planDateTime,
        actualStatus,
        shiftInchargeSignature
      FROM OperatorObservationPlan
      WHERE empNo = @empNo
    `;
    if (shopId) {
      request.input('machineShop', sql.Int, parseInt(shopId, 10));
      query += ` AND machineShop = @machineShop`;
    }
    query += ` ORDER BY planNo ASC`;

    const result = await request.query(query);
    const records = result.recordset;

    if (!records || records.length === 0) {
      return res.status(404).send("No records found for the given Emp No.");
    }

    const first = records[0];
    const safeEmp = String(first.empNo).replace(/[^A-Za-z0-9_-]/g, '_');

    // FIX: Table query targeted to OperatorObservationQFvalues
    let qfHistory = [];
    try {
      const qfRes = await sql.query(`
        SELECT id, formName, qfValue, date 
        FROM OperatorObservationQFvalues 
        ORDER BY date DESC, id DESC
      `);
      qfHistory = qfRes.recordset || [];
    } catch (qfErr) {
      console.error("Warning: Could not fetch OperatorObservationQFvalues:", qfErr.message);
    }

    const getEffectiveQfValue = (recordDateStr) => {
      const fallback = "QF/XX/MPD-XX, Revision 00 dt 01.01.2024";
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

    const effectiveQf = getEffectiveQfValue(first.planDateTime || first.doj);

    const doc = new PDFDocument({ margin: 20, size: "A4", layout: "landscape", bufferPages: true, autoPageBreak: false });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=Operator_Observation_Plan_${safeEmp}.pdf`);
    doc.pipe(res);

    const startX = 20;
    const totalWidth = doc.page.width - 40;
    const pageBottom = doc.page.height - 20;
    const topMargin = 20;

    const drawPageHeader = () => {
      const headerH = 34;
      doc.lineWidth(0.8).strokeColor('black');
      doc.rect(startX, topMargin, 90, headerH).stroke();

      const logoPath = path.join(__dirname, 'logo.jpg');
      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, startX + 5, topMargin + 4, { width: 80, height: 26, fit: [80, 26], align: 'center', valign: 'center' });
      } else {
        doc.font("Helvetica-Bold").fontSize(10).fillColor('black').text("SAKTHI\nAUTO", startX, topMargin + 8, { width: 90, align: "center" });
      }

      const titleW = totalWidth - 90 - 180;
      doc.rect(startX + 90, topMargin, titleW, headerH).stroke();
      doc.font("Helvetica-Bold").fontSize(11).fillColor('black')
        .text("OPERATOR OBSERVATION PLAN", startX + 90, topMargin + 12, { width: titleW, align: "center" });

      doc.rect(startX + totalWidth - 180, topMargin, 180, headerH).stroke();
      doc.font("Helvetica-Bold").fontSize(7.5).fillColor('black')
        .text(`SHOP: ${first.MachineShop} | EMP: ${first.empNo}`, startX + totalWidth - 180, topMargin + 5, { width: 180, align: "center" });
      
      // Dynamic QF Value rendered on top right of PDF header
      doc.font("Helvetica").fontSize(6.5).fillColor('black')
        .text(effectiveQf, startX + totalWidth - 180, topMargin + 18, { width: 180, align: "center" });

      const infoY = topMargin + headerH + 6;
      const infoH = 20;
      const infoW = totalWidth / 3;
      const info = [
        ["NAME", first.empName],
        ["EMP NO", first.empNo],
        ["DOJ", displayDate(first.doj)],
      ];
      info.forEach(([label, value], i) => {
        const x = startX + infoW * i;
        doc.lineWidth(0.5).strokeColor('black').rect(x, infoY, infoW, infoH).stroke();
        doc.font("Helvetica-Bold").fontSize(7).fillColor('black').text(`${label}: `, x + 6, infoY + 6, { continued: true });
        doc.font("Helvetica").text(String(value || '-'));
      });

      return infoY + infoH + 8;
    };

    const headers = ["Plan No", "Plan (Date & Time)", "Actual"];
    const fractions = [0.12, 0.44, 0.44];
    const colWidths = fractions.map((f) => f * totalWidth);
    const rowH = 18;
    const sigBlockH = 50;

    const drawTableHeader = (y) => {
      let x = startX;
      doc.font("Helvetica-Bold").fontSize(7.5).lineWidth(0.5);
      headers.forEach((h, i) => {
        doc.rect(x, y, colWidths[i], rowH).fillAndStroke('#f0f0f0', 'black');
        doc.fillColor('black').text(h, x + 3, y + 5, { width: colWidths[i] - 6, align: "center" });
        x += colWidths[i];
      });
      return y + rowH;
    };

    let y = drawTableHeader(drawPageHeader());

    records.forEach((r) => {
      if (y + rowH > pageBottom - sigBlockH) {
        doc.addPage();
        y = drawTableHeader(drawPageHeader());
      }

      const status = r.actualStatus || '';
      const actualFill = status === 'COMPLETED' ? '#16a34a' : status === 'NOT COMPLETED' ? '#dc2626' : '#ffffff';
      const actualText = status ? status : '-';

      let x = startX;
      const cells = [String(r.planNo), displayDateTime(r.planDateTime), actualText];
      cells.forEach((c, i) => {
        if (i === 2) {
          doc.rect(x, y, colWidths[i], rowH).fillAndStroke(actualFill, 'black');
          doc.fillColor(status ? 'white' : 'black').font(status ? "Helvetica-Bold" : "Helvetica").fontSize(7.5)
            .text(c, x + 3, y + 5, { width: colWidths[i] - 6, align: "center" });
        } else {
          doc.rect(x, y, colWidths[i], rowH).stroke();
          doc.fillColor('black').font("Helvetica").fontSize(7.5)
            .text(c, x + 3, y + 5, { width: colWidths[i] - 6, align: "center" });
        }
        x += colWidths[i];
      });
      y += rowH;
    });

    const sig = [...records].reverse().find((r) => r.shiftInchargeSignature)?.shiftInchargeSignature || '';
    const sigY = y + 14;
    const sigW = 220;
    doc.fillColor('black').font("Helvetica-Bold").fontSize(7)
      .text("Shift Incharge", startX, sigY, { width: sigW, align: "center" });
    doc.lineWidth(0.5).strokeColor('black').rect(startX, sigY + 10, sigW, 20).stroke();
    if (sig) {
      doc.fillColor('black').font('Helvetica-Bold').fontSize(7)
        .text(String(sig).toUpperCase(), startX, sigY + 16, { width: sigW, align: "center" });
    } else {
      doc.fillColor('red').font('Helvetica').fontSize(7)
        .text("Pending", startX, sigY + 16, { width: sigW, align: "center" });
    }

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

// 4. GET EMPLOYEE OPTIONS
const getEmployeeNumberOptions = async (req, res) => {
  const machineShop = parseInt(req.query.machineShop, 10) || 3;

  try {
    const request = new sql.Request();
    request.input('machineShop', sql.Int, machineShop);

    await request.query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='OperatorObservationEmployeeOptions' AND xtype='U')
      BEGIN
        CREATE TABLE OperatorObservationEmployeeOptions (
          id INT IDENTITY(1,1) PRIMARY KEY,
          machineShop INT NOT NULL,
          empNo NVARCHAR(50) NOT NULL,
          createdAt DATETIME DEFAULT GETDATE()
        );
      END
    `);

    const result = await request.query(`
      SELECT TOP 10 id, empNo
      FROM OperatorObservationEmployeeOptions
      WHERE machineShop = @machineShop
      ORDER BY createdAt DESC, id DESC
    `);

    return res.status(200).json({
      employeeNumbers: result.recordset
    });
  } catch (err) {
    console.error('Error fetching employee-number options:', err);
    return res.status(500).json({
      error: 'Failed to fetch employee-number options'
    });
  }
};

// 5. REMOVE EMPLOYEE OPTION
const removeEmployeeNumberOption = async (req, res) => {
  const machineShop = parseInt(req.query.machineShop, 10) || 3;
  const empNo = String(req.query.empNo || '').trim();

  if (!empNo) {
    return res.status(400).json({
      error: 'empNo is required'
    });
  }

  try {
    const request = new sql.Request();
    request.input('machineShop', sql.Int, machineShop);
    request.input('empNo', sql.NVarChar(50), empNo);

    await request.query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='OperatorObservationEmployeeOptions' AND xtype='U')
      BEGIN
        CREATE TABLE OperatorObservationEmployeeOptions (
          id INT IDENTITY(1,1) PRIMARY KEY,
          machineShop INT NOT NULL,
          empNo NVARCHAR(50) NOT NULL,
          createdAt DATETIME DEFAULT GETDATE()
        );
      END

      DELETE FROM OperatorObservationEmployeeOptions
      WHERE machineShop = @machineShop
        AND empNo = @empNo
    `);

    return res.status(200).json({
      message: 'Employee-number option removed successfully'
    });
  } catch (err) {
    console.error('Error removing employee-number option:', err);
    return res.status(500).json({
      error: 'Failed to remove employee-number option'
    });
  }
};

// 6. ADMIN: GET RECORDS FOR FORM EDITOR
const getAdminObservationPlanRecords = async (req, res) => {
  try {
    const { shopId, date, empNo } = req.query;
    if (!shopId || !date || !empNo || !String(empNo).trim()) {
      return res.status(400).json({ error: 'shopId, date, and empNo are required' });
    }

    const cleanDate = String(date).split('T')[0];
    const cleanEmpNo = String(empNo).trim();

    const request = new sql.Request();
    request.input('machineShop', sql.Int, parseInt(shopId, 10));
    request.input('planDate', sql.NVarChar(50), cleanDate);
    request.input('empNo', sql.NVarChar(50), cleanEmpNo);

    const result = await request.query(`
      SELECT
        id, machineShop, empName, empNo,
        CONVERT(VARCHAR(10), doj, 23) AS doj,
        planNo,
        CONVERT(VARCHAR(16), planDateTime, 126) AS planDateTime,
        actualStatus,
        shiftInchargeSignature
      FROM OperatorObservationPlan
      WHERE machineShop = @machineShop
        AND empNo = @empNo
        AND EXISTS (
          SELECT 1
          FROM OperatorObservationPlan p2
          WHERE p2.machineShop = OperatorObservationPlan.machineShop
            AND p2.empNo = OperatorObservationPlan.empNo
            AND CONVERT(date, p2.planDateTime) = CONVERT(date, @planDate)
        )
      ORDER BY empNo ASC, planNo ASC
    `);

    const grouped = new Map();
    (result.recordset || []).forEach((r) => {
      if (!grouped.has(r.empNo)) {
        grouped.set(r.empNo, {
          key: r.empNo,
          empNo: r.empNo,
          empName: r.empName || '',
          doj: r.doj || '',
          checklistDate: cleanDate,
          lineCode: '-',
          machineNo: r.empNo,
          partName: r.empName || '-',
          shiftInchargeSignature: r.shiftInchargeSignature || '',
          items: [],
        });
      }
      grouped.get(r.empNo).items.push({
        id: r.id,
        planNo: r.planNo,
        planDateTime: r.planDateTime || '',
        actualStatus: r.actualStatus || '',
      });
    });

    return res.status(200).json(Array.from(grouped.values()));
  } catch (err) {
    console.error('Error fetching admin observation plan records:', err);
    return res.status(500).json({ error: err.message || 'Failed to fetch observation plan records' });
  }
};

// 7. ADMIN: UPDATE RECORD FROM FORM EDITOR
const updateAdminObservationPlanRecord = async (req, res) => {
  const { empName, shiftInchargeSignature, items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'No observation plan items provided to update' });
  }

  let transaction;
  try {
    transaction = new sql.Transaction();
    await transaction.begin();

    for (const item of items) {
      const itemId = parseInt(item?.id, 10);
      if (!itemId) continue;

      const planDateTime = toSqlDateTime(item.planDateTime);
      const actual = normalizeActual(item.actualStatus);

      await new sql.Request(transaction)
        .input('id', sql.Int, itemId)
        .input('empName', sql.NVarChar(100), String(empName || '').trim())
        .input('planDateTime', sql.VarChar(25), planDateTime)
        .input('actualStatus', sql.NVarChar(20), actual)
        .input('signature', sql.NVarChar(100), String(shiftInchargeSignature || '').trim())
        .query(`
          UPDATE OperatorObservationPlan
          SET
            empName = @empName,
            planDateTime = CASE WHEN @planDateTime IS NOT NULL THEN CONVERT(datetime, @planDateTime, 126) ELSE planDateTime END,
            actualStatus = @actualStatus,
            shiftInchargeSignature = @signature,
            updatedAt = GETDATE()
          WHERE id = @id
        `);
    }

    await transaction.commit();
    return res.status(200).json({ message: 'Operator Observation Plan updated successfully' });
  } catch (err) {
    if (transaction) try { await transaction.rollback(); } catch (_) {}
    console.error('Error updating admin observation plan record:', err);
    return res.status(500).json({ error: err.message || 'Failed to update observation plan record' });
  }
};

module.exports = {
  getEmployeePlans,
  saveOperatorObservationPlan,
  generateReport,
  getEmployeeNumberOptions,
  removeEmployeeNumberOption,
  getAdminObservationPlanRecords,
  updateAdminObservationPlanRecord
};