import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Header from "../components/Header";
import FormEditor from "../components/FormEditor";
import { ShieldCheck, ArrowLeft } from "lucide-react";

const Admin = () => {
  const { shopId } = useParams();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user"));
  const API_BASE = process.env.REACT_APP_API_URL || "";

  const [lineCodes, setLineCodes] = useState([]);
  const [toast, setToast] = useState({ message: "", type: "" });

  const triggerToast = (message, type = "error") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 4000);
  };

  useEffect(() => {
    const fetchLineCodes = async () => {
      try {
        const token = localStorage.getItem("token");
        const headers = { Authorization: `Bearer ${token}` };

        const res = await fetch(`${API_BASE}/api/mappings/${shopId}/lines`, {
          headers,
        });
        if (res.ok) {
          const data = await res.json();
          if (data.length > 0) {
            setLineCodes(data.map((m) => m.lineCode));
            return;
          }
        }

        const fallbackRes = await fetch(
          `${API_BASE}/api/machine-shop/${shopId}/pre-operation-details`,
          { headers }
        );
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          setLineCodes([
            ...new Set(fallbackData.map((d) => d.lineCode).filter(Boolean)),
          ]);
        }
      } catch (err) {
        console.error("Failed to fetch line codes:", err);
      }
    };
    if (shopId) fetchLineCodes();
  }, [shopId, API_BASE]);

  return (
    <div className="min-h-screen w-full bg-[#2d2d2d] flex flex-col relative font-sans">
      <Header />

      {/* Toast Notification */}
      {toast.message && (
        <div
          className={`fixed bottom-6 right-6 z-[60] ${
            toast.type === "success" ? "bg-green-600" : "bg-red-600"
          } text-white px-5 py-3 rounded-lg shadow-2xl flex items-center gap-3`}
        >
          <span className="text-sm font-semibold">{toast.message}</span>
          <button
            onClick={() => setToast({ message: "", type: "" })}
            className="ml-2 font-bold text-lg leading-none"
          >
            ×
          </button>
        </div>
      )}

      {/* Main Dashboard Content */}
      <div className="flex-1 flex flex-col items-center px-6 py-12 relative z-10">
        <div className="w-full max-w-[1200px] mb-8 flex items-center justify-between">
          <button
            onClick={() => navigate("/machine-shops")}
            className="flex items-center gap-2 px-4 py-2 bg-[#383838] hover:bg-[#ff9100] text-gray-200 hover:text-white border border-[#4a4a4a] rounded-xl font-bold text-sm transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Machine Shops
          </button>

          <span className="px-4 py-2 bg-[#383838] border border-[#4a4a4a] rounded-xl text-xs font-bold uppercase tracking-widest text-[#ff9100]">
            Machine Shop - {shopId}
          </span>
        </div>

        <div className="mb-12 text-center">
          <div className="inline-flex p-4 bg-[#383838] rounded-full border border-[#4a4a4a] mb-4">
            <ShieldCheck className="w-10 h-10 text-[#ff9100]" strokeWidth={2.5} />
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-white tracking-[0.2em] uppercase mb-3">
            Admin Dashboard
          </h2>
          <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">
            Welcome, {user?.username || "Admin"} — Machine Shop {shopId}
          </p>
          <div className="w-20 h-1.5 bg-gradient-to-r from-orange-600 via-[#ff9100] to-orange-600 mx-auto rounded-full"></div>
        </div>

        <FormEditor
          shopId={shopId}
          lineCodes={lineCodes}
          triggerToast={triggerToast}
        />
      </div>
    </div>
  );
};

export default Admin;