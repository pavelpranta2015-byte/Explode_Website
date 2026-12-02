"use client";

import React, { useState } from "react";
import { FolderTree, Plus, Edit2, Check, X, Eye, EyeOff, RefreshCw, Trash2 } from "lucide-react";

interface Category {
  id: string;
  slug: string;
  name_en: string;
  name_bn: string;
  description_en: string | null;
  description_bn: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

interface CategoryManagementProps {
  categories: Category[];
  onRefresh: () => void;
  adminToken?: string;
}

export const CategoryManagement: React.FC<CategoryManagementProps> = ({
  categories,
  onRefresh,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Category>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCat, setNewCat] = useState({
    slug: "",
    name_en: "",
    name_bn: "",
    description_en: "",
    description_bn: "",
    sort_order: categories.length + 1,
    is_active: true,
  });
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditForm({ ...cat });
    setMsg(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEdit = async () => {
    if (!editingId) return;
    setIsSaving(true);
    setMsg(null);

    try {
      const res = await fetch("/api/admin/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingId, ...editForm }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMsg({ text: "Category updated successfully." });
        setEditingId(null);
        onRefresh();
      } else {
        setMsg({ text: data.message || "Failed to update category.", error: true });
      }
    } catch {
      setMsg({ text: "Network error saving category.", error: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCat.name_en || !newCat.name_bn || !newCat.slug) {
      setMsg({ text: "Please enter English name, Bengali name, and a unique slug.", error: true });
      return;
    }

    setIsSaving(true);
    setMsg(null);

    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCat),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMsg({ text: `Category "${newCat.name_en}" created successfully.` });
        setShowAddModal(false);
        setNewCat({
          slug: "",
          name_en: "",
          name_bn: "",
          description_en: "",
          description_bn: "",
          sort_order: categories.length + 2,
          is_active: true,
        });
        onRefresh();
      } else {
        setMsg({ text: data.message || "Failed to create category.", error: true });
      }
    } catch {
      setMsg({ text: "Network error creating category.", error: true });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleActiveStatus = async (cat: Category) => {
    try {
      await fetch("/api/admin/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cat.id, is_active: !cat.is_active }),
      });
      onRefresh();
    } catch {
      // silent
    }
  };

  const deleteCategory = async (cat: Category) => {
    if (!window.confirm(`Are you sure you want to delete category "${cat.name_en}"?`)) {
      return;
    }
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/categories?id=${encodeURIComponent(cat.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMsg({ text: `Category "${cat.name_en}" deleted successfully.` });
        onRefresh();
      } else {
        setMsg({ text: data.message || "Failed to delete category.", error: true });
      }
    } catch {
      setMsg({ text: "Network error deleting category.", error: true });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#D7C5A5]/40 shadow-xs">
        <div>
          <h2 className="text-xl font-bold font-serif-heading text-[#292B26]">
            Category and Collection Management
          </h2>
          <p className="text-xs text-[#77786F] mt-1">
            Manage public store categories. All categories dynamically power your navigation and filter menus.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRefresh}
            className="p-2.5 rounded-full border border-[#D7C5A5]/60 hover:bg-[#FAF7F2] text-[#465137] transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#68734B] hover:bg-[#465137] text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Category</span>
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-xl text-xs font-medium ${
            msg.error ? "bg-red-50 text-red-700 border border-red-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Categories Table */}
      <div className="bg-white rounded-2xl border border-[#D7C5A5]/40 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#292B26]">
            <thead className="bg-[#FAF7F2] border-b border-[#D7C5A5]/30 uppercase tracking-wider text-[11px] font-bold text-[#465137]">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Category Name (English)</th>
                <th className="px-5 py-3.5">Bengali Name</th>
                <th className="px-5 py-3.5">Slug / URL Path</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D7C5A5]/20">
              {categories.map((c) => {
                const isEditing = editingId === c.id;

                if (isEditing) {
                  return (
                    <tr key={c.id} className="bg-amber-50/50">
                      <td className="px-5 py-3 w-16">
                        <input
                          type="number"
                          value={editForm.sort_order ?? c.sort_order}
                          onChange={(e) => setEditForm({ ...editForm, sort_order: Number(e.target.value) })}
                          className="w-14 px-2 py-1 text-xs border border-[#D7C5A5] rounded-md bg-white"
                        />
                      </td>
                      <td className="px-5 py-3">
                        <input
                          type="text"
                          value={editForm.name_en ?? c.name_en}
                          onChange={(e) => setEditForm({ ...editForm, name_en: e.target.value })}
                          className="w-full px-2.5 py-1 text-xs border border-[#D7C5A5] rounded-md bg-white font-medium"
                        />
                      </td>
                      <td className="px-5 py-3">
                        <input
                          type="text"
                          value={editForm.name_bn ?? c.name_bn}
                          onChange={(e) => setEditForm({ ...editForm, name_bn: e.target.value })}
                          className="w-full px-2.5 py-1 text-xs border border-[#D7C5A5] rounded-md bg-white"
                        />
                      </td>
                      <td className="px-5 py-3 font-mono text-[11px] text-[#77786F]">{c.slug}</td>
                      <td className="px-5 py-3">
                        <select
                          value={editForm.is_active ? "true" : "false"}
                          onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === "true" })}
                          className="px-2 py-1 text-xs border border-[#D7C5A5] rounded-md bg-white font-medium"
                        >
                          <option value="true">Active (Visible)</option>
                          <option value="false">Archived (Hidden)</option>
                        </select>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={saveEdit}
                            disabled={isSaving}
                            className="p-1.5 text-emerald-700 hover:bg-emerald-100 rounded-lg"
                            title="Save"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg"
                            title="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={c.id} className="hover:bg-[#FAF7F2]/50 transition-colors">
                    <td className="px-5 py-4 font-mono font-bold text-[#68734B]">{c.sort_order}</td>
                    <td className="px-5 py-4 font-semibold text-[#292B26]">{c.name_en}</td>
                    <td className="px-5 py-4 text-[#465137]">{c.name_bn}</td>
                    <td className="px-5 py-4 font-mono text-[11px] text-[#77786F]">
                      <code className="bg-gray-100 px-2 py-0.5 rounded text-[11px]">/category/{c.slug}</code>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          c.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {c.is_active ? "Active" : "Archived"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => toggleActiveStatus(c)}
                          className="p-1.5 text-[#77786F] hover:text-[#465137] rounded-lg hover:bg-gray-100 transition-colors"
                          title={c.is_active ? "Deactivate / Archive" : "Activate"}
                        >
                          {c.is_active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-gray-400" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          className="p-1.5 text-[#68734B] hover:text-[#465137] rounded-lg hover:bg-[#FAF7F2] transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCategory(c)}
                          className="p-1.5 text-red-500 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors"
                          title="Delete Category"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Category Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl border border-[#D7C5A5]/60 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D7C5A5]/30 pb-3">
              <h3 className="font-serif-heading font-bold text-lg text-[#292B26]">Add New Category</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-[#77786F] hover:text-[#292B26]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Category Name (English) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Prayer Sets"
                  value={newCat.name_en}
                  onChange={(e) => {
                    const en = e.target.value;
                    const slugified = en
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, "");
                    setNewCat({ ...newCat, name_en: en, slug: newCat.slug || slugified });
                  }}
                  className="w-full text-xs px-3 py-2 border border-[#D7C5A5] rounded-xl focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Category Name (Bengali) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. প্রেয়ার সেট"
                  value={newCat.name_bn}
                  onChange={(e) => setNewCat({ ...newCat, name_bn: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-[#D7C5A5] rounded-xl focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Slug / URL Path *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. prayer-sets"
                  value={newCat.slug}
                  onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })}
                  className="w-full font-mono text-xs px-3 py-2 border border-[#D7C5A5] rounded-xl focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  value={newCat.sort_order}
                  onChange={(e) => setNewCat({ ...newCat, sort_order: Number(e.target.value) })}
                  className="w-full text-xs px-3 py-2 border border-[#D7C5A5] rounded-xl focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#D7C5A5]/30">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-full border border-[#D7C5A5] text-xs font-semibold text-[#77786F] hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-full bg-[#68734B] hover:bg-[#465137] text-white text-xs font-semibold shadow-xs"
                >
                  {isSaving ? "Saving..." : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
