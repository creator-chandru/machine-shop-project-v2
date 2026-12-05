const sql = require('../db');

const ALLOWED_ROLES = ['shiftincharge', 'productengineer', 'hof'];

// ============================================================
// GET SUPERVISED USERS
// ============================================================
const getSupervisedUsers = async (req, res) => {
    try {
        const result = await sql.query(`
            SELECT id, username, LOWER(LTRIM(RTRIM(role))) AS role
            FROM dbo.MachineShopUsers
            WHERE LOWER(LTRIM(RTRIM(role))) IN ('shiftincharge', 'productengineer', 'hof')
            ORDER BY
                CASE LOWER(LTRIM(RTRIM(role)))
                    WHEN 'shiftincharge' THEN 1
                    WHEN 'productengineer' THEN 2
                    WHEN 'hof' THEN 3
                    ELSE 4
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
// FORM CONFIG
//   table      : SQL table to read
//   dateCands  : date column(s) to match against the selected date
//   dedupeBy   : (optional) several rows make ONE printed report, so keep
//                one row per unique combination of these columns.
//                [] = one single card for the whole form on that date.
// ============================================================
const FORMS = {
    // ---------- already wired ----------
    dailyProduction:       { label: 'Daily Production Report',          table: 'DailyProductionReport',          dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    significantEvents:     { label: 'Significant Event Record',         table: 'SignificantEventRecord',         dateCands: ['recordDate', 'date', 'eventDate'], dedupeBy: ['lineCode', 'mcNo', 'shift'] },
    eightDReports:         { label: '8D Problem Solving Report',        table: 'EightDProblemSolvingReport',     dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    jobSetupVerifications: { label: 'Job Setup Verification',           table: 'JobSetupVerification',           dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    operatorObservations:  { label: 'Operator Observation Sheet',       table: 'OperatorObservationSheet',       dateCands: ['testDate', 'date', 'createdAt', 'created_at'] },
    lpaBottomLevel:        { label: 'Layered Process Audit (Bottom)',   table: 'LayeredProcessAuditBottomLevel', dateCands: ['checkDate', 'date', 'auditDate'], dedupeBy: ['lineCode'] },

    // ---------- batch 2 ----------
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

    // ---------- batch 3 ----------
    operatorObservationPlan: { label: 'Operator Observation Plan',      table: 'OperatorObservationPlan',        dateCands: ['planDateTime'],  dedupeBy: ['empNo'] },
    operatorAllotment:     { label: 'Operator Allotment Sheet',         table: 'OperatorAllotmentSheet',         dateCands: ['recordDate'],    dedupeBy: ['lineCode'] },
    robotControls:         { label: 'Robot Controls Verification',      table: 'RobotControlsVerificationCheckSheet', dateCands: ['checkDate'], dedupeBy: ['lineCode', 'machineNo'] },
    robotManual:           { label: 'Robot Manual Transition',          table: 'RobotManualTransitionCheckSheet', dateCands: ['checkDate'],    dedupeBy: ['lineCode', 'shift'] },

    // ---------- batch 4 ----------
    jigFixtureIssue:       { label: 'Jig & Fixture Issue Intimation',   table: 'JigFixtureIssueIntimation',      dateCands: ['reportDate'],    dedupeBy: [] }
};

const CHAR_TYPES = ['varchar', 'nvarchar', 'char', 'nchar', 'text', 'ntext'];
const DATE_TYPES = ['date', 'datetime', 'datetime2', 'smalldatetime', 'datetimeoffset'];

// Columns that probably hold a person's name or login
const NAME_LIKE = /(name|by$|^sign|signature|incharge|in_charge|engineer|supervisor|auditor|evaluator|evaluated|assigned|prepared|approved|verified|user|owner|manager|hof|hod|prodn|qc|^pe$)/i;
// Columns that contain "name" but are NOT a person
const NOT_PERSON = /^(part|line|customer|event|machine|operation|error|tool|shift)_?(name|no|code|number|desc\w*)?$/i;

// "John.Doe", "john_doe", "John Doe" -> "johndoe"
const normJs = (s) => String(s || '').toLowerCase().replace(/[\s._-]/g, '');
const normSql = (col) =>
    `LOWER(REPLACE(REPLACE(REPLACE(REPLACE(ISNULL(CAST([${col}] AS NVARCHAR(MAX)), ''), ' ', ''), '.', ''), '_', ''), '-', ''))`;

// Safe date extraction for real date columns AND text dates (yyyy-mm-dd, dd/mm/yyyy, dd-mm-yyyy)
const dateExpr = (c) => {
    if (DATE_TYPES.includes(c.type)) return `TRY_CAST([${c.name}] AS DATE)`;
    const v = `LEFT(LTRIM(CAST([${c.name}] AS NVARCHAR(50))), 10)`;
    return `COALESCE(TRY_CONVERT(date, ${v}, 23), TRY_CONVERT(date, ${v}, 103), TRY_CONVERT(date, ${v}, 105))`;
};

// Keep one row per unique combination of the given columns (case-insensitive column lookup)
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

// ------------------------------------------------------------
// Summary builder (ready-to-show values; full raw row is still in `data`)
// ------------------------------------------------------------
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

    // All usable date columns, in candidate priority order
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

    const shopCol = cols.find((c) => ['machineshop', 'shopid', 'machine_shop'].includes(c.name.toLowerCase()));
    const idCol = cols.find((c) => c.name.toLowerCase() === 'id');

    const dateCond = '(' + dateCols.map((c) => `${dateExpr(c)} = CONVERT(date, @date, 23)`).join(' OR ') + ')';

    // Shop filter only when ?strictShop=1
    const shopCond = (shopCol && params.strictShop && params.shopId !== null)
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

        // Tier 1: name-like columns
        if (nameCols.length > 0) {
            const rows = await query(nameCondFor(nameCols));
            if (rows.length > 0) { meta[key].matchedBy = 'name-columns'; return finish(rows); }
        }

        // Tier 2: every text column
        if (allTextCols.length > 0) {
            const rows = await query(nameCondFor(allTextCols));
            if (rows.length > 0) { meta[key].matchedBy = 'all-text-columns'; return finish(rows); }
        }

        // Nothing found: diagnostics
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
        console.error(`[user-daily-forms] ${key} failed:`, err.message);
        errors[key] = err.message;
        return [];
    }
};

// ============================================================
// GET ALL FORMS FOR SELECTED USER & DATE
// ============================================================
const getUserDailyForms = async (req, res) => {
    const { username, role, date: rawDateParam, shopId, scope, strictShop } = req.query;
    console.log('[user-daily-forms] query received:', req.query);

    if (!username || !rawDateParam) {
        return res.status(400).json({ error: 'username and date are required', received: req.query });
    }

    const rawDate = String(rawDateParam).trim();
    let date = null;
    let m = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
        date = `${m[1]}-${m[2]}-${m[3]}`;
    } else {
        m = rawDate.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
        if (m) date = `${m[3]}-${m[2]}-${m[1]}`;
    }
    if (!date) {
        return res.status(400).json({ error: `date "${rawDate}" is not valid. Use YYYY-MM-DD`, received: req.query });
    }

    const cleanUser = String(username).trim();
    const cleanRole = String(role || '').trim().toLowerCase();
    if (cleanRole && !ALLOWED_ROLES.includes(cleanRole)) {
        return res.status(403).json({ error: 'Selected role is not in supervised scope' });
    }

    const parsedShop = shopId ? parseInt(shopId, 10) : null;
    const params = {
        userKey: normJs(cleanUser),
        date,
        shopId: Number.isNaN(parsedShop) ? null : parsedShop,
        strictShop: strictShop === '1',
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

        console.log('[user-daily-forms] meta:', JSON.stringify(meta));

        res.status(200).json({
            user: { username: cleanUser, role: cleanRole },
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
        console.error('Error fetching user daily forms:', err);
        res.status(500).json({ error: 'Failed to fetch user daily forms', detail: err.message });
    }
};

module.exports = { getSupervisedUsers, getUserDailyForms };