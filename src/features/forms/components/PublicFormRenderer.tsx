"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  LinearProgress,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Rating,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, RotateCcw } from "lucide-react";
import { FormsMaterialProvider } from "./FormsMaterialProvider";
import { FORMS_RADIUS } from "../theme";
import { submitPublicForm } from "../repository";
import { extractRespondentIdentity, validateFormAnswers } from "../validation";
import type { FormAnswerValue, FormField, NsueFormRecord } from "../types";

interface PublicFormRendererProps {
  form: NsueFormRecord;
  previewMode?: boolean;
}

export function PublicFormRenderer({
  form,
  previewMode = false,
}: PublicFormRendererProps) {
  const [answers, setAnswers] = useState<Record<string, FormAnswerValue>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const interactiveFields = useMemo(
    () => form.fields.filter((f) => f.type !== "section"),
    [form.fields]
  );

  const isClosed = form.status === "closed" && !previewMode;
  const accent = form.theme?.accent || "#0b57d0";

  const updateAnswer = (fieldId: string, value: FormAnswerValue) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: value }));
    if (errors[fieldId]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
  };

  const toggleCheckboxOption = (fieldId: string, label: string) => {
    const current = Array.isArray(answers[fieldId])
      ? (answers[fieldId] as string[])
      : [];
    const next = current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label];
    updateAnswer(fieldId, next);
  };

  const handleSubmit = async (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    setSubmitError(null);

    const validation = validateFormAnswers(form.fields, answers);
    if (!validation.valid) {
      setErrors(validation.errors);
      if (form.presentation_mode === "conversational") {
        const firstInvalidIdx = interactiveFields.findIndex(
          (f) => validation.errors[f.id]
        );
        if (firstInvalidIdx >= 0) setStepIndex(firstInvalidIdx);
      }
      return;
    }

    if (previewMode) {
      setSubmittedAt(new Date().toISOString());
      return;
    }

    setSubmitting(true);
    try {
      const identity = extractRespondentIdentity(form.fields, answers);
      const res = await submitPublicForm({
        slug: form.slug,
        answers,
        respondentName: identity.name,
        respondentEmail: identity.email,
        metadata: {
          mode: form.presentation_mode,
          submittedFrom:
            typeof window !== "undefined" ? window.location.pathname : "",
        },
      });
      setSubmittedAt(res.submitted_at);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to submit your response right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextStep = () => {
    const current = interactiveFields[stepIndex];
    if (!current) return;
    const validation = validateFormAnswers([current], answers);
    if (!validation.valid) {
      setErrors((prev) => ({ ...prev, ...validation.errors }));
      return;
    }
    if (stepIndex < interactiveFields.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      void handleSubmit();
    }
  };

  const resetForm = () => {
    setAnswers({});
    setErrors({});
    setSubmitError(null);
    setSubmittedAt(null);
    setStepIndex(0);
  };

  const renderFieldInput = (field: FormField) => {
    const value = answers[field.id];
    const errorText = errors[field.id];

    switch (field.type) {
      case "short_text":
      case "email":
      case "phone":
      case "url":
        return (
          <TextField
            fullWidth
            type={
              field.type === "email"
                ? "email"
                : field.type === "phone"
                  ? "tel"
                  : field.type === "url"
                    ? "url"
                    : "text"
            }
            placeholder={field.placeholder || "Your answer"}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => updateAnswer(field.id, e.target.value)}
            error={Boolean(errorText)}
            helperText={errorText}
          />
        );

      case "number":
        return (
          <TextField
            fullWidth
            type="number"
            placeholder={field.placeholder || "0"}
            value={value !== null && value !== undefined ? String(value) : ""}
            onChange={(e) =>
              updateAnswer(
                field.id,
                e.target.value === "" ? "" : Number(e.target.value)
              )
            }
            error={Boolean(errorText)}
            helperText={errorText}
          />
        );

      case "long_text":
        return (
          <TextField
            fullWidth
            multiline
            minRows={3}
            placeholder={field.placeholder || "Write your answer"}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => updateAnswer(field.id, e.target.value)}
            error={Boolean(errorText)}
            helperText={errorText}
          />
        );

      case "date":
        return (
          <TextField
            fullWidth
            type="date"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => updateAnswer(field.id, e.target.value)}
            error={Boolean(errorText)}
            helperText={errorText}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        );

      case "dropdown":
        return (
          <FormControl fullWidth error={Boolean(errorText)} size="small">
            <Select
              displayEmpty
              value={typeof value === "string" ? value : ""}
              onChange={(e) => updateAnswer(field.id, String(e.target.value))}
            >
              <MenuItem value="">
                <span style={{ color: "#5f6368" }}>Choose an option</span>
              </MenuItem>
              {(field.options ?? []).map((opt) => (
                <MenuItem key={opt.id} value={opt.label}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
            {errorText && <FormHelperText>{errorText}</FormHelperText>}
          </FormControl>
        );

      case "radio":
        return (
          <FormControl error={Boolean(errorText)}>
            <RadioGroup
              value={typeof value === "string" ? value : ""}
              onChange={(e) => updateAnswer(field.id, e.target.value)}
            >
              {(field.options ?? []).map((opt) => (
                <FormControlLabel
                  key={opt.id}
                  value={opt.label}
                  control={<Radio size="small" />}
                  label={opt.label}
                />
              ))}
            </RadioGroup>
            {errorText && <FormHelperText>{errorText}</FormHelperText>}
          </FormControl>
        );

      case "checkbox": {
        const selected = Array.isArray(value) ? value : [];
        return (
          <FormControl error={Boolean(errorText)}>
            <FormGroup>
              {(field.options ?? []).map((opt) => (
                <FormControlLabel
                  key={opt.id}
                  control={
                    <Checkbox
                      size="small"
                      checked={selected.includes(opt.label)}
                      onChange={() => toggleCheckboxOption(field.id, opt.label)}
                    />
                  }
                  label={opt.label}
                />
              ))}
            </FormGroup>
            {errorText && <FormHelperText>{errorText}</FormHelperText>}
          </FormControl>
        );
      }

      case "yes_no":
        return (
          <FormControl error={Boolean(errorText)}>
            <Stack direction="row" spacing={1.5}>
              {["Yes", "No"].map((choice) => {
                const isSelected = value === choice;
                return (
                  <Button
                    key={choice}
                    type="button"
                    variant={isSelected ? "contained" : "outlined"}
                    onClick={() => updateAnswer(field.id, choice)}
                    sx={{ minWidth: 96 }}
                  >
                    {choice}
                  </Button>
                );
              })}
            </Stack>
            {errorText && <FormHelperText>{errorText}</FormHelperText>}
          </FormControl>
        );

      case "rating":
        return (
          <FormControl error={Boolean(errorText)}>
            <Rating
              size="large"
              max={field.maxRating ?? 5}
              value={typeof value === "number" ? value : 0}
              onChange={(_, newValue) => updateAnswer(field.id, newValue ?? 0)}
            />
            {errorText && <FormHelperText>{errorText}</FormHelperText>}
          </FormControl>
        );

      default:
        return null;
    }
  };

  if (submittedAt) {
    return (
      <FormsMaterialProvider accent={accent}>
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 3.5, sm: 5 },
            borderRadius: FORMS_RADIUS.card,
            maxWidth: 680,
            mx: "auto",
            textAlign: "left",
          }}
        >
          <Box sx={{ color: "secondary.main", mb: 2 }}>
            <CheckCircle2 size={36} />
          </Box>
          <Typography variant="h5" gutterBottom>
            {form.settings.confirmationTitle || "Response recorded"}
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            {form.settings.confirmationMessage ||
              "Thank you for submitting this form."}
          </Typography>
          {previewMode && (
            <Alert severity="info" sx={{ mb: 2.5 }}>
              Preview mode — no response was saved to Supabase.
            </Alert>
          )}
          {(form.settings.allowMultiple || previewMode) && (
            <Button
              variant="outlined"
              startIcon={<RotateCcw size={16} />}
              onClick={resetForm}
            >
              Submit another response
            </Button>
          )}
        </Paper>
      </FormsMaterialProvider>
    );
  }

  if (isClosed) {
    return (
      <FormsMaterialProvider accent={accent}>
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 3.5, sm: 5 },
            borderRadius: FORMS_RADIUS.card,
            maxWidth: 680,
            mx: "auto",
          }}
        >
          <Box sx={{ color: "text.secondary", mb: 2 }}>
            <Lock size={32} />
          </Box>
          <Typography variant="h5" gutterBottom>
            {form.title}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            This form is currently closed and no longer accepting new responses.
          </Typography>
        </Paper>
      </FormsMaterialProvider>
    );
  }

  const headerCard = (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: FORMS_RADIUS.card,
        overflow: "hidden",
      }}
    >
      <Box sx={{ height: 5, width: "100%", bgcolor: accent }} />
      <Box sx={{ p: { xs: 3, sm: 4 } }}>
        <Typography variant="h4" sx={{ fontSize: { xs: "1.65rem", sm: "2rem" }, mb: 1 }}>
          {form.title}
        </Typography>
        {form.description && (
          <Typography
            variant="body1"
            color="text.secondary"
            sx={{ whiteSpace: "pre-line", maxWidth: "65ch" }}
          >
            {form.description}
          </Typography>
        )}
        {form.owner_office && (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>
            Issued by {form.owner_office} · Nigerian Students Union in Egypt
          </Typography>
        )}
      </Box>
    </Paper>
  );

  if (form.presentation_mode === "conversational" && interactiveFields.length > 0) {
    const safeIndex = Math.min(stepIndex, interactiveFields.length - 1);
    const currentField = interactiveFields[safeIndex];
    const progress = ((safeIndex + 1) / interactiveFields.length) * 100;
    const isLast = safeIndex === interactiveFields.length - 1;

    return (
      <FormsMaterialProvider accent={accent}>
        <Stack spacing={2.5} sx={{ maxWidth: 680, mx: "auto" }}>
          {headerCard}

          <Box>
            <Stack
              direction="row"
              sx={{ mb: 0.75, justifyContent: "space-between", alignItems: "center" }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                Question {safeIndex + 1} of {interactiveFields.length}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                {Math.round(progress)}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{ height: 6, borderRadius: FORMS_RADIUS.pill, bgcolor: "#e8eaed" }}
            />
          </Box>

          <Paper
            variant="outlined"
            component="form"
            onSubmit={(e: React.FormEvent) => {
              e.preventDefault();
              handleNextStep();
            }}
            sx={{ p: { xs: 3, sm: 4 }, borderRadius: FORMS_RADIUS.card }}
          >
            <Typography variant="h6" sx={{ mb: 0.5 }}>
              {currentField.label}
              {currentField.required && (
                <Box component="span" sx={{ color: "error.main", ml: 0.5 }}>
                  *
                </Box>
              )}
            </Typography>
            {currentField.description && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {currentField.description}
              </Typography>
            )}
            <Box sx={{ mt: 2 }}>{renderFieldInput(currentField)}</Box>

            {submitError && (
              <Alert severity="error" sx={{ mt: 2.5 }}>
                {submitError}
              </Alert>
            )}

            <Stack
              direction="row"
              sx={{ mt: 3.5, justifyContent: "space-between", alignItems: "center" }}
            >
              <Button
                type="button"
                variant="text"
                disabled={safeIndex === 0 || submitting}
                startIcon={<ArrowLeft size={16} />}
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              >
                Back
              </Button>
              <Button
                type="button"
                variant="contained"
                disabled={submitting}
                endIcon={isLast ? undefined : <ArrowRight size={16} />}
                onClick={handleNextStep}
              >
                {submitting
                  ? "Submitting..."
                  : isLast
                    ? form.settings.submitLabel || "Submit response"
                    : "Continue"}
              </Button>
            </Stack>
          </Paper>
        </Stack>
      </FormsMaterialProvider>
    );
  }

  return (
    <FormsMaterialProvider accent={accent}>
      <Box
        component="form"
        onSubmit={handleSubmit}
        noValidate
        sx={{ maxWidth: 680, mx: "auto" }}
      >
        <Stack spacing={2}>
          {headerCard}

          {form.fields.map((field) => {
            if (field.type === "section") {
              return (
                <Box key={field.id} sx={{ pt: 2, pb: 0.5 }}>
                  <Typography variant="h6">{field.label}</Typography>
                  {field.description && (
                    <Typography variant="body2" color="text.secondary">
                      {field.description}
                    </Typography>
                  )}
                </Box>
              );
            }

            return (
              <Paper
                key={field.id}
                variant="outlined"
                sx={{
                  p: { xs: 2.5, sm: 3.5 },
                  borderRadius: FORMS_RADIUS.card,
                  borderColor: errors[field.id] ? "error.main" : "#e0e3e7",
                }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 500, mb: 0.5 }}>
                  {field.label}
                  {field.required && (
                    <Box component="span" sx={{ color: "error.main", ml: 0.5 }}>
                      *
                    </Box>
                  )}
                </Typography>
                {field.description && (
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    {field.description}
                  </Typography>
                )}
                <Box sx={{ mt: 1.5 }}>{renderFieldInput(field)}</Box>
              </Paper>
            );
          })}

          {submitError && <Alert severity="error">{submitError}</Alert>}

          <Stack
            direction="row"
            sx={{ pt: 1, justifyContent: "space-between", alignItems: "center" }}
          >
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={submitting}
            >
              {submitting
                ? "Submitting..."
                : form.settings.submitLabel || "Submit response"}
            </Button>
            <Typography variant="caption" color="text.secondary">
              Powered by NSUE Forms
            </Typography>
          </Stack>
        </Stack>
      </Box>
    </FormsMaterialProvider>
  );
}
