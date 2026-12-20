"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ArrowLeft,
  Download,
  Edit3,
  ExternalLink,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormsMaterialProvider } from "./FormsMaterialProvider";
import { FORMS_RADIUS } from "../theme";
import { getPublicFormUrl } from "../slug";
import { exportSubmissionsAsCsv, exportSubmissionsAsJson } from "../export";
import {
  deleteFormSubmission,
  getFormById,
  listFormSubmissions,
} from "../repository";
import { computeFormStats, formatAnswerValue } from "../stats";
import type { NsueFormRecord, NsueFormSubmissionRecord } from "../types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface FormResponsesViewProps {
  formId: string;
}

export function FormResponsesView({ formId }: FormResponsesViewProps) {
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [form, setForm] = useState<NsueFormRecord | null>(null);

  useEffect(() => {
    let active = true;
    createSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => {
        if (active) setAuthUserId(data.user?.id ?? null);
      })
      .catch(() => {
        if (active) setAuthUserId(null);
      });
    return () => {
      active = false;
    };
  }, []);
  const [submissions, setSubmissions] = useState<NsueFormSubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"summary" | "individual">("summary");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<NsueFormSubmissionRecord | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getFormById(formId), listFormSubmissions(formId)])
      .then(([formData, submissionRows]) => {
        if (!active) return;
        if (!formData) {
          setError("Form not found or access denied.");
        } else {
          setForm(formData);
          setSubmissions(submissionRows);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load form responses."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [formId]);

  const stats = useMemo(
    () => (form ? computeFormStats(form.fields, submissions) : []),
    [form, submissions]
  );

  const questionFields = useMemo(
    () => (form ? form.fields.filter((f) => f.type !== "section") : []),
    [form]
  );

  const filteredSubmissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return submissions;
    return submissions.filter((sub) => {
      const name = (sub.respondent_name ?? "").toLowerCase();
      const email = (sub.respondent_email ?? "").toLowerCase();
      if (name.includes(q) || email.includes(q)) return true;
      return Object.values(sub.answers ?? {}).some((v) =>
        formatAnswerValue(v).toLowerCase().includes(q)
      );
    });
  }, [submissions, search]);

  const handleDeleteSubmission = async (subId: string) => {
    const ok = window.confirm("Delete this submission permanently?");
    if (!ok) return;
    try {
      await deleteFormSubmission(subId);
      setSubmissions((prev) => prev.filter((item) => item.id !== subId));
      if (selected?.id === subId) setSelected(null);
      setForm((prev) =>
        prev
          ? { ...prev, submission_count: Math.max(prev.submission_count - 1, 0) }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete submission."
      );
    }
  };

  if (loading) {
    return (
      <FormsMaterialProvider>
        <Box sx={{ maxWidth: 1080, mx: "auto", p: 4 }}>
          <Typography color="text.secondary">Loading responses...</Typography>
        </Box>
      </FormsMaterialProvider>
    );
  }

  if (!form) {
    return (
      <FormsMaterialProvider>
        <Box sx={{ maxWidth: 720, mx: "auto", p: 4 }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            {error || "Form not found."}
          </Alert>
          <Button
            component={Link}
            href="/workspace/forms"
            startIcon={<ArrowLeft size={15} />}
          >
            Back to My Forms
          </Button>
        </Box>
      </FormsMaterialProvider>
    );
  }

  const isOwner = form.owner_user_id === authUserId;

  return (
    <FormsMaterialProvider accent={form.theme?.accent || "#0b57d0"}>
      <Box sx={{ minHeight: "100vh", bgcolor: "#f8f9fa", py: 4, px: { xs: 2, sm: 3.5 } }}>
        <Box sx={{ maxWidth: 1080, mx: "auto" }}>
          <Button
            component={Link}
            href="/workspace/forms"
            size="small"
            startIcon={<ArrowLeft size={15} />}
            sx={{ mb: 1.5, pl: 0 }}
          >
            Back to My Forms
          </Button>

          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={2}
            sx={{
              mb: 3,
              justifyContent: "space-between",
              alignItems: { xs: "flex-start", md: "center" },
            }}
          >
            <Box>
              <Stack direction="row" spacing={1.25} sx={{ mb: 0.5, alignItems: "center" }}>
                <Typography variant="h4" sx={{ fontSize: { xs: "1.5rem", sm: "1.9rem" } }}>
                  {form.title}
                </Typography>
                <Chip
                  size="small"
                  label={form.status}
                  color={form.status === "published" ? "success" : "default"}
                  variant="outlined"
                  sx={{ textTransform: "capitalize" }}
                />
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                {submissions.length} total{" "}
                {submissions.length === 1 ? "response" : "responses"} · /{form.slug}
              </Typography>
            </Box>

            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              <Button
                variant="outlined"
                size="small"
                disabled={submissions.length === 0}
                startIcon={<Download size={14} />}
                onClick={() => exportSubmissionsAsCsv(form, submissions)}
              >
                Export CSV
              </Button>
              <Button
                variant="outlined"
                size="small"
                disabled={submissions.length === 0}
                startIcon={<Download size={14} />}
                onClick={() => exportSubmissionsAsJson(form, submissions)}
              >
                Export JSON
              </Button>
              {form.status === "published" && (
                <Button
                  component="a"
                  href={getPublicFormUrl(form.slug)}
                  target="_blank"
                  rel="noreferrer"
                  variant="outlined"
                  size="small"
                  startIcon={<ExternalLink size={14} />}
                >
                  Open Form
                </Button>
              )}
              {isOwner && (
                <Button
                  component={Link}
                  href={`/workspace/forms/${form.id}/edit`}
                  variant="contained"
                  size="small"
                  startIcon={<Edit3 size={14} />}
                >
                  Edit Form
                </Button>
              )}
            </Stack>
          </Stack>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <Paper variant="outlined" sx={{ borderRadius: FORMS_RADIUS.card, mb: 2.5 }}>
            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              sx={{ px: { xs: 1, sm: 2 } }}
            >
              <Tab value="summary" label="Summary & Statistics" />
              <Tab
                value="individual"
                label={`Individual Responses (${submissions.length})`}
              />
            </Tabs>
          </Paper>

          {submissions.length === 0 ? (
            <Paper
              variant="outlined"
              sx={{ p: 6, borderRadius: FORMS_RADIUS.card, textAlign: "center" }}
            >
              <Typography variant="h6" gutterBottom>
                Waiting for first response
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Share nsue.org/{form.slug} once published — every submission will
                appear here immediately.
              </Typography>
            </Paper>
          ) : tab === "summary" ? (
            <Stack spacing={2}>
              {stats.map((stat) => (
                <Paper
                  key={stat.fieldId}
                  variant="outlined"
                  sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: FORMS_RADIUS.card }}
                >
                  <Stack
                    direction="row"
                    sx={{ mb: 2, justifyContent: "space-between", alignItems: "baseline" }}
                  >
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {stat.label}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {stat.answeredCount} of {stat.totalSubmissions} answered
                    </Typography>
                  </Stack>

                  {stat.average !== undefined && (
                    <Typography variant="h5" sx={{ mb: 2, fontVariantNumeric: "tabular-nums" }}>
                      Average: {stat.average}
                    </Typography>
                  )}

                  {stat.breakdown ? (
                    <Stack spacing={1.5}>
                      {stat.breakdown.map((row) => (
                        <Box key={row.label}>
                          <Stack
                            direction="row"
                            sx={{ mb: 0.5, justifyContent: "space-between" }}
                          >
                            <Typography variant="body2">{row.label}</Typography>
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              sx={{ fontVariantNumeric: "tabular-nums" }}
                            >
                              {row.count} ({row.percent}%)
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            value={row.percent}
                            sx={{ height: 8, borderRadius: FORMS_RADIUS.pill, bgcolor: "#eef0f2" }}
                          />
                        </Box>
                      ))}
                    </Stack>
                  ) : (
                    <Stack spacing={1}>
                      {(stat.recentValues ?? []).map((val, idx) => (
                        <Box
                          key={`${stat.fieldId}-${idx}`}
                          sx={{
                            p: 1.5,
                            borderRadius: FORMS_RADIUS.control,
                            bgcolor: "#f8f9fa",
                            fontSize: 14,
                          }}
                        >
                          {val}
                        </Box>
                      ))}
                    </Stack>
                  )}
                </Paper>
              ))}
            </Stack>
          ) : (
            <Paper variant="outlined" sx={{ borderRadius: FORMS_RADIUS.card, overflow: "hidden" }}>
              <Box sx={{ p: 2, borderBottom: "1px solid #e0e3e7" }}>
                <TextField
                  fullWidth
                  placeholder="Search submissions by name, email, or answer..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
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
              </Box>
              <TableContainer
                tabIndex={0}
                role="region"
                aria-label="Form responses table"
                sx={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}
              >
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#f8f9fa" }}>
                      <TableCell sx={{ fontWeight: 600 }}>Submitted</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Respondent</TableCell>
                      {questionFields.slice(0, 3).map((field) => (
                        <TableCell key={field.id} sx={{ fontWeight: 600 }}>
                          {field.label}
                        </TableCell>
                      ))}
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        View
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredSubmissions.map((sub) => (
                      <TableRow
                        key={sub.id}
                        hover
                        sx={{ cursor: "pointer" }}
                        onClick={() => setSelected(sub)}
                      >
                        <TableCell sx={{ whiteSpace: "nowrap", fontSize: 13 }}>
                          {new Date(sub.submitted_at).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {sub.respondent_name || "Anonymous"}
                          </Typography>
                          {sub.respondent_email && (
                            <Typography variant="caption" color="text.secondary">
                              {sub.respondent_email}
                            </Typography>
                          )}
                        </TableCell>
                        {questionFields.slice(0, 3).map((field) => (
                          <TableCell
                            key={field.id}
                            sx={{
                              maxWidth: 220,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatAnswerValue(sub.answers?.[field.id]) || "—"}
                          </TableCell>
                        ))}
                        <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                          <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end" }}>
                            <Button size="small" onClick={() => setSelected(sub)}>
                              Details
                            </Button>
                            {isOwner && (
                              <Tooltip title="Delete submission">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => void handleDeleteSubmission(sub.id)}
                                >
                                  <Trash2 size={15} />
                                </IconButton>
                              </Tooltip>
                            )}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}
        </Box>

        {/* Individual Submission Detail Drawer */}
        <Drawer
          anchor="right"
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          slotProps={{ paper: { sx: { width: { xs: "100%", sm: 460 }, p: 3 } } }}
        >
          {selected && (
            <Stack spacing={2.5}>
              <Stack
                direction="row"
                sx={{ justifyContent: "space-between", alignItems: "center" }}
              >
                <Box>
                  <Typography variant="h6">
                    {selected.respondent_name || "Submission details"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(selected.submitted_at).toLocaleString()}
                  </Typography>
                </Box>
                <IconButton onClick={() => setSelected(null)} size="small">
                  <X size={18} />
                </IconButton>
              </Stack>

              <Divider />

              {questionFields.map((field) => (
                <Box key={field.id}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", mb: 0.25 }}
                  >
                    {field.label}
                  </Typography>
                  <Typography variant="body1" sx={{ whiteSpace: "pre-wrap" }}>
                    {formatAnswerValue(selected.answers?.[field.id]) || "—"}
                  </Typography>
                </Box>
              ))}

              {isOwner && (
                <>
                  <Divider />
                  <Button
                    color="error"
                    variant="outlined"
                    startIcon={<Trash2 size={15} />}
                    onClick={() => void handleDeleteSubmission(selected.id)}
                  >
                    Delete submission
                  </Button>
                </>
              )}
            </Stack>
          )}
        </Drawer>
      </Box>
    </FormsMaterialProvider>
  );
}
