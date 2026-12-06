const sql = require('../db');
const jwt = require('jsonwebtoken');

// Roles a General Manager can inspect (the users who fill / approve forms)
const ALLOWED_ROLES = ['shiftincharge', 'productengineer', 'hof', 'hod'];

// Fallback machine shop list if it cannot be read from the database.
// Override with env var, e.g. GM_SHOP_IDS=1,2,3,4
const FALLBACK_SHOPS = (process.env.GM_SHOP_IDS || '1,2,3,4,5')
    .split(',')
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !Number.isNaN(n));

const SHOP_COL_NAMES = ['machineshop', 'shopid', 'machine_shop'];

// ============================================================
// Role guard: only generalManager may use these routes.
// Mount AFTER your auth middleware so req.user exists.
// ============================================================
// Roles accepted as General Manager (your DB stores it as "gm")
const GM_ROLES = ['gm', 'generalmanager'];
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_2026';

const requireGeneralManager = (req, res, next) => {
    // Works with or without verifyToken mounted before it
    if (!req.user) {
        try {
            const header = req.headers['authorization'] || '';
            req.user = jwt.verify(header.split(' ')[1], JWT_SECRET);
        } catch (err) {
            return res.status(401).json({ error: 'Invalid or missing token' });
        }
    }
    const u = req.user || {};
    const raw = u.role || u.userRole || u.user_role || u.Role || '';
    const role = String(raw).toLowerCase().replace(/[\s._-]/g, '');
    if (!GM_ROLES.includes(role)) {
        console.warn('[general-manager] 403: token payload =', JSON.stringify(u));
        return res.status(403).json({ error: `General Manager access only (your role: "${raw || 'none'}")` });
    }
    next();
};

// Finds the shop column of MachineShopUsers (if it has one)
const getUserShopColumn = async () => {
    const r = await new sql.Request().query(`
        SELECT COLUMN_NAME
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = 'MachineShopUsers'
    `);
    const found = (r.recordset || []).find((c) => SHOP_COL_NAMES.includes(c.COLUMN_NAME.toLowerCase()));
    return found ? found.COLUMN_NAME : null;
};

// ============================================================
// GET USERS (shift incharge / product engineer / HOF / HOD) for a shop
// ============================================================
const getSupervisedUsers = async (req, res) => {
    try {
        const parsedShop = req.query.shopId ? parseInt(req.query.shopId, 10) : null;
        const shopCol = await getUserShopColumn();

        const request = new sql.Request();
        let shopCond = '';
        if (shopCol && parsedShop !== null && !Number.isNaN(parsedShop)) {
            request.input('shopId', sql.NVarChar(50), String(parsedShop));
            shopCond = ` AND CAST([${shopCol}] AS NVARCHAR(50)) = @shopId`;
        }

        const result = await request.query(`
            SELECT id, username, LOWER(LTRIM(RTRIM(role))) AS role
            FROM dbo.MachineShopUsers
            WHERE LOWER(LTRIM(RTRIM(role))) IN ('shiftincharge', 'productengineer', 'hof', 'hod')
            ${shopCond}
            ORDER BY
                CASE LOWER(LTRIM(RTRIM(role)))
                    WHEN 'shiftincharge' THEN 1
                    WHEN 'productengineer' THEN 2
                    WHEN 'hof' THEN 3
                    WHEN 'hod' THEN 4
                    ELSE 5
                END,
                username ASC
        `);
        res.status(200).json(result.recordset || []);
    } catch (err) {
        console.error('Error fetching supervised users:', err);
        res.status(500).json({ error: 'Failed to fetch supervised users' });
    }
};

// ============================================================
// FORM CONFIG (same forms as Shift Manager)
//   table      : SQL table to read
//   dateCands  : date column(s) to match against the selected date
//   dedupeBy   : one printed report covers many rows -> keep one row per combination
// ============================================================
const FORMS = {
    dailyProduction:       { label: 'Daily Production Report',          table: 'DailyProductionReport',          dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    significantEvents:     { label: 'Significant Event Record',         table: 'SignificantEventRecord',         dateCands: ['recordDate', 'date', 'eventDate'], dedupeBy: ['lineCode', 'mcNo', 'shift'] },
    eightDReports:         { label: '8D Problem Solving Report',        table: 'EightDProblemSolvingReport',     dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    jobSetupVerifications: { label: 'Job Setup Verification',           table: 'JobSetupVerification',           dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    operatorObservations:  { label: 'Operator Observation Sheet',       table: 'OperatorObservationSheet',       dateCands: ['testDate', 'date', 'createdAt', 'created_at'] },
    lpaBottomLevel:        { label: 'Layered Process Audit (Bottom)',   table: 'LayeredProcessAuditBottomLevel', dateCands: ['checkDate', 'date', 'auditDate'], dedupeBy: ['lineCode'] },

    airGapSensor:          { label: 'Air Gap Sensor Check Sheet',       table: 'AirGapSensorCheckSheet',         dateCands: ['checkDate'],     dedupeBy: ['lineCode'] },
    toolChange:            { label: 'Tool Change Record',               table: 'ToolChangeRecord',               dateCands: ['checkDate'],     dedupeBy: ['lineCode'] },
    breakdownIntimation:   { label: 'Breakdown Intimation Report',      table: 'BreakdownIntimationReport',      dateCands: ['reportDate'],    dedupeBy: ['lineCode'] },
    competencyEvaluation:  { label: 'Competency Evaluation Form',       table: 'CompetencyEvaluationForm',       dateCands: ['evalDate'],      dedupeBy: ['employeeNo'] },
    competencyExam:        { label: 'Competency Qualification Exam',    table: 'CompetencyQualificationExam',    dateCands: ['examDate'],      dedupeBy: ['employeeNo', 'line'] },
    correctiveAction:      { label: 'Corrective Action Register',       table: 'CorrectiveActionRegister',       dateCands: ['recordDate'],    dedupeBy: [] },
    idleTime:              { label: 'Daily Production & Idle Time',     table: 'DailyProductionIdleTimeReport',  dateCands: ['ReportDate'],    dedupeBy: ['LineCode'] },
    errorProofing:         { label: 'Error Proofing Check Sheet',       table: 'ErrorProofingCheckSheet',        dateCands: ['checkDate'],     dedupeBy: [] },
    fourMChange:           { label: '4M Change Monitoring Check Sheet', table: 'FourMChangeMonitoring',          dateCands: ['dateShift'],     dedupeBy: [] },
    preOperation:          { label: 'Pre-Operation Checklist',          table: 'PreOperationChecklist',          dateCands: ['checklistDate'], dedupeBy: [] },

    operatorObservationPlan: { label: 'Operator Observation Plan',      table: 'OperatorObservationPlan',        dateCands: ['planDateTime'],  dedupeBy: ['empNo'] },
    operatorAllotment:     { label: 'Operator Allotment Sheet',         table: 'OperatorAllotmentSheet',         dateCands: ['recordDate'],    dedupeBy: ['lineCode'] },
    robotControls:         { label: 'Robot Controls Verification',      table: 'RobotControlsVerificationCheckSheet', dateCands: ['checkDate'], dedupeBy: ['lineCode', 'machineNo'] },
    robotManual:           { label: 'Robot Manual Transition',          table: 'RobotManualTransitionCheckSheet', dateCands: ['checkDate'],    dedupeBy: ['lineCode', 'shift'] },

    jigFixtureIssue:       { label: 'Jig & Fixture Issue Intimation',   table: 'JigFixtureIssueIntimation',      dateCands: ['reportDate'],    dedupeBy: [] }
};

const CHAR_TYPES = ['varchar', 'nvarchar', 'char', 'nchar', 'text', 'ntext'];
const DATE_TYPES = ['date', 'datetime', 'datetime2', 'smalldatetime', 'datetimeoffset'];

// Columns that probably hold a person's name or login.
// This already covers filled-by AND approval signatures (incharge, hof, hod, engineer, approved, verified ...)
const NAME_LIKE = /(name|by$|^sign|signature|incharge|in_charge|engineer|supervisor|auditor|evaluator|evaluated|assigned|prepared|approved|approver|approval|verified|user|owner|manager|hof|hod|prodn|qc|^pe$)/i;
// Columns that contain "name" but are NOT a person
const NOT_PERSON = /^(part|line|customer|event|machine|operation|error|tool|shift)_?(name|no|code|number|desc\w*)?$/i;

const normJs = (s) => String(s || '').toLowerCase().replace(/[\s._-]/g, '');
const normSql = (col) =>
    `LOWER(REPLACE(REPLACE(REPLACE(REPLACE(ISNULL(CAST([${col}] AS NVARCHAR(MAX)), ''), ' ', ''), '.', ''), '_', ''), '-', ''))`;

const dateExpr = (c) => {
    if (DATE_TYPES.includes(c.type)) return `TRY_CAST([${c.name}] AS DATE)`;
    const v = `LEFT(LTRIM(CAST([${c.name}] AS NVARCHAR(50))), 10)`;
    return `COALESCE(TRY_CONVERT(date, ${v}, 23), TRY_CONVERT(date, ${v}, 103), TRY_CONVERT(date, ${v}, 105))`;
};

const dedupeRows = (rows, keys) => {
    const seen = new Set();
    return rows.filter((r) => {
        const rowKeys = Object.keys(r);
        const key = keys
            .map((k) => {
                const col = rowKeys.find((x) => x.toLowerCase() === k.toLowerCase());
                return col ? String(r[col]).trim().toLowerCase() : '';
            })
            .join('|');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
};

const pick = (row, cands) => {
    const keys = Object.keys(row);
    for (const cand of cands) {
        const k = keys.find((x) => x.toLowerCase() === cand.toLowerCase());
        if (k && row[k] !== null && row[k] !== undefined && String(row[k]).trim() !== '') {
            return row[k];
        }
    }
    return null;
};

const buildSummary = (row) => ({
    line:        pick(row, ['lineCode', 'lineNo', 'lineName', 'line', 'line_code']),
    shift:       pick(row, ['shift', 'shiftName', 'shiftNo']),
    part:        pick(row, ['partName', 'partNo', 'partNumber', 'part', 'part_name']),
    produced:    pick(row, ['totalProduced', 'producedQty', 'quantityProduced', 'produced', 'productionQty']),
    rejected:    pick(row, ['totalRejected', 'rejectedQty', 'quantityRejected', 'rejected', 'rejectionQty']),
    submittedBy: pick(row, ['submittedBy', 'createdBy', 'preparedBy', 'shiftInchargeSignature', 'shiftIncharge', 'operatorSignature', 'inchargeSignature', 'engineerName', 'auditor', 'evaluator', 'username'])
});

const loadColumns = async () => {
    const tableNames = Object.values(FORMS).map((f) => `'${f.table}'`).join(',');
    const r = await new sql.Request().query(`
        SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME IN (${tableNames})
    `);
    const map = {};
    r.recordset.forEach((row) => {
        const k = row.TABLE_NAME.toLowerCase();
        (map[k] = map[k] || []).push({ name: row.COLUMN_NAME, type: row.DATA_TYPE.toLowerCase() });
    });
    return map;
};

const runForm = async (key, cfg, columnMap, params, errors, diagnostics, meta) => {
    const cols = columnMap[cfg.table.toLowerCase()];
    if (!cols) {
        errors[key] = `Table dbo.${cfg.table} not found`;
        return [];
    }

    const dateCols = [];
    cfg.dateCands.forEach((cand) => {
        const c = cols.find((x) => x.name.toLowerCase() === cand.toLowerCase());
        if (c && (DATE_TYPES.includes(c.type) || CHAR_TYPES.includes(c.type)) && !dateCols.includes(c)) {
            dateCols.push(c);
        }
    });
    if (dateCols.length === 0) {
        errors[key] = `No date column found in dbo.${cfg.table}. Columns: ${cols.map((c) => c.name).join(', ')}`;
        return [];
    }

    const shopCol = cols.find((c) => SHOP_COL_NAMES.includes(c.name.toLowerCase()));
    const idCol = cols.find((c) => c.name.toLowerCase() === 'id');

    const dateCond = '(' + dateCols.map((c) => `${dateExpr(c)} = CONVERT(date, @date, 23)`).join(' OR ') + ')';

    // General Manager always picks a machine shop, so the shop filter is ALWAYS applied
    // (for tables that have a shop column).
    const shopCond = (shopCol && params.shopId !== null)
        ? ` AND CAST([${shopCol.name}] AS NVARCHAR(50)) = CAST(@shopId AS NVARCHAR(50))`
        : '';

    const nameCols = cols.filter((c) =>
        CHAR_TYPES.includes(c.type) && NAME_LIKE.test(c.name) && !NOT_PERSON.test(c.name) && !dateCols.includes(c)
    );
    const allTextCols = cols.filter((c) => CHAR_TYPES.includes(c.type) && !dateCols.includes(c));

    meta[key] = {
        table: cfg.table,
        dateColumns: dateCols.map((c) => c.name),
        shopColumn: shopCol ? shopCol.name : null,
        nameColumnsUsed: nameCols.map((c) => c.name),
        matchedBy: 'none'
    };

    const makeRequest = () => {
        const r = new sql.Request();
        r.input('userKey', sql.NVarChar(150), params.userKey);
        r.input('date', sql.VarChar(10), params.date);
        r.input('shopId', sql.Int, params.shopId);
        return r;
    };

    const orderBy = idCol ? `[${idCol.name}] DESC` : `[${dateCols[0].name}] DESC`;
    const baseWhere = `${dateCond}${shopCond}`;
    const finish = (rows) => (cfg.dedupeBy ? dedupeRows(rows, cfg.dedupeBy) : rows);

    const query = async (nameCond) => {
        const r = await makeRequest().query(`
            SELECT * FROM dbo.${cfg.table}
            WHERE ${baseWhere} ${nameCond ? 'AND ' + nameCond : ''}
            ORDER BY ${orderBy}
        `);
        return r.recordset || [];
    };

    const nameCondFor = (columns) =>
        '(' + columns.map((c) => `CHARINDEX(@userKey, ${normSql(c.name)}) > 0`).join(' OR ') + ')';

    try {
        if (params.showAll) {
            meta[key].matchedBy = 'all-users';
            return finish(await query(''));
        }

        // Tier 1: name / signature / approval columns
        if (nameCols.length > 0) {
            const rows = await query(nameCondFor(nameCols));
            if (rows.length > 0) { meta[key].matchedBy = 'name-columns'; return finish(rows); }
        }

        // Tier 2: every text column
        if (allTextCols.length > 0) {
            const rows = await query(nameCondFor(allTextCols));
            if (rows.length > 0) { meta[key].matchedBy = 'all-text-columns'; return finish(rows); }
        }

        try {
            const total = await query('');
            diagnostics[key] = {
                totalOnDate: total.length,
                sampleTextValues: total.slice(0, 5).map((row) => {
                    const o = {};
                    nameCols.forEach((c) => { o[c.name] = row[c.name]; });
                    return o;
                })
            };
        } catch (dErr) {
            diagnostics[key] = { error: dErr.message };
        }
        return [];
    } catch (err) {
        console.error(`[gm-user-daily-forms] ${key} failed:`, err.message);
        errors[key] = err.message;
        return [];
    }
};

// Shared date parser: YYYY-MM-DD or DD-MM-YYYY / DD/MM/YYYY -> YYYY-MM-DD
const parseDate = (rawDateParam) => {
    const rawDate = String(rawDateParam || '').trim();
    let m = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = rawDate.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return null;
};

const parseShop = (shopId) => {
    const n = shopId ? parseInt(shopId, 10) : null;
    return Number.isNaN(n) ? null : n;
};

// ============================================================
// GET ALL FORMS FOR SELECTED SHOP + USER + DATE
// ============================================================
const getUserDailyForms = async (req, res) => {
    const { username, role, date: rawDateParam, shopId, scope } = req.query;

    if (!username || !rawDateParam) {
        return res.status(400).json({ error: 'username and date are required', received: req.query });
    }
    const parsedShop = parseShop(shopId);
    if (parsedShop === null) {
        return res.status(400).json({ error: 'shopId is required (select a machine shop)', received: req.query });
    }
    const date = parseDate(rawDateParam);
    if (!date) {
        return res.status(400).json({ error: `date "${rawDateParam}" is not valid. Use YYYY-MM-DD`, received: req.query });
    }

    const cleanUser = String(username).trim();
    const cleanRole = String(role || '').trim().toLowerCase();
    if (cleanRole && !ALLOWED_ROLES.includes(cleanRole)) {
        return res.status(403).json({ error: 'Selected role is not in General Manager scope' });
    }

    const params = {
        userKey: normJs(cleanUser),
        date,
        shopId: parsedShop,
        showAll: scope === 'all'
    };

    const errors = {};
    const diagnostics = {};
    const meta = {};

    try {
        const columnMap = await loadColumns();
        const keys = Object.keys(FORMS);
        const results = await Promise.all(
            keys.map((k) => runForm(k, FORMS[k], columnMap, params, errors, diagnostics, meta))
        );

        const forms = {};
        const items = [];
        keys.forEach((k, i) => {
            forms[k] = results[i];
            results[i].forEach((row) => {
                items.push({
                    formType: k,
                    formLabel: FORMS[k].label,
                    id: row.id !== undefined ? row.id : (row.Id !== undefined ? row.Id : null),
                    summary: buildSummary(row),
                    data: row
                });
            });
        });

        res.status(200).json({
            user: { username: cleanUser, role: cleanRole },
            shopId: parsedShop,
            date,
            scope: params.showAll ? 'all' : 'user',
            totalForms: items.length,
            forms,
            items,
            errors,
            diagnostics,
            meta
        });
    } catch (err) {
        console.error('Error fetching GM user daily forms:', err);
        res.status(500).json({ error: 'Failed to fetch user daily forms', detail: err.message });
    }
};


// ============================================================
// GET READ-ONLY LINE & PART MAPPINGS + SHIFT QUANTITIES FOR SHOP
// ============================================================
const getShopPartMappings = async (req, res) => {
    const parsedShop = parseShop(req.query.shopId);
    if (parsedShop === null || !['1', '2', '3', '4', '5'].includes(String(parsedShop))) {
        return res.status(400).json({ error: 'Valid shopId (1-5) is required' });
    }

    try {
        const tableName = `M${parsedShop}LineandPartMapping`;
        const tableCheck = await new sql.Request().query(`
            SELECT OBJECT_ID('dbo.${tableName}', 'U') AS tableId
        `);

        if (!tableCheck.recordset?.[0]?.tableId) {
            return res.status(200).json([]);
        }

        const result = await new sql.Request().query(`
            SELECT id, lineCode, partSet, idSet, shift1Quantity, shift2Quantity, shift3Quantity
            FROM dbo.${tableName}
            ORDER BY lineCode
        `);
        res.status(200).json(result.recordset || []);
    } catch (err) {
        console.error('Error fetching GM shop part mappings:', err);
        res.status(500).json({ error: 'Failed to fetch line and part mappings' });
    }
};

module.exports = {
    requireGeneralManager,
    getSupervisedUsers,
    getUserDailyForms,
    getShopPartMappings
};
