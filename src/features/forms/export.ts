import type { NsueFormRecord, NsueFormSubmissionRecord } from "./types";
import { formatAnswerValue } from "./stats";

function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildSubmissionsCsv(
  form: NsueFormRecord,
  submissions: NsueFormSubmissionRecord[]
): string {
  const questionFields = form.fields.filter((f) => f.type !== "section");
  const headers = [
    "Submission ID",
    "Submitted At",
    "Respondent Name",
    "Respondent Email",
    ...questionFields.map((f) => f.label),
  ];

  const rows = submissions.map((sub) => [
    sub.id,
    new Date(sub.submitted_at).toISOString(),
    sub.respondent_name ?? "",
    sub.respondent_email ?? "",
    ...questionFields.map((f) => formatAnswerValue(sub.answers?.[f.id])),
  ]);

  return [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\r\n");
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportSubmissionsAsCsv(
  form: NsueFormRecord,
  submissions: NsueFormSubmissionRecord[]
): void {
  const csv = buildSubmissionsCsv(form, submissions);
  downloadTextFile(
    `${form.slug}-submissions.csv`,
    csv,
    "text/csv;charset=utf-8;"
  );
}

export function exportSubmissionsAsJson(
  form: NsueFormRecord,
  submissions: NsueFormSubmissionRecord[]
): void {
  const questionFields = form.fields.filter((f) => f.type !== "section");
  const payload = {
    form: {
      id: form.id,
      title: form.title,
      slug: form.slug,
      exportedAt: new Date().toISOString(),
      totalSubmissions: submissions.length,
    },
    submissions: submissions.map((sub) => {
      const labeledAnswers: Record<string, string> = {};
      for (const f of questionFields) {
        labeledAnswers[f.label] = formatAnswerValue(sub.answers?.[f.id]);
      }
      return {
        id: sub.id,
        submittedAt: sub.submitted_at,
        respondentName: sub.respondent_name,
        respondentEmail: sub.respondent_email,
        answers: labeledAnswers,
      };
    }),
  };

  downloadTextFile(
    `${form.slug}-submissions.json`,
    JSON.stringify(payload, null, 2),
    "application/json;charset=utf-8;"
  );
}
