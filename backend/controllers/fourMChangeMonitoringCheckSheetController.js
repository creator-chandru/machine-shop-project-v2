const sql = require("../db");
const PDFDocument = require("pdfkit");
const fs = require('fs');
const path = require('path');

// Extract target username regardless of Express route param name
const extractTargetUser = (req) => {
    const paramEntries = Object.entries(req.params || {}).filter(([k]) => k !== 'shopId');
    const raw =
        req.params?.name ||
        req.params?.username ||
        req.params?.hodName ||
        req.params?.hodUsername ||
        req.params?.hod ||
        req.query?.username ||
        req.query?.name ||
        (paramEntries.length > 0 ? paramEntries[0][1] : '') ||
        req.user?.username ||
        req.user?.employeeId ||
        '';
    return String(raw).trim();
};

// ============================================================
// GET MACHINE SHOP DETAILS
// ============================================================
const getFourMChangeMonitoringDetails = async (req, res) => {
    const { shopId } = req.params;
    try {
        if (!shopId || ![1, 2, 3, 4, 5].includes(Number(shopId))) return res.status(400).json({ message: "Invalid machine shop" });
        const tableName = `MachineShop${shopId}Details`;
        const result = await sql.query(`SELECT id, lineCode, partName, partNo, machineNo, machineType FROM ${tableName} ORDER BY lineCode, partName, partNo, machineNo`);
        res.status(200).json(result.recordset);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch machine shop details", error: error.message });
    }
};

// ============================================================
// GET DETAILS FOR SELECTED LINE CODE
// ============================================================
const getFourMChangeMonitoringLineDetails = async (req, res) => {
    const { shopId } = req.params;
    const { lineCode } = req.query;
    try {
        if (!shopId || ![1, 2, 3, 4, 5].includes(Number(shopId))) return res.status(400).json({ message: "Invalid machine shop" });
        if (!lineCode) return res.status(400).json({ message: "lineCode is required" });
        const tableName = `MachineShop${shopId}Details`;
        const request = new sql.Request();
        request.input("lineCode", sql.NVarChar(100), lineCode);
        const result = await request.query(`SELECT id, lineCode, partName, partNo, machineNo, machineType FROM ${tableName} WHERE lineCode = @lineCode ORDER BY partName, partNo, machineNo`);
        res.status(200).json(result.recordset);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch line details", error: error.message });
    }
};

// ============================================================
// GET HOD USERS
// ============================================================
const getHODUsers = async (req, res) => {
    try {
        const hodRes = await sql.query`
            SELECT username AS name, username, employeeId 
            FROM dbo.MachineShopUsers 
            WHERE LOWER(role) IN ('hod') 
            ORDER BY username ASC
        `;
        const list = hodRes.recordset.length > 0 ? hodRes.recordset : [];
        return res.status(200).json({ hodList: list });
    } catch (err) {
        return res.status(500).json({ error: 'Failed to fetch HOD list' });
    }
};

// ============================================================
// FETCH EXISTING 4M RECORD (BY LINE, MACHINE, DATE, AND SHIFT)
// ============================================================
const getFourMRecord = async (req, res) => {
    const { machineShop, lineCode, machineNo, date, shift } = req.query;

    if (!lineCode || !machineNo || !date) {
        return res.status(400).json({ error: "lineCode, machineNo, and date are required" });
    }

    try {
        const cleanDate = String(date).split('T')[0];
        const targetShift = (shift || "I").trim();
        const dateShiftFilter = `${cleanDate} ${targetShift}%`;

        const request = new sql.Request();
        request.input("lineCode", sql.NVarChar(100), lineCode);
        request.input("mcNo", sql.NVarChar(100), machineNo);
        request.input("dateShiftFilter", sql.NVarChar(100), dateShiftFilter);

        let shopFilter = "";
        if (machineShop) {
            request.input("machineShop", sql.Int, parseInt(machineShop, 10));
            shopFilter = " AND machineShop = @machineShop";
        }

        const query = `
            SELECT * FROM FourMChangeMonitoring
            WHERE lineCode = @lineCode
              AND mcNo = @mcNo
              AND dateShift LIKE @dateShiftFilter
              ${shopFilter}
            ORDER BY slNo ASC, id ASC
        `;

        const result = await request.query(query);
        const records = result.recordset;

        if (!records || records.length === 0) {
            return res.status(200).json(null);
        }

        const first = records[0];
        const rows = records.map((r) => {
            const dateParts = String(r.dateShift || "").trim().split(" ");
            const rowDate = dateParts[0] || cleanDate;
            const rowShift = dateParts[1] || targetShift;

            return {
                date: rowDate,
                shift: rowShift,
                dateShift: r.dateShift || `${rowDate} ${rowShift}`,
                mcNo: r.mcNo || machineNo,
                typeOf4M: r.typeOf4M || "",
                description: r.description || "",
                firstPart: r.firstPart || "",
                lastPart: r.lastPart || "",
                inspectionFrequency: r.inspectionFrequency || "",
                retroChecking: r.retroChecking || "",
                quarantine: r.quarantine || "",
                partIdentification: r.partIdentification || "",
                internalCommunication: r.internalCommunication || "",
                inchargeSign: r.inchargeSign || ""
            };
        });

        return res.status(200).json({
            headerInfo: {
                machineShop: first.machineShop,
                lineCode: first.lineCode,
                partName: first.partName || "",
                partNo: first.partNo || "",
                machineNo: first.mcNo || machineNo
            },
            rows,
            hodSign: first.hodSign || ""
        });
    } catch (err) {
        console.error("Error fetching 4M record:", err);
        return res.status(500).json({ error: "Failed to fetch 4M record" });
    }
};

// ============================================================
// SAVE FOUR M CHANGE MONITORING
// ============================================================
const saveFourMChangeMonitoring = async (req, res) => {
    const { headerInfo, rows, hodSign } = req.body;
    if (!headerInfo || !headerInfo.machineShop || !headerInfo.lineCode || !headerInfo.partName) {
        return res.status(400).json({ message: "Header information missing" });
    }
    if (!rows || rows.length === 0) {
        return res.status(400).json({ message: "At least one row is required" });
    }

    const transaction = new sql.Transaction();
    try {
        await transaction.begin();

        let finalHodSign = String(hodSign || '').trim();
        if (finalHodSign && !finalHodSign.startsWith('Pending [') && !finalHodSign.startsWith('Approved (')) {
            finalHodSign = `Pending [${finalHodSign}]`;
        }

        const targetDate = rows[0]?.date ? String(rows[0].date).split('T')[0] : '';
        const targetShift = rows[0]?.shift || 'I';
        const targetMc = rows.find(r => r.mcNo)?.mcNo || headerInfo.machineNo || '';

        // Safe purge based on exact lineCode + machineNo + date + shift combo
        if (targetDate && targetMc) {
            await transaction.request()
                .input("machineShop", sql.Int, Number(headerInfo.machineShop))
                .input("lineCode", sql.NVarChar(100), headerInfo.lineCode)
                .input("mcNo", sql.NVarChar(100), targetMc)
                .input("dateShiftFilter", sql.NVarChar(100), `${targetDate} ${targetShift}%`)
                .query(`
                    DELETE FROM FourMChangeMonitoring
                    WHERE machineShop = @machineShop
                      AND lineCode = @lineCode
                      AND mcNo = @mcNo
                      AND dateShift LIKE @dateShiftFilter
                `);
        }

        for (let index = 0; index < rows.length; index++) {
            const row = rows[index];
            const request = new sql.Request(transaction);

            request.input("machineShop", sql.Int, Number(headerInfo.machineShop))
                   .input("lineCode", sql.NVarChar(100), headerInfo.lineCode)
                   .input("partName", sql.NVarChar(255), headerInfo.partName)
                   .input("slNo", sql.Int, row.slNo ? Number(row.slNo) : index + 1)
                   .input("dateShift", sql.NVarChar(100), row.dateShift || `${row.date || targetDate} ${row.shift || targetShift}`.trim())
                   .input("mcNo", sql.NVarChar(100), row.mcNo || targetMc)
                   .input("typeOf4M", sql.NVarChar(255), row.typeOf4M || null)
                   .input("description", sql.NVarChar(sql.MAX), row.description || null)
                   .input("firstPart", sql.NVarChar(100), row.firstPart || null)
                   .input("lastPart", sql.NVarChar(100), row.lastPart || null)
                   .input("inspectionFrequency", sql.NVarChar(255), row.inspectionFrequency || null)
                   .input("retroChecking", sql.NVarChar(255), row.retroChecking || null)
                   .input("quarantine", sql.NVarChar(255), row.quarantine || null)
                   .input("partIdentification", sql.NVarChar(255), row.partIdentification || null)
                   .input("internalCommunication", sql.NVarChar(255), row.internalCommunication || null)
                   .input("inchargeSign", sql.NVarChar(255), row.inchargeSign || null)
                   .input("hodSign", sql.NVarChar(255), finalHodSign || null);

            await request.query(`
                INSERT INTO FourMChangeMonitoring (
                    machineShop, lineCode, partName, slNo, dateShift, mcNo, typeOf4M, description,
                    firstPart, lastPart, inspectionFrequency, retroChecking, quarantine,
                    partIdentification, internalCommunication, inchargeSign, hodSign
                ) VALUES (
                    @machineShop, @lineCode, @partName, @slNo, @dateShift, @mcNo, @typeOf4M, @description,
                    @firstPart, @lastPart, @inspectionFrequency, @retroChecking, @quarantine,
                    @partIdentification, @internalCommunication, @inchargeSign, @hodSign
                )
            `);
        }

        await transaction.commit();
        return res.status(201).json({ message: "4M Change Monitoring data saved successfully" });
    } catch (error) {
        if (transaction) try { await transaction.rollback(); } catch (e) {}
        return res.status(500).json({ message: "Failed to save 4M Change Monitoring data", error: error.message });
    }
};

// ============================================================
// PENDING REPORTS FOR HOD DASHBOARD
// ============================================================
const getPendingHODReports = async (req, res) => {
    try {
        const hodUser = extractTargetUser(req);
        const shopId = parseInt(req.query.shopId, 10);

        if (!hodUser) {
            return res.status(200).json([]);
        }

        const request = new sql.Request();

        let userFilter = '';
        if (hodUser.toLowerCase() === 'all') {
            userFilter = `hodSign LIKE 'Pending [%]'`;
        } else {
            const pendingString = `Pending [${hodUser}]`;
            request.input('hodName', sql.NVarChar(255), pendingString);
            userFilter = `LOWER(LTRIM(RTRIM(hodSign))) = LOWER(@hodName)`;
        }

        let shopFilter = '';
        if (!isNaN(shopId)) {
            request.input('machineShop', sql.Int, shopId);
            shopFilter = ' AND machineShop = @machineShop';
        }

        const result = await request.query(`
            SELECT 
                machineShop, lineCode, partName, MAX(dateShift) as reportDate, MAX(hodSign) as hodSign
            FROM FourMChangeMonitoring
            WHERE ${userFilter} ${shopFilter}
            GROUP BY machineShop, lineCode, partName
            ORDER BY reportDate DESC
        `);
        return res.status(200).json(result.recordset);
    } catch (err) {
        return res.status(500).json({ error: 'Failed to fetch pending HOD data' });
    }
};

// ============================================================
// APPROVE HOD RECORD
// ============================================================
const signHODApproval = async (req, res) => {
    try {
        const { lineCode, partName, signature, hodUsername } = req.body;
        const signVal = String(signature || hodUsername || '').trim();
        const hodIdentity = String(hodUsername || signature || '').trim();

        if (!lineCode || !partName || !signVal) {
            return res.status(400).json({ error: 'Missing parameters' });
        }

        const request = new sql.Request();
        request.input('lineCode', sql.NVarChar(100), lineCode)
               .input('partName', sql.NVarChar(255), partName)
               .input('approvedStr', sql.NVarChar(255), `Approved (${signVal})`)
               .input('pendingStr', sql.NVarChar(255), `Pending [${hodIdentity}]`);

        const result = await request.query(`
            UPDATE FourMChangeMonitoring 
            SET hodSign = @approvedStr
            WHERE lineCode = @lineCode AND partName = @partName
              AND LOWER(LTRIM(RTRIM(hodSign))) = LOWER(@pendingStr)
        `);

        if (!result.rowsAffected[0]) return res.status(404).json({ error: 'No pending records found' });
        return res.status(200).json({ success: true });
    } catch (err) {
        return res.status(500).json({ error: 'Failed to sign check sheet' });
    }
};

// ============================================================
// GENERATE PDF (DATE RANGE, VECTOR SYMBOLS, MULTI-ENTRY DYNAMIC FIT)
// ============================================================
const generate4MReport = async (req, res) => {
    try {
        const { fromDate, toDate, shopId } = req.query;

        if (!fromDate || !toDate) {
            return res.status(400).json({ error: "fromDate and toDate are required." });
        }

        const cleanFromDate = String(fromDate).split('T')[0];
        const cleanToDate = String(toDate).split('T')[0];
        const targetShopId = parseInt(shopId || 3, 10);

        const request = new sql.Request();
        request.input('fromDate', sql.NVarChar(50), cleanFromDate);
        request.input('toDate', sql.NVarChar(50), cleanToDate);
        request.input('machineShop', sql.Int, targetShopId);

        const query = `
            SELECT * FROM FourMChangeMonitoring 
            WHERE machineShop = @machineShop
              AND LEFT(LTRIM(dateShift), 10) >= @fromDate
              AND LEFT(LTRIM(dateShift), 10) <= @toDate
            ORDER BY dateShift ASC, lineCode ASC, mcNo ASC, slNo ASC, id ASC
        `;

        const result = await request.query(query);
        const records = result.recordset;

        if (!records || records.length === 0) {
            return res.status(404).json({ error: "No records found for the selected date range." });
        }

        // ========================================================
        // FETCH DYNAMIC QF HISTORY FOR 4M CHANGE MONITORING
        // ========================================================
        let qfHistory = [];
        try {
            const qfRes = await sql.query(`
                SELECT id, formName, qfValue, date
                FROM FourMChangeMonitoringQFvalues
                ORDER BY date DESC, id DESC
            `);
            qfHistory = qfRes.recordset || [];
        } catch (qfErr) {
            console.error("Warning: Could not fetch FourMChangeMonitoringQFvalues:", qfErr.message);
        }

        const getEffectiveQfValue = (recordDateStr) => {
            const fallback = "QF / 07 / MPD-36, Rev.No: 01, 13.03.2019";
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

        // Group records by unique combo: lineCode + mcNo + date + shift
        const groupedMap = new Map();
        records.forEach(r => {
            const parts = String(r.dateShift || "").trim().split(" ");
            const rDate = parts[0] || "";
            const rShift = parts[1] || "I";
            const groupKey = `${r.lineCode}_${r.mcNo}_${rDate}_${rShift}`;
            if (!groupedMap.has(groupKey)) {
                groupedMap.set(groupKey, []);
            }
            groupedMap.get(groupKey).push(r);
        });

        const groups = Array.from(groupedMap.values());

        const doc = new PDFDocument({ margin: 20, size: "A4", layout: "landscape", bufferPages: true, autoPageBreak: false });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=4M_Change_Report_${cleanFromDate}_to_${cleanToDate}.pdf`);
        doc.pipe(res);

        const startX = 20;
        const totalWidth = doc.page.width - 40; // 801.89pt landscape width
        const pageBottom = doc.page.height - 20;
        const topMargin = 20;

        // Table column definitions (last column takes exact remaining width to prevent double border)
        const baseHeaders = [
            { label: "Date /\nShift", w: 65 },
            { label: "M/c. No", w: 45 },
            { label: "Type of\n4M", w: 45 },
            { label: "Description", w: 165 },
            { label: "First\nPart", w: 40 },
            { label: "Last\nPart", w: 40 },
            { label: "Inspection\nFrequency\nN - Normal /\nI - Increase", w: 65 },
            { label: "Retro\nchecking", w: 50 },
            { label: "Quarantine", w: 55 },
            { label: "Part\nIdentification", w: 65 },
            { label: "Internal\nCommunication", w: 90 }
        ];
        const usedWidth = baseHeaders.reduce((sum, h) => sum + h.w, 0);
        const headers = [
            ...baseHeaders,
            { label: "Incharge\nSign", w: totalWidth - usedWidth }
        ];

        const checkCols = [4, 5, 7, 8, 9, 10];
        const metaBoxWidth = 320;
        const logoBoxWidth = 130;
        const titleBoxWidth = totalWidth - logoBoxWidth - metaBoxWidth;
        const tableHeadersH = 42;

        // Clean vector checkmark
        const drawCheckMark = (colCenter, rowCenter) => {
            doc.save();
            doc.lineWidth(1.6).strokeColor('#16a34a').lineCap('round').lineJoin('round');
            doc.moveTo(colCenter - 5, rowCenter)
               .lineTo(colCenter - 1.5, rowCenter + 4.5)
               .lineTo(colCenter + 6, rowCenter - 4.5)
               .stroke();
            doc.restore();
        };

        // Clean vector crossmark
        const drawCrossMark = (colCenter, rowCenter) => {
            doc.save();
            doc.lineWidth(1.6).strokeColor('#dc2626').lineCap('round');
            doc.moveTo(colCenter - 4, rowCenter - 4)
               .lineTo(colCenter + 4, rowCenter + 4)
               .stroke();
            doc.moveTo(colCenter + 4, rowCenter - 4)
               .lineTo(colCenter - 4, rowCenter + 4)
               .stroke();
            doc.restore();
        };

        // Shared header height measurement so full Part Name never gets truncated
        const measureHeader = (first) => {
            const valW = metaBoxWidth - 78;
            doc.font("Helvetica-Bold").fontSize(8.5);
            const lineH = Math.max(22, doc.heightOfString(`:   ${first.lineCode || ''}`, { width: valW }) + 10);

            doc.font("Helvetica").fontSize(8);
            const partH = Math.max(28, doc.heightOfString(`:   ${first.partName || ''}`, { width: valW }) + 10);

            const headerTotalH = lineH + partH;
            return { lineH, partH, headerTotalH, valW };
        };

        // Precompute total height of an entry block
        const computeEntryHeight = (groupRecords) => {
            const { headerTotalH } = measureHeader(groupRecords[0]);
            const footerH = 32;
            const qfH = 20;
            let rowsH = 0;

            groupRecords.forEach(r => {
                let rowH = 24;
                doc.font("Helvetica").fontSize(6.8);
                const descH = doc.heightOfString(r.description || "-", { width: headers[3].w - 6 }) + 8;
                if (descH > rowH) rowH = descH;

                if (r.inchargeSign && r.inchargeSign !== '-') {
                    doc.font("Helvetica-Bold").fontSize(6.5);
                    const sigNameH = doc.heightOfString(String(r.inchargeSign).toUpperCase(), { width: headers[11].w - 6 });
                    if (sigNameH + 16 > rowH) rowH = sigNameH + 16;
                }
                rowsH += rowH;
            });

            return headerTotalH + 5 + tableHeadersH + rowsH + footerH + qfH + 10;
        };

        // Render one full entry block
        const drawEntry = (groupRecords, entryY) => {
            const first = groupRecords[0];
            const dateParts = String(first.dateShift || "").trim().split(" ");
            const recordDate = dateParts[0] || cleanFromDate;
            const effectiveQf = getEffectiveQfValue(recordDate);

            // 1. Dynamic Header Box
            const { lineH, headerTotalH, valW } = measureHeader(first);

            doc.lineWidth(0.6).strokeColor('black');

            // Logo
            doc.rect(startX, entryY, logoBoxWidth, headerTotalH).stroke();
            const logoPath = path.join(__dirname, 'logo.jpg');
            if (fs.existsSync(logoPath)) {
                doc.image(logoPath, startX + 10, entryY + (headerTotalH - 34) / 2, { width: 110, height: 34, fit: [110, 34], align: 'center', valign: 'center' });
            } else {
                doc.font("Helvetica-Bold").fontSize(11).fillColor('black').text("SAKTHI AUTO", startX, entryY + (headerTotalH - 12) / 2, { width: logoBoxWidth, align: "center" });
            }

            // Title
            doc.rect(startX + logoBoxWidth, entryY, titleBoxWidth, headerTotalH).stroke();
            doc.font("Helvetica-Bold").fontSize(13).fillColor('black').text("4M CHANGE MONITORING CHECK SHEET", startX + logoBoxWidth, entryY + (headerTotalH - 14) / 2, { width: titleBoxWidth, align: "center" });

            // Line & Part Info (full wrapping, no ellipsis)
            const metaX = startX + logoBoxWidth + titleBoxWidth;
            const partRowY = entryY + lineH;
            doc.rect(metaX, entryY, metaBoxWidth, headerTotalH).stroke();
            doc.moveTo(metaX, partRowY).lineTo(metaX + metaBoxWidth, partRowY).stroke();

            doc.font("Helvetica-Bold").fontSize(8.5).fillColor('black');
            doc.text("LINE NAME", metaX + 8, entryY + 6);
            doc.text(`:   ${first.lineCode || ''}`, metaX + 70, entryY + 6, { width: valW });

            doc.text("PART NAME", metaX + 8, partRowY + 6);
            doc.font("Helvetica").fontSize(8).text(`:   ${first.partName || ''}`, metaX + 70, partRowY + 5, { width: valW });

            let currY = entryY + headerTotalH + 4;

            // 2. Table Headers (42pt, vertically centered)
            let curX = startX;
            doc.font("Helvetica-Bold").fontSize(6.5);
            headers.forEach(h => {
                doc.rect(curX, currY, h.w, tableHeadersH).fillAndStroke('#e5e7eb', 'black');
                const labelH = doc.heightOfString(h.label, { width: h.w - 4, align: "center" });
                doc.fillColor('black').text(h.label, curX + 2, currY + (tableHeadersH - labelH) / 2, {
                    width: h.w - 4,
                    align: "center"
                });
                curX += h.w;
            });
            currY += tableHeadersH;

            // 3. Table Rows
            groupRecords.forEach(r => {
                const rowData = [
                    r.dateShift || "-",
                    r.mcNo || "-",
                    r.typeOf4M || "-",
                    r.description || "-",
                    r.firstPart || "-",
                    r.lastPart || "-",
                    r.inspectionFrequency || "-",
                    r.retroChecking || "-",
                    r.quarantine || "-",
                    r.partIdentification || "-",
                    r.internalCommunication || "-",
                    r.inchargeSign || "-"
                ];

                let rowH = 24;
                doc.font("Helvetica").fontSize(6.8);
                const descH = doc.heightOfString(rowData[3], { width: headers[3].w - 6 }) + 8;
                if (descH > rowH) rowH = descH;

                if (rowData[11] && rowData[11] !== '-') {
                    doc.font("Helvetica-Bold").fontSize(6.5);
                    const sigNameH = doc.heightOfString(String(rowData[11]).toUpperCase(), { width: headers[11].w - 6 });
                    if (sigNameH + 16 > rowH) rowH = sigNameH + 16;
                }

                let cX = startX;
                rowData.forEach((val, i) => {
                    doc.rect(cX, currY, headers[i].w, rowH).stroke();

                    if (checkCols.includes(i)) {
                        const colCenter = cX + (headers[i].w / 2);
                        const rowCenter = currY + (rowH / 2);

                        if (val === '✓' || val === '3' || String(val).toLowerCase() === 'ok') {
                            drawCheckMark(colCenter, rowCenter);
                        } else if (val === 'X' || val === 'x' || String(val).toLowerCase() === 'notok') {
                            drawCrossMark(colCenter, rowCenter);
                        } else {
                            doc.font("Helvetica").fontSize(7).fillColor('black');
                            doc.text(val || "-", cX, rowCenter - 4, { width: headers[i].w, align: "center" });
                        }
                    } else if (i === 11) {
                        if (val && val !== '-') {
                            const fullName = String(val).toUpperCase();
                            doc.font("Helvetica-Bold").fontSize(6.5);
                            const nameH = doc.heightOfString(fullName, { width: headers[i].w - 6, align: "center" });
                            const totalSigH = 10 + nameH;
                            const startSigY = currY + (rowH - totalSigH) / 2;

                            // Draw "APPROVED" + clean vector checkmark (no broken Unicode glyph)
                            doc.fillColor('#16a34a');
                            const appText = "APPROVED";
                            const appW = doc.widthOfString(appText);
                            const appX = cX + (headers[i].w - (appW + 9)) / 2;
                            doc.text(appText, appX, startSigY);

                            doc.save();
                            doc.lineWidth(1.2).strokeColor('#16a34a').lineCap('round').lineJoin('round');
                            doc.moveTo(appX + appW + 2, startSigY + 3.5)
                               .lineTo(appX + appW + 4, startSigY + 5.5)
                               .lineTo(appX + appW + 7.5, startSigY + 1.5)
                               .stroke();
                            doc.restore();

                            doc.font("Helvetica-Bold").fontSize(6.5).fillColor('black')
                               .text(fullName, cX + 3, startSigY + 10, { width: headers[i].w - 6, align: "center" });
                        } else {
                            doc.font("Helvetica").fontSize(7).fillColor('black')
                               .text("-", cX, currY + (rowH / 2) - 4, { width: headers[i].w, align: "center" });
                        }
                    } else {
                        doc.font("Helvetica").fontSize(6.8).fillColor('black');
                        const textH = doc.heightOfString(val, { width: headers[i].w - 6 });
                        doc.text(val, cX + 3, currY + (rowH / 2) - (textH / 2), { 
                            width: headers[i].w - 6, 
                            align: i === 3 ? "left" : "center" 
                        });
                    }

                    cX += headers[i].w;
                });

                currY += rowH;
            });

            // 4. HOD Sign Block (32pt)
            currY += 4;
            const footerH = 32;
            doc.lineWidth(0.5).strokeColor('black');

            const hodX = startX + totalWidth - 250;
            doc.rect(hodX, currY, 250, footerH).stroke();
            doc.font("Helvetica-Bold").fontSize(8.5).fillColor('black').text("HOD Sign: ", hodX + 10, currY + 11);

            const currentHodSign = String(first.hodSign || '').trim();
            if (currentHodSign.toLowerCase().startsWith('approved')) {
                const cleanName = currentHodSign.replace(/approved\s*\(/i, '').replace(')', '').trim();
                drawCheckMark(hodX + 66, currY + 16);
                doc.fillColor('#16a34a').font("Helvetica-Bold").fontSize(8)
                   .text(`APPROVED (${cleanName.toUpperCase()})`, hodX + 75, currY + 11);
            } else if (currentHodSign.toLowerCase().startsWith('pending')) {
                const cleanName = currentHodSign.replace(/pending\s*\[/i, '').replace(']', '').trim();
                doc.fillColor('#dc2626').font("Helvetica-Bold").fontSize(8)
                   .text(`Pending [${cleanName.toUpperCase()}]`, hodX + 65, currY + 11);
            } else {
                doc.fillColor('red').font("Helvetica").fontSize(8).text("Pending Review", hodX + 65, currY + 11);
            }

            currY += footerH;

            // 5. Print QF Value below table & signatures
            doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#374151')
                .text(effectiveQf, startX, currY + 4, { align: 'left' });

            return currY + 16;
        };

        // Render entries with dynamic page fitting
        let currentY = topMargin;
        let isFirstOnPage = true;

        groups.forEach(groupRecords => {
            const entryH = computeEntryHeight(groupRecords);

            if (!isFirstOnPage && (currentY + entryH > pageBottom)) {
                doc.addPage();
                currentY = topMargin;
                isFirstOnPage = true;
            }

            if (!isFirstOnPage) {
                doc.save()
                    .lineWidth(0.5)
                    .dash(3, { space: 3 })
                    .strokeColor('#9ca3af')
                    .moveTo(startX, currentY - 4)
                    .lineTo(startX + totalWidth, currentY - 4)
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
        if (!res.headersSent) res.status(500).json({ message: "PDF generation failed" });
    }
};

// ============================================================
// ADMIN: GET ALL SUBMISSIONS FOR A SPECIFIC SHOP, DATE & LINE
// ============================================================
const getFourMRecordsByDateAndLine = async (req, res) => {
    const { shopId, date, lineCode } = req.query;

    if (!shopId || !date || !lineCode) {
        return res.status(400).json({ error: "shopId, date, and lineCode are required" });
    }

    try {
        const cleanDate = String(date).split("T")[0];
        const request = new sql.Request();
        request.input("machineShop", sql.Int, parseInt(shopId, 10));
        request.input("lineCode", sql.NVarChar(100), lineCode);
        request.input("targetDate", sql.NVarChar(50), cleanDate);

        const result = await request.query(`
            SELECT *
            FROM FourMChangeMonitoring
            WHERE machineShop = @machineShop
              AND lineCode = @lineCode
              AND LEFT(LTRIM(dateShift), 10) = @targetDate
            ORDER BY mcNo ASC, dateShift ASC, slNo ASC, id ASC
        `);

        const rows = result.recordset;
        if (!rows || rows.length === 0) {
            return res.status(200).json([]);
        }

        // Group by machineNo + date + shift so each machine/shift submission is one row
        const groupedMap = new Map();
        rows.forEach((r) => {
            const parts = String(r.dateShift || "").trim().split(/\s+/);
            const rDate = parts[0] || cleanDate;
            const rShift = parts[1] || "I";
            const key = `${r.mcNo || "NA"}_${rDate}_${rShift}`;

            if (!groupedMap.has(key)) {
                groupedMap.set(key, {
                    key,
                    machineShop: r.machineShop,
                    lineCode: r.lineCode,
                    partName: r.partName || "",
                    machineNo: r.mcNo || "",
                    checklistDate: rDate,
                    shift: rShift,
                    hodSign: r.hodSign || "",
                    items: []
                });
            }

            groupedMap.get(key).items.push({
                id: r.id,
                slNo: r.slNo,
                dateShift: r.dateShift || `${rDate} ${rShift}`,
                mcNo: r.mcNo || "",
                typeOf4M: r.typeOf4M || "",
                description: r.description || "",
                firstPart: r.firstPart || "",
                lastPart: r.lastPart || "",
                inspectionFrequency: r.inspectionFrequency || "",
                retroChecking: r.retroChecking || "",
                quarantine: r.quarantine || "",
                partIdentification: r.partIdentification || "",
                internalCommunication: r.internalCommunication || "",
                inchargeSign: r.inchargeSign || ""
            });
        });

        return res.status(200).json(Array.from(groupedMap.values()));
    } catch (err) {
        console.error("Error fetching admin 4M records:", err);
        return res.status(500).json({ error: "Failed to fetch records" });
    }
};

// ============================================================
// ADMIN: UPDATE EXISTING 4M CHANGE MONITORING SUBMISSION
// ============================================================
const updateFourMRecord = async (req, res) => {
    const { hodSign, items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "No items provided for update" });
    }

    let transaction;
    try {
        transaction = new sql.Transaction();
        await transaction.begin();

        for (const item of items) {
            await transaction.request()
                .input("id", sql.Int, item.id)
                .input("typeOf4M", sql.NVarChar(255), item.typeOf4M || null)
                .input("description", sql.NVarChar(sql.MAX), item.description || null)
                .input("firstPart", sql.NVarChar(100), item.firstPart || null)
                .input("lastPart", sql.NVarChar(100), item.lastPart || null)
                .input("inspectionFrequency", sql.NVarChar(255), item.inspectionFrequency || null)
                .input("retroChecking", sql.NVarChar(255), item.retroChecking || null)
                .input("quarantine", sql.NVarChar(255), item.quarantine || null)
                .input("partIdentification", sql.NVarChar(255), item.partIdentification || null)
                .input("internalCommunication", sql.NVarChar(255), item.internalCommunication || null)
                .input("inchargeSign", sql.NVarChar(255), item.inchargeSign || null)
                .input("hodSign", sql.NVarChar(255), hodSign || null)
                .query(`
                    UPDATE FourMChangeMonitoring
                    SET
                        typeOf4M = @typeOf4M,
                        description = @description,
                        firstPart = @firstPart,
                        lastPart = @lastPart,
                        inspectionFrequency = @inspectionFrequency,
                        retroChecking = @retroChecking,
                        quarantine = @quarantine,
                        partIdentification = @partIdentification,
                        internalCommunication = @internalCommunication,
                        inchargeSign = @inchargeSign,
                        hodSign = @hodSign
                    WHERE id = @id
                `);
        }

        await transaction.commit();
        return res.status(200).json({ message: "4M Change Monitoring record updated successfully" });
    } catch (err) {
        console.error("Error updating 4M record:", err);
        if (transaction) {
            try { await transaction.rollback(); } catch (e) {}
        }
        return res.status(500).json({ error: "Failed to update 4M record" });
    }
};

module.exports = {
    getFourMChangeMonitoringDetails,
    getFourMChangeMonitoringLineDetails,
    getHODUsers,
    getFourMRecord,
    saveFourMChangeMonitoring,
    getPendingHODReports,
    signHODApproval,
    generate4MReport,
    getFourMRecordsByDateAndLine,
    updateFourMRecord
};