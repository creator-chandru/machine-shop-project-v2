import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Header from "../components/Header";
import FormEditor from "../components/FormEditor";
import {
  ShieldCheck,
  ArrowLeft,
  Users,
  UserPlus,
  Edit,
  Trash2,
  X,
  Loader,
  AlertTriangle,
} from "lucide-react";

const ROLE_OPTIONS = [
  { value: "operator", label: "Operator" },
  { value: "shiftincharge", label: "Shift Incharge" },
  { value: "shiftmanager", label: "Shift Manager" },
  { value: "qc", label: "QC (Inspector)" },
  { value: "qcsupervisor", label: "QC Supervisor" },
  { value: "qchof", label: "QC HOF" },
  { value: "productengineer", label: "Product Engineer" },
  { value: "hod", label: "HOD (Head of Dept)" },
  { value: "hof", label: "HOF (Head of Factory)" },
  { value: "gm", label: "GM (General Manager)" },
  { value: "admin", label: "System Admin" },
];

const Admin = () => {
  const { shopId } = useParams();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const API_BASE = process.env.REACT_APP_API_URL || "";

  const [activeView, setActiveView] = useState("forms"); // "forms" | "users"
  const [lineCodes, setLineCodes] = useState([]);
  const [toast, setToast] = useState({ message: "", type: "" });

  // User Management State
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
const [isDeleting, setIsDeleting] = useState(false);
  const [newUser, setNewUser] = useState({
    username: "",
    employeeId: "",
    password: "",
    role: "",
  });
  const [editUser, setEditUser] = useState({
    id: null,
    username: "",
    employeeId: "",
    role: "",
  });

  const triggerToast = (message, type = "error") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "" }), 4000);
  };

  // Fetch line codes for FormEditor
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

  // Fetch all users
  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/api/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to load users");
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      triggerToast("Failed to fetch users from database.", "error");
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (activeView === "users") {
      fetchUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView]);

  // Add user handler
  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/api/users/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newUser),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to add user.");

      triggerToast(`User "${newUser.username}" added successfully!`, "success");
      setNewUser({ username: "", employeeId: "", password: "", role: "" });
      setIsAddModalOpen(false);
      fetchUsers();
    } catch (err) {
      triggerToast(err.message, "error");
    }
  };

  // Update user handler
  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/api/users/${editUser.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: editUser.username,
          employeeId: editUser.employeeId,
          role: editUser.role,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to update user.");

      triggerToast("User updated successfully!", "success");
      setIsEditModalOpen(false);
      fetchUsers();
    } catch (err) {
      triggerToast(err.message, "error");
    }
  };

const handleDeleteUser = async () => {
  if (!deleteTarget) return;
  setIsDeleting(true);
  try {
    const token = localStorage.getItem("token");
    const res = await fetch(`${API_BASE}/api/users/${deleteTarget.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Failed to delete user.");

    triggerToast(`User "${deleteTarget.username}" deleted successfully!`, "success");
    setDeleteTarget(null);
    fetchUsers();
  } catch (err) {
    triggerToast(err.message, "error");
  } finally {
    setIsDeleting(false);
  }
};

  return (
    <div className="min-h-screen w-full bg-[#2d2d2d] flex flex-col relative font-sans">
      <Header />

      {/* Toast Notification */}
      {toast.message && (
        <div
          className={`fixed bottom-6 right-6 z-[3000] ${
            toast.type === "success" ? "bg-green-600" : "bg-red-600"
          } text-white px-5 py-3 rounded-lg shadow-2xl flex items-center gap-3`}
        >
          <span className="text-sm font-semibold">{toast.message}</span>
          <button
            onClick={() => setToast({ message: "", type: "" })}
            className="ml-2 font-bold text-lg leading-none cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* ==========================================
          MANAGE USERS VIEW
         ========================================== */}
      {activeView === "users" ? (
        <div className="flex-1 flex flex-col items-center py-10 px-6 relative z-10">
          <div className="w-full max-w-5xl mb-6 flex items-center justify-between">
            <button
              onClick={() => setActiveView("forms")}
              className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors bg-[#383838] hover:bg-[#4a4a4a] px-5 py-2.5 rounded-xl border border-[#4a4a4a] hover:border-gray-300 shadow-md font-bold uppercase tracking-wider text-xs cursor-pointer"
            >
              <ArrowLeft size={16} /> Back to Dashboard
            </button>

            <span className="px-4 py-2 bg-[#383838] border border-[#4a4a4a] rounded-xl text-xs font-bold uppercase tracking-widest text-[#ff9100]">
              Machine Shop - {shopId}
            </span>
          </div>

          <div className="bg-[#383838] border border-[#4a4a4a] w-full max-w-5xl rounded-2xl p-8 shadow-[0_15px_40px_rgba(0,0,0,0.5)]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#4a4a4a] pb-6 mb-6">
              <div className="flex items-center gap-4">
                <div className="bg-[#ff9100]/10 p-3 rounded-xl border border-[#ff9100]/30 shadow-inner">
                  <Users size={28} className="text-[#ff9100]" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-white uppercase tracking-widest leading-tight">
                    System Users
                  </h1>
                  <p className="text-[11px] text-gray-400 font-bold mt-1 uppercase tracking-[0.2em]">
                    Manage access &amp; privileges
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="bg-[#ff9100] hover:bg-orange-500 text-white px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-colors shadow-[0_4px_15px_rgba(255,145,0,0.3)] hover:shadow-[0_4px_25px_rgba(255,145,0,0.5)] flex items-center gap-2 border border-[#ffaa33] cursor-pointer"
              >
                <UserPlus size={16} /> Add User
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#4a4a4a] shadow-inner bg-[#2d2d2d]">
              {loadingUsers ? (
                <div className="flex justify-center items-center py-20">
                  <Loader className="animate-spin text-[#ff9100] w-10 h-10" />
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#1A2634] text-gray-300 border-b border-[#4a4a4a]">
                    <tr>
                      <th className="p-4 w-32 text-center uppercase tracking-widest text-[10px] font-black">
                        Emp ID
                      </th>
                      <th className="p-4 uppercase tracking-widest text-[10px] font-black">
                        Username
                      </th>
                      <th className="p-4 w-48 uppercase tracking-widest text-[10px] font-black">
                        Role Privilege
                      </th>
                      <th className="p-4 w-32 text-center uppercase tracking-widest text-[10px] font-black">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#4a4a4a]">
                    {users.length > 0 ? (
                      users.map((u) => (
                        <tr
                          key={u.id}
                          className="hover:bg-white/5 transition-colors group"
                        >
                          <td className="p-4 text-center font-black text-gray-500 font-mono tracking-wider group-hover:text-[#ff9100] transition-colors">
                            {u.employeeId}
                          </td>
                          <td className="p-4 font-bold text-gray-200 text-base">
                            {u.username}
                          </td>
                          <td className="p-4">
                            <span className="bg-[#222] border border-[#4a4a4a] text-gray-300 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-inner">
                              {u.role}
                            </span>
                          </td>
                          <td className="p-4">
                            <div className="flex justify-center gap-3">
                              <button
                                onClick={() => {
                                  setEditUser({
                                    id: u.id,
                                    username: u.username,
                                    employeeId: u.employeeId,
                                    role: u.role,
                                  });
                                  setIsEditModalOpen(true);
                                }}
                                className="bg-[#222] border border-[#4a4a4a] p-2 rounded-lg text-blue-400 hover:text-white hover:bg-blue-600 hover:border-blue-500 transition-all shadow-sm cursor-pointer"
                                title="Edit User"
                              >
                                <Edit size={16} />
                              </button>
                              <button
  onClick={() => setDeleteTarget(u)}
  className="bg-[#222] border border-[#4a4a4a] p-2 rounded-lg text-red-500 hover:text-white hover:bg-red-600 hover:border-red-500 transition-all shadow-sm cursor-pointer"
  title="Delete User"
>
  <Trash2 size={16} />
</button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan="4"
                          className="text-center p-12 text-gray-500 font-black uppercase tracking-widest"
                        >
                          No users found in database.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Add / Edit User Modal */}
          {(isAddModalOpen || isEditModalOpen) && (
            <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="bg-[#383838] border border-[#4a4a4a] rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.8)] w-full max-w-md overflow-hidden">
                <div
                  className={`bg-[#1A2634] px-6 py-5 flex justify-between items-center border-b-2 ${
                    isAddModalOpen ? "border-[#ff9100]" : "border-blue-500"
                  }`}
                >
                  <h3 className="text-white font-black uppercase tracking-widest text-sm flex items-center gap-3">
                    {isAddModalOpen ? (
                      <>
                        <UserPlus size={18} className="text-[#ff9100]" /> Add New User
                      </>
                    ) : (
                      <>
                        <Edit size={18} className="text-blue-500" /> Modify User
                      </>
                    )}
                  </h3>
                  <button
                    onClick={() =>
                      isAddModalOpen
                        ? setIsAddModalOpen(false)
                        : setIsEditModalOpen(false)
                    }
                    className="text-gray-400 hover:text-white bg-black/20 hover:bg-black/40 p-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form
                  onSubmit={isAddModalOpen ? handleAddUser : handleUpdateUser}
                  className="p-7 flex flex-col gap-5"
                >
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      value={
                        isAddModalOpen ? newUser.username : editUser.username
                      }
                      onChange={(e) =>
                        isAddModalOpen
                          ? setNewUser({ ...newUser, username: e.target.value })
                          : setEditUser({ ...editUser, username: e.target.value })
                      }
                      className="w-full bg-[#222] border border-[#4a4a4a] p-3 rounded-xl focus:outline-none focus:border-[#ff9100] transition-colors font-bold text-white shadow-inner"
                      placeholder="Enter username"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                      Employee ID
                    </label>
                    <input
                      type="text"
                      required
                      value={
                        isAddModalOpen
                          ? newUser.employeeId
                          : editUser.employeeId
                      }
                      onChange={(e) =>
                        isAddModalOpen
                          ? setNewUser({
                              ...newUser,
                              employeeId: e.target.value,
                            })
                          : setEditUser({
                              ...editUser,
                              employeeId: e.target.value,
                            })
                      }
                      className="w-full bg-[#222] border border-[#4a4a4a] p-3 rounded-xl focus:outline-none focus:border-[#ff9100] transition-colors font-bold text-white font-mono shadow-inner"
                      placeholder="Enter ID"
                    />
                  </div>

                  {isAddModalOpen && (
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={newUser.password}
                        onChange={(e) =>
                          setNewUser({ ...newUser, password: e.target.value })
                        }
                        className="w-full bg-[#222] border border-[#4a4a4a] p-3 rounded-xl focus:outline-none focus:border-[#ff9100] transition-colors font-bold text-white shadow-inner"
                        placeholder="Enter secure password"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1.5">
                      Role Privilege
                    </label>
                    <select
                      required
                      value={isAddModalOpen ? newUser.role : editUser.role}
                      onChange={(e) =>
                        isAddModalOpen
                          ? setNewUser({ ...newUser, role: e.target.value })
                          : setEditUser({ ...editUser, role: e.target.value })
                      }
                      className="w-full bg-[#222] border border-[#4a4a4a] p-3 rounded-xl focus:outline-none focus:border-[#ff9100] transition-colors font-bold text-white shadow-inner cursor-pointer"
                    >
                      <option value="" disabled className="text-gray-500">
                        Select Access Level
                      </option>
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-3 mt-4 pt-4 border-t border-[#4a4a4a]">
                    <button
                      type="button"
                      onClick={() =>
                        isAddModalOpen
                          ? setIsAddModalOpen(false)
                          : setIsEditModalOpen(false)
                      }
                      className="flex-1 bg-[#222] border border-[#4a4a4a] hover:bg-[#4a4a4a] text-gray-300 font-black text-xs uppercase tracking-widest py-3.5 rounded-xl transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className={`flex-1 text-white font-black text-xs uppercase tracking-widest py-3.5 rounded-xl transition-all shadow-lg border cursor-pointer ${
                        isAddModalOpen
                          ? "bg-[#ff9100] hover:bg-orange-500 border-[#ffaa33] shadow-[0_0_15px_rgba(255,145,0,0.3)]"
                          : "bg-blue-600 hover:bg-blue-500 border-blue-400 shadow-[0_0_15px_rgba(37,99,235,0.3)]"
                      }`}
                    >
                      {isAddModalOpen ? "Authorize User" : "Save Update"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Delete Confirmation Modal */}
{deleteTarget && (
  <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
    <div className="bg-[#383838] border border-[#4a4a4a] rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.8)] w-full max-w-md overflow-hidden">
      <div className="bg-[#1A2634] px-6 py-5 flex justify-between items-center border-b-2 border-red-500">
        <h3 className="text-white font-black uppercase tracking-widest text-sm flex items-center gap-3">
          <AlertTriangle size={18} className="text-red-500" /> Confirm Deletion
        </h3>
        <button
          onClick={() => !isDeleting && setDeleteTarget(null)}
          className="text-gray-400 hover:text-white bg-black/20 hover:bg-black/40 p-1.5 rounded-lg transition-colors cursor-pointer"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-7 flex flex-col gap-5">
        <p className="text-gray-300 text-sm leading-relaxed">
          Are you sure you want to permanently delete user{" "}
          <span className="text-white font-black">{deleteTarget.username}</span>{" "}
          <span className="text-[#ff9100] font-mono font-bold">
            ({deleteTarget.employeeId})
          </span>
          ? This action cannot be undone.
        </p>

        <div className="flex gap-3 pt-4 border-t border-[#4a4a4a]">
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => setDeleteTarget(null)}
            className="flex-1 bg-[#222] border border-[#4a4a4a] hover:bg-[#4a4a4a] text-gray-300 font-black text-xs uppercase tracking-widest py-3.5 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleDeleteUser}
            className="flex-1 bg-red-600 hover:bg-red-500 border border-red-400 text-white font-black text-xs uppercase tracking-widest py-3.5 rounded-xl transition-all shadow-[0_0_15px_rgba(220,38,38,0.3)] cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isDeleting ? (
              <>
                <Loader size={14} className="animate-spin" /> Deleting...
              </>
            ) : (
              <>
                <Trash2 size={14} /> Delete User
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  </div>
)}
        </div>
      ) : (
        /* ==========================================
           MAIN ADMIN DASHBOARD (FORM EDITOR VIEW)
           ========================================== */
        <div className="flex-1 flex flex-col items-center px-6 py-12 relative z-10">
          <div className="w-full max-w-[1200px] mb-8 flex flex-wrap items-center justify-between gap-4">
            <button
              onClick={() => navigate("/machine-shops")}
              className="flex items-center gap-2 px-4 py-2 bg-[#383838] hover:bg-[#ff9100] text-gray-200 hover:text-white border border-[#4a4a4a] rounded-xl font-bold text-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Machine Shops
            </button>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveView("users")}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#ff9100] hover:bg-orange-500 text-white border border-[#ffaa33] rounded-xl font-black text-xs uppercase tracking-widest shadow-[0_4px_15px_rgba(255,145,0,0.3)] transition-all cursor-pointer"
              >
                <Users className="w-4 h-4" />
                Manage Users
              </button>

              <span className="px-4 py-2 bg-[#383838] border border-[#4a4a4a] rounded-xl text-xs font-bold uppercase tracking-widest text-[#ff9100]">
                Machine Shop - {shopId}
              </span>
            </div>
          </div>

          <div className="mb-12 text-center">
            <div className="inline-flex p-4 bg-[#383838] rounded-full border border-[#4a4a4a] mb-4">
              <ShieldCheck
                className="w-10 h-10 text-[#ff9100]"
                strokeWidth={2.5}
              />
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
      )}
    </div>
  );
};

export default Admin;