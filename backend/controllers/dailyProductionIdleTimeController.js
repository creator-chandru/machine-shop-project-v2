const sql = require('../db');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const TABLE = 'DailyProductionIdleTimeReport';
const SHIFT_NUMS = [1, 2, 3];
const LOSS_IDS = Array.from({ length: 13 }, (_, i) => i + 1);

const LOSS_REASONS = [
  { id: 1, category: 'MAN', name: 'Want of Man power' },
  { id: 2, category: 'MAN', name: 'Efficiency' },
  { id: 3, category: 'MACHINE', name: 'M/c Breakdown' },
  { id: 4, category: 'MACHINE', name: 'Preventive maintenance' },
  { id: 5, category: 'MATERIAL', name: 'Want of load' },
  { id: 6, category: 'MATERIAL', name: 'Want of cutting tool' },
  { id: 7, category: 'MATERIAL', name: 'Want of jig & fig' },
  { id: 8, category: 'METHOD', name: 'Process correction' },
  { id: 9, category: 'METHOD', name: 'Casting Adjustment' },
  { id: 10, category: 'MEASUREMENT', name: 'Want of inspection Delay' },
  { id: 11, category: 'OTHERS', name: 'Tool change' },
  { id: 12, category: 'OTHERS', name: 'Want of Power' },
  { id: 13, category: 'OTHERS', name: 'Want of schedule' }
];

// ============================================================
// SMALL HELPERS
// ============================================================
const cleanDateStr = (date) => {
  if (!date) return null;
  if (date instanceof Date && !isNaN(date.getTime())) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  let d = String(date).trim();
  if (d.includes('/')) {
    const p = d.split('/');
    if (p.length === 3) d = `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
  } else if (d.includes('T')) {
    d = d.split('T')[0];
  } else if (/^\d{4}-\d{2}-\d{2}/.test(d)) {
    d = d.substring(0, 10);
  } else {
    const parsed = new Date(d);
    if (!isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const day = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }
  return d;
};

// Formats any incoming Date object, ISO string, or timestamp into DD/MM/YYYY
const formatDisplayDate = (val) => {
  if (!val) return '';
  const str = String(val).split('T')[0].trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const d = new Date(val);
  if (!isNaN(d.getTime())) {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }
  return str;
};

const toInt = (v) => {
  if (v === '' || v == null) return null;
  const n = parseInt(v, 10);
  return isNaN(n) ? null : n;
};

const toFloat = (v) => {
  if (v === '' || v == null) return null;
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
};

const validShopId = (shopId) => {
  const n = parseInt(shopId, 10);
  return !isNaN(n) && n >= 1 && n <= 5 ? n : null;
};

const isPendingSign = (s) => !s || String(s).trim() === '' || String(s).startsWith('Pending');

const httpError = (status, message) => {
  const err = new Error(message);
  err.status = status;
  return err;
};

// Extract target PE username regardless of route param name
const extractPeTarget = (req) => {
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
// DYNAMIC QF RESOLVER (Timezone-safe & robust fallback)
// ============================================================
const resolveEffectiveQf = (qfHistory, targetDateVal) => {
  const defaultFallback = "QF/07/MPD-10, Rev.No: 00 dt 01.07.2021";
  if (!qfHistory || qfHistory.length === 0) return defaultFallback;

  const targetStr = cleanDateStr(targetDateVal);

  if (targetStr) {
    for (const q of qfHistory) {
      if (!q.date) continue;
      const qDateStr = cleanDateStr(q.date);
      if (qDateStr && qDateStr <= targetStr) {
        return q.qfValue;
      }
    }
  }

  // If no date-matched row, use the latest configured revision from database
  return qfHistory[0]?.qfValue || defaultFallback;
};

// ============================================================
// HELPER: PART TRACEABILITY CODE
// ============================================================
const generatePartTraceability = async (transaction, lineCode, checkDate, shift) => {
  if (!lineCode || !checkDate) return '';

  const lineMatch = String(lineCode).match(/(\d+)([A-Za-z]*)$/);
  if (!lineMatch) return '';

  const lineIdentifier = `${parseInt(lineMatch[1], 10)}${lineMatch[2] ? lineMatch[2].toUpperCase() : ''}`;
  const shiftMap = { I: 1, II: 2, III: 3, '1': 1, '2': 2, '3': 3 };
  const shiftNumber = shiftMap[String(shift || 'I').trim().toUpperCase()] || 1;

  let year, month, day;
  if (typeof checkDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(checkDate)) {
    const parts = checkDate.split('T')[0].split('-');
    year = parseInt(parts[0], 10);
    month = parseInt(parts[1], 10);
    day = parseInt(parts[2], 10);
  } else {
    const d = new Date(checkDate);
    if (isNaN(d.getTime())) return '';
    year = d.getFullYear();
    month = d.getMonth() + 1;
    day = d.getDate();
  }

  const request = transaction.request();
  request.input('yearValue', sql.Int, year);
  request.input('monthValue', sql.Int, month);
  request.input('dayValue', sql.Int, day);
  request.input('shiftValue', sql.Int, shiftNumber);

  const result = await request.query(`
    SELECT
      (SELECT CodeValue FROM TraceabilityCodeMapping WHERE MappingType = 'YEAR'  AND SourceValue = @yearValue)  AS yearCode,
      (SELECT CodeValue FROM TraceabilityCodeMapping WHERE MappingType = 'MONTH' AND SourceValue = @monthValue) AS monthCode,
      (SELECT CodeValue FROM TraceabilityCodeMapping WHERE MappingType = 'DAY'   AND SourceValue = @dayValue)   AS dayCode,
      (SELECT CodeValue FROM TraceabilityCodeMapping WHERE MappingType = 'SHIFT' AND SourceValue = @shiftValue) AS shiftCode
  `);

  const m = result.recordset[0];
  if (!m || !m.yearCode || !m.monthCode || !m.dayCode || !m.shiftCode) return '';
  return `${m.yearCode}${m.monthCode}${m.dayCode}${m.shiftCode}-${lineIdentifier}`;
};

// ============================================================
// 1. GET PART TRACEABILITY
// ============================================================
const getPartTraceability = async (req, res) => {
  const { lineCode, date, shift } = req.query;
  if (!lineCode || !date) {
    return res.status(400).json({ error: 'lineCode and date are required' });
  }

  const transaction = new sql.Transaction();
  try {
    await transaction.begin();
    const partTraceability = await generatePartTraceability(transaction, lineCode, date, shift || 'I');
    await transaction.commit();
    return res.status(200).json({ partTraceability: partTraceability || '' });
  } catch (err) {
    console.error('Error generating Part Traceability:', err);
    try { await transaction.rollback(); } catch (e) { }
    return res.status(500).json({ error: 'Failed to generate Part Traceability' });
  }
};

// ============================================================
// 2. GET PE USERS
// ============================================================
const getPEUsers = async (req, res) => {
  try {
    const peRes = await sql.query`
      SELECT username AS name, username, employeeId
      FROM dbo.MachineShopUsers
      WHERE LOWER(role) IN ('productengineer', 'productionengineer', 'pe')
      ORDER BY username ASC
    `;
    return res.status(200).json({ peList: peRes.recordset || [] });
  } catch (err) {
    console.error('Error fetching PE users:', err);
    return res.status(500).json({ error: 'Failed to fetch PE list' });
  }
};

// ============================================================
// 3. GET MACHINE SHOP DETAILS
// ============================================================
const getMachineShopDetails = async (req, res) => {
  const { shopId } = req.params;
  try {
    const parsedShopId = validShopId(shopId);
    if (!parsedShopId) return res.status(400).json({ error: 'Invalid machine shop ID' });

    const result = await sql.query(`
      SELECT id, lineCode, partName, partNo, machineNo, machineType
      FROM MachineShop${parsedShopId}Details
      ORDER BY lineCode, partName
    `);
    res.status(200).json(result.recordset);
  } catch (err) {
    console.error(`Error fetching Machine Shop ${shopId} details:`, err);
    res.status(500).json({ error: `Failed to fetch Machine Shop ${shopId} details` });
  }
};

// ============================================================
// 4. GET PART QUANTITIES
// ============================================================
const getPartQuantities = async (req, res) => {
  const { shopId } = req.params;
  try {
    const parsedShopId = validShopId(shopId);
    if (!parsedShopId) return res.status(400).json({ error: 'Invalid machine shop ID' });

    const result = await sql.query(`
      SELECT partName, shift1Quantity, shift2Quantity, shift3Quantity
      FROM MachineShop${parsedShopId}PartQty
    `);
    res.status(200).json(result.recordset);
  } catch (err) {
    console.error(`Error fetching part quantities for shop ${shopId}:`, err);
    res.status(500).json({ error: 'Failed to fetch part quantities' });
  }
};

// ============================================================
// 5. GET SAVED REPORT
// ============================================================
const rowToColumn = (r) => {
  const s = (v) => (v != null ? String(v) : '');

  const losses = {};
  LOSS_IDS.forEach((i) => {
    losses[`loss_${i}`] = {
      shift1: s(r[`Loss${i}_Shift1`]),
      shift2: s(r[`Loss${i}_Shift2`]),
      shift3: s(r[`Loss${i}_Shift3`])
    };
  });

  return {
    lineCode: r.LineCode || '',
    partName: r.PartName || '',
    brakeType: r.BrakeType || '',
    capacity: {
      shift1: s(r.Capacity_Shift1),
      shift2: s(r.Capacity_Shift2),
      shift3: s(r.Capacity_Shift3)
    },
    actualProd: {
      lh: {
        shift1: s(r.ActualProd_LH_Shift1),
        shift2: s(r.ActualProd_LH_Shift2),
        shift3: s(r.ActualProd_LH_Shift3)
      },
      rh: {
        shift1: s(r.ActualProd_RH_Shift1),
        shift2: s(r.ActualProd_RH_Shift2),
        shift3: s(r.ActualProd_RH_Shift3)
      }
    },
    manpower: {
      shift1: s(r.Manpower_Shift1),
      shift2: s(r.Manpower_Shift2),
      shift3: s(r.Manpower_Shift3)
    },
    losses,
    signatures: {
      shift1: r.ShiftInchargeSign_Shift1 || '',
      shift2: r.ShiftInchargeSign_Shift2 || '',
      shift3: r.ShiftInchargeSign_Shift3 || ''
    },
    assignedPe: {
      shift1: r.assignedPe_Shift1 || '',
      shift2: r.assignedPe_Shift2 || '',
      shift3: r.assignedPe_Shift3 || ''
    },
    peSign: {
      shift1: r.SignPE_Shift1 || '',
      shift2: r.SignPE_Shift2 || '',
      shift3: r.SignPE_Shift3 || ''
    }
  };
};

const getDailyProductionIdleTime = async (req, res) => {
  try {
    const { shopId, date, lineCode } = req.query;
    const parsedShopId = validShopId(shopId);

    if (!parsedShopId || !date) {
      return res.status(400).json({ error: 'shopId and date are required' });
    }

    const request = new sql.Request();
    request.input('machineShop', sql.Int, parsedShopId);
    request.input('reportDate', sql.NVarChar(50), cleanDateStr(date));

    let query = `
      SELECT * FROM ${TABLE}
      WHERE MachineShop = @machineShop
        AND ReportDate = CONVERT(date, @reportDate)
    `;

    if (lineCode) {
      request.input('lineCode', sql.NVarChar(50), lineCode);
      query += ' AND LineCode = @lineCode';
    }
    query += ' ORDER BY Id ASC';

    const result = await request.query(query);
    const rows = result.recordset || [];

    if (rows.length === 0) {
      return res.status(200).json({ exists: false, lineColumns: [] });
    }

    return res.status(200).json({
      exists: true,
      lineColumns: rows.map(rowToColumn)
    });
  } catch (err) {
    console.error('Error fetching daily production idle time report:', err);
    return res.status(500).json({ error: 'Failed to fetch report data' });
  }
};

// ============================================================
// 6. SAVE REPORT
// ============================================================
const shiftHasData = (col, n) => {
  const k = `shift${n}`;
  const has = (v) => v !== '' && v != null;
  if (has(col.actualProd?.lh?.[k]) || has(col.actualProd?.rh?.[k]) || has(col.manpower?.[k])) return true;
  return LOSS_IDS.some((i) => has(col.losses?.[`loss_${i}`]?.[k]));
};

const saveDailyProductionIdleTime = async (req, res) => {
  const { machineShop, date, lineColumns } = req.body;
  let transaction;

  try {
    const shopId = validShopId(machineShop);
    const reportDate = cleanDateStr(date);

    if (!shopId) return res.status(400).json({ error: 'Machine shop is required' });
    if (!reportDate) return res.status(400).json({ error: 'Report date is required' });
    if (!Array.isArray(lineColumns) || lineColumns.length === 0) {
      return res.status(400).json({ error: 'At least one line column is required' });
    }

    transaction = new sql.Transaction();
    await transaction.begin();

    const savedLines = [];
    const skippedLines = [];

    for (const col of lineColumns) {
      const lineCode = String(col.lineCode || '').trim();
      const partName = String(col.partName || '').trim();

      if (!lineCode) throw httpError(400, 'Line code is required');
      if (!partName) throw httpError(400, `Part name could not be resolved for line ${lineCode}`);

      // Allow multiple edits: PURGE old record before inserting updated column
      await transaction.request()
        .input('m', sql.Int, shopId)
        .input('d', sql.NVarChar(50), reportDate)
        .input('l', sql.NVarChar(50), lineCode)
        .query(`DELETE FROM ${TABLE} WHERE MachineShop = @m AND ReportDate = CONVERT(date, @d) AND LineCode = @l`);

      const capacity = {
        shift1: toInt(col.capacity?.shift1),
        shift2: toInt(col.capacity?.shift2),
        shift3: toInt(col.capacity?.shift3)
      };

      const signatures = col.signatures || {};
      let anyData = false;

      for (const n of SHIFT_NUMS) {
        const k = `shift${n}`;
        const has = shiftHasData(col, n);
        const sign = String(signatures[k] || '').trim();
        const pe = String(col.assignedPe?.[k] || '').trim();

        if (has) {
          anyData = true;
          if (!sign) throw httpError(400, `Line ${lineCode} Shift ${n}: Section Incharge approval is required`);
          if (!pe) throw httpError(400, `Line ${lineCode} Shift ${n}: Select a Shift Officer (PE)`);
        }
      }
      if (!anyData) throw httpError(400, `Line ${lineCode}: no production / loss data entered`);

      const f = [];
      const add = (name, type, val) => f.push({ name, type, val });

      add('MachineShop', sql.Int, shopId);
      add('ReportDate', sql.NVarChar(50), reportDate);
      add('LineCode', sql.NVarChar(50), lineCode);
      add('PartName', sql.NVarChar(100), partName);
      add('BrakeType', sql.NVarChar(20), col.brakeType || '');
      add(
        'partTraceabilityMachining',
        sql.NVarChar(100),
        await generatePartTraceability(transaction, lineCode, reportDate, 'I')
      );

      SHIFT_NUMS.forEach((n) => {
        const k = `shift${n}`;
        add(`Capacity_Shift${n}`, sql.Int, toInt(capacity[k]));
        add(`ActualProd_LH_Shift${n}`, sql.Int, toInt(col.actualProd?.lh?.[k]));
        add(`ActualProd_RH_Shift${n}`, sql.Int, toInt(col.actualProd?.rh?.[k]));
        add(`Manpower_Shift${n}`, sql.Int, toInt(col.manpower?.[k]));
      });

      LOSS_IDS.forEach((i) => {
        SHIFT_NUMS.forEach((n) => {
          add(`Loss${i}_Shift${n}`, sql.Float, toFloat(col.losses?.[`loss_${i}`]?.[`shift${n}`]));
        });
      });

      SHIFT_NUMS.forEach((n) => {
        const k = `shift${n}`;
        add(`ShiftInchargeSign_Shift${n}`, sql.NVarChar(100), String(signatures[k] || '').trim());
        add(`assignedPe_Shift${n}`, sql.NVarChar(100), String(col.assignedPe?.[k] || '').trim());
        add(`SignPE_Shift${n}`, sql.NVarChar(100), String(col.peSign?.[k] || '').trim());
      });

      const insReq = new sql.Request(transaction);
      f.forEach((x) => insReq.input(x.name, x.type, x.val));

      await insReq.query(`
        INSERT INTO ${TABLE} (${f.map((x) => x.name).join(', ')})
        VALUES (${f.map((x) => (x.name === 'ReportDate' ? 'CONVERT(date, @ReportDate)' : '@' + x.name)).join(', ')})
      `);

      savedLines.push(lineCode);
    }

    await transaction.commit();

    return res.status(201).json({
      message: 'Daily Production & Idle Time Report saved successfully',
      savedLines,
      skippedLines
    });
  } catch (err) {
    console.error('Error saving Idle Time Report:', err);
    if (transaction) {
      try { await transaction.rollback(); } catch (e) { }
    }
    return res.status(err.status || 500).json({
      error: err.status ? err.message : 'Failed to save Idle Time Report'
    });
  }
};

// ============================================================
// 7. GET PENDING PE DATA
// ============================================================
const getPendingPEIdleTimeData = async (req, res) => {
  try {
    const peName = extractPeTarget(req);
    const shopId = validShopId(req.query.shopId);

    if (!peName) {
      return res.status(200).json([]);
    }

    const request = new sql.Request();
    request.input('peName', sql.NVarChar(100), peName);

    let shopFilter = '';
    if (shopId) {
      request.input('machineShop', sql.Int, shopId);
      shopFilter = ' AND MachineShop = @machineShop';
    }

    const result = await request.query(`
      SELECT
        Id AS id,
        MachineShop AS machineShop,
        LineCode AS lineCode,
        PartName AS partName,
        FORMAT(ReportDate, 'yyyy-MM-dd') AS reportDate,
        COALESCE(
          NULLIF(ShiftInchargeSign_Shift1, ''),
          NULLIF(ShiftInchargeSign_Shift2, ''),
          NULLIF(ShiftInchargeSign_Shift3, '')
        ) AS submittedBy,
        'Pending' AS status
      FROM ${TABLE}
      WHERE (
          (assignedPe_Shift1 IS NOT NULL AND LTRIM(RTRIM(assignedPe_Shift1)) <> '' AND LOWER(LTRIM(RTRIM(assignedPe_Shift1))) = LOWER(@peName) AND (SignPE_Shift1 IS NULL OR LTRIM(RTRIM(SignPE_Shift1)) = '' OR SignPE_Shift1 LIKE 'Pending%'))
       OR (assignedPe_Shift2 IS NOT NULL AND LTRIM(RTRIM(assignedPe_Shift2)) <> '' AND LOWER(LTRIM(RTRIM(assignedPe_Shift2))) = LOWER(@peName) AND (SignPE_Shift2 IS NULL OR LTRIM(RTRIM(SignPE_Shift2)) = '' OR SignPE_Shift2 LIKE 'Pending%'))
       OR (assignedPe_Shift3 IS NOT NULL AND LTRIM(RTRIM(assignedPe_Shift3)) <> '' AND LOWER(LTRIM(RTRIM(assignedPe_Shift3))) = LOWER(@peName) AND (SignPE_Shift3 IS NULL OR LTRIM(RTRIM(SignPE_Shift3)) = '' OR SignPE_Shift3 LIKE 'Pending%'))
      )
      ${shopFilter}
      ORDER BY ReportDate DESC, Id DESC
    `);

    return res.status(200).json(result.recordset);
  } catch (err) {
    console.error('Error fetching pending PE idle time data:', err);
    return res.status(500).json({ error: 'Failed to fetch pending PE idle time data' });
  }
};

// ============================================================
// 8. PE SIGN AND APPROVE
// ============================================================
const signPEApproval = async (req, res) => {
  try {
    const { lineCode, date, machineShop, signature, peUsername } = req.body;
    const signVal = String(signature || peUsername || '').trim();
    const peIdentity = String(peUsername || signature || '').trim();

    if (!date || !lineCode || !signVal) {
      return res.status(400).json({ error: 'lineCode, date and signature are required' });
    }

    const request = new sql.Request();
    request.input('checkDate', sql.NVarChar(50), cleanDateStr(date));
    request.input('lineCode', sql.NVarChar(50), lineCode);
    request.input('peIdentity', sql.NVarChar(100), peIdentity);
    request.input('approvedStr', sql.NVarChar(100), `Approved (${signVal})`);

    let shopFilter = '';
    const shopId = validShopId(machineShop);
    if (shopId) {
      request.input('machineShop', sql.Int, shopId);
      shopFilter = ' AND MachineShop = @machineShop';
    }

    const result = await request.query(`
      UPDATE ${TABLE}
      SET 
        SignPE_Shift1 = CASE WHEN assignedPe_Shift1 IS NOT NULL AND LTRIM(RTRIM(assignedPe_Shift1)) <> '' AND LOWER(LTRIM(RTRIM(assignedPe_Shift1))) = LOWER(@peIdentity) AND (SignPE_Shift1 IS NULL OR LTRIM(RTRIM(SignPE_Shift1)) = '' OR SignPE_Shift1 LIKE 'Pending%') THEN @approvedStr ELSE SignPE_Shift1 END,
        SignPE_Shift2 = CASE WHEN assignedPe_Shift2 IS NOT NULL AND LTRIM(RTRIM(assignedPe_Shift2)) <> '' AND LOWER(LTRIM(RTRIM(assignedPe_Shift2))) = LOWER(@peIdentity) AND (SignPE_Shift2 IS NULL OR LTRIM(RTRIM(SignPE_Shift2)) = '' OR SignPE_Shift2 LIKE 'Pending%') THEN @approvedStr ELSE SignPE_Shift2 END,
        SignPE_Shift3 = CASE WHEN assignedPe_Shift3 IS NOT NULL AND LTRIM(RTRIM(assignedPe_Shift3)) <> '' AND LOWER(LTRIM(RTRIM(assignedPe_Shift3))) = LOWER(@peIdentity) AND (SignPE_Shift3 IS NULL OR LTRIM(RTRIM(SignPE_Shift3)) = '' OR SignPE_Shift3 LIKE 'Pending%') THEN @approvedStr ELSE SignPE_Shift3 END
      WHERE ReportDate = CONVERT(date, @checkDate)
        AND LineCode = @lineCode
        ${shopFilter}
    `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'No pending records found for your assignment' });
    }

    return res.status(200).json({
      success: true,
      message: 'Daily Production & Idle Time Report approved by PE successfully!'
    });
  } catch (err) {
    console.error('Error approving Idle Time Report:', err);
    return res.status(500).json({ error: 'Failed to sign and approve report' });
  }
};

// ============================================================
// 9. PDF REPORT (DATE RANGE WITH DYNAMIC MULTI-ENTRY FITTING)
// ============================================================
const generateIdleTimeReport = async (req, res) => {
  try {
    const { shopId, fromDate, toDate, lineCode, date } = req.query;

    // Allow EITHER date OR (fromDate + toDate)
    const queryFrom = fromDate || date;
    const queryTo = toDate || date;

    if (!queryFrom || !queryTo) {
      return res.status(400).send('fromDate and toDate (or date) are required.');
    }

    const cleanFrom = cleanDateStr(queryFrom);
    const cleanTo = cleanDateStr(queryTo);

    // 🔥 1. FETCH FULL QF VALUE HISTORY DIRECTLY FROM DEDICATED TABLE
    let qfHistory = [];
    try {
      const qfRes = await sql.query(`
        SELECT qfValue, date 
        FROM DailyProductionIdleTimeQFvalues 
        ORDER BY date DESC, id DESC
      `);
      qfHistory = qfRes.recordset || [];
    } catch (e) {
      console.error("DailyProductionIdleTimeQFvalues table error or not found:", e.message);
    }

    const request = new sql.Request();
    request.input('fromDate', sql.NVarChar(50), cleanFrom);
    request.input('toDate', sql.NVarChar(50), cleanTo);

    let query = `
      SELECT * FROM ${TABLE} 
      WHERE ReportDate >= CONVERT(date, @fromDate)
        AND ReportDate <= CONVERT(date, @toDate)
    `;

    const parsedShop = validShopId(shopId);
    if (parsedShop) {
      request.input('machineShop', sql.Int, parsedShop);
      query += ' AND MachineShop = @machineShop';
    }
    if (lineCode) {
      request.input('lineCode', sql.NVarChar(50), lineCode);
      query += ' AND LineCode = @lineCode';
    }
    query += ' ORDER BY ReportDate ASC, LineCode ASC, Id ASC';

    const result = await request.query(query);
    const records = result.recordset || [];

    if (records.length === 0) {
      return res.status(404).send('No records found for the selected date range.');
    }

    // Group records by ReportDate
    const groupedMap = new Map();
    records.forEach(r => {
      const dateKey = cleanDateStr(r.ReportDate);
      if (!groupedMap.has(dateKey)) {
        groupedMap.set(dateKey, []);
      }
      groupedMap.get(dateKey).push(r);
    });

    const dateGroups = Array.from(groupedMap.entries());

    const doc = new PDFDocument({
      margin: 20,
      size: 'A4',
      layout: 'landscape',
      bufferPages: true,
      autoPageBreak: false
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Daily_Production_Idle_Time_${cleanFrom}_to_${cleanTo}.pdf`);
    doc.pipe(res);

    const startX = 20;
    const totalWidth = doc.page.width - 40; // ~801.89pt landscape width
    const pageBottom = doc.page.height - 20;
    const topMargin = 20;
    const rowH = 11.2;
    const fontSize = 6.8;

    const drawCell = (x, y, w, h, text, isBold = false, bg = null, align = 'center') => {
      if (bg) doc.rect(x, y, w, h).fillAndStroke(bg, 'black');
      else doc.rect(x, y, w, h).stroke();

      doc.fillColor('black')
        .font(isBold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(fontSize)
        .text(String(text != null ? text : '-'), x + 2, y + 2.5, { width: w - 4, align });
    };

    const drawPartNameCell = (x, y, w, h, text) => {
      doc.rect(x, y, w, h).stroke();
      const str = String(text != null ? text : '-');

      let fSize = 6.5;
      if (str.length > 28) fSize = 5.2;
      if (str.length > 40) fSize = 4.5;

      doc.fillColor('black')
        .font('Helvetica-Bold')
        .fontSize(fSize)
        .text(str, x + 2, y + 2, {
          width: w - 4,
          height: h - 3,
          align: 'center',
          ellipsis: true
        });
    };

    const computeGroupHeight = () => {
      return 32 + (3 * rowH + 14) + (18 * rowH) + (5 * rowH) + 35;
    };

    const renderDateGroup = (dateKey, dateRecords, groupY) => {
      const displayDate = formatDisplayDate(dateKey);
      const first = dateRecords[0];

      // 🔥 2. RESOLVE EFFECTIVE QF VALUE FOR THIS SPECIFIC PAGE DATE
      const currentPageQfValue = resolveEffectiveQf(qfHistory, dateKey);

      // Header Box (32pt)
      doc.lineWidth(0.8).strokeColor('black');
      doc.rect(startX, groupY, 90, 32).stroke();

      const logoPath = path.join(__dirname, 'logo.jpg');
      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, startX + 5, groupY + 4, { width: 80, height: 24, fit: [80, 24], align: 'center', valign: 'center' });
      } else {
        doc.font('Helvetica-Bold').fontSize(10).fillColor('black')
          .text('SAKTHI\nAUTO', startX, groupY + 7, { width: 90, align: 'center' });
      }

      const titleW = totalWidth - 90 - 180;
      doc.rect(startX + 90, groupY, titleW, 32).stroke();
      doc.font('Helvetica-Bold').fontSize(11).fillColor('black')
        .text('DAILY PRODUCTION & IDLE TIME REPORT (MACHINE SHOP)', startX + 90, groupY + 11, {
          width: titleW,
          align: 'center'
        });

      const distinctLines = [...new Set(dateRecords.map((r) => r.LineCode).filter(Boolean))].join(', ');
      doc.rect(startX + totalWidth - 180, groupY, 180, 32).stroke();
      doc.font('Helvetica-Bold').fontSize(8).fillColor('black')
        .text(`LINE: ${distinctLines || 'ALL'}`, startX + totalWidth - 180, groupY + 6, {
          width: 180,
          align: 'center'
        });
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor('black')
        .text(`DATE: ${displayDate} | MS: ${shopId || first.MachineShop || 3}`, startX + totalWidth - 180, groupY + 18, {
          width: 180,
          align: 'center'
        });

      let curY = groupY + 36;
      const numCols = dateRecords.length;
      const colW = Math.min(130, (totalWidth - 150) / Math.max(1, numCols));
      const descW = totalWidth - colW * numCols;
      const shiftW = colW / 4;

      doc.lineWidth(0.5).strokeColor('black');
      const colX = (idx) => startX + descW + idx * colW;

      // Table Header Rows
      // 1. LINE CODE
      drawCell(startX, curY, descW, rowH, 'LINE CODE', true, '#f0f0f0', 'left');
      dateRecords.forEach((rec, idx) => drawCell(colX(idx), curY, colW, rowH, rec.LineCode || '-', true, '#f0f0f0'));
      curY += rowH;

      // 2. PART NAME
      const partRowH = 14;
      drawCell(startX, curY, descW, partRowH, 'PART NAME', true, '#ffffff', 'left');
      dateRecords.forEach((rec, idx) => drawPartNameCell(colX(idx), curY, colW, partRowH, rec.PartName || '-'));
      curY += partRowH;

      // 3. ABS / NABS
      drawCell(startX, curY, descW, rowH, 'ABS / NABS', true, '#ffffff', 'left');
      dateRecords.forEach((rec, idx) => drawCell(colX(idx), curY, colW, rowH, rec.BrakeType || '-', false, '#ffffff'));
      curY += rowH;

      // 4. SHIFT PARAMETERS
      drawCell(startX, curY, descW, rowH, 'SHIFT DETAILS / PARAMETERS', true, '#f0f0f0', 'left');
      dateRecords.forEach((rec, idx) => {
        ['I', 'II', 'III', 'T'].forEach((sh, shIdx) => {
          drawCell(colX(idx) + shIdx * shiftW, curY, shiftW, rowH, sh, true, sh === 'T' ? '#e5e7eb' : '#f9fafb');
        });
      });
      curY += rowH;

      // Data Rows
      const drawShiftDataRow = (title, getVals, isBold = false, bgColor = '#ffffff') => {
        drawCell(startX, curY, descW, rowH, title, isBold, bgColor, 'left');

        dateRecords.forEach((rec, idx) => {
          const vals = getVals(rec).map((v) => (v != null && v !== '' ? parseFloat(v) : 0));
          const total = vals[0] + vals[1] + vals[2];

          [vals[0], vals[1], vals[2], total].forEach((val, shIdx) => {
            drawCell(
              colX(idx) + shIdx * shiftW,
              curY,
              shiftW,
              rowH,
              val !== 0 ? String(val) : '-',
              isBold || shIdx === 3,
              shIdx === 3 ? '#e5e7eb' : bgColor
            );
          });
        });

        curY += rowH;
      };

      drawShiftDataRow('CAPACITY QTY IN SETS', (r) => [r.Capacity_Shift1, r.Capacity_Shift2, r.Capacity_Shift3], true, '#f3f4f6');
      drawShiftDataRow('ACTUAL PROD QTY (LH)', (r) => [r.ActualProd_LH_Shift1, r.ActualProd_LH_Shift2, r.ActualProd_LH_Shift3]);
      drawShiftDataRow('ACTUAL PROD QTY (RH)', (r) => [r.ActualProd_RH_Shift1, r.ActualProd_RH_Shift2, r.ActualProd_RH_Shift3]);
      drawShiftDataRow('NO OF MANPOWER (UTILIZED)', (r) => [r.Manpower_Shift1, r.Manpower_Shift2, r.Manpower_Shift3], false, '#f9fafb');

      LOSS_REASONS.forEach((loss) => {
        drawShiftDataRow(
          `${loss.id}. [${loss.category}] ${loss.name}`,
          (r) => [r[`Loss${loss.id}_Shift1`], r[`Loss${loss.id}_Shift2`], r[`Loss${loss.id}_Shift3`]]
        );
      });

      const calcTotalLossRec = (r, shift) =>
        LOSS_IDS.reduce((sum, i) => sum + (r[`Loss${i}_Shift${shift}`] || 0), 0);

      drawShiftDataRow(
        'TOTAL LOSS',
        (r) => [calcTotalLossRec(r, 1), calcTotalLossRec(r, 2), calcTotalLossRec(r, 3)],
        true,
        '#e5e7eb'
      );

      // Signatures
      const signH = rowH * 3;
      drawCell(startX, curY, descW, signH, 'SECTION INCHARGE SIGN (APPROVED BY SECTION INCHARGE)', true, '#f3f4f6', 'left');
      dateRecords.forEach((rec, idx) => {
        const x = colX(idx);
        doc.rect(x, curY, colW, signH).stroke();
        [
          ['I', rec.ShiftInchargeSign_Shift1],
          ['II', rec.ShiftInchargeSign_Shift2],
          ['III', rec.ShiftInchargeSign_Shift3]
        ].forEach(([label, v], i) => {
          doc.fillColor(v ? '#16a34a' : '#6b7280')
            .font('Helvetica-Bold')
            .fontSize(5.8)
            .text(`${label}: ${v ? String(v).toUpperCase() : '-'}`, x + 2, curY + 2.5 + i * rowH, {
              width: colW - 4,
              lineBreak: false
            });
        });
      });
      curY += signH;

      const peH = rowH * 3;
      drawCell(startX, curY, descW, peH, 'SHIFT OFFICER SIGN (PE)', true, '#f3f4f6', 'left');
      dateRecords.forEach((rec, idx) => {
        const x = colX(idx);
        doc.rect(x, curY, colW, peH).stroke();

        [
          ['I', rec.SignPE_Shift1, rec.assignedPe_Shift1],
          ['II', rec.SignPE_Shift2, rec.assignedPe_Shift2],
          ['III', rec.SignPE_Shift3, rec.assignedPe_Shift3]
        ].forEach(([label, sig, assigned], i) => {
          let statusText = '-';
          let color = '#6b7280';

          if (sig && !isPendingSign(sig)) {
            const name = String(sig).replace('Approved (', '').replace(')', '').trim();
            statusText = `${label}: Approved. ${name.toUpperCase()}`;
            color = '#16a34a';
          } else if (assigned) {
            statusText = `${label}: PEND [${String(assigned).toUpperCase()}]`;
            color = '#dc2626';
          } else {
            statusText = `${label}: -`;
          }

          doc.fillColor(color)
            .font('Helvetica-Bold')
            .fontSize(5.2)
            .text(statusText, x + 2, curY + 2.5 + i * rowH, { width: colW - 4, lineBreak: false });
        });
      });
      curY += peH;

      // Notes
      doc.lineWidth(0.5).strokeColor('black');
      doc.rect(startX, curY, totalWidth, 20).stroke();
      doc.fillColor('black').font('Helvetica-Bold').fontSize(6.5)
        .text('Notes: 1. Tool change losses above 20 mins only. 2. Verify and record parameters during set-up change.', startX + 4, curY + 6);

      curY += 20;
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#374151')
        .text(currentPageQfValue, startX, curY + 4, { align: 'left' });

      return curY + 16;
    };

    // Render entries sequentially, fitting dynamic groups onto landscape pages
    let currentY = topMargin;
    let isFirstOnPage = true;

    dateGroups.forEach(([dateKey, dateRecords]) => {
      const groupHeight = computeGroupHeight();

      if (!isFirstOnPage && (currentY + groupHeight > pageBottom)) {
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

      const endY = renderDateGroup(dateKey, dateRecords, currentY);
      currentY = endY + 8;
      isFirstOnPage = false;
    });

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
// 10. PDF REPORT - SINGLE ENTRY / DAY (used by PE approval dashboard)
// Query: date, [lineCode], [shopId]
// ============================================================
const generateIdleTimeDayReport = async (req, res) => {
  try {
    const { shopId, date, lineCode } = req.query;
    if (!date) {
      return res.status(400).json({ error: 'date is required' });
    }

    const cleanDate = cleanDateStr(date);

    // 🔥 1. FETCH FULL QF VALUE HISTORY DIRECTLY FROM DEDICATED TABLE
    let qfHistory = [];
    try {
      const qfRes = await sql.query(`
        SELECT qfValue, date 
        FROM DailyProductionIdleTimeQFvalues 
        ORDER BY date DESC, id DESC
      `);
      qfHistory = qfRes.recordset || [];
    } catch (e) {
      console.error("DailyProductionIdleTimeQFvalues table error or not found:", e.message);
    }

    // 🔥 2. RESOLVE EFFECTIVE QF VALUE FOR THIS SPECIFIC REPORT DATE
    const currentPageQfValue = resolveEffectiveQf(qfHistory, cleanDate);

    const request = new sql.Request();
    request.input('reportDate', sql.NVarChar(50), cleanDate);

    let query = `
      SELECT * FROM ${TABLE} 
      WHERE ReportDate = CONVERT(date, @reportDate)
    `;

    const parsedShop = validShopId(shopId);
    if (parsedShop) {
      request.input('machineShop', sql.Int, parsedShop);
      query += ' AND MachineShop = @machineShop';
    }
    if (lineCode) {
      request.input('lineCode', sql.NVarChar(50), lineCode);
      query += ' AND LineCode = @lineCode';
    }
    query += ' ORDER BY LineCode ASC, Id ASC';

    const result = await request.query(query);
    const records = result.recordset || [];

    if (records.length === 0) {
      return res.status(404).json({ error: 'No records found for the selected date.' });
    }

    const doc = new PDFDocument({
      margin: 20,
      size: 'A4',
      layout: 'landscape',
      bufferPages: true,
      autoPageBreak: false
    });

    const filename = lineCode
      ? `Daily_Production_Idle_Time_${lineCode}_${cleanDate}.pdf`
      : `Daily_Production_Idle_Time_${cleanDate}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename=${filename}`);
    doc.pipe(res);

    const startX = 20;
    const totalWidth = doc.page.width - 40;
    const topMargin = 20;
    const rowH = 11.2;
    const fontSize = 6.8;

    const drawCell = (x, y, w, h, text, isBold = false, bg = null, align = 'center') => {
      if (bg) doc.rect(x, y, w, h).fillAndStroke(bg, 'black');
      else doc.rect(x, y, w, h).stroke();

      doc.fillColor('black')
        .font(isBold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(fontSize)
        .text(String(text != null ? text : '-'), x + 2, y + 2.5, { width: w - 4, align });
    };

    const drawPartNameCell = (x, y, w, h, text) => {
      doc.rect(x, y, w, h).stroke();
      const str = String(text != null ? text : '-');

      let fSize = 6.5;
      if (str.length > 28) fSize = 5.2;
      if (str.length > 40) fSize = 4.5;

      doc.fillColor('black')
        .font('Helvetica-Bold')
        .fontSize(fSize)
        .text(str, x + 2, y + 2, {
          width: w - 4,
          height: h - 3,
          align: 'center',
          ellipsis: true
        });
    };

    const first = records[0];
    const displayDate = formatDisplayDate(first.ReportDate);

    // Header Box (32pt)
    doc.lineWidth(0.8).strokeColor('black');
    doc.rect(startX, topMargin, 90, 32).stroke();

    const logoPath = path.join(__dirname, 'logo.jpg');
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, startX + 5, topMargin + 4, { width: 80, height: 24, fit: [80, 24], align: 'center', valign: 'center' });
    } else {
      doc.font('Helvetica-Bold').fontSize(10).fillColor('black')
        .text('SAKTHI\nAUTO', startX, topMargin + 7, { width: 90, align: 'center' });
    }

    const titleW = totalWidth - 90 - 180;
    doc.rect(startX + 90, topMargin, titleW, 32).stroke();
    doc.font('Helvetica-Bold').fontSize(11).fillColor('black')
      .text('DAILY PRODUCTION & IDLE TIME REPORT (MACHINE SHOP)', startX + 90, topMargin + 11, {
        width: titleW,
        align: 'center'
      });

    const distinctLines = [...new Set(records.map((r) => r.LineCode).filter(Boolean))].join(', ');
    doc.rect(startX + totalWidth - 180, topMargin, 180, 32).stroke();
    doc.font('Helvetica-Bold').fontSize(8).fillColor('black')
      .text(`LINE: ${distinctLines || 'ALL'}`, startX + totalWidth - 180, topMargin + 6, {
        width: 180,
        align: 'center'
      });
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('black')
      .text(`DATE: ${displayDate} | MS: ${shopId || first.MachineShop || 3}`, startX + totalWidth - 180, topMargin + 18, {
        width: 180,
        align: 'center'
      });

    let curY = topMargin + 36;
    const numCols = records.length;
    const colW = Math.min(130, (totalWidth - 150) / Math.max(1, numCols));
    const descW = totalWidth - colW * numCols;
    const shiftW = colW / 4;

    doc.lineWidth(0.5).strokeColor('black');
    const colX = (idx) => startX + descW + idx * colW;

    // Table Header Rows
    // 1. LINE CODE
    drawCell(startX, curY, descW, rowH, 'LINE CODE', true, '#f0f0f0', 'left');
    records.forEach((rec, idx) => drawCell(colX(idx), curY, colW, rowH, rec.LineCode || '-', true, '#f0f0f0'));
    curY += rowH;

    // 2. PART NAME
    const partRowH = 14;
    drawCell(startX, curY, descW, partRowH, 'PART NAME', true, '#ffffff', 'left');
    records.forEach((rec, idx) => drawPartNameCell(colX(idx), curY, colW, partRowH, rec.PartName || '-'));
    curY += partRowH;

    // 3. ABS / NABS
    drawCell(startX, curY, descW, rowH, 'ABS / NABS', true, '#ffffff', 'left');
    records.forEach((rec, idx) => drawCell(colX(idx), curY, colW, rowH, rec.BrakeType || '-', false, '#ffffff'));
    curY += rowH;

    // 4. SHIFT PARAMETERS
    drawCell(startX, curY, descW, rowH, 'SHIFT DETAILS / PARAMETERS', true, '#f0f0f0', 'left');
    records.forEach((rec, idx) => {
      ['I', 'II', 'III', 'T'].forEach((sh, shIdx) => {
        drawCell(colX(idx) + shIdx * shiftW, curY, shiftW, rowH, sh, true, sh === 'T' ? '#e5e7eb' : '#f9fafb');
      });
    });
    curY += rowH;

    // Data Rows Helper
    const drawShiftDataRow = (title, getVals, isBold = false, bgColor = '#ffffff') => {
      drawCell(startX, curY, descW, rowH, title, isBold, bgColor, 'left');

      records.forEach((rec, idx) => {
        const vals = getVals(rec).map((v) => (v != null && v !== '' ? parseFloat(v) : 0));
        const total = vals[0] + vals[1] + vals[2];

        [vals[0], vals[1], vals[2], total].forEach((val, shIdx) => {
          drawCell(
            colX(idx) + shIdx * shiftW,
            curY,
            shiftW,
            rowH,
            val !== 0 ? String(val) : '-',
            isBold || shIdx === 3,
            shIdx === 3 ? '#e5e7eb' : bgColor
          );
        });
      });

      curY += rowH;
    };

    drawShiftDataRow('CAPACITY QTY IN SETS', (r) => [r.Capacity_Shift1, r.Capacity_Shift2, r.Capacity_Shift3], true, '#f3f4f6');
    drawShiftDataRow('ACTUAL PROD QTY (LH)', (r) => [r.ActualProd_LH_Shift1, r.ActualProd_LH_Shift2, r.ActualProd_LH_Shift3]);
    drawShiftDataRow('ACTUAL PROD QTY (RH)', (r) => [r.ActualProd_RH_Shift1, r.ActualProd_RH_Shift2, r.ActualProd_RH_Shift3]);
    drawShiftDataRow('NO OF MANPOWER (UTILIZED)', (r) => [r.Manpower_Shift1, r.Manpower_Shift2, r.Manpower_Shift3], false, '#f9fafb');

    LOSS_REASONS.forEach((loss) => {
      drawShiftDataRow(
        `${loss.id}. [${loss.category}] ${loss.name}`,
        (r) => [r[`Loss${loss.id}_Shift1`], r[`Loss${loss.id}_Shift2`], r[`Loss${loss.id}_Shift3`]]
      );
    });

    const calcTotalLossRec = (r, shift) =>
      LOSS_IDS.reduce((sum, i) => sum + (r[`Loss${i}_Shift${shift}`] || 0), 0);

    drawShiftDataRow(
      'TOTAL LOSS',
      (r) => [calcTotalLossRec(r, 1), calcTotalLossRec(r, 2), calcTotalLossRec(r, 3)],
      true,
      '#e5e7eb'
    );

    // Signatures
    const signH = rowH * 3;
    drawCell(startX, curY, descW, signH, 'SECTION INCHARGE SIGN (APPROVED BY SECTION INCHARGE)', true, '#f3f4f6', 'left');
    records.forEach((rec, idx) => {
      const x = colX(idx);
      doc.rect(x, curY, colW, signH).stroke();
      [
        ['I', rec.ShiftInchargeSign_Shift1],
        ['II', rec.ShiftInchargeSign_Shift2],
        ['III', rec.ShiftInchargeSign_Shift3]
      ].forEach(([label, v], i) => {
        doc.fillColor(v ? '#16a34a' : '#6b7280')
          .font('Helvetica-Bold')
          .fontSize(5.8)
          .text(`${label}: ${v ? String(v).toUpperCase() : '-'}`, x + 2, curY + 2.5 + i * rowH, {
            width: colW - 4,
            lineBreak: false
          });
      });
    });
    curY += signH;

    const peH = rowH * 3;
    drawCell(startX, curY, descW, peH, 'SHIFT OFFICER SIGN (PE)', true, '#f3f4f6', 'left');
    records.forEach((rec, idx) => {
      const x = colX(idx);
      doc.rect(x, curY, colW, peH).stroke();

      [
        ['I', rec.SignPE_Shift1, rec.assignedPe_Shift1],
        ['II', rec.SignPE_Shift2, rec.assignedPe_Shift2],
        ['III', rec.SignPE_Shift3, rec.assignedPe_Shift3]
      ].forEach(([label, sig, assigned], i) => {
        let statusText = '-';
        let color = '#6b7280';

        if (sig && !isPendingSign(sig)) {
          const name = String(sig).replace('Approved (', '').replace(')', '').trim();
          statusText = `${label}: APP. ${name.toUpperCase()}`;
          color = '#16a34a';
        } else if (assigned) {
          statusText = `${label}: PEND [${String(assigned).toUpperCase()}]`;
          color = '#dc2626';
        } else {
          statusText = `${label}: -`;
        }

        doc.fillColor(color)
          .font('Helvetica-Bold')
          .fontSize(5.2)
          .text(statusText, x + 2, curY + 2.5 + i * rowH, { width: colW - 4, lineBreak: false });
      });
    });
    curY += peH;

    // Notes
    doc.lineWidth(0.5).strokeColor('black');
    doc.rect(startX, curY, totalWidth, 20).stroke();
    doc.fillColor('black').font('Helvetica-Bold').fontSize(6.5)
      .text('Notes: 1. Tool change losses above 20 mins only. 2. Verify and record parameters during set-up change.', startX + 4, curY + 6);

    curY += 20;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#374151')
      .text(currentPageQfValue, startX, curY + 4, { align: 'left' });

    doc.end();
  } catch (err) {
    console.error('Single-day Idle Time PDF generation error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'PDF generation failed' });
    } else {
      res.end();
    }
  }
};

// ============================================================
// 11. GET QF HISTORY FOR DYNAMIC FRONTEND DISPLAY
// ============================================================
const getDailyProductionIdleTimeQfHistory = async (req, res) => {
  try {
    const qfRes = await sql.query(`
      SELECT qfValue, date 
      FROM DailyProductionIdleTimeQFvalues 
      ORDER BY date DESC, id DESC
    `);
    res.status(200).json(qfRes.recordset || []);
  } catch (err) {
    console.error("Error fetching QF history:", err);
    res.status(500).json({ error: "Failed to fetch QF history" });
  }
};

// ============================================================
// 12. ADMIN: GET RECORDS FOR FORM EDITOR
// ============================================================
const getAdminIdleTimeRecords = async (req, res) => {
  try {
    const { shopId, date, lineCode } = req.query;
    const parsedShopId = validShopId(shopId);
    const reportDate = cleanDateStr(date);

    if (!parsedShopId || !reportDate || !lineCode) {
      return res.status(400).json({ error: 'shopId, date, and lineCode are required' });
    }

    const request = new sql.Request();
    request.input('machineShop', sql.Int, parsedShopId);
    request.input('reportDate', sql.NVarChar(50), reportDate);
    request.input('lineCode', sql.NVarChar(50), lineCode);

    const result = await request.query(`
      SELECT * FROM ${TABLE}
      WHERE MachineShop = @machineShop
        AND ReportDate = CONVERT(date, @reportDate)
        AND LineCode = @lineCode
      ORDER BY Id ASC
    `);

    const s = (v) => (v != null ? String(v) : '');

    const records = (result.recordset || []).map((r) => ({
      key: r.Id,
      id: r.Id,
      checklistDate: cleanDateStr(r.ReportDate),
      lineCode: r.LineCode || '',
      machineNo: r.LineCode || '-',
      partName: r.PartName || '',
      brakeType: r.BrakeType || '',
      capacity: {
        shift1: s(r.Capacity_Shift1),
        shift2: s(r.Capacity_Shift2),
        shift3: s(r.Capacity_Shift3)
      },
      actualProd: {
        lh: {
          shift1: s(r.ActualProd_LH_Shift1),
          shift2: s(r.ActualProd_LH_Shift2),
          shift3: s(r.ActualProd_LH_Shift3)
        },
        rh: {
          shift1: s(r.ActualProd_RH_Shift1),
          shift2: s(r.ActualProd_RH_Shift2),
          shift3: s(r.ActualProd_RH_Shift3)
        }
      },
      manpower: {
        shift1: s(r.Manpower_Shift1),
        shift2: s(r.Manpower_Shift2),
        shift3: s(r.Manpower_Shift3)
      },
      signatures: {
        shift1: r.ShiftInchargeSign_Shift1 || '',
        shift2: r.ShiftInchargeSign_Shift2 || '',
        shift3: r.ShiftInchargeSign_Shift3 || ''
      },
      assignedPe: {
        shift1: r.assignedPe_Shift1 || '',
        shift2: r.assignedPe_Shift2 || '',
        shift3: r.assignedPe_Shift3 || ''
      },
      peSign: {
        shift1: r.SignPE_Shift1 || '',
        shift2: r.SignPE_Shift2 || '',
        shift3: r.SignPE_Shift3 || ''
      },
      items: LOSS_REASONS.map((loss) => ({
        id: loss.id,
        category: loss.category,
        name: loss.name,
        shift1: s(r[`Loss${loss.id}_Shift1`]),
        shift2: s(r[`Loss${loss.id}_Shift2`]),
        shift3: s(r[`Loss${loss.id}_Shift3`])
      }))
    }));

    return res.status(200).json(records);
  } catch (err) {
    console.error('Error fetching admin idle time records:', err);
    return res.status(500).json({ error: 'Failed to fetch idle time records' });
  }
};

// ============================================================
// 13. ADMIN: UPDATE RECORD FROM FORM EDITOR
// ============================================================
const updateAdminIdleTimeRecord = async (req, res) => {
  try {
    const {
      id,
      brakeType,
      capacity,
      actualProd,
      manpower,
      signatures,
      assignedPe,
      peSign,
      items
    } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'Record id is required' });
    }

    const request = new sql.Request();
    request.input('id', sql.Int, toInt(id));
    request.input('BrakeType', sql.NVarChar(20), String(brakeType || '').trim());

    const setClauses = ['BrakeType = @BrakeType'];

    SHIFT_NUMS.forEach((n) => {
      const k = `shift${n}`;
      request.input(`Capacity_Shift${n}`, sql.Int, toInt(capacity?.[k]));
      request.input(`ActualProd_LH_Shift${n}`, sql.Int, toInt(actualProd?.lh?.[k]));
      request.input(`ActualProd_RH_Shift${n}`, sql.Int, toInt(actualProd?.rh?.[k]));
      request.input(`Manpower_Shift${n}`, sql.Int, toInt(manpower?.[k]));
      request.input(`ShiftInchargeSign_Shift${n}`, sql.NVarChar(100), String(signatures?.[k] || '').trim());
      request.input(`assignedPe_Shift${n}`, sql.NVarChar(100), String(assignedPe?.[k] || '').trim());
      request.input(`SignPE_Shift${n}`, sql.NVarChar(100), String(peSign?.[k] || '').trim());

      setClauses.push(
        `Capacity_Shift${n} = @Capacity_Shift${n}`,
        `ActualProd_LH_Shift${n} = @ActualProd_LH_Shift${n}`,
        `ActualProd_RH_Shift${n} = @ActualProd_RH_Shift${n}`,
        `Manpower_Shift${n} = @Manpower_Shift${n}`,
        `ShiftInchargeSign_Shift${n} = @ShiftInchargeSign_Shift${n}`,
        `assignedPe_Shift${n} = @assignedPe_Shift${n}`,
        `SignPE_Shift${n} = @SignPE_Shift${n}`
      );
    });

    (items || []).forEach((item) => {
      const lossId = toInt(item.id);
      if (!lossId) return;
      SHIFT_NUMS.forEach((n) => {
        const param = `Loss${lossId}_Shift${n}`;
        request.input(param, sql.Float, toFloat(item[`shift${n}`]));
        setClauses.push(`${param} = @${param}`);
      });
    });

    const result = await request.query(`
      UPDATE ${TABLE}
      SET ${setClauses.join(', ')}
      WHERE Id = @id
    `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ error: 'Record not found' });
    }

    return res.status(200).json({ message: 'Record updated successfully' });
  } catch (err) {
    console.error('Error updating admin idle time record:', err);
    return res.status(500).json({ error: 'Failed to update idle time record' });
  }
};
// ============================================================
// EXPORTS
// ============================================================
module.exports = {
  getMachineShopDetails,
  getPartQuantities,
  getPEUsers,
  getPartTraceability,
  getDailyProductionIdleTime,
  saveDailyProductionIdleTime,
  getPendingPEIdleTimeData,
  signPEApproval,
  generateIdleTimeReport,
  generateIdleTimeDayReport,
  getDailyProductionIdleTimeQfHistory,
  getAdminIdleTimeRecords,
  updateAdminIdleTimeRecord
};