const sql = require('../db.js');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// ============================================================
// 1. SAVE / UPDATE ERROR PROOFING CHECKSHEET
// ============================================================
const saveErrorProofingChecksheet = async (req, res) => {
    const { header, rows, signatures } = req.body;
    let transaction;

    try {
        transaction = new sql.Transaction();
        await transaction.begin();

        const machineShop = parseInt(header.machineShop, 10) || 3;
        const lineCode = header.lineCode || header.line || '';
        const partName = header.partName || '';
        const partNo = header.partNo || '';
        const checkDate = header.date ? String(header.date).split('T')[0] : null;
        const shift = header.shift || 'I';

        const shiftInchargeSignature = signatures?.["Shift Incharge"] || '';

        // Purge previous records for this compound key to prevent duplicates
        await transaction.request()
            .input('machineShop', sql.Int, machineShop)
            .input('lineCode', sql.NVarChar(50), lineCode)
            .input('checkDate', sql.Date, checkDate)
            .query(`
                DELETE FROM ErrorProofingCheckSheet
                WHERE machineShop = @machineShop
                  AND lineCode = @lineCode
                  AND CONVERT(date, checkDate) = CONVERT(date, @checkDate)
            `);

        for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
            const row = rows[rowIdx];

            await transaction.request()
                .input('machineShop', sql.Int, machineShop)
                .input('lineCode', sql.NVarChar(50), lineCode)
                .input('partName', sql.NVarChar(200), partName)
                .input('partNo', sql.NVarChar(100), partNo)
                .input('checkDate', sql.Date, checkDate)
                .input('shift', sql.NVarChar(10), shift)
                .input('slNo', sql.Int, rowIdx + 1)
                .input('machineNo', sql.NVarChar(50), row.machineNo || '')
                .input('errorProofNo', sql.NVarChar(50), row.errorProofNo || '')
                .input('errorProofName', sql.NVarChar(255), row.errorProofName || '')
                .input('value', sql.NVarChar(50), row.value || '')
                .input('shiftInchargeSignature', sql.NVarChar(100), shiftInchargeSignature)
                .query(`
                    INSERT INTO ErrorProofingCheckSheet
                    (
                        machineShop, lineCode, partName, partNo, checkDate, shift,
                        slNo, machineNo, errorProofNo, errorProofName, value,
                        shiftInchargeSignature
                    )
                    VALUES
                    (
                        @machineShop, @lineCode, @partName, @partNo, @checkDate, @shift,
                        @slNo, @machineNo, @errorProofNo, @errorProofName, @value,
                        @shiftInchargeSignature
                    )
                `);
        }

        // Upsert distinct (errorProofNo, errorProofName) into master GLOBALLY
        const seenCombos = new Set();
        for (const row of rows) {
            const epNo = String(row.errorProofNo || '').trim();
            const epName = String(row.errorProofName || '').trim();

            if (!epNo || !epName) continue;

            const comboKey = [epNo, epName].join('||').toLowerCase();
            if (seenCombos.has(comboKey)) continue;
            seenCombos.add(comboKey);

            await transaction.request()
                .input('errorProofNo', sql.NVarChar(100), epNo)
                .input('errorProofName', sql.NVarChar(255), epName)
                .query(`
                    IF EXISTS (
                        SELECT 1 FROM ErrorProofMaster WITH (UPDLOCK, HOLDLOCK)
                        WHERE errorProofNo = @errorProofNo AND errorProofName = @errorProofName
                    )
                        UPDATE ErrorProofMaster
                        SET lastUsedAt = GETDATE()
                        WHERE errorProofNo = @errorProofNo AND errorProofName = @errorProofName
                    ELSE
                        INSERT INTO ErrorProofMaster (errorProofNo, errorProofName)
                        VALUES (@errorProofNo, @errorProofName)
                `);
        }

        await transaction.commit();
        res.status(201).json({ message: 'CheckSheet saved successfully!' });

    } catch (err) {
        console.error('Error saving Error Proofing Checksheet:', err);
        if (transaction) {
            try { await transaction.rollback(); } catch (e) {}
        }
        res.status(500).json({ error: 'Failed to save checkSheet' });
    }
};

// ============================================================
// 2. GET EXISTING ERROR PROOFING CHECKSHEET BY DATE & LINE
// ============================================================
const getErrorProofingRecord = async (req, res) => {
    const { machineShop, lineCode, date } = req.query;

    if (!lineCode || !date) {
        return res.status(400).json({ error: 'lineCode and date are required' });
    }

    try {
        const cleanDate = String(date).split('T')[0];
        const request = new sql.Request();
        request.input('lineCode', sql.NVarChar(50), lineCode);
        request.input('checkDate', sql.NVarChar(50), cleanDate);

        let shopFilter = '';
        if (machineShop) {
            request.input('machineShop', sql.Int, parseInt(machineShop, 10));
            shopFilter = ' AND machineShop = @machineShop';
        }

        const query = `
            SELECT
                id, machineShop, lineCode, partName, partNo,
                FORMAT(checkDate, 'yyyy-MM-dd') AS checkDate,
                shift, slNo, machineNo, errorProofNo, errorProofName, value,
                shiftInchargeSignature
            FROM ErrorProofingCheckSheet
            WHERE lineCode = @lineCode
              AND CONVERT(date, checkDate) = CONVERT(date, @checkDate)
              ${shopFilter}
            ORDER BY slNo ASC, id ASC
        `;

        const result = await request.query(query);
        const records = result.recordset;

        if (!records || records.length === 0) {
            return res.status(200).json(null);
        }

        const first = records[0];
        const rows = records.map((r) => ({
            machineNo: r.machineNo || '',
            errorProofNo: r.errorProofNo || '',
            errorProofName: r.errorProofName || '',
            value: r.value || ''
        }));

        const structuredRecord = {
            header: {
                machineShop: first.machineShop,
                lineCode: first.lineCode,
                partName: first.partName || '',
                partNo: first.partNo || '',
                date: first.checkDate,
                shift: first.shift || 'I'
            },
            rows,
            signatures: {
                "Shift Incharge": first.shiftInchargeSignature || ''
            }
        };

        return res.status(200).json(structuredRecord);
    } catch (err) {
        console.error('Error fetching Error Proofing Record:', err);
        return res.status(500).json({ error: 'Failed to fetch Error Proofing record' });
    }
};

// ============================================================
// 3. GENERATE DIRECT DOWNLOADABLE PDF REPORT (DATE RANGE & DYNAMIC FIT)
// ============================================================
const generateErrorProofingReport = async (req, res) => {
    const { fromDate, toDate, shopId } = req.query;

    if (!fromDate || !toDate) {
        return res.status(400).send("fromDate and toDate are required.");
    }

    try {
        const cleanFromDate = String(fromDate).split('T')[0];
        const cleanToDate = String(toDate).split('T')[0];
        const targetShopId = parseInt(shopId || 3, 10);

        const request = new sql.Request();
        request.input('fromDate', sql.NVarChar(50), cleanFromDate);
        request.input('toDate', sql.NVarChar(50), cleanToDate);
        request.input('machineShop', sql.Int, targetShopId);

        const query = `
            SELECT
                id, machineShop, lineCode, partName, partNo,
                FORMAT(checkDate, 'yyyy-MM-dd') AS checkDate,
                shift, slNo, machineNo, errorProofNo, errorProofName, value,
                shiftInchargeSignature
            FROM ErrorProofingCheckSheet
            WHERE machineShop = @machineShop
              AND CONVERT(date, checkDate) >= CONVERT(date, @fromDate)
              AND CONVERT(date, checkDate) <= CONVERT(date, @toDate)
            ORDER BY checkDate ASC, lineCode ASC, slNo ASC, id ASC
        `;

        const result = await request.query(query);
        const records = result.recordset;

        if (!records || records.length === 0) {
            return res.status(404).send("No records found for the selected date range.");
        }

        // Fetch QF History for Error Proofing Checksheet
        let qfHistory = [];
        try {
            const qfRes = await sql.query(`
                SELECT id, formName, qfValue, date 
                FROM ErrorProofingQFvalues 
                ORDER BY date DESC, id DESC
            `);
            qfHistory = qfRes.recordset || [];
        } catch (qfErr) {
            console.error("Warning: Could not fetch ErrorProofingQFvalues:", qfErr.message);
        }

        const getEffectiveQfValue = (recordDateStr) => {
            const fallback = "QF/07/MPD-09, Rev.No: 04 dt 31.01.2025";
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

        // Group records by unique compound key: lineCode + checkDate
        const groupedMap = new Map();
        records.forEach((r) => {
            const groupKey = `${r.lineCode}_${r.checkDate}`;
            if (!groupedMap.has(groupKey)) {
                groupedMap.set(groupKey, []);
            }
            groupedMap.get(groupKey).push(r);
        });

        const groups = Array.from(groupedMap.values());

        const doc = new PDFDocument({ margin: 20, size: "A4", layout: "portrait", bufferPages: true, autoPageBreak: false });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=ErrorProofing_Checksheet_Report_${cleanFromDate}_to_${cleanToDate}.pdf`);
        doc.pipe(res);

        const startX = 20;
        const totalWidth = doc.page.width - 40; // 555pt
        const pageBottom = doc.page.height - 20;
        const topMargin = 20;

        // Table layout definitions
        const headers = ["Sl No", "Machine No", "Error Proof No", "Error Proof Name", "Value"];
        const fractions = [0.08, 0.20, 0.22, 0.38, 0.12];
        const colWidths = fractions.map(f => f * totalWidth);
        const pad = 3;
        const fontSize = 7.5;

        // Helper to draw clean vector checkmark (✓) centered at (centerX, centerY)
        const drawCheckMark = (centerX, centerY, size = 10) => {
            doc.save()
               .lineWidth(1.5)
               .strokeColor('#16a34a')
               .moveTo(centerX - size * 0.45, centerY)
               .lineTo(centerX - size * 0.1, centerY + size * 0.4)
               .lineTo(centerX + size * 0.45, centerY - size * 0.35)
               .stroke()
               .restore();
        };

        // Helper to draw clean vector cross mark (X) centered at (centerX, centerY)
        const drawCrossMark = (centerX, centerY, size = 9) => {
            const half = size / 2;
            doc.save()
               .lineWidth(1.5)
               .strokeColor('#dc2626')
               .moveTo(centerX - half, centerY - half)
               .lineTo(centerX + half, centerY + half)
               .moveTo(centerX + half, centerY - half)
               .lineTo(centerX - half, centerY + half)
               .stroke()
               .restore();
        };

        const formatSigText = (sig) => {
            if (!sig) return "";
            const trimmed = String(sig).trim();
            if (trimmed.toUpperCase() === "APPROVED") return "APPROVED";
            return `APPROVED (${trimmed.toUpperCase()})`;
        };

        const logoWidth = 80;
        const rightWidth = 190;
        const midWidth = totalWidth - (logoWidth + rightWidth);
        const rightTextWidth = rightWidth - 8;

        // Shared helper so computeEntryHeight and drawEntry use the exact same dynamic header height
        const measureHeader = (first) => {
            const [yy, mm, dd] = String(first.checkDate).split('-');
            const displayDate = `${dd}/${mm}/${yy}`;

            const partText = `PART: ${String(first.partName || '-')}`;
            const partNoText = `PART NO: ${first.partNo || '-'}`;
            const dateText = `DATE: ${displayDate}`;

            doc.font("Helvetica-Bold").fontSize(6.5);
            const partH = doc.heightOfString(partText, { width: rightTextWidth });

            doc.font("Helvetica").fontSize(6.5);
            const partNoH = doc.heightOfString(partNoText, { width: rightTextWidth });
            const dateH = doc.heightOfString(dateText, { width: rightTextWidth });

            const headerH = Math.max(40, partH + partNoH + dateH + 12);
            return { partText, partNoText, dateText, partH, partNoH, dateH, headerH };
        };

        // Helper to calculate total height needed for a single entry
        const computeEntryHeight = (groupRecords) => {
            const { headerH } = measureHeader(groupRecords[0]);
            const tableHeaderH = 14;
            const sigBlockH = 36;
            const qfH = 20;
            let rowsTotalH = 0;

            doc.font("Helvetica").fontSize(fontSize);
            groupRecords.forEach((r, idx) => {
                const rowCells = [
                    String(idx + 1),
                    r.machineNo || "-",
                    r.errorProofNo || "-",
                    r.errorProofName || "-",
                    r.value || "-"
                ];
                let rowH = 14;
                rowCells.forEach((c, i) => {
                    let safeText = String(c).replace(/[✓✔]/g, 'OK').replace(/[✗✖]/g, 'X');
                    const textH = doc.heightOfString(safeText, { width: colWidths[i] - pad * 2 }) + 4;
                    if (textH > rowH) rowH = textH;
                });
                rowsTotalH += rowH;
            });

            return headerH + 3 + tableHeaderH + rowsTotalH + sigBlockH + qfH + 10;
        };

        // Helper to draw an entry at a given Y position
        const drawEntry = (groupRecords, blockStartY) => {
            const first = groupRecords[0];
            const effectiveQf = getEffectiveQfValue(first.checkDate);
            const { partText, partNoText, dateText, partH, partNoH, headerH } = measureHeader(first);

            // 1. Header Box
            doc.lineWidth(0.8).strokeColor('black');
            doc.rect(startX, blockStartY, logoWidth, headerH).stroke();

            const logoPath = path.join(__dirname, 'logo.jpg');
            if (fs.existsSync(logoPath)) {
                doc.image(logoPath, startX + 5, blockStartY + (headerH - 28) / 2, { width: 70, height: 28 });
            } else {
                doc.font("Helvetica-Bold").fontSize(9).fillColor('black')
                   .text("SAKTHI\nAUTO", startX, blockStartY + (headerH - 20) / 2, { width: logoWidth, align: "center" });
            }

            doc.rect(startX + logoWidth, blockStartY, midWidth, headerH).stroke();
            doc.font("Helvetica-Bold").fontSize(9).fillColor('black')
               .text("ERROR PROOFING CHECK SHEET", startX + logoWidth, blockStartY + (headerH / 2) - 11, { width: midWidth, align: "center" });
            doc.font("Helvetica").fontSize(7.5).fillColor('black')
               .text(`LINE: ${first.lineCode}`, startX + logoWidth, blockStartY + (headerH / 2) + 4, { width: midWidth, align: "center" });

            // Right Box (full wrapping, no truncation)
            const rightX = startX + totalWidth - rightWidth;
            doc.rect(rightX, blockStartY, rightWidth, headerH).stroke();

            let rightY = blockStartY + 4;
            doc.font("Helvetica-Bold").fontSize(6.5).fillColor('black')
               .text(partText, rightX + 4, rightY, { width: rightTextWidth });
            rightY += partH + 2;

            doc.font("Helvetica").fontSize(6.5).fillColor('black')
               .text(partNoText, rightX + 4, rightY, { width: rightTextWidth });
            rightY += partNoH + 2;

            doc.font("Helvetica").fontSize(6.5).fillColor('black')
               .text(dateText, rightX + 4, rightY, { width: rightTextWidth });
            // 2. Table Header
            let currY = blockStartY + headerH + 3;
            doc.font("Helvetica-Bold").fontSize(fontSize);
            let colX = startX;
            headers.forEach((h, i) => {
                doc.rect(colX, currY, colWidths[i], 14).fillAndStroke('#f0f0f0', 'black');
                doc.fillColor('black').text(h, colX + pad, currY + 3, { width: colWidths[i] - pad * 2, align: i === 3 ? "left" : "center" });
                colX += colWidths[i];
            });
            currY += 14;

            // 3. Table Rows
            doc.font("Helvetica").fontSize(fontSize);
            doc.lineWidth(0.5).strokeColor('black');

            groupRecords.forEach((r, idx) => {
                const rowCells = [
                    String(idx + 1),
                    r.machineNo || "-",
                    r.errorProofNo || "-",
                    r.errorProofName || "-",
                    r.value || "-"
                ];

                let rowH = 14;
                rowCells.forEach((c, i) => {
                    let safeText = String(c).replace(/[✓✔]/g, 'OK').replace(/[✗✖]/g, 'X');
                    const textH = doc.heightOfString(safeText, { width: colWidths[i] - pad * 2 }) + 4;
                    if (textH > rowH) rowH = textH;
                });

                let rowX = startX;
                rowCells.forEach((c, i) => {
                    doc.rect(rowX, currY, colWidths[i], rowH).stroke();
                    
                    let textToPrint = String(c).trim();
                    const centerX = rowX + (colWidths[i] / 2);
                    const centerY = currY + (rowH / 2);

                    // --- VECTOR DRAWING LOGIC ---
                    if (textToPrint === '✓' || textToPrint === '✔') {
                        drawCheckMark(centerX, centerY, 10);
                    } else if (textToPrint === '✗' || textToPrint === '✖' || (i === 4 && textToPrint === 'X')) {
                        drawCrossMark(centerX, centerY, 9);
                    } else {
                        // Strip remaining unicode checks/crosses so they don't print as single quotes in normal text
                        textToPrint = textToPrint.replace(/[✓✔]/g, 'OK').replace(/[✗✖]/g, 'X');
                        doc.fillColor('black').text(textToPrint, rowX + pad, currY + 3, {
                            width: colWidths[i] - pad * 2,
                            align: i === 3 ? "left" : "center"
                        });
                    }
                    
                    rowX += colWidths[i];
                });

                currY += rowH;
            });

            // 4. Signatures Block
            const sigY = currY + 4;

            // Shift Incharge Signature (Centered full width)
            doc.lineWidth(0.5).strokeColor('black');
            doc.fillColor('black').font("Helvetica-Bold").fontSize(7).text("Shift Incharge Signature", startX, sigY, { width: totalWidth, align: "center" });
            doc.rect(startX, sigY + 10, totalWidth, 22).stroke();
            const incSig = first.shiftInchargeSignature;
            
            if (incSig) {
                const textWidth = doc.widthOfString(formatSigText(incSig));
                const textStartX = startX + (totalWidth / 2) - (textWidth / 2);
                doc.lineWidth(1.2).strokeColor('#16a34a').moveTo(textStartX - 10, sigY + 21).lineTo(textStartX - 7, sigY + 25).lineTo(textStartX - 2, sigY + 16).stroke();
                doc.fillColor('#16a34a').font('Helvetica-Bold').fontSize(7).text(formatSigText(incSig), textStartX + 2, sigY + 17);
            } else {
                doc.fillColor('red').font('Helvetica').fontSize(7).text("Pending", startX, sigY + 17, { width: totalWidth, align: "center" });
            }

            // 5. Print QF Value below signatures
            let qfY = sigY + 32;
            doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#374151')
                .text(effectiveQf, startX, qfY + 4, { align: 'left' });

            return qfY + 16;
        };

        // Render groups: dynamically pack as many as fit on each page
        let currentY = topMargin;
        let isFirstOnPage = true;

        groups.forEach((groupRecords, gIdx) => {
            const entryH = computeEntryHeight(groupRecords);

            // If entry won't fit on the current page, create a new page
            if (!isFirstOnPage && (currentY + entryH > pageBottom)) {
                doc.addPage();
                currentY = topMargin;
                isFirstOnPage = true;
            }

            // Draw divider between multiple entries on the same page
            if (!isFirstOnPage) {
                doc.save()
                    .lineWidth(0.5)
                    .dash(3, { space: 3 })
                    .strokeColor('#9ca3af')
                    .moveTo(startX, currentY - 5)
                    .lineTo(startX + totalWidth, currentY - 5)
                    .stroke()
                    .restore();
            }

            const endY = drawEntry(groupRecords, currentY);
            currentY = endY + 12;
            isFirstOnPage = false;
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
// 4. SUGGESTIONS FROM MASTER (search-as-you-type GLOBALLY)
// ============================================================
const getErrorProofSuggestions = async (req, res) => {
    const { field, q } = req.query;

    // whitelist column to avoid SQL injection
    const column = field === 'errorProofName' ? 'errorProofName' : 'errorProofNo';
    const term = String(q || '').trim();
    const escaped = term.replace(/[\[\]%_]/g, (m) => `[${m}]`);

    try {
        const request = new sql.Request();
        request.input('contains', sql.NVarChar(300), `%${escaped}%`);
        request.input('prefix', sql.NVarChar(300), `${escaped}%`);
        request.input('hasTerm', sql.Bit, term ? 1 : 0);

        // Fetch distinct combinations globally across all machines/lines
        const result = await request.query(`
            SELECT TOP (15) errorProofNo, errorProofName
            FROM (
                SELECT errorProofNo, errorProofName, MAX(lastUsedAt) as maxLastUsed, MAX(id) as maxId
                FROM ErrorProofMaster
                WHERE (@hasTerm = 0 OR ${column} LIKE @contains)
                GROUP BY errorProofNo, errorProofName
            ) t
            ORDER BY
                CASE WHEN @hasTerm = 1 AND ${column} LIKE @prefix THEN 0 ELSE 1 END,
                maxLastUsed DESC,
                maxId DESC
        `);

        return res.status(200).json(result.recordset || []);
    } catch (err) {
        console.error('Error fetching error-proof suggestions:', err);
        return res.status(500).json({ error: 'Failed to fetch suggestions' });
    }
};

// ============================================================
// 5. ADMIN: GET SUBMISSIONS FOR A SPECIFIC SHOP, DATE & LINE
// ============================================================
const getErrorProofingRecordsByDateAndLine = async (req, res) => {
    const { shopId, date, lineCode } = req.query;

    if (!shopId || !date || !lineCode) {
        return res.status(400).json({ error: 'shopId, date, and lineCode are required' });
    }

    try {
        const cleanDate = String(date).split('T')[0];
        const request = new sql.Request();
        request.input('machineShop', sql.Int, parseInt(shopId, 10));
        request.input('lineCode', sql.NVarChar(50), lineCode);
        request.input('checkDate', sql.NVarChar(50), cleanDate);

        const result = await request.query(`
            SELECT
                id, machineShop, lineCode, partName, partNo,
                FORMAT(checkDate, 'yyyy-MM-dd') AS checkDate,
                shift, slNo, machineNo, errorProofNo, errorProofName, value,
                shiftInchargeSignature
            FROM ErrorProofingCheckSheet
            WHERE machineShop = @machineShop
              AND lineCode = @lineCode
              AND CONVERT(date, checkDate) = CONVERT(date, @checkDate)
            ORDER BY slNo ASC, id ASC
        `);

        const rows = result.recordset;
        if (!rows || rows.length === 0) {
            return res.status(200).json([]);
        }

        const first = rows[0];
        const uniqueMachines = [...new Set(rows.map((r) => r.machineNo).filter(Boolean))];

        const submission = {
            key: `${first.lineCode}_${first.checkDate}`,
            machineShop: first.machineShop,
            lineCode: first.lineCode,
            partName: first.partName || '',
            partNo: first.partNo || '',
            machineNo: uniqueMachines.length > 0 ? uniqueMachines.join(', ') : '-',
            checklistDate: first.checkDate,
            shift: first.shift || 'I',
            shiftInchargeSignature: first.shiftInchargeSignature || '',
            items: rows.map((r) => ({
                id: r.id,
                slNo: r.slNo,
                machineNo: r.machineNo || '',
                errorProofNo: r.errorProofNo || '',
                errorProofName: r.errorProofName || '',
                value: r.value || ''
            }))
        };

        return res.status(200).json([submission]);
    } catch (err) {
        console.error('Error fetching admin Error Proofing records:', err);
        return res.status(500).json({ error: 'Failed to fetch records' });
    }
};

// ============================================================
// 6. ADMIN: UPDATE EXISTING ERROR PROOFING SUBMISSION
// ============================================================
const updateErrorProofingRecord = async (req, res) => {
    const { shiftInchargeSignature, items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'No items provided for update' });
    }

    let transaction;
    try {
        transaction = new sql.Transaction();
        await transaction.begin();

        for (const item of items) {
            await transaction.request()
                .input('id', sql.Int, item.id)
                .input('machineNo', sql.NVarChar(50), item.machineNo || '')
                .input('errorProofNo', sql.NVarChar(50), item.errorProofNo || '')
                .input('errorProofName', sql.NVarChar(255), item.errorProofName || '')
                .input('value', sql.NVarChar(50), item.value || '')
                .input('shiftInchargeSignature', sql.NVarChar(100), shiftInchargeSignature || '')
                .query(`
                    UPDATE ErrorProofingCheckSheet
                    SET
                        machineNo = @machineNo,
                        errorProofNo = @errorProofNo,
                        errorProofName = @errorProofName,
                        value = @value,
                        shiftInchargeSignature = @shiftInchargeSignature
                    WHERE id = @id
                `);
        }

        await transaction.commit();
        return res.status(200).json({ message: 'Error Proofing checksheet updated successfully' });
    } catch (err) {
        console.error('Error updating Error Proofing checksheet:', err);
        if (transaction) {
            try { await transaction.rollback(); } catch (e) {}
        }
        return res.status(500).json({ error: 'Failed to update checksheet' });
    }
};

module.exports = {
    saveErrorProofingChecksheet,
    getErrorProofingRecord,
    generateErrorProofingReport,
    getErrorProofSuggestions,
    getErrorProofingRecordsByDateAndLine,
    updateErrorProofingRecord
};