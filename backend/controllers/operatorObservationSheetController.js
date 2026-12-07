const sql = require('../db');
const PDFDocument = require("pdfkit");
const fs = require('fs');
const path = require('path');

// Extract target username regardless of Express route param name
const extractTargetUser = (req) => {
    const paramEntries = Object.entries(req.params || {}).filter(([k]) => k !== 'shopId');
    const raw =
        req.params?.hofUsername ||
        req.params?.username ||
        req.params?.name ||
        req.params?.hof ||
        req.query?.username ||
        req.query?.name ||
        (paramEntries.length > 0 ? paramEntries[0][1] : '') ||
        req.user?.username ||
        req.user?.employeeId ||
        '';
    return String(raw).trim();
};

// ============================================================
// SAVE OPERATOR OBSERVATION SHEET
// ============================================================
const saveOperatorObservationSheet = async (req, res) => {
    const { header, sections, footer } = req.body;

    if (!header || !header.employeeName || !header.employeeCode) {
        return res.status(400).json({ error: 'Employee Name and Employee Code are required.' });
    }

    let transaction;

    try {
        transaction = new sql.Transaction();
        await transaction.begin();

        // Prevent duplicates for the same day and employee
        await transaction.request()
            .input('machineShop', sql.Int, parseInt(header.machineShop || 3))
            .input('employeeCode', sql.NVarChar(50), header.employeeCode)
            .input('testDate', sql.Date, header.testDate)
            .query(`
                DELETE FROM OperatorObservationSheet
                WHERE machineShop = @machineShop
                  AND employeeCode = @employeeCode
                  AND CONVERT(date, testDate) = CONVERT(date, @testDate)
            `);

        const sectionList = sections || [];

        for (const sec of sectionList) {
            const items = sec.items || [];

            for (const item of items) {
                const request = new sql.Request(transaction);

                request
                    .input('machineShop', sql.Int, parseInt(header.machineShop || 3))
                    .input('employeeName', sql.NVarChar(150), header.employeeName)
                    .input('employeeCode', sql.NVarChar(50), header.employeeCode)
                    .input('department', sql.NVarChar(100), header.department || '')
                    .input('testDate', sql.Date, header.testDate)
                    .input('marksPercentage', sql.NVarChar(20), header.marksPercentage || '')
                    .input('totalMarksObtained', sql.Int, header.totalMarksObtained || 0)
                    .input('maxMarks', sql.Int, header.maxMarks || 125)
                    .input('method', sql.NVarChar(100), header.method || 'Practical & Demo')

                    // Item level values
                    .input('sectionId', sql.Int, sec.id)
                    .input('sectionName', sql.NVarChar(150), sec.title)
                    .input('slNo', sql.Int, item.slNo)
                    .input('parameterText', sql.NVarChar(500), item.parameter)
                    .input('rating', sql.NVarChar(50), item.rating || '')
                    .input('score', sql.Int, item.score !== undefined ? item.score : 0)

                    // Footer values
                    .input('operatorFeedback', sql.NVarChar(sql.MAX), footer?.operatorFeedback || '')
                    .input('reviewedBy', sql.NVarChar(100), String(footer?.reviewedBy || '').trim())
                    .input('approvedBy', sql.NVarChar(100), String(footer?.approvedBy || '').trim())
                    .input('reviewDate', sql.Date, footer?.reviewDate || header.testDate);

                await request.query(`
                    INSERT INTO OperatorObservationSheet
                    (
                        machineShop, employeeName, employeeCode, department, testDate,
                        marksPercentage, totalMarksObtained, maxMarks, method,
                        sectionId, sectionName, slNo, parameterText, rating, score,
                        operatorFeedback, reviewedBy, approvedBy, reviewDate
                    )
                    VALUES
                    (
                        @machineShop, @employeeName, @employeeCode, @department, @testDate,
                        @marksPercentage, @totalMarksObtained, @maxMarks, @method,
                        @sectionId, @sectionName, @slNo, @parameterText, @rating, @score,
                        @operatorFeedback, @reviewedBy, @approvedBy, @reviewDate
                    )
                `);
            }
        }

        await transaction.commit();

        return res.status(201).json({ message: 'Operator Observation Sheet saved successfully' });

    } catch (err) {
        console.error('Error saving Operator Observation Sheet:', err);
        if (transaction) {
            try { await transaction.rollback(); } catch (rollbackErr) { }
        }
        return res.status(500).json({ error: 'Failed to save Operator Observation Sheet' });
    }
};

// ============================================================
// GET SAVED OPERATOR OBSERVATION SHEET DATA
// ============================================================
const getOperatorObservationSheet = async (req, res) => {
    const { machineShop, employeeCode, testDate } = req.query;

    try {
        let query = `
            SELECT
                id, machineShop, employeeName, employeeCode, department,
                FORMAT(testDate, 'yyyy-MM-dd') as testDate, marksPercentage,
                totalMarksObtained, maxMarks, method, sectionId, sectionName,
                slNo, parameterText, rating, score, operatorFeedback,
                reviewedBy, approvedBy, FORMAT(reviewDate, 'yyyy-MM-dd') as reviewDate
            FROM OperatorObservationSheet
            WHERE 1 = 1
        `;

        const request = new sql.Request();

        if (machineShop) {
            query += ` AND machineShop = @machineShop`;
            request.input('machineShop', sql.Int, parseInt(machineShop));
        }
        if (employeeCode) {
            query += ` AND employeeCode = @employeeCode`;
            request.input('employeeCode', sql.NVarChar(50), employeeCode);
        }
        if (testDate) {
            query += ` AND CONVERT(date, testDate) = CONVERT(date, @testDate)`;
            request.input('testDate', sql.Date, testDate);
        }

        query += ` ORDER BY sectionId ASC, slNo ASC`;

        const result = await request.query(query);
        return res.status(200).json(result.recordset);

    } catch (err) {
        console.error('Error fetching Operator Observation Sheet:', err);
        return res.status(500).json({ error: 'Failed to fetch Operator Observation Sheet data' });
    }
};

// ============================================================
// PDF GENERATOR (WITH HISTORICAL QF EFFECTIVE DATES FIX)
// ============================================================
const generateOperatorObservationPDF = async (req, res) => {
    try {
        const { machineShop, employeeCode, testDate } = req.query;
        if (!employeeCode || !testDate) return res.status(400).json({ error: "Missing required parameters." });

        const request = new sql.Request();
        request.input('machineShop', sql.Int, parseInt(machineShop || 3))
            .input('employeeCode', sql.NVarChar(50), employeeCode)
            .input('testDate', sql.Date, testDate);

        const result = await request.query(`
            SELECT * FROM OperatorObservationSheet 
            WHERE machineShop = @machineShop 
              AND employeeCode = @employeeCode 
              AND CONVERT(date, testDate) = CONVERT(date, @testDate)
            ORDER BY sectionId ASC, slNo ASC
        `);

        if (result.recordset.length === 0) return res.status(404).json({ error: "No records found." });
        const records = result.recordset;
        const header = records[0];

        // Safely parse dates before generating PDF to prevent crashes
        const rawDate = header.testDate;
        const dt = new Date(rawDate);
        const displayDate = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;

        const rawReviewDate = header.reviewDate;
        let reviewDisplayDate = displayDate;
        if (rawReviewDate) {
            const rd = new Date(rawReviewDate);
            if (!isNaN(rd.getTime())) {
                reviewDisplayDate = `${String(rd.getDate()).padStart(2, '0')}/${String(rd.getMonth() + 1).padStart(2, '0')}/${rd.getFullYear()}`;
            }
        }

        // --- Fetch QF History for Effective Date Resolution (Sorted Ascending) ---
        let qfHistory = [];
        try {
            const qfRes = await sql.query(`
                SELECT id, formName, qfValue, date 
                FROM OperatorObservationQFvalues 
                ORDER BY date ASC, id ASC
            `);
            qfHistory = qfRes.recordset || [];
        } catch (qfErr) {
            console.error("Warning: Could not fetch OperatorObservationQFvalues:", qfErr.message);
        }

        // --- Effective QF Value Resolver (Chronological Historical Lookup) ---
        const getEffectiveQfValue = (recordDateStr) => {
            const fallback = "QF / 07 / MPD - 15, Rev. Date: 06-06-2018";
            if (!qfHistory || qfHistory.length === 0) return fallback;

            if (!recordDateStr) return qfHistory[qfHistory.length - 1]?.qfValue || fallback;

            const targetDate = new Date(recordDateStr);
            targetDate.setHours(0, 0, 0, 0);

            let matchedQf = qfHistory[0]?.qfValue || fallback;

            for (let qf of qfHistory) {
                if (!qf.date) continue;
                const qfDate = new Date(qf.date);
                qfDate.setHours(0, 0, 0, 0);

                if (qfDate <= targetDate) {
                    matchedQf = qf.qfValue;
                } else {
                    break;
                }
            }
            return matchedQf;
        };

        const effectiveQf = getEffectiveQfValue(header.testDate);
        // -------------------------------------------------------------

        const doc = new PDFDocument({ margin: 20, size: "A4", layout: "portrait", bufferPages: true });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `inline; filename=OperatorObservation_${employeeCode}_${displayDate.replace(/\//g, '-')}.pdf`);
        doc.pipe(res);

        const startX = 20;
        let currentY = 20;
        const fullW = doc.page.width - 40;

        doc.lineWidth(1).strokeColor('black');

        // 1. HEADER BOXES
        doc.rect(startX, currentY, 150, 40).stroke();
        const logoPath = path.join(__dirname, 'logo.jpg');
        if (fs.existsSync(logoPath)) {
            doc.image(logoPath, startX + 10, currentY + 5, { fit: [130, 30], align: 'center', valign: 'center' });
        } else {
            doc.font("Helvetica-Bold").fontSize(10).text("SAKTHI AUTO COMPONENT LTD", startX + 5, currentY + 12, { width: 140, align: "center" });
        }

        doc.rect(startX + 150, currentY, fullW - 150, 40).stroke();
        doc.font("Helvetica-Bold").fontSize(16).text("OPERATOR OBSERVATION SHEET", startX + 150, currentY + 14, { width: fullW - 150, align: "center" });
        currentY += 40;

        // 2. EMPLOYEE DETAILS GRID
        const c1 = 150, c2 = fullW - c1 - 200, c3 = 80, c4 = 120;
        const rowH = 18;

        const drawInfoRow = (l1, v1, l2, v2, y) => {
            doc.rect(startX, y, c1, rowH).stroke(); doc.font("Helvetica").fontSize(9).text(l1, startX + 5, y + 5);
            doc.rect(startX + c1, y, c2, rowH).stroke(); doc.font("Helvetica-Bold").text(v1 || '', startX + c1 + 5, y + 5);
            doc.rect(startX + c1 + c2, y, c3, rowH).stroke(); doc.font("Helvetica").text(l2, startX + c1 + c2 + 5, y + 5);
            doc.rect(startX + c1 + c2 + c3, y, c4, rowH).stroke(); doc.font("Helvetica-Bold").text(v2 || '', startX + c1 + c2 + c3 + 5, y + 5);
        };

        drawInfoRow("Employee Name", header.employeeName, "Test Date :", displayDate, currentY); currentY += rowH;
        drawInfoRow("Employee Code", header.employeeCode, "Marks :", header.marksPercentage || '', currentY); currentY += rowH;
        drawInfoRow("Department :", header.department, "Method :", header.method || 'Practical & Demo', currentY); currentY += rowH;

        // 3. TABLE HEADERS
        const wSno = 40, wParam = fullW - wSno - (55 * 4), wR = 55;
        const headers = ["Followed", "Partially Followed", "Not Followed", "Not Aware"];
        doc.rect(startX, currentY, wSno, rowH).fillAndStroke('#f3f4f6', 'black'); doc.fillColor('black').font("Helvetica-Bold").fontSize(8).text("S.NO.", startX, currentY + 5, { width: wSno, align: "center" });
        doc.rect(startX + wSno, currentY, wParam, rowH).fillAndStroke('#f3f4f6', 'black'); doc.fillColor('black').text("PARAMETERS", startX + wSno, currentY + 5, { width: wParam, align: "center" });
        headers.forEach((h, i) => {
            doc.rect(startX + wSno + wParam + (i * wR), currentY, wR, rowH).fillAndStroke('#f3f4f6', 'black');
            doc.fillColor('black').fontSize(6).text(h, startX + wSno + wParam + (i * wR), currentY + 6, { width: wR, align: "center" });
        });
        currentY += rowH;

        // 4. GROUP DATA BY SECTION
        const sections = {};
        records.forEach(r => {
            if (!sections[r.sectionId]) sections[r.sectionId] = { title: r.sectionName, items: [] };
            sections[r.sectionId].items.push(r);
        });

        const ratingKeys = ["followed", "partiallyFollowed", "notFollowed", "notAware"];
        const ratingPoints = [5, 3, 1, 0];

        Object.values(sections).forEach(sec => {
            if (currentY > doc.page.height - 50) { doc.addPage(); currentY = 20; }
            doc.rect(startX, currentY, wSno + wParam, rowH).fillAndStroke('#e5e7eb', 'black');
            doc.fillColor('black').font("Helvetica-Bold").fontSize(9).text(sec.title, startX + 5, currentY + 5);
            ratingPoints.forEach((pts, i) => {
                doc.rect(startX + wSno + wParam + (i * wR), currentY, wR, rowH).fillAndStroke('#e5e7eb', 'black');
                doc.fillColor('black').text(String(pts), startX + wSno + wParam + (i * wR), currentY + 5, { width: wR, align: "center" });
            });
            currentY += rowH;

            sec.items.forEach(item => {
                const textHeight = doc.heightOfString(item.parameterText, { width: wParam - 10, fontSize: 8 });
                const itemRowH = textHeight < 15 ? 20 : textHeight + 10;

                if (currentY + itemRowH > doc.page.height - 50) { doc.addPage(); currentY = 20; }

                doc.rect(startX, currentY, wSno, itemRowH).stroke();
                doc.font("Helvetica").fontSize(8).text(String(item.slNo), startX, currentY + 5, { width: wSno, align: "center" });

                doc.rect(startX + wSno, currentY, wParam, itemRowH).stroke();
                doc.text(item.parameterText, startX + wSno + 5, currentY + 5, { width: wParam - 10 });

                ratingKeys.forEach((key, i) => {
                    doc.rect(startX + wSno + wParam + (i * wR), currentY, wR, itemRowH).stroke();
                    if (item.rating === key) {
                        const cellX = startX + wSno + wParam + (i * wR);
                        const cellY = currentY;

                        const centerX = cellX + (wR / 2);
                        const centerY = cellY + (itemRowH / 2);

                        doc.save();
                        doc.strokeColor('green');
                        doc.lineWidth(1.8);

                        doc.moveTo(centerX - 7, centerY)
                            .lineTo(centerX - 2, centerY + 5)
                            .stroke();

                        doc.moveTo(centerX - 2, centerY + 5)
                            .lineTo(centerX + 8, centerY - 6)
                            .stroke();

                        doc.restore();
                    }
                });
                currentY += itemRowH;
            });
        });

        // 5. FOOTER
        if (currentY > doc.page.height - 80) { doc.addPage(); currentY = 20; }

        doc.rect(startX, currentY, fullW / 2, 20).stroke();
        doc.font("Helvetica-Bold").fontSize(9).text(`Date: ${reviewDisplayDate}`, startX + 5, currentY + 6);
        doc.rect(startX + (fullW / 2), currentY, fullW / 4, 20).stroke();
        doc.text(`Reviewed By: ${header.reviewedBy || ''}`, startX + (fullW / 2) + 5, currentY + 6);

        let approvedDisplay = "";
        if (header.approvedBy) {
            if (header.approvedBy.includes('(Verified)')) {
                approvedDisplay = header.approvedBy.replace(' (Verified)', '');
            } else {
                approvedDisplay = "Pending";
            }
        }
        doc.rect(startX + (fullW * 0.75), currentY, fullW / 4, 20).stroke();
        doc.text(`Approved By: ${approvedDisplay}`, startX + (fullW * 0.75) + 5, currentY + 6);
        currentY += 20;

        doc.rect(startX, currentY, fullW, 15).fillAndStroke('#f3f4f6', 'black');
        doc.fillColor('black').text("NOTE:- 75% More than score = GOOD", startX + 5, currentY + 3);
        currentY += 15;

        doc.rect(startX, currentY, fullW, 40).stroke();
        doc.text("Operator feed back :", startX + 5, currentY + 5);
        doc.font("Helvetica").text(header.operatorFeedback || "", startX + 5, currentY + 18, { width: fullW - 10 });

        // Render dynamically resolved historical QF value in PDF footer
        doc.font("Helvetica").fontSize(7).fillColor("#4b5563").text(effectiveQf, startX, currentY + 45);

        doc.end();
    } catch (err) {
        console.error("PDF generation error:", err);
        if (!res.headersSent) {
            res.status(500).json({ error: "Failed to generate PDF" });
        }
    }
};

// ============================================================
// GET HOF USERS (For Dropdown)
// ============================================================
const getHofUsers = async (req, res) => {
    try {
        const result = await sql.query(`
            SELECT username, employeeId 
            FROM MachineShopUsers 
            WHERE role = 'hof' 
        `);
        return res.status(200).json(result.recordset);
    } catch (err) {
        console.error('Error fetching HOF users:', err);
        return res.status(500).json({ error: 'Failed to fetch HOF users' });
    }
};

// ============================================================
// GET PENDING OPERATOR OBSERVATIONS FOR HOF
// ============================================================
const getPendingObservationsForHof = async (req, res) => {
    const hofUsername = extractTargetUser(req);
    const { shopId } = req.query;

    if (!hofUsername) {
        return res.status(200).json([]);
    }

    try {
        const request = new sql.Request();

        let userFilter = '';
        if (hofUsername.toLowerCase() === 'all') {
            userFilter = `approvedBy IS NOT NULL AND LTRIM(RTRIM(approvedBy)) <> '' AND approvedBy NOT LIKE '%(Verified)%'`;
        } else {
            request.input('hofUsername', sql.NVarChar(100), hofUsername);
            userFilter = `LTRIM(RTRIM(ISNULL(approvedBy, ''))) <> '' AND LOWER(LTRIM(RTRIM(approvedBy))) = LOWER(@hofUsername)`;
        }

        let query = `
            SELECT DISTINCT
                employeeCode, employeeName, testDate as reportDate, machineShop, approvedBy
            FROM OperatorObservationSheet
            WHERE ${userFilter}
        `;

        if (shopId) {
            query += ` AND machineShop = @shopId`;
            request.input('shopId', sql.Int, parseInt(shopId));
        }

        const result = await request.query(query);
        return res.status(200).json(result.recordset);
    } catch (err) {
        console.error('Error fetching pending operator observations:', err);
        return res.status(500).json({ error: 'Failed to fetch pending observations' });
    }
};

// ============================================================
// SIGN OPERATOR OBSERVATION (HOF)
// ============================================================
const signOperatorObservationHof = async (req, res) => {
    const { employeeCode, date, signature, hofUsername } = req.body;
    const cleanSig = String(signature || hofUsername || '').trim();
    const hofIdentity = String(hofUsername || signature || '').trim();

    if (!employeeCode || !date || !cleanSig) {
        return res.status(400).json({ error: 'employeeCode, date and signature are required' });
    }

    try {
        const request = new sql.Request();
        request.input('employeeCode', sql.NVarChar(50), employeeCode)
               .input('testDate', sql.Date, date)
               .input('hofIdentity', sql.NVarChar(100), hofIdentity)
               .input('signature', sql.NVarChar(100), `${cleanSig} (Verified)`);

        const result = await request.query(`
            UPDATE OperatorObservationSheet
            SET approvedBy = @signature
            WHERE employeeCode = @employeeCode 
              AND CONVERT(date, testDate) = CONVERT(date, @testDate)
              AND LOWER(LTRIM(RTRIM(ISNULL(approvedBy, '')))) = LOWER(@hofIdentity)
        `);

        if (!result.rowsAffected[0]) {
            return res.status(404).json({ error: 'No pending observation sheet found for your assignment' });
        }

        return res.status(200).json({ message: 'Observation Sheet approved successfully' });
    } catch (err) {
        console.error('Error signing observation sheet:', err);
        return res.status(500).json({ error: 'Failed to approve observation sheet' });
    }
};
// ============================================================
// ADMIN: GET RECORDS FOR FORM EDITOR
// ============================================================
const getAdminObservationRecords = async (req, res) => {
  try {
    const { shopId, date } = req.query;
    if (!shopId || !date) {
      return res.status(400).json({ error: 'shopId and date are required' });
    }

    const request = new sql.Request();
    request.input('machineShop', sql.Int, parseInt(shopId, 10));
    request.input('testDate', sql.Date, String(date).split('T')[0]);

    const result = await request.query(`
      SELECT
        id, machineShop, employeeName, employeeCode, department,
        FORMAT(testDate, 'yyyy-MM-dd') AS testDate,
        marksPercentage, totalMarksObtained, maxMarks, method,
        sectionId, sectionName, slNo, parameterText, rating, score,
        operatorFeedback, reviewedBy, approvedBy,
        FORMAT(reviewDate, 'yyyy-MM-dd') AS reviewDate
      FROM OperatorObservationSheet
      WHERE machineShop = @machineShop
        AND CONVERT(date, testDate) = CONVERT(date, @testDate)
      ORDER BY employeeCode ASC, sectionId ASC, slNo ASC
    `);

    const grouped = new Map();
    (result.recordset || []).forEach((r) => {
      const key = `${r.employeeCode}_${r.testDate}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          employeeCode: r.employeeCode,
          employeeName: r.employeeName,
          department: r.department || '',
          checklistDate: r.testDate,
          lineCode: r.department || '-',
          machineNo: r.employeeCode,
          partName: r.employeeName,
          marksPercentage: r.marksPercentage || '',
          totalMarksObtained: r.totalMarksObtained || 0,
          maxMarks: r.maxMarks || 125,
          method: r.method || 'Practical & Demo',
          operatorFeedback: r.operatorFeedback || '',
          reviewedBy: r.reviewedBy || '',
          approvedBy: r.approvedBy || '',
          reviewDate: r.reviewDate || r.testDate,
          items: [],
        });
      }
      grouped.get(key).items.push({
        id: r.id,
        sectionId: r.sectionId,
        sectionName: r.sectionName,
        slNo: r.slNo,
        parameterText: r.parameterText,
        rating: r.rating || '',
        score: r.score ?? 0,
      });
    });

    return res.status(200).json(Array.from(grouped.values()));
  } catch (err) {
    console.error('Error fetching admin observation records:', err);
    return res.status(500).json({ error: 'Failed to fetch observation records' });
  }
};

// ============================================================
// ADMIN: UPDATE RECORD FROM FORM EDITOR
// ============================================================
const updateAdminObservationRecord = async (req, res) => {
  const {
    employeeName,
    department,
    marksPercentage,
    totalMarksObtained,
    method,
    operatorFeedback,
    reviewedBy,
    approvedBy,
    items,
  } = req.body;

  let transaction;
  try {
    transaction = new sql.Transaction();
    await transaction.begin();

    for (const item of items || []) {
      await new sql.Request(transaction)
        .input('id', sql.Int, parseInt(item.id, 10))
        .input('employeeName', sql.NVarChar(150), employeeName || '')
        .input('department', sql.NVarChar(100), department || '')
        .input('marksPercentage', sql.NVarChar(20), marksPercentage || '')
        .input('totalMarksObtained', sql.Int, parseInt(totalMarksObtained || 0, 10))
        .input('method', sql.NVarChar(100), method || 'Practical & Demo')
        .input('operatorFeedback', sql.NVarChar(sql.MAX), operatorFeedback || '')
        .input('reviewedBy', sql.NVarChar(100), String(reviewedBy || '').trim())
        .input('approvedBy', sql.NVarChar(100), String(approvedBy || '').trim())
        .input('rating', sql.NVarChar(50), item.rating || '')
        .input('score', sql.Int, parseInt(item.score ?? 0, 10))
        .query(`
          UPDATE OperatorObservationSheet
          SET
            employeeName = @employeeName,
            department = @department,
            marksPercentage = @marksPercentage,
            totalMarksObtained = @totalMarksObtained,
            method = @method,
            operatorFeedback = @operatorFeedback,
            reviewedBy = @reviewedBy,
            approvedBy = @approvedBy,
            rating = @rating,
            score = @score
          WHERE id = @id
        `);
    }

    await transaction.commit();
    return res.status(200).json({ message: 'Observation Sheet updated successfully' });
  } catch (err) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) {}
    }
    console.error('Error updating observation record:', err);
    return res.status(500).json({ error: 'Failed to update observation record' });
  }
};
module.exports = {
    saveOperatorObservationSheet,
    getOperatorObservationSheet,
    generateOperatorObservationPDF,
    getHofUsers,
    getPendingObservationsForHof,
    signOperatorObservationHof,
    getAdminObservationRecords,
    updateAdminObservationRecord
};