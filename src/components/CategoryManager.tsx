import { useState } from 'react';
import { Archive, ArchiveRestore, FolderPlus, Pencil, Plus, Trash2, Check, X } from 'lucide-react';
import { db, createUuid, type Category } from '../db/schema';

interface CategoryManagerProps {
  categories: Category[];
}

const PALETTE = [
  '#4b6e4f',
  '#5c8561',
  '#c5a059',
  '#d49b4b',
  '#7e8c69',
  '#6a8caf',
  '#9c6b6b',
  '#8c78a6',
];

export function CategoryManager({ categories }: CategoryManagerProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PALETTE[0]);
  const [showArchived, setShowArchived] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(PALETTE[0]);

  const [addingSubTo, setAddingSubTo] = useState<string | null>(null);
  const [subName, setSubName] = useState('');

  const visible = categories.filter((c) => (showArchived ? true : !c.archived));
  const parents = visible.filter((c) => c.parentId === null);

  const handleAddParent = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    await db.categories.put({
      id: createUuid(),
      name: trimmed,
      parentId: null,
      color: newColor,
      archived: false,
      updatedAt: Date.now(),
      deletedAt: null,
    });
    setNewName('');
  };

  const handleAddSubcategory = async (parent: Category) => {
    const trimmed = subName.trim();
    if (!trimmed) return;
    await db.categories.put({
      id: createUuid(),
      name: trimmed,
      parentId: parent.id,
      color: parent.color,
      archived: false,
      updatedAt: Date.now(),
      deletedAt: null,
    });
    setSubName('');
    setAddingSubTo(null);
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
  };

  const saveEdit = async (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    await db.categories.update(id, {
      name: trimmed,
      color: editColor,
      updatedAt: Date.now(),
    });
    setEditingId(null);
  };

  const toggleArchive = async (cat: Category) => {
    await db.categories.update(cat.id, {
      archived: !cat.archived,
      updatedAt: Date.now(),
    });
  };

  const softDelete = async (cat: Category) => {
    const now = Date.now();
    const children = categories.filter((c) => c.parentId === cat.id);
    await db.transaction('rw', db.categories, async () => {
      await db.categories.update(cat.id, { deletedAt: now, updatedAt: now });
      for (const child of children) {
        await db.categories.update(child.id, { deletedAt: now, updatedAt: now });
      }
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">Work Categories</h2>
          <p className="text-sm text-[var(--text-muted)]">
            Organize focus sessions into hierarchical parent categories and subcategories.
          </p>
        </div>
        <button
          onClick={() => setShowArchived((v) => !v)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          {showArchived ? 'Hide Archived' : 'Show Archived'}
        </button>
      </div>

      {/* Add Parent Category */}
      <form
        onSubmit={(e) => void handleAddParent(e)}
        className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New parent category (e.g. Deep Work, Research)..."
          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[#4b6e4f]"
        />
        <div className="flex items-center gap-1.5">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setNewColor(c)}
              className={`h-6 w-6 rounded-full border-2 transition ${
                newColor === c ? 'scale-110 border-white' : 'border-transparent opacity-80'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Select color ${c}`}
            />
          ))}
        </div>
        <button
          type="submit"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#4b6e4f] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5c8561]"
        >
          <FolderPlus className="h-4 w-4" />
          Add Category
        </button>
      </form>

      {/* Category Tree */}
      <div className="flex flex-col gap-3">
        {parents.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">
            No categories yet. Add a parent category above to get started.
          </div>
        )}

        {parents.map((parent) => {
          const children = visible.filter((c) => c.parentId === parent.id);
          const isEditing = editingId === parent.id;

          return (
            <div
              key={parent.id}
              className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 ${
                parent.archived ? 'opacity-60' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                {isEditing ? (
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-1.5 text-sm text-[var(--text-primary)] outline-none"
                    />
                    <div className="flex items-center gap-1">
                      {PALETTE.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setEditColor(c)}
                          className={`h-5 w-5 rounded-full border ${
                            editColor === c ? 'border-white' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <button
                      onClick={() => void saveEdit(parent.id)}
                      className="rounded-lg bg-[#4b6e4f] p-1.5 text-white"
                      aria-label="Save category"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)]"
                      aria-label="Cancel edit"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: parent.color }}
                    />
                    <span className="font-semibold text-[var(--text-primary)]">{parent.name}</span>
                    {parent.archived && (
                      <span className="rounded-full bg-[var(--bg-base)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Archived
                      </span>
                    )}
                  </div>
                )}

                {!isEditing && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setAddingSubTo(addingSubTo === parent.id ? null : parent.id);
                        setSubName('');
                      }}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#739e78] hover:bg-white/5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Subcategory
                    </button>
                    <button
                      onClick={() => startEdit(parent)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-primary)]"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => void toggleArchive(parent)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-primary)]"
                      title={parent.archived ? 'Unarchive' : 'Archive'}
                    >
                      {parent.archived ? (
                        <ArchiveRestore className="h-4 w-4" />
                      ) : (
                        <Archive className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      onClick={() => void softDelete(parent)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[#c96258]/10 hover:text-[#c96258]"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Add Subcategory Inline Input */}
              {addingSubTo === parent.id && (
                <div className="mt-3 flex items-center gap-2 pl-6">
                  <input
                    type="text"
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder={`Add subcategory under ${parent.name}...`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleAddSubcategory(parent);
                    }}
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-1.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#4b6e4f]"
                  />
                  <button
                    onClick={() => void handleAddSubcategory(parent)}
                    className="rounded-lg bg-[#4b6e4f] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Add
                  </button>
                </div>
              )}

              {/* Subcategories */}
              {children.length > 0 && (
                <div className="mt-3 flex flex-col gap-2 border-l border-[var(--border-subtle)] pl-4 ml-1.5">
                  {children.map((child) => (
                    <div
                      key={child.id}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg-base)] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: child.color }}
                        />
                        <span className="text-sm text-[var(--text-primary)]">{child.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => void toggleArchive(child)}
                          className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          title={child.archived ? 'Unarchive' : 'Archive'}
                        >
                          {child.archived ? (
                            <ArchiveRestore className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => void softDelete(child)}
                          className="rounded p-1 text-[var(--text-muted)] hover:text-[#c96258]"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
