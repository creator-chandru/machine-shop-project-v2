const sql = require('../db');
const PDFDocument = require("pdfkit");
const fs = require('fs');
const path = require('path');

/**
 * Helper to ensure symbols and text render safely in standard PDFKit fonts
 * without font encoding exceptions.
 */
const sanitizePdfText = (val) => {
    if (val === undefined || val === null || val === '') return '-';
    return String(val)
        .replace(/≤/g, '<=')
        .replace(/≥/g, '>=')
        .replace(/∥/g, '||')
        .replace(/⟂/g, '_|_')
        .replace(/◎/g, '(O)');
};

// Extract target username regardless of Express route param name
const extractTargetUser = (req) => {
    const raw =
        req.params?.username ||
        req.params?.name ||
        req.query?.username ||
        req.query?.name ||
        req.user?.username ||
        req.user?.employeeId ||
        '';
    return String(raw).trim();
};

// POST: Save Record of Significant Event
const saveSignificantEvent = async (req, res) => {
    const { header, traceability, rows, signatures } = req.body;

    if (!header || !header.lineCode || !header.mcNo || !header.date) {
        return res.status(400).json({ error: 'Line Code, M/C No, and Date are required' });
    }

    const transaction = new sql.Transaction();

    try {
        await transaction.begin();

        const cleanDate = String(header.date).split('T')[0];
        const targetShift = header.shift || 'I';

        const peUser = String(signatures?.prodnIncharge || '').trim();
        const qcUser = String(signatures?.qcIncharge || '').trim();
        const hofUser = String(signatures?.prodnHofSign || '').trim();

        // Clear existing draft entries for this lineCode + mcNo + date + shift combination
        const delReq = transaction.request();
        delReq.input('machineShop', sql.Int, header.machineShop || 3);
        delReq.input('lineCode', sql.NVarChar, header.lineCode || '');
        delReq.input('mcNo', sql.NVarChar, header.mcNo || '');
        delReq.input('recordDate', sql.Date, cleanDate);
        delReq.input('shift', sql.NVarChar, targetShift);

        await delReq.query(`
            DELETE FROM SignificantEventRecord
            WHERE machineShop = @machineShop
              AND lineCode = @lineCode
              AND mcNo = @mcNo
              AND CONVERT(date, recordDate) = CONVERT(date, @recordDate)
              AND shift = @shift
        `);

        const rowsToInsert = (rows && rows.length > 0) ? rows : [{}];

        for (let rIdx = 0; rIdx < rowsToInsert.length; rIdx++) {
            const row = rowsToInsert[rIdx];

            await transaction.request()
                .input('machineShop', sql.Int, header.machineShop || 3)
                .input('month', sql.NVarChar, header.month || '')
                .input('partName', sql.NVarChar, header.partName || '')
                .input('lineCode', sql.NVarChar, header.lineCode || '')
                .input('event', sql.NVarChar, header.event || '')
                .input('mcNo', sql.NVarChar, header.mcNo || '')
                .input('opNo', sql.NVarChar, header.opNo || '')
                .input('recordDate', sql.Date, cleanDate)
                .input('shift', sql.NVarChar, targetShift)
                .input('fromTime', sql.NVarChar, header.from || '')
                .input('toTime', sql.NVarChar, header.to || '')
                .input('rowIdx', sql.Int, rIdx + 1)
                .input('controlSpec', sql.NVarChar, row.controlSpec || '')
                .input('inspectionGauge', sql.NVarChar, row.inspectionGauge || '')
                .input('beforePart1', sql.NVarChar, row.before?.part1 || '')
                .input('beforePart2', sql.NVarChar, row.before?.part2 || '')
                .input('beforePart3', sql.NVarChar, row.before?.part3 || '')
                .input('afterPart1', sql.NVarChar, row.after?.part1 || '')
                .input('afterPart2', sql.NVarChar, row.after?.part2 || '')
                .input('afterPart3', sql.NVarChar, row.after?.part3 || '')
                .input('castingBeforePart1', sql.NVarChar, traceability?.casting?.before?.part1 || '')
                .input('castingBeforePart2', sql.NVarChar, traceability?.casting?.before?.part2 || '')
                .input('castingBeforePart3', sql.NVarChar, traceability?.casting?.before?.part3 || '')
                .input('castingAfterPart1', sql.NVarChar, traceability?.casting?.after?.part1 || '')
                .input('castingAfterPart2', sql.NVarChar, traceability?.casting?.after?.part2 || '')
                .input('castingAfterPart3', sql.NVarChar, traceability?.casting?.after?.part3 || '')
                .input('machiningBeforePart1', sql.NVarChar, traceability?.machining?.before?.part1 || '')
                .input('machiningBeforePart2', sql.NVarChar, traceability?.machining?.before?.part2 || '')
                .input('machiningBeforePart3', sql.NVarChar, traceability?.machining?.before?.part3 || '')
                .input('machiningAfterPart1', sql.NVarChar, traceability?.machining?.after?.part1 || '')
                .input('machiningAfterPart2', sql.NVarChar, traceability?.machining?.after?.part2 || '')
                .input('machiningAfterPart3', sql.NVarChar, traceability?.machining?.after?.part3 || '')
                .input('prodnIncharge', sql.NVarChar, peUser ? `Pending [${peUser}]` : '')
                .input('qcIncharge', sql.NVarChar, qcUser ? `Pending [${qcUser}]` : '')
                .input('prodnHofSign', sql.NVarChar, hofUser ? `Pending [${hofUser}]` : '')
                .query(`
                    INSERT INTO SignificantEventRecord
                    (
                        machineShop, month, partName, lineCode, event, mcNo, opNo,
                        recordDate, shift, fromTime, toTime,
                        rowIdx, controlSpec, inspectionGauge,
                        beforePart1, beforePart2, beforePart3,
                        afterPart1, afterPart2, afterPart3,
                        castingBeforePart1, castingBeforePart2, castingBeforePart3,
                        castingAfterPart1, castingAfterPart2, castingAfterPart3,
                        machiningBeforePart1, machiningBeforePart2, machiningBeforePart3,
                        machiningAfterPart1, machiningAfterPart2, machiningAfterPart3,
                        prodnIncharge, qcIncharge, prodnHofSign
                    )
                    VALUES
                    (
                        @machineShop, @month, @partName, @lineCode, @event, @mcNo, @opNo,
                        @recordDate, @shift, @fromTime, @toTime,
                        @rowIdx, @controlSpec, @inspectionGauge,
                        @beforePart1, @beforePart2, @beforePart3,
                        @afterPart1, @afterPart2, @afterPart3,
                        @castingBeforePart1, @castingBeforePart2, @castingBeforePart3,
                        @castingAfterPart1, @castingAfterPart2, @castingAfterPart3,
                        @machiningBeforePart1, @machiningBeforePart2, @machiningBeforePart3,
                        @machiningAfterPart1, @machiningAfterPart2, @machiningAfterPart3,
                        @prodnIncharge, @qcIncharge, @prodnHofSign
                    )
                `);
        }

        await transaction.commit();
        res.status(201).json({ message: 'Record of Significant Event saved successfully' });
    } catch (err) {
        console.error('Error saving significant event record:', err);
        try { await transaction.rollback(); } catch (rollbackErr) { }
        res.status(500).json({ error: 'Failed to save significant event record' });
    }
};

// GET: Fetch Records
const getSignificantEventRecords = async (req, res) => {
    const { date, partName, lineCode, mcNo, shift, machineShop } = req.query;

    try {
        let query = `SELECT * FROM SignificantEventRecord WHERE 1=1`;
        const request = new sql.Request();

        if (machineShop) {
            request.input('machineShop', sql.Int, parseInt(machineShop, 10));
            query += ` AND machineShop = @machineShop`;
        }
        if (date) {
            const cleanDate = String(date).split('T')[0];
            request.input('date', sql.Date, cleanDate);
            query += ` AND CONVERT(date, recordDate) = CONVERT(date, @date)`;
        }
        if (partName) {
            request.input('partName', sql.NVarChar, `%${partName}%`);
            query += ` AND partName LIKE @partName`;
        }
        if (lineCode) {
            request.input('lineCode', sql.NVarChar, lineCode);
            query += ` AND lineCode = @lineCode`;
        }
        if (mcNo) {
            request.input('mcNo', sql.NVarChar, mcNo);
            query += ` AND mcNo = @mcNo`;
        }
        if (shift) {
            request.input('shift', sql.NVarChar, shift);
            query += ` AND shift = @shift`;
        }

        query += ` ORDER BY id ASC, rowIdx ASC`;
        const result = await request.query(query);
        res.json(result.recordset);
    } catch (err) {
        console.error('Fetch error:', err);
        res.status(500).json({ error: 'Failed to fetch significant event records' });
    }
};

// Fetch Users for Dropdowns
const getMachineShopUsers = async (req, res) => {
    try {
        const result = await sql.query`
            SELECT username, role 
            FROM dbo.MachineShopUsers 
            WHERE role IN ('productengineer', 'qc', 'hof')
            ORDER BY username ASC
        `;
        res.status(200).json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch users' });
    }
};

// Fetch Pending Approvals
const getPendingSignificantEvents = async (req, res) => {
    try {
        const { role } = req.params;
        const targetUser = extractTargetUser(req);

        let columnToFilter = '';
        if (role === 'pe') columnToFilter = 'prodnIncharge';
        else if (role === 'qc') columnToFilter = 'qcIncharge';
        else if (role === 'hof') columnToFilter = 'prodnHofSign';
        else return res.status(400).json({ error: 'Invalid role' });

        if (!targetUser) {
            return res.status(200).json([]);
        }

        const request = new sql.Request();
        let userFilter = '';
        if (targetUser.toLowerCase() === 'all') {
            userFilter = `${columnToFilter} LIKE 'Pending [%]'`;
        } else {
            const pendingString = `Pending [${targetUser}]`;
            request.input('pendingUser', sql.NVarChar(255), pendingString);
            userFilter = `LOWER(LTRIM(RTRIM(${columnToFilter}))) = LOWER(@pendingUser)`;
        }

        const query = `
            SELECT 
                partName, lineCode, event, CONVERT(varchar, recordDate, 23) as recordDate, shift
            FROM SignificantEventRecord
            WHERE ${userFilter}
            GROUP BY partName, lineCode, event, recordDate, shift
            ORDER BY recordDate DESC
        `;
        
        const result = await request.query(query);
        res.status(200).json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch pending reports' });
    }
};

// Sign Approval
const signSignificantEvent = async (req, res) => {
    try {
        const { role, username, partName, lineCode, recordDate, event, shift } = req.body;
        const cleanUser = String(username || '').trim();

        let columnToUpdate = '';
        if (role === 'pe') columnToUpdate = 'prodnIncharge';
        else if (role === 'qc') columnToUpdate = 'qcIncharge';
        else if (role === 'hof') columnToUpdate = 'prodnHofSign';
        else return res.status(400).json({ error: 'Invalid role' });

        if (!cleanUser) {
            return res.status(400).json({ error: 'Username is required' });
        }

        const request = new sql.Request();
        request.input('partName', sql.NVarChar, partName);
        request.input('lineCode', sql.NVarChar, lineCode);
        request.input('recordDate', sql.Date, recordDate);
        request.input('event', sql.NVarChar, event);
        request.input('shift', sql.NVarChar, shift);
        request.input('approvedStr', sql.NVarChar(255), `Approved (${cleanUser})`);
        request.input('pendingStr', sql.NVarChar(255), `Pending [${cleanUser}]`);

        await request.query(`
            UPDATE SignificantEventRecord 
            SET ${columnToUpdate} = @approvedStr
            WHERE partName = @partName AND lineCode = @lineCode 
              AND recordDate = @recordDate AND event = @event AND shift = @shift
              AND LOWER(LTRIM(RTRIM(${columnToUpdate}))) = LOWER(@pendingStr)
        `);

        res.status(200).json({ success: true, message: 'Report signed successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to sign report' });
    }
};

// Generate PDF Report (Supports both Date-Range for Admin & Single-Record for Form)
const generateSignificantEventPDF = async (req, res) => {
    try {
        const { fromDate, toDate, shopId, lineCode, mcNo, date, shift } = req.query;

        const isRangeMode = Boolean(fromDate && toDate);

        if (!isRangeMode && (!lineCode || !date)) {
            return res.status(400).send("fromDate & toDate OR lineCode & date are required.");
        }

        const request = new sql.Request();
        let query = `SELECT * FROM SignificantEventRecord WHERE 1=1`;

        if (isRangeMode) {
            const cleanFromDate = String(fromDate).split('T')[0];
            const cleanToDate = String(toDate).split('T')[0];
            const targetShopId = parseInt(shopId || 3, 10);

            request.input('machineShop', sql.Int, targetShopId);
            request.input('fromDate', sql.Date, cleanFromDate);
            request.input('toDate', sql.Date, cleanToDate);

            query += `
                AND machineShop = @machineShop
                AND CONVERT(date, recordDate) >= CONVERT(date, @fromDate)
                AND CONVERT(date, recordDate) <= CONVERT(date, @toDate)
                ORDER BY recordDate ASC, lineCode ASC, mcNo ASC, shift ASC, rowIdx ASC, id ASC
            `;
        } else {
            const cleanDate = String(date).split('T')[0];
            request.input('lineCode', sql.NVarChar, lineCode);
            request.input('recordDate', sql.Date, cleanDate);

            query += `
                AND lineCode = @lineCode
                AND CONVERT(date, recordDate) = CONVERT(date, @recordDate)
            `;

            if (mcNo) {
                request.input('mcNo', sql.NVarChar, mcNo);
                query += ` AND mcNo = @mcNo`;
            }
            if (shift) {
                request.input('shift', sql.NVarChar, shift);
                query += ` AND shift = @shift`;
            }
            if (shopId) {
                request.input('machineShop', sql.Int, parseInt(shopId, 10));
                query += ` AND machineShop = @machineShop`;
            }

            query += ` ORDER BY rowIdx ASC, id ASC`;
        }

        const result = await request.query(query);
        if (!result.recordset || result.recordset.length === 0) {
            return res.status(404).json({ error: "No records found for the selected parameters." });
        }

        // Fetch Dynamic QF History
        let qfHistory = [];
        try {
            const qfRes = await sql.query(`
                SELECT id, formName, qfValue, date 
                FROM SignificantEventQFvalues 
                ORDER BY date DESC, id DESC
            `);
            qfHistory = qfRes.recordset || [];
        } catch (qfErr) {
            console.error("Warning: Could not fetch SignificantEventQFvalues:", qfErr.message);
        }

        const getEffectiveQfValue = (recordDateStr) => {
            const fallback = "QF/07/MPD-02, Rev.No: 07 dt 13.08.2024";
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

        const formatDisplayDate = (rawDate) => {
            if (!rawDate) return '-';
            if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
                const day = String(rawDate.getDate()).padStart(2, '0');
                const month = String(rawDate.getMonth() + 1).padStart(2, '0');
                const year = rawDate.getFullYear();
                return `${day}/${month}/${year}`;
            }
            const parts = String(rawDate).split('T')[0].split('-');
            if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
            return String(rawDate);
        };

        const getCleanDateISO = (rawDate) => {
            if (!rawDate) return '';
            if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
                const day = String(rawDate.getDate()).padStart(2, '0');
                const month = String(rawDate.getMonth() + 1).padStart(2, '0');
                const year = rawDate.getFullYear();
                return `${year}-${month}-${day}`;
            }
            return String(rawDate).split('T')[0];
        };

        // Group rows into individual Significant Event submissions
        const groupedMap = new Map();
        result.recordset.forEach((r) => {
            const rDate = getCleanDateISO(r.recordDate);
            const key = `${r.lineCode}_${r.mcNo}_${rDate}_${r.shift || 'I'}`;
            if (!groupedMap.has(key)) {
                groupedMap.set(key, []);
            }
            groupedMap.get(key).push(r);
        });

        const groups = Array.from(groupedMap.values());

        const doc = new PDFDocument({
            margin: 25,
            size: "A4",
            layout: "landscape",
            bufferPages: true,
            autoPageBreak: false
        });

        res.setHeader("Content-Type", "application/pdf");
        if (isRangeMode) {
            res.setHeader(
                "Content-Disposition",
                `attachment; filename=SignificantEvent_Report_${String(fromDate).split('T')[0]}_to_${String(toDate).split('T')[0]}.pdf`
            );
        } else {
            res.setHeader(
                "Content-Disposition",
                `inline; filename=SignificantEvent_${lineCode}_${groups[0][0].mcNo || ''}.pdf`
            );
        }
        doc.pipe(res);

        const drawEntryPage = (records) => {
            const header = records[0];
            const cleanRecDate = getCleanDateISO(header.recordDate);
            const displayDate = formatDisplayDate(header.recordDate);
            const effectiveQf = getEffectiveQfValue(cleanRecDate);

            const startX = 25;
            let currentY = 25;
            const totalWidth = doc.page.width - 50;

            // TOP TITLE BLOCK
            const topHeaderH = 42;
            doc.lineWidth(1).strokeColor('black');

            doc.rect(startX, currentY, 110, topHeaderH).stroke();
            const logoPath = path.join(__dirname, 'logo.jpg');
            if (fs.existsSync(logoPath)) {
                doc.image(logoPath, startX + 5, currentY + 5, { fit: [100, 32], align: 'center', valign: 'center' });
            } else {
                doc.font("Helvetica-Bold").fontSize(11).fillColor('black').text("SAKTHI AUTO", startX, currentY + 15, { width: 110, align: "center" });
            }

            const titleW = totalWidth - 110 - 200;
            doc.rect(startX + 110, currentY, titleW, topHeaderH).stroke();
            doc.fillColor('black').font("Helvetica-Bold").fontSize(13).text("RECORD OF SIGNIFICANT EVENT (MACHINE SHOP)", startX + 110, currentY + 14, { width: titleW, align: "center" });

            const metaBoxW = 200;
            doc.rect(startX + totalWidth - metaBoxW, currentY, metaBoxW, topHeaderH).stroke();
            doc.font("Helvetica").fontSize(7.5).fillColor('black').text(`LINE: ${header.lineCode || '-'} | SHIFT: ${header.shift || 'I'}`, startX + totalWidth - metaBoxW, currentY + 11, { width: metaBoxW, align: "center" });
            doc.text(`DATE: ${displayDate}`, startX + totalWidth - metaBoxW, currentY + 24, { width: metaBoxW, align: "center" });

            currentY += topHeaderH;

            // HEADER DETAILS GRID
            doc.lineWidth(0.5);

            const partNameText = header.partName ? String(header.partName).trim() : "-";
            const partNameW = (totalWidth * 0.65) - 95;
            doc.font("Helvetica").fontSize(7.5);
            const partNameH = doc.heightOfString(partNameText, { width: partNameW });
            const row1H = Math.max(22, partNameH + 8);

            doc.rect(startX, currentY, totalWidth * 0.35, row1H).stroke();
            doc.font("Helvetica-Bold").fontSize(8).fillColor('black').text("LINE CODE:", startX + 6, currentY + (row1H / 2) - 4);
            doc.font("Helvetica").fontSize(8).text(header.lineCode || '-', startX + 75, currentY + (row1H / 2) - 4);

            doc.rect(startX + (totalWidth * 0.35), currentY, totalWidth * 0.65, row1H).stroke();
            doc.font("Helvetica-Bold").fontSize(8).fillColor('black').text("PART NAME:", startX + (totalWidth * 0.35) + 6, currentY + 5);
            doc.font("Helvetica").fontSize(7.5).text(partNameText, startX + (totalWidth * 0.35) + 85, currentY + 5, { width: partNameW });

            currentY += row1H;

            const eventText = header.event ? String(header.event).trim() : "-";
            doc.font("Helvetica").fontSize(8);
            const eventTextH = doc.heightOfString(eventText, { width: totalWidth - 85 });
            const row2H = Math.max(20, eventTextH + 8);

            doc.rect(startX, currentY, totalWidth, row2H).stroke();
            doc.font("Helvetica-Bold").fontSize(8).fillColor('black').text("EVENT:", startX + 6, currentY + 5);
            doc.font("Helvetica").fontSize(8).text(eventText, startX + 75, currentY + 5, { width: totalWidth - 85 });

            currentY += row2H;

            const halfW = totalWidth / 2;
            const draw2ColRow = (l1, v1, l2, v2) => {
                const h = 20;
                doc.rect(startX, currentY, halfW, h).stroke();
                doc.font("Helvetica-Bold").fontSize(8).fillColor('black').text(`${l1}:`, startX + 6, currentY + 5);
                doc.font("Helvetica").fontSize(8).text(v1 ? String(v1) : '-', startX + 75, currentY + 5);

                doc.rect(startX + halfW, currentY, halfW, h).stroke();
                doc.font("Helvetica-Bold").fontSize(8).fillColor('black').text(`${l2}:`, startX + halfW + 6, currentY + 5);
                doc.font("Helvetica").fontSize(8).text(v2 ? String(v2) : '-', startX + halfW + 75, currentY + 5);
                currentY += h;
            };

            draw2ColRow("M/C NO", header.mcNo, "OP NO", header.opNo);
            draw2ColRow("TIME FROM", header.fromTime, "TIME TO", header.toTime);

            currentY += 6;

            // MEASUREMENTS & SPECIFICATIONS TABLE
            const c1 = 145;
            const c2 = 135;
            const ptW = (totalWidth - c1 - c2) / 6;
            const headerRowH = 18;

            doc.rect(startX, currentY, c1, headerRowH * 2).fillAndStroke('#e5e7eb', 'black');
            doc.fillColor('black').font("Helvetica-Bold").fontSize(8).text("CONTROL SPEC", startX, currentY + 12, { width: c1, align: "center" });

            doc.rect(startX + c1, currentY, c2, headerRowH * 2).fillAndStroke('#e5e7eb', 'black');
            doc.fillColor('black').text("INSPECTION GAUGE", startX + c1, currentY + 12, { width: c2, align: "center" });

            doc.rect(startX + c1 + c2, currentY, ptW * 3, headerRowH).fillAndStroke('#d1d5db', 'black');
            doc.fillColor('black').text("BEFORE OCCURRENCE", startX + c1 + c2, currentY + 5, { width: ptW * 3, align: "center" });

            doc.rect(startX + c1 + c2 + (ptW * 3), currentY, ptW * 3, headerRowH).fillAndStroke('#d1d5db', 'black');
            doc.fillColor('black').text("AFTER CORRECTION", startX + c1 + c2 + (ptW * 3), currentY + 5, { width: ptW * 3, align: "center" });

            currentY += headerRowH;

            for (let i = 0; i < 6; i++) {
                const xPos = startX + c1 + c2 + (i * ptW);
                doc.rect(xPos, currentY, ptW, headerRowH).fillAndStroke('#e5e7eb', 'black');
                doc.fillColor('black').fontSize(7.5).text(`PART ${(i % 3) + 1}`, xPos, currentY + 5, { width: ptW, align: "center" });
            }
            currentY += headerRowH;

            const drawTableRow = (title, gauge, b1, b2, b3, a1, a2, a3, isBoldTitle = false) => {
                const rowH = 19;
                const vals = [b1, b2, b3, a1, a2, a3];

                doc.rect(startX, currentY, c1, rowH).stroke();
                doc.fillColor('black').font(isBoldTitle ? "Helvetica-Bold" : "Helvetica").fontSize(7.5)
                   .text(sanitizePdfText(title), startX + 5, currentY + 5, { width: c1 - 10, align: 'left', ellipsis: true });

                doc.rect(startX + c1, currentY, c2, rowH).stroke();
                doc.font("Helvetica").fontSize(7.5)
                   .text(sanitizePdfText(gauge), startX + c1 + 5, currentY + 5, { width: c2 - 10, align: 'center', ellipsis: true });

                vals.forEach((v, idx) => {
                    const xPos = startX + c1 + c2 + (idx * ptW);
                    doc.rect(xPos, currentY, ptW, rowH).stroke();
                    doc.font("Helvetica").fontSize(7.5)
                       .text(sanitizePdfText(v), xPos, currentY + 5, { width: ptW, align: 'center', ellipsis: true });
                });

                currentY += rowH;
            };

            drawTableRow(
                "1) Part Traceability - Casting", "-",
                header.castingBeforePart1, header.castingBeforePart2, header.castingBeforePart3,
                header.castingAfterPart1, header.castingAfterPart2, header.castingAfterPart3,
                true
            );

            drawTableRow(
                "2) Part Traceability - Machining", "-",
                header.machiningBeforePart1, header.machiningBeforePart2, header.machiningBeforePart3,
                header.machiningAfterPart1, header.machiningAfterPart2, header.machiningAfterPart3,
                true
            );

            records.forEach((r) => {
                drawTableRow(
                    r.controlSpec, r.inspectionGauge,
                    r.beforePart1, r.beforePart2, r.beforePart3,
                    r.afterPart1, r.afterPart2, r.afterPart3,
                    false
                );
            });

            currentY += 8;

            // SIGNATURES BLOCK
            const sigWidth = totalWidth / 3;
            const sigHeaderH = 18;
            const sigBoxH = 34;

            const drawSigBox = (title, sigVal, x) => {
                doc.rect(x, currentY, sigWidth, sigHeaderH).fillAndStroke('#e5e7eb', 'black');
                doc.fillColor('black').font("Helvetica-Bold").fontSize(8).text(title, x, currentY + 5, { width: sigWidth, align: 'center' });

                doc.rect(x, currentY + sigHeaderH, sigWidth, sigBoxH).stroke();
                const textY = currentY + sigHeaderH + 11;

                if (sigVal && sigVal.includes('Approved')) {
                    doc.fillColor('#16a34a').font('Helvetica-Bold').fontSize(8.5).text(sigVal, x, textY, { width: sigWidth, align: 'center' });
                } else if (sigVal && sigVal.includes('Pending')) {
                    doc.fillColor('red').font('Helvetica').fontSize(8.5).text(sigVal, x, textY, { width: sigWidth, align: 'center' });
                } else if (sigVal) {
                    doc.fillColor('black').font('Helvetica-Bold').fontSize(8.5).text(sigVal, x, textY, { width: sigWidth, align: 'center' });
                } else {
                    doc.fillColor('gray').font('Helvetica').fontSize(8.5).text("Pending", x, textY, { width: sigWidth, align: 'center' });
                }
            };

            drawSigBox("PRODN INCHARGE", header.prodnIncharge, startX);
            drawSigBox("QC INCHARGE", header.qcIncharge, startX + sigWidth);
            drawSigBox("PRODN HOF SIGN", header.prodnHofSign, startX + (sigWidth * 2));

            currentY += sigHeaderH + sigBoxH + 6;

            // APPLICABLE EVENTS FOOTER
            doc.rect(startX, currentY, totalWidth, 18).stroke();
            doc.fillColor('black').font("Helvetica-Bold").fontSize(7.5).text("Applicable Events:", startX + 6, currentY + 5);
            doc.font("Helvetica").fontSize(7.5).text("Significant Machine Break Downs & Other unusual situation and applicable 4M change.", startX + 85, currentY + 5);

            currentY += 18;

            doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#374151')
                .text(effectiveQf, startX, currentY + 4, { align: 'left' });
        };

        groups.forEach((groupRecords, idx) => {
            if (idx > 0) doc.addPage();
            drawEntryPage(groupRecords);
        });

        doc.end();
    } catch (err) {
        console.error("PDF generation error:", err);
        if (!res.headersSent) {
            res.status(500).json({ error: "Failed to generate PDF" });
        } else {
            res.end();
        }
    }
};

// ============================================================
// ADMIN: GET ALL SUBMISSIONS FOR A SPECIFIC SHOP, DATE & LINE
// ============================================================
const getSignificantEventRecordsByDateAndLine = async (req, res) => {
    const { shopId, date, lineCode } = req.query;

    if (!shopId || !date || !lineCode) {
        return res.status(400).json({ error: 'shopId, date, and lineCode are required' });
    }

    try {
        const cleanDate = String(date).split('T')[0];
        const request = new sql.Request();
        request.input('machineShop', sql.Int, parseInt(shopId, 10));
        request.input('lineCode', sql.NVarChar(100), lineCode);
        request.input('recordDate', sql.Date, cleanDate);

        const result = await request.query(`
            SELECT
                id, machineShop, month, partName, lineCode, event, mcNo, opNo,
                FORMAT(recordDate, 'yyyy-MM-dd') AS recordDate,
                shift, fromTime, toTime,
                rowIdx, controlSpec, inspectionGauge,
                beforePart1, beforePart2, beforePart3,
                afterPart1, afterPart2, afterPart3,
                castingBeforePart1, castingBeforePart2, castingBeforePart3,
                castingAfterPart1, castingAfterPart2, castingAfterPart3,
                machiningBeforePart1, machiningBeforePart2, machiningBeforePart3,
                machiningAfterPart1, machiningAfterPart2, machiningAfterPart3,
                prodnIncharge, qcIncharge, prodnHofSign
            FROM SignificantEventRecord
            WHERE machineShop = @machineShop
              AND lineCode = @lineCode
              AND CONVERT(date, recordDate) = CONVERT(date, @recordDate)
            ORDER BY mcNo ASC,
                CASE shift WHEN 'I' THEN 1 WHEN 'II' THEN 2 WHEN 'III' THEN 3 ELSE 4 END ASC,
                rowIdx ASC, id ASC
        `);

        const rows = result.recordset;
        if (!rows || rows.length === 0) {
            return res.status(200).json([]);
        }

        // Group by mcNo + recordDate + shift so each machine/shift submission is one row
        const groupedMap = new Map();
        rows.forEach((r) => {
            const key = `${r.mcNo || 'NA'}_${r.recordDate}_${r.shift || 'I'}`;
            if (!groupedMap.has(key)) {
                groupedMap.set(key, {
                    key,
                    machineShop: r.machineShop,
                    lineCode: r.lineCode,
                    partName: r.partName || '',
                    machineNo: r.mcNo || '',
                    opNo: r.opNo || '',
                    checklistDate: r.recordDate,
                    shift: r.shift || 'I',
                    event: r.event || '',
                    fromTime: r.fromTime || '',
                    toTime: r.toTime || '',
                    castingBeforePart1: r.castingBeforePart1 || '',
                    castingBeforePart2: r.castingBeforePart2 || '',
                    castingBeforePart3: r.castingBeforePart3 || '',
                    castingAfterPart1: r.castingAfterPart1 || '',
                    castingAfterPart2: r.castingAfterPart2 || '',
                    castingAfterPart3: r.castingAfterPart3 || '',
                    machiningBeforePart1: r.machiningBeforePart1 || '',
                    machiningBeforePart2: r.machiningBeforePart2 || '',
                    machiningBeforePart3: r.machiningBeforePart3 || '',
                    machiningAfterPart1: r.machiningAfterPart1 || '',
                    machiningAfterPart2: r.machiningAfterPart2 || '',
                    machiningAfterPart3: r.machiningAfterPart3 || '',
                    prodnIncharge: r.prodnIncharge || '',
                    qcIncharge: r.qcIncharge || '',
                    prodnHofSign: r.prodnHofSign || '',
                    items: []
                });
            }

            groupedMap.get(key).items.push({
                id: r.id,
                rowIdx: r.rowIdx,
                controlSpec: r.controlSpec || '',
                inspectionGauge: r.inspectionGauge || '',
                beforePart1: r.beforePart1 || '',
                beforePart2: r.beforePart2 || '',
                beforePart3: r.beforePart3 || '',
                afterPart1: r.afterPart1 || '',
                afterPart2: r.afterPart2 || '',
                afterPart3: r.afterPart3 || ''
            });
        });

        return res.status(200).json(Array.from(groupedMap.values()));
    } catch (err) {
        console.error('Error fetching admin Significant Event records:', err);
        return res.status(500).json({ error: 'Failed to fetch records' });
    }
};

// ============================================================
// ADMIN: UPDATE EXISTING SIGNIFICANT EVENT SUBMISSION
// ============================================================
const updateSignificantEventRecord = async (req, res) => {
    const {
        event,
        opNo,
        fromTime,
        toTime,
        castingBeforePart1,
        castingBeforePart2,
        castingBeforePart3,
        castingAfterPart1,
        castingAfterPart2,
        castingAfterPart3,
        machiningBeforePart1,
        machiningBeforePart2,
        machiningBeforePart3,
        machiningAfterPart1,
        machiningAfterPart2,
        machiningAfterPart3,
        prodnIncharge,
        qcIncharge,
        prodnHofSign,
        items
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'No items provided for update' });
    }

    const transaction = new sql.Transaction();
    try {
        await transaction.begin();

        for (const item of items) {
            await transaction.request()
                .input('id', sql.Int, item.id)
                .input('event', sql.NVarChar, event || '')
                .input('opNo', sql.NVarChar, opNo || '')
                .input('fromTime', sql.NVarChar, fromTime || '')
                .input('toTime', sql.NVarChar, toTime || '')
                .input('controlSpec', sql.NVarChar, item.controlSpec || '')
                .input('inspectionGauge', sql.NVarChar, item.inspectionGauge || '')
                .input('beforePart1', sql.NVarChar, item.beforePart1 || '')
                .input('beforePart2', sql.NVarChar, item.beforePart2 || '')
                .input('beforePart3', sql.NVarChar, item.beforePart3 || '')
                .input('afterPart1', sql.NVarChar, item.afterPart1 || '')
                .input('afterPart2', sql.NVarChar, item.afterPart2 || '')
                .input('afterPart3', sql.NVarChar, item.afterPart3 || '')
                .input('castingBeforePart1', sql.NVarChar, castingBeforePart1 || '')
                .input('castingBeforePart2', sql.NVarChar, castingBeforePart2 || '')
                .input('castingBeforePart3', sql.NVarChar, castingBeforePart3 || '')
                .input('castingAfterPart1', sql.NVarChar, castingAfterPart1 || '')
                .input('castingAfterPart2', sql.NVarChar, castingAfterPart2 || '')
                .input('castingAfterPart3', sql.NVarChar, castingAfterPart3 || '')
                .input('machiningBeforePart1', sql.NVarChar, machiningBeforePart1 || '')
                .input('machiningBeforePart2', sql.NVarChar, machiningBeforePart2 || '')
                .input('machiningBeforePart3', sql.NVarChar, machiningBeforePart3 || '')
                .input('machiningAfterPart1', sql.NVarChar, machiningAfterPart1 || '')
                .input('machiningAfterPart2', sql.NVarChar, machiningAfterPart2 || '')
                .input('machiningAfterPart3', sql.NVarChar, machiningAfterPart3 || '')
                .input('prodnIncharge', sql.NVarChar, prodnIncharge || '')
                .input('qcIncharge', sql.NVarChar, qcIncharge || '')
                .input('prodnHofSign', sql.NVarChar, prodnHofSign || '')
                .query(`
                    UPDATE SignificantEventRecord
                    SET
                        event = @event,
                        opNo = @opNo,
                        fromTime = @fromTime,
                        toTime = @toTime,
                        controlSpec = @controlSpec,
                        inspectionGauge = @inspectionGauge,
                        beforePart1 = @beforePart1,
                        beforePart2 = @beforePart2,
                        beforePart3 = @beforePart3,
                        afterPart1 = @afterPart1,
                        afterPart2 = @afterPart2,
                        afterPart3 = @afterPart3,
                        castingBeforePart1 = @castingBeforePart1,
                        castingBeforePart2 = @castingBeforePart2,
                        castingBeforePart3 = @castingBeforePart3,
                        castingAfterPart1 = @castingAfterPart1,
                        castingAfterPart2 = @castingAfterPart2,
                        castingAfterPart3 = @castingAfterPart3,
                        machiningBeforePart1 = @machiningBeforePart1,
                        machiningBeforePart2 = @machiningBeforePart2,
                        machiningBeforePart3 = @machiningBeforePart3,
                        machiningAfterPart1 = @machiningAfterPart1,
                        machiningAfterPart2 = @machiningAfterPart2,
                        machiningAfterPart3 = @machiningAfterPart3,
                        prodnIncharge = @prodnIncharge,
                        qcIncharge = @qcIncharge,
                        prodnHofSign = @prodnHofSign
                    WHERE id = @id
                `);
        }

        await transaction.commit();
        return res.status(200).json({ message: 'Record of Significant Event updated successfully' });
    } catch (err) {
        console.error('Error updating Significant Event record:', err);
        try { await transaction.rollback(); } catch (e) {}
        return res.status(500).json({ error: 'Failed to update record' });
    }
};

module.exports = {
    saveSignificantEvent,
    getSignificantEventRecords,
    getMachineShopUsers,
    getPendingSignificantEvents,
    signSignificantEvent,
    generateSignificantEventPDF,
    getSignificantEventRecordsByDateAndLine,
    updateSignificantEventRecord
};