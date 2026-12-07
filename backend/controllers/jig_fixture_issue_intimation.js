const sql = require('../db');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// ============================================================
// GET MACHINE SHOP DETAILS
// ============================================================
const getJigFixtureMachineDetails = async (req, res) => {
    try {
        const result = await sql.query(`
            SELECT
                id,
                lineCode,
                partName,
                partNo,
                machineNo,
                machineType
            FROM MachineShop3Details
            ORDER BY
                lineCode,
                partName,
                partNo,
                machineNo
        `);

        res.status(200).json(result.recordset);
    } catch (err) {
        console.error('Error fetching Jig & Fixture machine details:', err);
        res.status(500).json({ error: 'Failed to fetch machine details' });
    }
};

// ============================================================
// SAVE / UPDATE JIG & FIXTURE ISSUE INTIMATION
// ============================================================
const saveJigFixtureIssue = async (req, res) => {
    const { header, stockCards, checklist, signatures } = req.body;
    let transaction;

    try {
        transaction = new sql.Transaction();
        await transaction.begin();

        const machineShop = parseInt(header.machineShop, 10) || 3;
        const lineCode = header.lineCode || header.departmentSection || '';
        const reportDate = header.reportDate ? String(header.reportDate).split('T')[0] : null;

        // Remove previous records for the same shop, line, and date to avoid duplicates
        const existingRes = await transaction.request()
            .input('machineShop', sql.Int, machineShop)
            .input('lineCode', sql.NVarChar(100), lineCode)
            .input('reportDate', sql.Date, reportDate)
            .query(`
                SELECT id FROM JigFixtureIssueIntimation
                WHERE machineShop = @machineShop
                  AND lineCode = @lineCode
                  AND CONVERT(date, reportDate) = CONVERT(date, @reportDate)
            `);

        if (existingRes.recordset.length > 0) {
            const oldIds = existingRes.recordset.map(r => r.id);
            for (const oldId of oldIds) {
                await transaction.request()
                    .input('issueId', sql.Int, oldId)
                    .query(`DELETE FROM JigFixtureStockCard WHERE issueId = @issueId`);
                await transaction.request()
                    .input('issueId', sql.Int, oldId)
                    .query(`DELETE FROM JigFixtureChecklist WHERE issueId = @issueId`);
                await transaction.request()
                    .input('id', sql.Int, oldId)
                    .query(`DELETE FROM JigFixtureIssueIntimation WHERE id = @id`);
            }
        }

        // Insert main form
        const request = transaction.request();
        request.input('machineShop', sql.Int, machineShop);
        request.input('lineCode', sql.NVarChar(100), lineCode || null);
        request.input('departmentSection', sql.NVarChar(200), header.departmentSection || null);
        request.input('reportDate', sql.Date, reportDate);
        request.input('jfWhdReferenceNo', sql.NVarChar(100), header.jfWhdReferenceNo || null);
        request.input('shiftTime', sql.NVarChar(100), header.shiftTime || null);
        request.input('natureOfProblem', sql.NVarChar(sql.MAX), header.natureOfProblem || null);
        request.input('receivedBy', sql.NVarChar(200), header.receivedBy || null);
        request.input('actionIntimatedBy', sql.NVarChar(200), header.actionIntimatedBy || null);
        request.input('actionTakenDetails', sql.NVarChar(sql.MAX), header.actionTakenDetails || null);
        request.input('toolingObservation', sql.NVarChar(sql.MAX), header.toolingObservation || null);
        request.input('actionTakenBy', sql.NVarChar(200), header.actionTakenBy || null);
        request.input('workStartedAt', sql.DateTime, header.workStartedAt || null);
        request.input('workCompletedAt', sql.DateTime, header.workCompletedAt || null);
        request.input('timeLost', sql.NVarChar(100), header.timeLost || null);
        request.input('correctiveActionFeedback', sql.NVarChar(sql.MAX), header.correctiveActionFeedback || null);
        request.input('feedbackGivenBy', sql.NVarChar(200), header.feedbackGivenBy || null);
        request.input('reasonForUndueDelay', sql.NVarChar(sql.MAX), header.reasonForUndueDelay || null);
        request.input('workAndSparesDetails', sql.NVarChar(sql.MAX), header.workAndSparesDetails || null);
        request.input('mexMydouJf', sql.NVarChar(200), header.mexMydouJf || null);
        request.input('preventiveAction', sql.NVarChar(sql.MAX), header.preventiveAction || null);
        request.input('shiftInchargeSignature', sql.NVarChar(100), signatures?.["Shift Incharge"] || '');

        const result = await request.query(`
            INSERT INTO JigFixtureIssueIntimation (
                machineShop, lineCode, departmentSection, reportDate, jfWhdReferenceNo,
                shiftTime, natureOfProblem, receivedBy, actionIntimatedBy, actionTakenDetails,
                toolingObservation, actionTakenBy, workStartedAt, workCompletedAt, timeLost,
                correctiveActionFeedback, feedbackGivenBy, reasonForUndueDelay,
                workAndSparesDetails, mexMydouJf, preventiveAction, shiftInchargeSignature
            )
            VALUES (
                @machineShop, @lineCode, @departmentSection, @reportDate, @jfWhdReferenceNo,
                @shiftTime, @natureOfProblem, @receivedBy, @actionIntimatedBy, @actionTakenDetails,
                @toolingObservation, @actionTakenBy, @workStartedAt, @workCompletedAt, @timeLost,
                @correctiveActionFeedback, @feedbackGivenBy, @reasonForUndueDelay,
                @workAndSparesDetails, @mexMydouJf, @preventiveAction, @shiftInchargeSignature
            );
            SELECT SCOPE_IDENTITY() AS issueId;
        `);

        const issueId = result.recordset[0].issueId;

        // Insert Stock Cards
        if (Array.isArray(stockCards)) {
            for (const card of stockCards) {
                await transaction.request()
                    .input('issueId', sql.Int, issueId)
                    .input('tableNo', sql.Int, card.tableNo)
                    .input('slNo', sql.Int, card.slNo)
                    .input('stockCardNo', sql.NVarChar(100), card.stockCardNo || null)
                    .input('qty', sql.NVarChar(50), card.qty || null)
                    .input('sign', sql.NVarChar(100), card.sign || null)
                    .query(`
                        INSERT INTO JigFixtureStockCard (issueId, tableNo, slNo, stockCardNo, qty, sign)
                        VALUES (@issueId, @tableNo, @slNo, @stockCardNo, @qty, @sign)
                    `);
            }
        }

        // Insert Checklist
        if (Array.isArray(checklist)) {
            for (const item of checklist) {
                await transaction.request()
                    .input('issueId', sql.Int, issueId)
                    .input('slNo', sql.Int, item.slNo)
                    .input('checklistItem', sql.NVarChar(255), item.checklistItem || '')
                    .input('status', sql.NVarChar(50), item.status || null)
                    .query(`
                        INSERT INTO JigFixtureChecklist (issueId, slNo, checklistItem, status)
                        VALUES (@issueId, @slNo, @checklistItem, @status)
                    `);
            }
        }

        await transaction.commit();
        res.status(201).json({
            message: 'Jig & Fixture Issue Intimation saved successfully',
            issueId
        });
    } catch (err) {
        console.error('Error saving Jig & Fixture Issue Intimation:', err);
        if (transaction) {
            try { await transaction.rollback(); } catch (e) {}
        }
        res.status(500).json({ error: 'Failed to save Jig & Fixture Issue Intimation' });
    }
};

// ============================================================
// GET EXISTING RECORD BY DATE & LINE (PREVIOUS DAYS DATA)
// ============================================================
const getJigFixtureRecord = async (req, res) => {
    const { machineShop, lineCode, date } = req.query;

    if (!lineCode || !date) {
        return res.status(400).json({ error: 'lineCode and date are required' });
    }

    try {
        const cleanDate = String(date).split('T')[0];
        const request = new sql.Request();
        request.input('lineCode', sql.NVarChar(100), lineCode);
        request.input('reportDate', sql.NVarChar(50), cleanDate);

        let shopFilter = '';
        if (machineShop) {
            request.input('machineShop', sql.Int, parseInt(machineShop, 10));
            shopFilter = ' AND machineShop = @machineShop';
        }

        const mainRes = await request.query(`
            SELECT TOP 1
                id, machineShop, lineCode, departmentSection,
                FORMAT(reportDate, 'yyyy-MM-dd') AS reportDate,
                jfWhdReferenceNo, shiftTime, natureOfProblem, receivedBy,
                actionIntimatedBy, actionTakenDetails, toolingObservation,
                actionTakenBy,
                FORMAT(workStartedAt, 'yyyy-MM-ddTHH:mm') AS workStartedAt,
                FORMAT(workCompletedAt, 'yyyy-MM-ddTHH:mm') AS workCompletedAt,
                timeLost, correctiveActionFeedback, feedbackGivenBy,
                reasonForUndueDelay, workAndSparesDetails, mexMydouJf,
                preventiveAction, shiftInchargeSignature
            FROM JigFixtureIssueIntimation
            WHERE lineCode = @lineCode
              AND CONVERT(date, reportDate) = CONVERT(date, @reportDate)
              ${shopFilter}
            ORDER BY id DESC
        `);

        if (!mainRes.recordset || mainRes.recordset.length === 0) {
            return res.status(200).json(null);
        }

        const record = mainRes.recordset[0];

        const stockRes = await new sql.Request()
            .input('issueId', sql.Int, record.id)
            .query(`
                SELECT id, tableNo, slNo, stockCardNo, qty, sign
                FROM JigFixtureStockCard
                WHERE issueId = @issueId
                ORDER BY tableNo ASC, slNo ASC
            `);

        const checklistRes = await new sql.Request()
            .input('issueId', sql.Int, record.id)
            .query(`
                SELECT slNo, checklistItem, status
                FROM JigFixtureChecklist
                WHERE issueId = @issueId
                ORDER BY slNo ASC
            `);

        return res.status(200).json({
            header: {
                departmentSection: record.departmentSection || '',
                reportDate: record.reportDate || '',
                jfWhdReferenceNo: record.jfWhdReferenceNo || '',
                shiftTime: record.shiftTime || '',
                natureOfProblem: record.natureOfProblem || '',
                receivedBy: record.receivedBy || '',
                actionIntimatedBy: record.actionIntimatedBy || '',
                actionTakenDetails: record.actionTakenDetails || '',
                toolingObservation: record.toolingObservation || '',
                actionTakenBy: record.actionTakenBy || '',
                workStartedAt: record.workStartedAt || '',
                workCompletedAt: record.workCompletedAt || '',
                timeLost: record.timeLost || '',
                correctiveActionFeedback: record.correctiveActionFeedback || '',
                feedbackGivenBy: record.feedbackGivenBy || '',
                reasonForUndueDelay: record.reasonForUndueDelay || '',
                workAndSparesDetails: record.workAndSparesDetails || '',
                mexMydouJf: record.mexMydouJf || '',
                preventiveAction: record.preventiveAction || ''
            },
            stockCards: stockRes.recordset || [],
            checklist: checklistRes.recordset || [],
            signatures: {
                "Shift Incharge": record.shiftInchargeSignature || ''
            }
        });
    } catch (err) {
        console.error('Error fetching Jig & Fixture record:', err);
        return res.status(500).json({ error: 'Failed to fetch Jig & Fixture record' });
    }
};

// ============================================================
// GENERATE DOWNLOADABLE PDF REPORT (DATE RANGE + QF VALUE)
// ============================================================
const generateJigFixtureReport = async (req, res) => {
    const { fromDate, toDate, shopId } = req.query;

    if (!fromDate || !toDate) {
        return res.status(400).send('fromDate and toDate are required.');
    }

    try {
        const cleanFromDate = String(fromDate).split('T')[0];
        const cleanToDate = String(toDate).split('T')[0];
        const targetShopId = parseInt(shopId || 3, 10);

        const request = new sql.Request();
        request.input('fromDate', sql.NVarChar(50), cleanFromDate);
        request.input('toDate', sql.NVarChar(50), cleanToDate);
        request.input('machineShop', sql.Int, targetShopId);

        const mainRes = await request.query(`
            SELECT
                id, machineShop, lineCode, departmentSection,
                FORMAT(reportDate, 'yyyy-MM-dd') AS reportDate,
                jfWhdReferenceNo, shiftTime, natureOfProblem, receivedBy,
                actionIntimatedBy, actionTakenDetails, toolingObservation,
                actionTakenBy,
                FORMAT(workStartedAt, 'dd/MM/yyyy HH:mm') AS workStartedAt,
                FORMAT(workCompletedAt, 'dd/MM/yyyy HH:mm') AS workCompletedAt,
                timeLost, correctiveActionFeedback, feedbackGivenBy,
                reasonForUndueDelay, workAndSparesDetails, mexMydouJf,
                preventiveAction, shiftInchargeSignature
            FROM JigFixtureIssueIntimation
            WHERE machineShop = @machineShop
              AND CONVERT(date, reportDate) >= CONVERT(date, @fromDate)
              AND CONVERT(date, reportDate) <= CONVERT(date, @toDate)
            ORDER BY reportDate ASC, lineCode ASC, id ASC
        `);

        const records = mainRes.recordset;
        if (!records || records.length === 0) {
            return res.status(404).send('No records found for the selected date range.');
        }

        // Fetch QF History
        let qfHistory = [];
        try {
            const qfRes = await sql.query(`
                SELECT id, formName, qfValue, date
                FROM JigFixtureIssueQFvalues
                ORDER BY date DESC, id DESC
            `);
            qfHistory = qfRes.recordset || [];
        } catch (qfErr) {
            console.error('Warning: Could not fetch JigFixtureIssueQFvalues:', qfErr.message);
        }

        const getEffectiveQfValue = (recordDateStr) => {
            const fallback = 'QF/07/MPD-10, Rev.No: 00 dt 31.01.2025';
            if (!qfHistory || qfHistory.length === 0) return fallback;

            if (recordDateStr) {
                const targetDate = new Date(recordDateStr);
                targetDate.setHours(0, 0, 0, 0);
                for (const qf of qfHistory) {
                    if (!qf.date) continue;
                    const qfDate = new Date(qf.date);
                    qfDate.setHours(0, 0, 0, 0);
                    if (qfDate <= targetDate) return qf.qfValue;
                }
            }
            return qfHistory[0]?.qfValue || fallback;
        };

        const doc = new PDFDocument({ margin: 25, size: 'A4', layout: 'portrait' });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
            'Content-Disposition',
            `attachment; filename=JigFixture_Issue_Report_${cleanFromDate}_to_${cleanToDate}.pdf`
        );
        doc.pipe(res);

        const startX = 25;
        const totalWidth = doc.page.width - 50;

        for (let idx = 0; idx < records.length; idx++) {
            const rec = records[idx];
            if (idx > 0) doc.addPage();

            const [yy, mm, dd] = String(rec.reportDate).split('-');
            const displayDate = `${dd}/${mm}/${yy}`;
            const effectiveQf = getEffectiveQfValue(rec.reportDate);

            // Fetch child tables for this record
            const stockRes = await new sql.Request()
                .input('issueId', sql.Int, rec.id)
                .query(`SELECT tableNo, slNo, stockCardNo, qty, sign FROM JigFixtureStockCard WHERE issueId = @issueId ORDER BY tableNo, slNo`);
            const checklistRes = await new sql.Request()
                .input('issueId', sql.Int, rec.id)
                .query(`SELECT slNo, checklistItem, status FROM JigFixtureChecklist WHERE issueId = @issueId ORDER BY slNo`);

            let y = 25;

            // Header Box
            const headerH = 42;
            const logoW = 85;
            const rightW = 140;
            const midW = totalWidth - logoW - rightW;

            doc.lineWidth(0.8).strokeColor('black');
            doc.rect(startX, y, logoW, headerH).stroke();
            const logoPath = path.join(__dirname, 'logo.jpg');
            if (fs.existsSync(logoPath)) {
                doc.image(logoPath, startX + 5, y + 6, { width: 75, height: 30 });
            } else {
                doc.font('Helvetica-Bold').fontSize(8.5).text('SAKTHI AUTO\nCOMPONENT LTD', startX + 4, y + 10, { width: logoW - 8, align: 'center' });
            }

            doc.rect(startX + logoW, y, midW, headerH).stroke();
            doc.font('Helvetica-Bold').fontSize(10).text('TOOLING CORRECTIVE ACTION INTIMATION SLIP', startX + logoW + 5, y + 14, { width: midW - 10, align: 'center' });

            doc.rect(startX + logoW + midW, y, rightW, headerH).stroke();
            doc.font('Helvetica').fontSize(7.5)
                .text(`Dept/Sec: ${rec.departmentSection || rec.lineCode || '-'}`, startX + logoW + midW + 5, y + 6, { width: rightW - 10 })
                .text(`Date: ${displayDate}`, startX + logoW + midW + 5, y + 17, { width: rightW - 10 })
                .text(`Ref: ${rec.jfWhdReferenceNo || '-'} | Shift: ${rec.shiftTime || '-'}`, startX + logoW + midW + 5, y + 28, { width: rightW - 10 });

            y += headerH + 6;

            const drawSection = (title, body, footerText = '') => {
                const bodyText = body || '-';
                doc.font('Helvetica').fontSize(8);
                const textH = doc.heightOfString(bodyText, { width: totalWidth - 10 });
                const boxH = Math.max(28, textH + 22 + (footerText ? 12 : 0));

                if (y + boxH > doc.page.height - 40) {
                    doc.addPage();
                    y = 25;
                }

                doc.rect(startX, y, totalWidth, boxH).stroke();
                doc.font('Helvetica-Bold').fontSize(8).text(title, startX + 5, y + 4);
                doc.font('Helvetica').fontSize(8).text(bodyText, startX + 5, y + 16, { width: totalWidth - 10 });
                if (footerText) {
                    doc.font('Helvetica-Bold').fontSize(7.5).text(footerText, startX + 5, y + boxH - 13, { width: totalWidth - 10, align: 'right' });
                }
                y += boxH + 4;
            };

            drawSection(
                'Nature of Problem / Reasons for Action Required:',
                rec.natureOfProblem,
                `Received By: ${rec.receivedBy || '-'}   |   Action Intimated By: ${rec.actionIntimatedBy || '-'}`
            );
            drawSection('Details of Action Taken:', rec.actionTakenDetails);
            drawSection(
                'Details of Observation of the Toolings:',
                rec.toolingObservation,
                `Action Taken By (Approved): ${rec.actionTakenBy || 'Pending'}`
            );
            drawSection(
                'Work Timings:',
                `Started: ${rec.workStartedAt || '-'}   |   Completed: ${rec.workCompletedAt || '-'}   |   Time Lost: ${rec.timeLost || '-'}`
            );
            drawSection(
                'Feedback on Corrective Action:',
                rec.correctiveActionFeedback,
                `Feedback Given By: ${rec.feedbackGivenBy || '-'}`
            );
            drawSection('Reason for Undue Delay:', rec.reasonForUndueDelay);
            drawSection('Details of Work Attended & Spares Consumed:', rec.workAndSparesDetails);
            drawSection('M.Ex / MYDOU / J&F:', rec.mexMydouJf);
            drawSection('Details of Preventive Action Required & Taken:', rec.preventiveAction);

            // Stock Cards Summary
            const stockRows = stockRes.recordset || [];
            if (stockRows.length > 0) {
                if (y + 60 > doc.page.height - 40) { doc.addPage(); y = 25; }
                doc.font('Helvetica-Bold').fontSize(8.5).text('Stock Cards:', startX, y);
                y += 12;
                stockRows.forEach(s => {
                    if (s.stockCardNo || s.qty || s.sign) {
                        doc.font('Helvetica').fontSize(7.5).text(
                            `Table ${s.tableNo} #${s.slNo}: Card No: ${s.stockCardNo || '-'} | Qty: ${s.qty || '-'} | Sign: ${s.sign || '-'}`,
                            startX + 5, y
                        );
                        y += 11;
                    }
                });
                y += 4;
            }

            // Checklist Summary
            const checkRows = checklistRes.recordset || [];
            if (checkRows.length > 0) {
                if (y + 60 > doc.page.height - 40) { doc.addPage(); y = 25; }
                doc.font('Helvetica-Bold').fontSize(8.5).text('Check List For Data Entry:', startX, y);
                y += 12;
                checkRows.forEach(c => {
                    if (c.checklistItem || c.status) {
                        doc.font('Helvetica').fontSize(7.5).text(
                            `${c.slNo}. ${c.checklistItem || '-'} : ${c.status || '-'}`,
                            startX + 5, y
                        );
                        y += 10;
                    }
                });
                y += 6;
            }

            // Shift Incharge Signature & QF Value
            if (y + 45 > doc.page.height - 25) { doc.addPage(); y = 25; }
            doc.rect(startX, y, totalWidth, 24).stroke();
            doc.font('Helvetica-Bold').fontSize(8).text(
                `Shift Incharge Signature: ${rec.shiftInchargeSignature ? `APPROVED (${rec.shiftInchargeSignature.toUpperCase()})` : 'Pending'}`,
                startX + 5, y + 8, { width: totalWidth - 10, align: 'center' }
            );
            y += 28;

            doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#374151').text(effectiveQf, startX, y);
            doc.fillColor('black');
        }

        doc.end();
    } catch (err) {
        console.error('PDF generation error:', err);
        if (!res.headersSent) {
            res.status(500).json({ message: 'PDF generation failed' });
        } else {
            res.end();
        }
    }
};
// ============================================================
// ADMIN: GET RECORDS FOR FORM EDITOR
// ============================================================
const getAdminJigFixtureRecords = async (req, res) => {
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
      SELECT
        id, machineShop, lineCode, departmentSection,
        FORMAT(reportDate, 'yyyy-MM-dd') AS reportDate,
        jfWhdReferenceNo, shiftTime, natureOfProblem, receivedBy,
        actionIntimatedBy, actionTakenDetails, toolingObservation,
        actionTakenBy, timeLost, correctiveActionFeedback, feedbackGivenBy,
        reasonForUndueDelay, workAndSparesDetails, mexMydouJf,
        preventiveAction, shiftInchargeSignature
      FROM JigFixtureIssueIntimation
      WHERE machineShop = @machineShop
        AND CONVERT(date, reportDate) = CONVERT(date, @reportDate)
        AND lineCode = @lineCode
      ORDER BY id DESC
    `);

    const records = (result.recordset || []).map((r) => ({
      key: r.id,
      id: r.id,
      checklistDate: r.reportDate,
      lineCode: r.lineCode || '',
      machineNo: r.lineCode || '-',
      partName: r.departmentSection || '-',
      departmentSection: r.departmentSection || '',
      jfWhdReferenceNo: r.jfWhdReferenceNo || '',
      shiftTime: r.shiftTime || '',
      natureOfProblem: r.natureOfProblem || '',
      receivedBy: r.receivedBy || '',
      actionIntimatedBy: r.actionIntimatedBy || '',
      actionTakenDetails: r.actionTakenDetails || '',
      toolingObservation: r.toolingObservation || '',
      actionTakenBy: r.actionTakenBy || '',
      timeLost: r.timeLost || '',
      correctiveActionFeedback: r.correctiveActionFeedback || '',
      feedbackGivenBy: r.feedbackGivenBy || '',
      reasonForUndueDelay: r.reasonForUndueDelay || '',
      workAndSparesDetails: r.workAndSparesDetails || '',
      mexMydouJf: r.mexMydouJf || '',
      preventiveAction: r.preventiveAction || '',
      shiftInchargeSignature: r.shiftInchargeSignature || '',
      items: [],
    }));

    return res.status(200).json(records);
  } catch (err) {
    console.error('Error fetching admin jig fixture records:', err);
    return res.status(500).json({ error: 'Failed to fetch jig fixture records' });
  }
};

// ============================================================
// ADMIN: UPDATE RECORD FROM FORM EDITOR
// ============================================================
const updateAdminJigFixtureRecord = async (req, res) => {
  try {
    const {
      id,
      departmentSection,
      jfWhdReferenceNo,
      shiftTime,
      natureOfProblem,
      receivedBy,
      actionIntimatedBy,
      actionTakenDetails,
      toolingObservation,
      actionTakenBy,
      timeLost,
      correctiveActionFeedback,
      feedbackGivenBy,
      reasonForUndueDelay,
      workAndSparesDetails,
      mexMydouJf,
      preventiveAction,
      shiftInchargeSignature,
    } = req.body;

    if (!id) return res.status(400).json({ error: 'Record id is required' });

    const request = new sql.Request();
    request.input('id', sql.Int, parseInt(id, 10));
    request.input('departmentSection', sql.NVarChar(200), departmentSection || '');
    request.input('jfWhdReferenceNo', sql.NVarChar(100), jfWhdReferenceNo || '');
    request.input('shiftTime', sql.NVarChar(100), shiftTime || '');
    request.input('natureOfProblem', sql.NVarChar(sql.MAX), natureOfProblem || '');
    request.input('receivedBy', sql.NVarChar(200), receivedBy || '');
    request.input('actionIntimatedBy', sql.NVarChar(200), actionIntimatedBy || '');
    request.input('actionTakenDetails', sql.NVarChar(sql.MAX), actionTakenDetails || '');
    request.input('toolingObservation', sql.NVarChar(sql.MAX), toolingObservation || '');
    request.input('actionTakenBy', sql.NVarChar(200), actionTakenBy || '');
    request.input('timeLost', sql.NVarChar(100), timeLost || '');
    request.input('correctiveActionFeedback', sql.NVarChar(sql.MAX), correctiveActionFeedback || '');
    request.input('feedbackGivenBy', sql.NVarChar(200), feedbackGivenBy || '');
    request.input('reasonForUndueDelay', sql.NVarChar(sql.MAX), reasonForUndueDelay || '');
    request.input('workAndSparesDetails', sql.NVarChar(sql.MAX), workAndSparesDetails || '');
    request.input('mexMydouJf', sql.NVarChar(200), mexMydouJf || '');
    request.input('preventiveAction', sql.NVarChar(sql.MAX), preventiveAction || '');
    request.input('shiftInchargeSignature', sql.NVarChar(100), shiftInchargeSignature || '');

    const result = await request.query(`
      UPDATE JigFixtureIssueIntimation
      SET
        departmentSection = @departmentSection,
        jfWhdReferenceNo = @jfWhdReferenceNo,
        shiftTime = @shiftTime,
        natureOfProblem = @natureOfProblem,
        receivedBy = @receivedBy,
        actionIntimatedBy = @actionIntimatedBy,
        actionTakenDetails = @actionTakenDetails,
        toolingObservation = @toolingObservation,
        actionTakenBy = @actionTakenBy,
        timeLost = @timeLost,
        correctiveActionFeedback = @correctiveActionFeedback,
        feedbackGivenBy = @feedbackGivenBy,
        reasonForUndueDelay = @reasonForUndueDelay,
        workAndSparesDetails = @workAndSparesDetails,
        mexMydouJf = @mexMydouJf,
        preventiveAction = @preventiveAction,
        shiftInchargeSignature = @shiftInchargeSignature
      WHERE id = @id
    `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Record not found' });
    }

    return res.status(200).json({ message: 'Jig & Fixture record updated successfully' });
  } catch (err) {
    console.error('Error updating jig fixture record:', err);
    return res.status(500).json({ error: 'Failed to update jig fixture record' });
  }
};
module.exports = {
    getJigFixtureMachineDetails,
    saveJigFixtureIssue,
    getJigFixtureRecord,
    generateJigFixtureReport,
    getAdminJigFixtureRecords,
    updateAdminJigFixtureRecord
};