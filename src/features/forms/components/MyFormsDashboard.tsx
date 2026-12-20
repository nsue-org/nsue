"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ArrowLeft,
  BarChart3,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { FormsMaterialProvider } from "./FormsMaterialProvider";
import { FORMS_RADIUS } from "../theme";
import {
  createNsueForm,
  deleteNsueForm,
  listExecutiveForms,
} from "../repository";
import {
  getPublicFormUrl,
  getWorkspaceHomeUrl,
  slugifyFormTitle,
  validateFormSlug,
} from "../slug";
import type { FormPresentationMode, FormStatus, NsueFormRecord } from "../types";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface MyFormsDashboardProps {
  showBackToWorkspace?: boolean;
}

export function MyFormsDashboard({
  showBackToWorkspace = true,
}: MyFormsDashboardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeWorkspace, currentExecutive } = useWorkspace();
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authResolved, setAuthResolved] = useState(false);

  useEffect(() => {
    let active = true;
    createSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => {
        if (!active) return;
        setAuthUserId(data.user?.id ?? null);
        setAuthResolved(true);
      })
      .catch(() => {
        if (!active) return;
        setAuthUserId(null);
        setAuthResolved(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const isOverseer = useMemo(() => {
    const role = (currentExecutive?.role ?? "").toLowerCase();
    const pos = (currentExecutive?.positionTitle ?? "").toLowerCase();
    return (
      role === "president" ||
      role === "general_secretary" ||
      pos.includes("president") ||
      pos.includes("general secretary")
    );
  }, [currentExecutive]);

  const [forms, setForms] = useState<NsueFormRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<FormStatus | "all">("all");
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [mode, setMode] = useState<FormPresentationMode>("classic");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadForms = useCallback(async () => {
    if (!authResolved) return;
    if (scope === "mine" && !authUserId) {
      setLoading(false);
      setError("Please sign in to view your forms.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await listExecutiveForms(scope, authUserId ?? undefined);
      setForms(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load forms.");
    } finally {
      setLoading(false);
    }
  }, [scope, authUserId, authResolved]);

  useEffect(() => {
    void loadForms();
  }, [loadForms]);

  useEffect(() => {
    if (searchParams?.get("new") === "1") {
      setCreateOpen(true);
    }
  }, [searchParams]);

  const filteredForms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return forms.filter((f) => {
      if (statusFilter !== "all" && f.status !== statusFilter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.slug.toLowerCase().includes(q) ||
        f.owner_name.toLowerCase().includes(q) ||
        f.owner_office.toLowerCase().includes(q)
      );
    });
  }, [forms, search, statusFilter]);

  const handleCreate = async () => {
    setCreateError(null);
    if (!title.trim()) {
      setCreateError("Please enter a form title.");
      return;
    }
    const slugCheck = validateFormSlug(slug || title);
    if (!slugCheck.valid) {
      setCreateError(slugCheck.error ?? "Invalid short link.");
      return;
    }
    if (!authUserId) {
      setCreateError("Please sign in again to create a form.");
      return;
    }

    setCreating(true);
    try {
      const created = await createNsueForm({
        title: title.trim(),
        description: description.trim(),
        slug: slugCheck.slug,
        presentation_mode: mode,
        workspace_id: activeWorkspace?.id ?? null,
        owner_user_id: authUserId,
        owner_name: currentExecutive?.fullName ?? currentExecutive?.email ?? "",
        owner_office: currentExecutive?.officeName ?? "",
        owner_position: currentExecutive?.positionTitle ?? "",
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setSlug("");
      setSlugTouched(false);
      router.push(`/workspace/forms/${created.id}/edit`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create form.";
      if (msg.toLowerCase().includes("duplicate") || msg.includes("unique")) {
        setCreateError("That short link is already in use. Choose another.");
      } else {
        setCreateError(msg);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (form: NsueFormRecord) => {
    try {
      const url = getPublicFormUrl(form.slug);
      await navigator.clipboard.writeText(url);
      setCopiedId(form.id);
      setToast(`Copied ${url}`);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setToast("Unable to copy automatically. Open the form to copy its URL.");
    }
  };

  const handleDelete = async (form: NsueFormRecord) => {
    const ok = window.confirm(
      `Delete "${form.title}" and all ${form.submission_count} submissions? This cannot be undone.`
    );
    if (!ok) return;
    try {
      await deleteNsueForm(form.id);
      setForms((prev) => prev.filter((item) => item.id !== form.id));
      setToast("Form deleted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete form.");
    }
  };

  return (
    <FormsMaterialProvider>
      <Box sx={{ minHeight: "100dvh", bgcolor: "#f8f9fa", py: { xs: 2.5, sm: 4 }, px: { xs: 2, sm: 3.5 }, pb: "max(2rem, env(safe-area-inset-bottom, 0px))" }}>
        <Box sx={{ maxWidth: 1120, mx: "auto" }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{
              mb: 3,
              justifyContent: "space-between",
              alignItems: { xs: "flex-start", sm: "center" },
            }}
          >
            <Box>
              {showBackToWorkspace && (
                <Button
                  component="a"
                  href={getWorkspaceHomeUrl()}
                  size="small"
                  startIcon={<ArrowLeft size={15} />}
                  sx={{ mb: 1, pl: 0 }}
                >
                  Back to Workspace
                </Button>
              )}
              <Typography variant="h4" sx={{ fontSize: { xs: "1.6rem", sm: "2rem" } }}>
                My Forms
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Create registration forms, publish clean nsue.org links, and inspect
                live submissions here.
              </Typography>
            </Box>
            <Button
              variant="contained"
              startIcon={<Plus size={16} />}
              onClick={() => setCreateOpen(true)}
            >
              Create Form
            </Button>
          </Stack>

          {error && (
            <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {/* Filters */}
          <Paper variant="outlined" sx={{ p: 2, borderRadius: FORMS_RADIUS.card, mb: 2.5 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={1.5}
              sx={{
                alignItems: { xs: "stretch", md: "center" },
                justifyContent: "space-between",
              }}
            >
              <TextField
                placeholder="Search forms by title or link..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ minWidth: { md: 280 } }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search size={15} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                {(["all", "published", "draft", "closed"] as const).map((status) => (
                  <Chip
                    key={status}
                    label={status === "all" ? "All" : status}
                    onClick={() => setStatusFilter(status)}
                    color={statusFilter === status ? "primary" : "default"}
                    variant={statusFilter === status ? "filled" : "outlined"}
                    sx={{ textTransform: "capitalize" }}
                  />
                ))}
                {isOverseer && (
                  <Chip
                    label={scope === "all" ? "All Union Forms" : "My Forms Only"}
                    onClick={() =>
                      setScope((prev) => (prev === "mine" ? "all" : "mine"))
                    }
                    variant={scope === "all" ? "filled" : "outlined"}
                    color={scope === "all" ? "secondary" : "default"}
                  />
                )}
              </Stack>
            </Stack>
          </Paper>

          {/* Table */}
          <Paper variant="outlined" sx={{ borderRadius: FORMS_RADIUS.card, overflow: "hidden" }}>
            {loading ? (
              <Box sx={{ p: 5, textAlign: "center" }}>
                <Typography color="text.secondary">Loading your forms...</Typography>
              </Box>
            ) : filteredForms.length === 0 ? (
              <Box sx={{ p: 6, textAlign: "center" }}>
                <Typography variant="h6" gutterBottom>
                  No forms found
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                  Create your first form to generate a clean public link like
                  nsue.org/football-registration.
                </Typography>
                <Button
                  variant="contained"
                  startIcon={<Plus size={16} />}
                  onClick={() => setCreateOpen(true)}
                >
                  Create Form
                </Button>
              </Box>
            ) : (
              <TableContainer
                tabIndex={0}
                role="region"
                aria-label="Forms list"
                sx={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}
              >
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#f8f9fa" }}>
                      <TableCell sx={{ fontWeight: 600 }}>Form</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">
                        Responses
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Public link</TableCell>
                      {scope === "all" && (
                        <TableCell sx={{ fontWeight: 600 }}>Owner</TableCell>
                      )}
                      <TableCell sx={{ fontWeight: 600 }} align="right">
                        Actions
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredForms.map((form) => {
                      const isOwner = form.owner_user_id === authUserId;
                      return (
                        <TableRow key={form.id} hover>
                          <TableCell>
                            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                              {form.title}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Updated{" "}
                              {new Date(form.updated_at).toLocaleDateString()}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={form.status}
                              color={
                                form.status === "published"
                                  ? "success"
                                  : form.status === "closed"
                                    ? "warning"
                                    : "default"
                              }
                              variant="outlined"
                              sx={{ textTransform: "capitalize" }}
                            />
                          </TableCell>
                          <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                            <Button
                              component={Link}
                              href={`/workspace/forms/${form.id}`}
                              size="small"
                              variant="text"
                              startIcon={<BarChart3 size={14} />}
                            >
                              {form.submission_count}
                            </Button>
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                              <Typography
                                variant="body2"
                                sx={{ fontFamily: "monospace", fontSize: 12.5 }}
                              >
                                /{form.slug}
                              </Typography>
                              <Tooltip title="Copy public URL">
                                <IconButton
                                  size="small"
                                  onClick={() => void handleCopy(form)}
                                >
                                  {copiedId === form.id ? (
                                    <Check size={14} />
                                  ) : (
                                    <Copy size={14} />
                                  )}
                                </IconButton>
                              </Tooltip>
                              {form.status === "published" && (
                                <Tooltip title="Open public form">
                                  <IconButton
                                    size="small"
                                    component="a"
                                    href={getPublicFormUrl(form.slug)}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <ExternalLink size={14} />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </Stack>
                          </TableCell>
                          {scope === "all" && (
                            <TableCell>
                              <Typography variant="body2">
                                {form.owner_name || "Executive"}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {form.owner_office}
                              </Typography>
                            </TableCell>
                          )}
                          <TableCell align="right">
                            <Stack
                              direction="row"
                              spacing={0.5}
                              sx={{ justifyContent: "flex-end" }}
                            >
                              <Tooltip title="View responses & stats">
                                <IconButton
                                  size="small"
                                  component={Link}
                                  href={`/workspace/forms/${form.id}`}
                                >
                                  <BarChart3 size={16} />
                                </IconButton>
                              </Tooltip>
                              {isOwner && (
                                <>
                                  <Tooltip title="Edit form">
                                    <IconButton
                                      size="small"
                                      component={Link}
                                      href={`/workspace/forms/${form.id}/edit`}
                                    >
                                      <Edit3 size={16} />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Delete form">
                                    <IconButton
                                      size="small"
                                      color="error"
                                      onClick={() => void handleDelete(form)}
                                    >
                                      <Trash2 size={16} />
                                    </IconButton>
                                  </Tooltip>
                                </>
                              )}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </Box>

        {/* Create Form Dialog */}
        <Dialog
          open={createOpen}
          onClose={() => !creating && setCreateOpen(false)}
          fullWidth
          maxWidth="sm"
        >
          <DialogTitle>Create new form</DialogTitle>
          <DialogContent>
            <Stack spacing={2.25} sx={{ mt: 1 }}>
              {createError && <Alert severity="error">{createError}</Alert>}
              <TextField
                autoFocus
                fullWidth
                label="Form title"
                placeholder="e.g. Football Registration 2026"
                value={title}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitle(next);
                  if (!slugTouched) setSlug(slugifyFormTitle(next));
                }}
              />
              <TextField
                fullWidth
                label="Short public link slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase());
                }}
                helperText={`Public link: nsue.org/${slug ? slugifyFormTitle(slug) : "your-form-link"}`}
              />
              <TextField
                fullWidth
                multiline
                minRows={2}
                label="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <FormControl fullWidth size="small">
                <InputLabel>Presentation mode</InputLabel>
                <Select
                  label="Presentation mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as FormPresentationMode)}
                >
                  <MenuItem value="classic">
                    Classic (All questions on one page)
                  </MenuItem>
                  <MenuItem value="conversational">
                    Conversational (One question at a time)
                  </MenuItem>
                </Select>
              </FormControl>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={() => void handleCreate()}
              disabled={creating}
            >
              {creating ? "Creating..." : "Create & open builder"}
            </Button>
          </DialogActions>
        </Dialog>

        <Snackbar
          open={Boolean(toast)}
          autoHideDuration={2500}
          onClose={() => setToast(null)}
          message={toast}
        />
      </Box>
    </FormsMaterialProvider>
  );
}
