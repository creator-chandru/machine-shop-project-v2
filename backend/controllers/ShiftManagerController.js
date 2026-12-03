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
// Which tables to read. Only table names and date-column
// candidates are fixed; every other column is discovered.
// ============================================================
const FORMS = {
    dailyProduction:       { table: 'DailyProductionReport',            dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    significantEvents:     { table: 'SignificantEventRecord',           dateCands: ['date', 'eventDate', 'createdAt', 'created_at'] },
    eightDReports:         { table: 'EightDProblemSolvingReport',       dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    jobSetupVerifications: { table: 'JobSetupVerification',             dateCands: ['date', 'reportDate', 'createdAt', 'created_at'] },
    operatorObservations:  { table: 'OperatorObservationSheet',         dateCands: ['testDate', 'date', 'createdAt', 'created_at'] },
    lpaBottomLevel:        { table: 'LayeredProcessAuditBottomLevel',   dateCands: ['date', 'auditDate', 'createdAt', 'created_at'] }
};

const CHAR_TYPES = ['varchar', 'nvarchar', 'char', 'nchar'];
// Columns that probably hold a person's name or login
const NAME_LIKE = /(name|by$|^sign|incharge|in_charge|engineer|supervisor|auditor|evaluator|prepared|approved|verified|user|owner|manager|^assignedpe$|^assignedhof$|^pe$|^hof$)/i;
// Columns that contain "name" but are NOT a person
const NOT_PERSON = /^(part|line|customer|event|machine|operation|shift$)/i;

const loadColumns = async () => {
    const tableNames = Object.values(FORMS).map(f => `'${f.table}'`).join(',');
    const r = await new sql.Request().query(`
        SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME IN (${tableNames})
    `);
    const map = {};
    r.recordset.forEach(row => {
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

    const find = (cands) =>
        cols.find(c => cands.some(x => x.toLowerCase() === c.name.toLowerCase()));

    const dateCol = find(cfg.dateCands);
    if (!dateCol) {
        errors[key] = `No date column found in dbo.${cfg.table}. Columns: ${cols.map(c => c.name).join(', ')}`;
        return [];
    }
    const shopCol = find(['machineShop', 'shopId', 'machine_shop']);
    const idCol = find(['id']);

    const nameCols = cols.filter(c =>
        CHAR_TYPES.includes(c.type) && NAME_LIKE.test(c.name) && !NOT_PERSON.test(c.name)
    );

    meta[key] = {
        table: cfg.table,
        dateColumn: dateCol.name,
        shopColumn: shopCol ? shopCol.name : null,
        nameColumnsUsed: nameCols.map(c => c.name)
    };

    const makeRequest = () => {
        const r = new sql.Request();
        r.input('username', sql.NVarChar(150), params.username);
        r.input('date', sql.VarChar(10), params.date);
        r.input('shopId', sql.Int, params.shopId);
        return r;
    };

    const baseWhere =
        `CAST([${dateCol.name}] AS DATE) = CAST(@date AS DATE)` +
        (shopCol
            ? ` AND (@shopId IS NULL OR CAST([${shopCol.name}] AS NVARCHAR(50)) = CAST(@shopId AS NVARCHAR(50)))`
            : '');

    // If we could not identify any name column, show everything for the date
    const showAll = params.showAll || nameCols.length === 0;

    const nameCond = showAll
        ? '1 = 1'
        : '(' + nameCols
            .map(c => `CHARINDEX(LOWER(@username), LOWER(ISNULL(CAST([${c.name}] AS NVARCHAR(200)), ''))) > 0`)
            .join(' OR ') + ')';

    const orderBy = idCol ? `[${idCol.name}] DESC` : `[${dateCol.name}] DESC`;

    try {
        const result = await makeRequest().query(`
            SELECT *
            FROM dbo.${cfg.table}
            WHERE ${baseWhere} AND ${nameCond}
            ORDER BY ${orderBy}
        `);
        const rows = result.recordset || [];

        if (rows.length === 0 && !showAll) {
            try {
                const total = await makeRequest().query(
                    `SELECT COUNT(*) AS n FROM dbo.${cfg.table} WHERE ${baseWhere}`
                );
                const totalOnDate = total.recordset[0].n;

                let namesOnDate = [];
                if (totalOnDate > 0) {
                    const valuesList = nameCols.map(c => `(CAST([${c.name}] AS NVARCHAR(200)))`).join(',');
                    const names = await makeRequest().query(`
                        SELECT DISTINCT TOP 20 LTRIM(RTRIM(v.n)) AS n
                        FROM dbo.${cfg.table}
                        CROSS APPLY (VALUES ${valuesList}) v(n)
                        WHERE ${baseWhere} AND ISNULL(LTRIM(RTRIM(v.n)), '') <> ''
                    `);
                    namesOnDate = names.recordset.map(x => x.n);
                }

                const latest = await makeRequest().query(`
                    SELECT TOP 1 CONVERT(VARCHAR(10), CAST([${dateCol.name}] AS DATE), 23) AS d
                                 ${shopCol ? `, [${shopCol.name}] AS shop` : ''}
                    FROM dbo.${cfg.table}
                    ORDER BY ${orderBy}
                `);

                diagnostics[key] = {
                    totalOnDate,
                    namesOnDate,
                    latestSavedDate: latest.recordset[0]?.d || null,
                    latestSavedShop: latest.recordset[0]?.shop ?? null
                };
            } catch (dErr) {
                diagnostics[key] = { error: dErr.message };
            }
        }
        return rows;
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
    const { username, role, date: rawDateParam, shopId, scope } = req.query;
    console.log('[user-daily-forms] query received:', req.query);

    if (!username || !rawDateParam) {
        return res.status(400).json({
            error: 'username and date are required',
            received: req.query
        });
    }

    // Accept YYYY-MM-DD, full ISO strings (2026-12-03T00:00:00Z) and DD-MM-YYYY / DD/MM/YYYY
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
        return res.status(400).json({
            error: `date "${rawDate}" is not a valid date. Use YYYY-MM-DD`,
            received: req.query
        });
    }

    const cleanUser = String(username).trim();
    const cleanRole = String(role || '').trim().toLowerCase();
    if (cleanRole && !ALLOWED_ROLES.includes(cleanRole)) {
        return res.status(403).json({ error: 'Selected role is not in supervised scope' });
    }

    const parsedShop = shopId ? parseInt(shopId, 10) : null;
    const params = {
        username: cleanUser,
        date,
        shopId: Number.isNaN(parsedShop) ? null : parsedShop,
        showAll: scope === 'all'
    };

    const errors = {};
    const diagnostics = {};
    const meta = {};

    try {
        const columnMap = await loadColumns();
        const keys = Object.keys(FORMS);
        const results = await Promise.all(
            keys.map(k => runForm(k, FORMS[k], columnMap, params, errors, diagnostics, meta))
        );

        const forms = {};
        keys.forEach((k, i) => { forms[k] = results[i]; });

        console.log('[user-daily-forms] columns used:', JSON.stringify(meta));

        res.status(200).json({
            user: { username: cleanUser, role: cleanRole },
            date,
            scope: params.showAll ? 'all' : 'user',
            forms,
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

