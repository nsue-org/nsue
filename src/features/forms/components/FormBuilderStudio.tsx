"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Plus,
  Save,
  Settings2,
  Trash2,
} from "lucide-react";
import { FormsMaterialProvider } from "./FormsMaterialProvider";
import { FORMS_RADIUS } from "../theme";
import { PublicFormRenderer } from "./PublicFormRenderer";
import {
  FIELD_CATALOG,
  FORM_ACCENT_PRESETS,
  createDefaultField,
  createOptionId,
} from "../constants";
import { getFormById, updateNsueForm } from "../repository";
import { getPublicFormUrl, validateFormSlug } from "../slug";
import type {
  FormField,
  FormFieldType,
  FormPresentationMode,
  FormStatus,
  NsueFormRecord,
} from "../types";

interface FormBuilderStudioProps {
  formId: string;
  backHref?: string;
}

type StudioTab = "questions" | "preview" | "settings";

export function FormBuilderStudio({
  formId,
  backHref = "/workspace/forms",
}: FormBuilderStudioProps) {
  const [form, setForm] = useState<NsueFormRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<StudioTab>("questions");
  const [slugDraft, setSlugDraft] = useState("");
  const [slugError, setSlugError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [newFieldType, setNewFieldType] = useState<FormFieldType>("short_text");

  useEffect(() => {
    let active = true;
    setLoading(true);
    getFormById(formId)
      .then((data) => {
        if (!active) return;
        if (!data) {
          setError("Form not found or you do not have permission to edit it.");
        } else {
          setForm(data);
          setSlugDraft(data.slug);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load form.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [formId]);

  const mutateForm = (updater: (prev: NsueFormRecord) => NsueFormRecord) => {
    setForm((prev) => (prev ? updater(prev) : prev));
    setDirty(true);
  };

  const handleAddField = (type: FormFieldType) => {
    const field = createDefaultField(type);
    mutateForm((prev) => ({ ...prev, fields: [...prev.fields, field] }));
    setToast(`Added "${field.label}" question`);
  };

  const handleUpdateField = (fieldId: string, patch: Partial<FormField>) => {
    mutateForm((prev) => ({
      ...prev,
      fields: prev.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)),
    }));
  };

  const handleRemoveField = (fieldId: string) => {
    mutateForm((prev) => ({
      ...prev,
      fields: prev.fields.filter((f) => f.id !== fieldId),
    }));
  };

  const handleMoveField = (index: number, delta: -1 | 1) => {
    mutateForm((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.fields.length) return prev;
      const next = [...prev.fields];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, fields: next };
    });
  };

  const handleDuplicateField = (field: FormField, index: number) => {
    const copy: FormField = {
      ...field,
      id: createDefaultField(field.type).id,
      label: `${field.label} (Copy)`,
      options: field.options?.map((o) => ({ ...o, id: createOptionId() })),
    };
    mutateForm((prev) => {
      const next = [...prev.fields];
      next.splice(index + 1, 0, copy);
      return { ...prev, fields: next };
    });
  };

  const handleAddOption = (fieldId: string) => {
    mutateForm((prev) => ({
      ...prev,
      fields: prev.fields.map((f) => {
        if (f.id !== fieldId) return f;
        const opts = f.options ?? [];
        return {
          ...f,
          options: [
            ...opts,
            { id: createOptionId(), label: `Option ${opts.length + 1}` },
          ],
        };
      }),
    }));
  };

  const handleUpdateOption = (fieldId: string, optionId: string, label: string) => {
    mutateForm((prev) => ({
      ...prev,
      fields: prev.fields.map((f) =>
        f.id !== fieldId
          ? f
          : {
              ...f,
              options: (f.options ?? []).map((o) =>
                o.id === optionId ? { ...o, label } : o
              ),
            }
      ),
    }));
  };

  const handleRemoveOption = (fieldId: string, optionId: string) => {
    mutateForm((prev) => ({
      ...prev,
      fields: prev.fields.map((f) =>
        f.id !== fieldId
          ? f
          : {
              ...f,
              options: (f.options ?? []).filter((o) => o.id !== optionId),
            }
      ),
    }));
  };

  const handleSave = async (statusOverride?: FormStatus) => {
    if (!form) return;
    const slugCheck = validateFormSlug(slugDraft);
    if (!slugCheck.valid) {
      setSlugError(slugCheck.error ?? "Invalid link slug");
      setTab("settings");
      return;
    }
    setSlugError(null);
    setSaving(true);
    setError(null);
    try {
      const nextStatus = statusOverride ?? form.status;
      const updated = await updateNsueForm(form.id, {
        title: form.title.trim() || "Untitled form",
        description: form.description,
        slug: slugCheck.slug,
        status: nextStatus,
        presentation_mode: form.presentation_mode,
        theme: form.theme,
        settings: form.settings,
        fields: form.fields,
      });
      setForm(updated);
      setSlugDraft(updated.slug);
      setDirty(false);
      setToast(
        statusOverride === "published"
          ? `Published! Live at nsue.org/${updated.slug}`
          : statusOverride === "closed"
            ? "Form closed to new responses"
            : "Changes saved"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save form.";
      if (msg.toLowerCase().includes("duplicate") || msg.includes("unique")) {
        setSlugError("That short link is already taken. Try another slug.");
        setTab("settings");
      } else {
        setError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!form) return;
    try {
      const url = getPublicFormUrl(form.slug);
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setToast("Public link copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setToast("Could not copy link — copy it from Share & Settings.");
    }
  };

  if (loading) {
    return (
      <FormsMaterialProvider>
        <Box sx={{ maxWidth: 960, mx: "auto", p: { xs: 2.5, sm: 4 } }}>
          <Typography color="text.secondary">Loading form studio...</Typography>
        </Box>
      </FormsMaterialProvider>
    );
  }

  if (!form) {
    return (
      <FormsMaterialProvider>
        <Box sx={{ maxWidth: 720, mx: "auto", p: { xs: 2.5, sm: 4 } }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            {error || "Form not found."}
          </Alert>
          <Button component={Link} href={backHref} startIcon={<ArrowLeft size={16} />}>
            Back to My Forms
          </Button>
        </Box>
      </FormsMaterialProvider>
    );
  }

  const publicUrl = getPublicFormUrl(slugDraft || form.slug);
  const accent = form.theme?.accent || "#0b57d0";

  return (
    <FormsMaterialProvider accent={accent}>
      <Box sx={{ minHeight: "100vh", bgcolor: "#f8f9fa", pb: 10 }}>
        {/* Top Studio Bar */}
        <Box
          sx={{
            position: "sticky",
            top: 0,
            zIndex: 20,
            bgcolor: "#ffffff",
            borderBottom: "1px solid #e0e3e7",
          }}
        >
          <Box
            sx={{
              maxWidth: 1120,
              mx: "auto",
              px: { xs: 2, sm: 3 },
              py: 1.5,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              flexWrap: "wrap",
            }}
          >
            <Stack direction="row" spacing={1.5} sx={{ minWidth: 0, alignItems: "center" }}>
              <IconButton
                component={Link}
                href={backHref}
                size="small"
                aria-label="Back to My Forms"
              >
                <ArrowLeft size={18} />
              </IconButton>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="subtitle1"
                  noWrap
                  sx={{ fontWeight: 600, maxWidth: { xs: 190, sm: 360 } }}
                >
                  {form.title || "Untitled form"}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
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
                    sx={{ height: 20, fontSize: 11, textTransform: "capitalize" }}
                  />
                  <Typography variant="caption" color="text.secondary" noWrap>
                    /{form.slug}
                  </Typography>
                  {dirty && (
                    <Typography variant="caption" color="warning.main">
                      Unsaved
                    </Typography>
                  )}
                </Stack>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
              <Button
                component={Link}
                href={`/workspace/forms/${form.id}`}
                variant="text"
                size="small"
                startIcon={<BarChart3 size={15} />}
              >
                Responses ({form.submission_count})
              </Button>
              <Tooltip title="Copy public link">
                <IconButton size="small" onClick={() => void handleCopyUrl()}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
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
                    <ExternalLink size={16} />
                  </IconButton>
                </Tooltip>
              )}
              <Button
                variant="outlined"
                size="small"
                disabled={saving}
                startIcon={<Save size={15} />}
                onClick={() => void handleSave()}
              >
                {saving ? "Saving..." : "Save"}
              </Button>
              {form.status === "published" ? (
                <Button
                  variant="outlined"
                  color="warning"
                  size="small"
                  disabled={saving}
                  onClick={() => void handleSave("closed")}
                >
                  Close
                </Button>
              ) : (
                <Button
                  variant="contained"
                  size="small"
                  disabled={saving}
                  onClick={() => void handleSave("published")}
                >
                  Publish
                </Button>
              )}
            </Stack>
          </Box>

          <Box sx={{ maxWidth: 1120, mx: "auto", px: { xs: 1, sm: 3 } }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v as StudioTab)}>
              <Tab value="questions" label="Questions" />
              <Tab
                value="preview"
                icon={<Eye size={15} />}
                iconPosition="start"
                label="Preview"
              />
              <Tab
                value="settings"
                icon={<Settings2 size={15} />}
                iconPosition="start"
                label="Share & Settings"
              />
            </Tabs>
          </Box>
        </Box>

        <Box sx={{ maxWidth: 880, mx: "auto", px: { xs: 2, sm: 3 }, pt: 3.5 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {tab === "questions" && (
            <Stack spacing={2}>
              {/* Header Editor Card */}
              <Paper
                variant="outlined"
                sx={{
                  borderRadius: FORMS_RADIUS.card,
                  overflow: "hidden",
                }}
              >
                <Box sx={{ height: 5, width: "100%", bgcolor: accent }} />
                <Stack spacing={2} sx={{ p: { xs: 2.5, sm: 3.5 } }}>
                  <TextField
                    fullWidth
                    label="Form title"
                    value={form.title}
                    onChange={(e) =>
                      mutateForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                  />
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    label="Description (optional)"
                    placeholder="Explain what this form is for, deadlines, or instructions."
                    value={form.description}
                    onChange={(e) =>
                      mutateForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                  />
                </Stack>
              </Paper>

              {/* Fields List */}
              {form.fields.length === 0 ? (
                <Paper
                  variant="outlined"
                  sx={{ p: 4, borderRadius: FORMS_RADIUS.card, textAlign: "center" }}
                >
                  <Typography variant="subtitle1" gutterBottom>
                    No questions yet
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Add your first question below to build your form.
                  </Typography>
                </Paper>
              ) : (
                form.fields.map((field, idx) => {
                  const hasOptions =
                    field.type === "radio" ||
                    field.type === "checkbox" ||
                    field.type === "dropdown";
                  const catalogMeta = FIELD_CATALOG.find(
                    (c) => c.type === field.type
                  );

                  return (
                    <Paper
                      key={field.id}
                      variant="outlined"
                      sx={{ p: { xs: 2, sm: 3 }, borderRadius: FORMS_RADIUS.card }}
                    >
                      <Stack spacing={2}>
                        <Stack
                          direction={{ xs: "column", sm: "row" }}
                          spacing={1.5}
                          sx={{
                            alignItems: { xs: "stretch", sm: "center" },
                            justifyContent: "space-between",
                          }}
                        >
                          <Chip
                            size="small"
                            label={catalogMeta?.label ?? field.type}
                            variant="outlined"
                            sx={{ alignSelf: "flex-start" }}
                          />
                          <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                            <Tooltip title="Move up">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveField(idx, -1)}
                                >
                                  <ArrowUp size={15} />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="Move down">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={idx === form.fields.length - 1}
                                  onClick={() => handleMoveField(idx, 1)}
                                >
                                  <ArrowDown size={15} />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="Duplicate">
                              <IconButton
                                size="small"
                                onClick={() => handleDuplicateField(field, idx)}
                              >
                                <Copy size={15} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete question">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleRemoveField(field.id)}
                              >
                                <Trash2 size={15} />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        </Stack>

                        <TextField
                          fullWidth
                          label={field.type === "section" ? "Section title" : "Question"}
                          value={field.label}
                          onChange={(e) =>
                            handleUpdateField(field.id, { label: e.target.value })
                          }
                        />

                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                          <TextField
                            fullWidth
                            label="Helper description (optional)"
                            value={field.description ?? ""}
                            onChange={(e) =>
                              handleUpdateField(field.id, {
                                description: e.target.value,
                              })
                            }
                          />
                          {!hasOptions &&
                            field.type !== "yes_no" &&
                            field.type !== "rating" &&
                            field.type !== "date" &&
                            field.type !== "section" && (
                              <TextField
                                fullWidth
                                label="Placeholder"
                                value={field.placeholder ?? ""}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    placeholder: e.target.value,
                                  })
                                }
                              />
                            )}
                        </Stack>

                        {hasOptions && (
                          <Stack spacing={1}>
                            <Typography variant="caption" color="text.secondary">
                              Options
                            </Typography>
                            {(field.options ?? []).map((opt) => (
                              <Stack
                                key={opt.id}
                                direction="row"
                                spacing={1}
                                sx={{ alignItems: "center" }}
                              >
                                <TextField
                                  fullWidth
                                  value={opt.label}
                                  onChange={(e) =>
                                    handleUpdateOption(field.id, opt.id, e.target.value)
                                  }
                                />
                                <IconButton
                                  size="small"
                                  disabled={(field.options ?? []).length <= 1}
                                  onClick={() => handleRemoveOption(field.id, opt.id)}
                                >
                                  <Trash2 size={14} />
                                </IconButton>
                              </Stack>
                            ))}
                            <Button
                              size="small"
                              startIcon={<Plus size={14} />}
                              onClick={() => handleAddOption(field.id)}
                              sx={{ alignSelf: "flex-start" }}
                            >
                              Add option
                            </Button>
                          </Stack>
                        )}

                        {field.type !== "section" && (
                          <Box>
                            <Divider sx={{ mb: 1 }} />
                            <FormControlLabel
                              control={
                                <Switch
                                  size="small"
                                  checked={field.required}
                                  onChange={(e) =>
                                    handleUpdateField(field.id, {
                                      required: e.target.checked,
                                    })
                                  }
                                />
                              }
                              label="Required"
                            />
                          </Box>
                        )}
                      </Stack>
                    </Paper>
                  );
                })
              )}

              {/* Add Question Bar */}
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: FORMS_RADIUS.card }}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.5}
                  sx={{ alignItems: { xs: "stretch", sm: "center" } }}
                >
                  <FormControl size="small" sx={{ flex: 1 }}>
                    <InputLabel>Question type</InputLabel>
                    <Select
                      label="Question type"
                      value={newFieldType}
                      onChange={(e) => setNewFieldType(e.target.value as FormFieldType)}
                    >
                      {FIELD_CATALOG.map((item) => (
                        <MenuItem key={item.type} value={item.type}>
                          {item.label} — {item.description}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <Button
                    variant="contained"
                    startIcon={<Plus size={16} />}
                    onClick={() => handleAddField(newFieldType)}
                  >
                    Add question
                  </Button>
                </Stack>
              </Paper>
            </Stack>
          )}

          {tab === "preview" && (
            <Box>
              <Alert severity="info" sx={{ mb: 2.5, maxWidth: 680, mx: "auto" }}>
                Interactive preview — test submitting your form here without creating a
                real response.
              </Alert>
              <PublicFormRenderer form={{ ...form, slug: slugDraft }} previewMode />
            </Box>
          )}

          {tab === "settings" && (
            <Stack spacing={2.5}>
              <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: FORMS_RADIUS.card }}>
                <Typography variant="h6" gutterBottom>
                  Public link
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Anyone can access and submit this form without logging into NSUE.
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <TextField
                    fullWidth
                    label="Short URL slug"
                    value={slugDraft}
                    onChange={(e) => {
                      setSlugDraft(e.target.value.toLowerCase());
                      setSlugError(null);
                      setDirty(true);
                    }}
                    error={Boolean(slugError)}
                    helperText={slugError || `Public link: ${publicUrl}`}
                  />
                  <Button
                    variant="outlined"
                    startIcon={copied ? <Check size={16} /> : <Copy size={16} />}
                    onClick={() => void handleCopyUrl()}
                    sx={{ alignSelf: { xs: "flex-start", sm: "flex-start" }, mt: { sm: 0.25 } }}
                  >
                    {copied ? "Copied" : "Copy link"}
                  </Button>
                </Stack>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: FORMS_RADIUS.card }}>
                <Typography variant="h6" gutterBottom>
                  Appearance & experience
                </Typography>
                <Stack spacing={2.5}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Presentation style</InputLabel>
                    <Select
                      label="Presentation style"
                      value={form.presentation_mode}
                      onChange={(e) =>
                        mutateForm((prev) => ({
                          ...prev,
                          presentation_mode: e.target.value as FormPresentationMode,
                        }))
                      }
                    >
                      <MenuItem value="classic">
                        Classic (All questions on one clean page)
                      </MenuItem>
                      <MenuItem value="conversational">
                        Conversational (One question at a time, guided flow)
                      </MenuItem>
                    </Select>
                  </FormControl>

                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }}>
                      Accent color
                    </Typography>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                      {FORM_ACCENT_PRESETS.map((preset) => {
                        const selected = form.theme.accent === preset.value;
                        return (
                          <Chip
                            key={preset.value}
                            label={preset.name}
                            onClick={() =>
                              mutateForm((prev) => ({
                                ...prev,
                                theme: { ...prev.theme, accent: preset.value },
                              }))
                            }
                            variant={selected ? "filled" : "outlined"}
                            sx={{
                              bgcolor: selected ? preset.value : "transparent",
                              color: selected ? "#ffffff" : "inherit",
                              borderColor: preset.value,
                            }}
                          />
                        );
                      })}
                    </Stack>
                  </Box>
                </Stack>
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: FORMS_RADIUS.card }}>
                <Typography variant="h6" gutterBottom>
                  Submission & confirmation
                </Typography>
                <Stack spacing={2}>
                  <TextField
                    fullWidth
                    label="Submit button label"
                    value={form.settings.submitLabel}
                    onChange={(e) =>
                      mutateForm((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, submitLabel: e.target.value },
                      }))
                    }
                  />
                  <TextField
                    fullWidth
                    label="Confirmation heading"
                    value={form.settings.confirmationTitle}
                    onChange={(e) =>
                      mutateForm((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          confirmationTitle: e.target.value,
                        },
                      }))
                    }
                  />
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    label="Confirmation message"
                    value={form.settings.confirmationMessage}
                    onChange={(e) =>
                      mutateForm((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          confirmationMessage: e.target.value,
                        },
                      }))
                    }
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={form.settings.allowMultiple}
                        onChange={(e) =>
                          mutateForm((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              allowMultiple: e.target.checked,
                            },
                          }))
                        }
                      />
                    }
                    label="Allow submitting another response after completion"
                  />
                </Stack>
              </Paper>
            </Stack>
          )}
        </Box>

        <Snackbar
          open={Boolean(toast)}
          autoHideDuration={2600}
          onClose={() => setToast(null)}
          message={toast}
        />
      </Box>
    </FormsMaterialProvider>
  );
}
