import React, { useState, useEffect, useRef } from "react";
import { Plus, Trash2, Save, RefreshCw, ImagePlus, X } from "lucide-react";
import { toast } from "react-toastify";
import {
  OPERATION_OPTIONS,
  blobToCompressedDataUrl,
  imageFromPasteEvent,
  imageFromClipboardApi,
} from "../components/specImage";

const API = process.env.REACT_APP_API_URL || "";

const SPECIAL_CHARS = ["Ø", "±", "°", "×", "≤", "≥", "⌀", "⊥", "∥", "√", "Ra", "~", "'", '"', "µm", "R", "C"];

const DEFAULT_ROWS = 5;
const emptyRow = () => ({ controlName: "", specification: "", image: "" });
const blankRows = () => Array.from({ length: DEFAULT_ROWS }, emptyRow);

export default function JobSetupMasterConfigurator({ shopId, readOnly = false }) {
  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const currentUsername = currentUser?.username || currentUser?.employeeId || "";

  const [partSets, setPartSets] = useState([]);
  const [loadingParts, setLoadingParts] = useState(true);
  const [machineDetails, setMachineDetails] = useState([]);
  const [lineMappings, setLineMappings] = useState([]);
  const [masters, setMasters] = useState([]);
  const [partName, setPartName] = useState("");
  const [operationNo, setOperationNo] = useState("");
  const [rows, setRows] = useState([]);
  const [hasMaster, setHasMaster] = useState(false);
  const [loadingSpecs, setLoadingSpecs] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const activeRef = useRef({ idx: null, field: null, element: null });
  const loadSeqRef = useRef(0);

  const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

  const partOptions = Array.from(
    new Set(
      partSets.length > 0
        ? partSets.map((p) => p.partName).filter(Boolean)
        : [
            ...machineDetails.map((m) => m.partName).filter(Boolean),
            ...lineMappings.map((m) => m.partSet).filter(Boolean),
            "KNUCKLE - STRG, FR LH/RH(XBA MY19)",
            "PIVOT SUSPENSION GOA CC21 (078) LH/RH",
          ]
    )
  );

  const fetchMasters = async () => {
    try {
      const res = await fetch(`${API}/api/job-setup-verification/masters`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setMasters(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      /* ignore */
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoadingParts(true);
        const currentShop = shopId || "3";

        const partRes = await fetch(`${API}/api/job-setup-verification/parts/${currentShop}`, {
          headers: authHeaders(),
        }).catch(() => null);
        if (partRes && partRes.ok) {
          const partData = await partRes.json();
          setPartSets(Array.isArray(partData) ? partData : []);
        }

        if (shopId) {
          const res = await fetch(`${API}/api/machine-shop/${shopId}/details`, { headers: authHeaders() }).catch(() => null);
          if (res && res.ok) setMachineDetails((await res.json()) || []);
          const mapRes = await fetch(`${API}/api/mappings/${shopId}/lines`, { headers: authHeaders() }).catch(() => null);
          if (mapRes && mapRes.ok) setLineMappings((await mapRes.json()) || []);
        }
      } catch (e) {
        /* ignore */
      } finally {
        setLoadingParts(false);
      }
    };
    load();
    fetchMasters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId]);

  const loadSpecs = async (name, op) => {
    const seq = ++loadSeqRef.current;
    activeRef.current = { idx: null, field: null, element: null };
    if (!name || !op) {
      setRows([]);
      setHasMaster(false);
      setLoadingSpecs(false);
      return;
    }
    setLoadingSpecs(true);
    try {
      const res = await fetch(
        `${API}/api/job-setup-verification/specifications?partName=${encodeURIComponent(name)}&operationNo=${encodeURIComponent(op)}&shopId=${shopId || 3}`,
        { headers: authHeaders() }
      );
      if (seq !== loadSeqRef.current) return;
      if (!res.ok) throw new Error("fetch failed");
      const data = await res.json();
      const specs = Array.isArray(data.specifications) ? data.specifications : [];
      if (specs.length > 0) {
        setRows(
          specs.map((s) => ({
            controlName: s.controlName || "",
            specification: s.specification || "",
            image: s.image || "",
          }))
        );
        setHasMaster(true);
      } else {
        setRows(readOnly ? [] : blankRows());
        setHasMaster(false);
      }
    } catch (e) {
      if (seq === loadSeqRef.current) {
        toast.error("Failed to load control specifications.");
        setRows(readOnly ? [] : blankRows());
        setHasMaster(false);
      }
    }
    if (seq === loadSeqRef.current) setLoadingSpecs(false);
  };

  const handlePartChange = (val) => {
    setPartName(val);
    loadSpecs(val, operationNo);
  };

  const handleOperationChange = (val) => {
    setOperationNo(val);
    loadSpecs(partName, val);
  };

  const updateRow = (idx, field, val) => {
    if (readOnly) return;
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  const insertSymbol = (e, char) => {
    e.preventDefault();
    if (readOnly) return;
    const { idx, field, element } = activeRef.current;
    if (idx === null || !field) {
      toast.info("Click on a Control or Specification field first to insert a symbol");
      return;
    }
    const cur = rows[idx]?.[field] || "";
    const start = element && typeof element.selectionStart === "number" ? element.selectionStart : cur.length;
    const end = element && typeof element.selectionEnd === "number" ? element.selectionEnd : cur.length;
    const next = cur.slice(0, start) + char + cur.slice(end);
    updateRow(idx, field, next);
    setTimeout(() => {
      if (element) {
        element.focus();
        element.setSelectionRange(start + char.length, start + char.length);
      }
    }, 0);
  };

  // ---- image paste ----
  const attachImage = async (idx, blob) => {
    if (readOnly) return;
    try {
      updateRow(idx, "image", await blobToCompressedDataUrl(blob));
    } catch (e) {
      toast.error("Could not read the pasted image.");
    }
  };

  const handleCellPaste = (e, idx) => {
    if (readOnly) return;
    const file = imageFromPasteEvent(e);
    if (file) {
      e.preventDefault();
      attachImage(idx, file);
    }
  };

  const handlePasteButton = async (idx) => {
    if (readOnly) return;
    try {
      const blob = await imageFromClipboardApi();
      if (!blob) {
        toast.info("No image found in the clipboard.");
        return;
      }
      attachImage(idx, blob);
    } catch (e) {
      toast.error("Clipboard access blocked. Click the Specification box and press Ctrl+V instead.");
    }
  };

  const handleDeleteRow = (idx) => {
    if (readOnly) return;
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (readOnly) return;
    if (!partName) {
      toast.error("Please select a Part Name first.");
      return;
    }
    if (!operationNo) {
      toast.error("Please select an Operation No first.");
      return;
    }
    const cleaned = rows
      .map((r) => ({
        controlName: r.controlName.trim(),
        specification: r.specification.trim(),
        image: r.image || "",
      }))
      .filter((r) => r.controlName || r.specification || r.image);

    if (cleaned.length === 0) {
      toast.error("Enter at least one Control / Specification row.");
      return;
    }

    const matchedPartSet = partSets.find((p) => p.partName === partName);
    const matchedMachine = machineDetails.find((m) => m.partName === partName);
    const mappingMatch = lineMappings.find((m) => m.partSet === partName);
    const partNo = matchedPartSet?.partId || matchedMachine?.partNo || mappingMatch?.idSet || "";

    setIsSaving(true);
    try {
      const res = await fetch(`${API}/api/job-setup-verification/specifications`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          partName,
          operationNo,
          partNo,
          specifications: cleaned,
          username: currentUsername,
          shopId: shopId || "3",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save control specifications");
      }
      setRows(cleaned.map((r) => ({ ...r })));
      setHasMaster(true);
      toast.success("Control specifications updated successfully!");
      fetchMasters();
    } catch (err) {
      toast.error(err.message || "Failed to save control specifications");
    }
    setIsSaving(false);
  };

  const configuredParts = new Set(masters.map((m) => m.partName));
  const configuredOps = new Set(masters.filter((m) => m.partName === partName).map((m) => m.operationNo));

  return (
    <div className="space-y-4">
      <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <label className="font-bold text-gray-800 text-sm md:w-40">Part Name:</label>
          <select
            className="flex-1 border border-gray-300 p-2 rounded font-bold text-gray-900 bg-white outline-none uppercase text-sm cursor-pointer"
            value={partName}
            onChange={(e) => handlePartChange(e.target.value)}
          >
            <option value="">{loadingParts ? "-- Loading Parts... --" : "-- Select Part Name --"}</option>
            {partOptions.map((p) => (
              <option key={p} value={p}>
                {configuredParts.has(p) ? `✓ ${p}` : p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <label className="font-bold text-gray-800 text-sm md:w-40">Operation No:</label>
          <select
            className="flex-1 border border-gray-300 p-2 rounded font-bold text-orange-700 bg-white outline-none uppercase text-sm cursor-pointer"
            value={operationNo}
            onChange={(e) => handleOperationChange(e.target.value)}
          >
            <option value="">-- Select Operation No --</option>
            {OPERATION_OPTIONS.map((op) => (
              <option key={op} value={op}>
                {configuredOps.has(op) ? `✓ ${op}` : op}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => loadSpecs(partName, operationNo)}
            disabled={!partName || !operationNo}
            className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 border border-gray-300 px-3 py-2 rounded font-bold text-xs cursor-pointer"
            title="Reload saved specifications"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reload
          </button>
        </div>

        {partName && !operationNo && (
          <p className="text-xs font-semibold text-gray-600">
            Select an Operation No. Control specifications are maintained separately for each Part + Operation.
          </p>
        )}

        {partName && operationNo && (
          <p className="text-xs font-semibold text-red-600">
            {loadingSpecs
              ? "Loading..."
              : hasMaster
              ? readOnly
                ? "Showing saved control specifications configured for this part & operation (Read-Only)."
                : "Existing specifications loaded (from master/supervisor submissions). You can edit, delete, or add new rows."
              : readOnly
              ? "No specifications have been configured for this part & operation yet."
              : "No specifications saved for this part & operation yet. Fill in the rows below and save to set up."}
          </p>
        )}

        {masters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold uppercase text-gray-600">Configured:</span>
            {masters.map((m) => (
              <button
                key={`${m.partName}|${m.operationNo}`}
                type="button"
                onClick={() => {
                  setPartName(m.partName);
                  setOperationNo(m.operationNo);
                  loadSpecs(m.partName, m.operationNo);
                }}
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                  m.partName === partName && m.operationNo === operationNo
                    ? "bg-orange-500 text-white border-orange-500"
                    : "bg-white text-gray-700 border-gray-300 hover:border-orange-400"
                }`}
                title={`${m.controlCount} controls`}
              >
                {m.partName} · {m.operationNo} ({m.controlCount})
              </button>
            ))}
          </div>
        )}
      </div>

      {partName && operationNo && !loadingSpecs && (
        <>
          {/* SPECIAL SYMBOLS TOOLBAR */}
          {!readOnly && (
            <div className="bg-orange-50 border border-orange-200 p-2.5 rounded flex flex-wrap items-center gap-1.5 text-xs shadow-inner">
              <span className="font-bold text-gray-800 mr-2 uppercase text-[11px]">Insert Symbol:</span>
              {SPECIAL_CHARS.map((char) => (
                <button
                  key={char}
                  type="button"
                  onMouseDown={(e) => insertSymbol(e, char)}
                  className="bg-white hover:bg-orange-500 hover:text-white border border-gray-300 rounded px-2.5 py-1 font-bold text-gray-800 shadow-sm transition-all cursor-pointer"
                >
                  {char}
                </button>
              ))}
            </div>
          )}

          <div className="overflow-x-auto max-h-[600px] border-2 border-gray-800 rounded">
            <table className="w-full text-xs border-collapse text-center min-w-[700px]">
              <thead className="bg-gray-100 font-bold sticky top-0 z-10 border-b border-gray-400">
                <tr>
                  <th className="border border-gray-400 p-2 w-[8%]">Sl.No</th>
                  <th className={`border border-gray-400 p-2 ${readOnly ? "w-[40%]" : "w-[36%]"}`}>Control</th>
                  <th className={`border border-gray-400 p-2 ${readOnly ? "w-[52%]" : "w-[48%]"}`}>
                    Control Specification (Refer W.I)
                  </th>
                  {!readOnly && <th className="border border-gray-400 p-2 w-[8%]">Action</th>}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={readOnly ? 3 : 4} className="border border-gray-400 p-4 text-gray-500 italic">
                      {readOnly
                        ? "No specifications configured for this Part Name and Operation No."
                        : 'No rows available. Click "Add Row" to create one.'}
                    </td>
                  </tr>
                )}
                {rows.map((r, idx) => (
                  <tr key={`spec-${idx}`} className="bg-white hover:bg-orange-50/20 align-top">
                    <td className="border border-gray-400 p-1 font-bold bg-gray-50">{idx + 1}</td>
                    <td className="border border-gray-400 p-1">
                      <input
                        type="text"
                        readOnly={readOnly}
                        className={`w-full p-1.5 font-bold uppercase outline-none border border-gray-200 rounded ${
                          readOnly ? "bg-gray-50 text-gray-900 cursor-default" : "focus:border-orange-500"
                        }`}
                        value={r.controlName}
                        placeholder={readOnly ? "" : "e.g. BORE DIAMETER"}
                        onFocus={(e) => {
                          if (!readOnly) activeRef.current = { idx, field: "controlName", element: e.target };
                        }}
                        onChange={(e) => updateRow(idx, "controlName", e.target.value)}
                      />
                    </td>
                    <td
                      className="border border-gray-400 p-1 text-left"
                      onPaste={(e) => handleCellPaste(e, idx)}
                    >
                      <input
                        type="text"
                        readOnly={readOnly}
                        className={`w-full p-1.5 font-semibold outline-none text-gray-900 border border-gray-200 rounded ${
                          readOnly ? "bg-gray-50 cursor-default" : "focus:border-orange-500"
                        }`}
                        value={r.specification}
                        placeholder={readOnly ? "" : "e.g. Ø77 +0.030 / +0.076  (or Ctrl+V an image)"}
                        onFocus={(e) => {
                          if (!readOnly) activeRef.current = { idx, field: "specification", element: e.target };
                        }}
                        onChange={(e) => updateRow(idx, "specification", e.target.value)}
                      />
                      {r.image ? (
                        <div className="relative inline-block mt-1">
                          <img
                            src={r.image}
                            alt="Specification"
                            className="max-h-32 max-w-full object-contain border border-gray-300 rounded bg-white"
                          />
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => updateRow(idx, "image", "")}
                              className="absolute -top-2 -right-2 bg-red-600 hover:bg-red-700 text-white rounded-full p-0.5 shadow cursor-pointer"
                              title="Remove image"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ) : (
                        !readOnly && (
                          <button
                            type="button"
                            onClick={() => handlePasteButton(idx)}
                            className="mt-1 flex items-center gap-1 bg-white hover:bg-orange-500 hover:text-white border border-gray-300 rounded px-2 py-1 font-bold text-[10px] text-gray-700 uppercase shadow-sm transition-all cursor-pointer"
                            title="Paste copied image from clipboard"
                          >
                            <ImagePlus className="w-3 h-3" /> Paste Image
                          </button>
                        )
                      )}
                    </td>
                    {!readOnly && (
                      <td className="border border-gray-400 p-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(idx)}
                          className="text-red-600 hover:text-red-800 font-bold cursor-pointer p-1"
                          title="Delete specification"
                        >
                          <Trash2 className="w-4 h-4 mx-auto" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!readOnly && (
            <div className="flex justify-between items-center">
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, emptyRow()])}
                className="flex items-center gap-1 bg-gray-800 hover:bg-gray-900 text-white px-3 py-2 rounded font-bold text-xs cursor-pointer shadow"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-400 text-white px-8 py-2.5 rounded font-bold shadow-lg uppercase tracking-wider text-xs cursor-pointer transition-colors"
              >
                <Save className="w-4 h-4" /> {isSaving ? "Saving..." : "Save Specifications"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}