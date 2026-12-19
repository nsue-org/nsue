import type {
  FieldSummaryStat,
  FormAnswerValue,
  FormField,
  NsueFormSubmissionRecord,
} from "./types";

export function formatAnswerValue(value: FormAnswerValue | undefined): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

export function computeFormStats(
  fields: FormField[],
  submissions: NsueFormSubmissionRecord[]
): FieldSummaryStat[] {
  const totalSubmissions = submissions.length;

  return fields
    .filter((f) => f.type !== "section")
    .map((field) => {
      const answeredValues = submissions
        .map((s) => s.answers?.[field.id])
        .filter((v) => {
          if (v === null || v === undefined) return false;
          if (typeof v === "string") return v.trim().length > 0;
          if (Array.isArray(v)) return v.length > 0;
          return true;
        });

      const stat: FieldSummaryStat = {
        fieldId: field.id,
        label: field.label,
        type: field.type,
        answeredCount: answeredValues.length,
        totalSubmissions,
      };

      if (
        field.type === "radio" ||
        field.type === "dropdown" ||
        field.type === "checkbox" ||
        field.type === "yes_no"
      ) {
        const counts = new Map<string, number>();

        if (field.type === "yes_no") {
          counts.set("Yes", 0);
          counts.set("No", 0);
        } else if (field.options) {
          for (const opt of field.options) {
            counts.set(opt.label, 0);
          }
        }

        for (const val of answeredValues) {
          if (field.type === "yes_no") {
            const label = val === true || val === "Yes" ? "Yes" : "No";
            counts.set(label, (counts.get(label) ?? 0) + 1);
          } else if (Array.isArray(val)) {
            for (const entry of val) {
              counts.set(entry, (counts.get(entry) ?? 0) + 1);
            }
          } else {
            const key = String(val);
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }

        const denominator = Math.max(answeredValues.length, 1);
        stat.breakdown = Array.from(counts.entries())
          .map(([label, count]) => ({
            label,
            count,
            percent: Math.round((count / denominator) * 100),
          }))
          .sort((a, b) => b.count - a.count);
      } else if (field.type === "rating" || field.type === "number") {
        const numbers = answeredValues
          .map((v) => (typeof v === "number" ? v : Number(v)))
          .filter((n) => !Number.isNaN(n));
        if (numbers.length > 0) {
          const sum = numbers.reduce((acc, n) => acc + n, 0);
          stat.average = Number((sum / numbers.length).toFixed(2));
        }
        if (field.type === "rating") {
          const max = field.maxRating ?? 5;
          const buckets = new Map<string, number>();
          for (let i = max; i >= 1; i -= 1) {
            buckets.set(`${i} / ${max}`, 0);
          }
          for (const n of numbers) {
            const key = `${n} / ${max}`;
            buckets.set(key, (buckets.get(key) ?? 0) + 1);
          }
          const denominator = Math.max(numbers.length, 1);
          stat.breakdown = Array.from(buckets.entries()).map(([label, count]) => ({
            label,
            count,
            percent: Math.round((count / denominator) * 100),
          }));
        }
      } else {
        stat.recentValues = answeredValues
          .slice(0, 5)
          .map((v) => formatAnswerValue(v));
      }

      return stat;
    });
}
