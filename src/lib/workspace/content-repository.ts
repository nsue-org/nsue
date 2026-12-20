import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import type {
  BlockRecord,
  DatabasePropertyRecord,
  DatabaseRowRecord,
  DatabaseSchema,
  DatabaseViewRecord,
  PropertyCellValue,
} from "./phase4-types";

export interface CurrentExecutiveProfile {
  id: string;
  email: string;
  fullName: string;
  officeName: string;
  positionTitle: string;
  role: "general_secretary" | "president" | "executive";
  officePageId: string | null;
}

export interface OfficeDirectoryEntry {
  id: string;
  title: string;
  icon: string;
  section: "private" | "shared";
  position: string;
  hasAccess: boolean;
}

export interface FinanceTransparencyRow {
  category: string;
  totalIncome: number;
  totalSpent: number;
  transactionCount: number;
}

export interface RelationTargetOption {
  recordId: string;
  pageId: string;
  databaseId: string;
  title: string;
}

export interface LoadedPageContent {
  blocks: BlockRecord[];
  hostedDatabases: DatabaseSchema[];
  hostedRowsByDbId: Record<string, DatabaseRowRecord[]>;
  linkedDatabases: Record<string, DatabaseSchema>;
  linkedRowsByDbId: Record<string, DatabaseRowRecord[]>;
  relationTargetsByDbId: Record<string, RelationTargetOption[]>;
  relationLinksByKey: Record<string, string[]>;
}

function mapBlockRow(row: Record<string, unknown>): BlockRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    pageId: String(row.page_id),
    parentBlockId: row.parent_block_id ? String(row.parent_block_id) : null,
    type: row.type as BlockRecord["type"],
    position: String(row.position ?? "a0"),
    content: (row.content as BlockRecord["content"]) ?? {},
    format: (row.format as BlockRecord["format"]) ?? {},
    version: Number(row.version ?? 1),
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
  };
}

function extractCellValue(
  propType: string,
  pv: Record<string, unknown>
): PropertyCellValue {
  if (propType === "number") {
    return pv.value_number !== null && pv.value_number !== undefined
      ? Number(pv.value_number)
      : null;
  }
  if (propType === "checkbox") {
    return typeof pv.value_boolean === "boolean" ? pv.value_boolean : false;
  }
  if (propType === "date") {
    if (!pv.value_date_start) return null;
    return {
      start: String(pv.value_date_start).slice(0, 10),
      end: pv.value_date_end ? String(pv.value_date_end).slice(0, 10) : null,
    };
  }
  if (propType === "multi_select") {
    return Array.isArray(pv.value_json) ? (pv.value_json as string[]) : [];
  }
  return pv.value_text !== null && pv.value_text !== undefined
    ? String(pv.value_text)
    : null;
}

function evaluateFormulasForRow(
  row: DatabaseRowRecord,
  properties: DatabasePropertyRecord[],
  todayIso: string
) {
  for (const prop of properties) {
    if (prop.type !== "formula") continue;
    if (prop.name === "Completed Flag") {
      row.values[prop.name] = row.values["Status"] === "Done" ? "Yes" : "No";
    } else if (prop.name === "Outstanding Flag") {
      row.values[prop.name] = row.values["Status"] !== "Done" ? "Yes" : "No";
    } else if (prop.name === "Overdue Flag") {
      const due = row.values["Due Date"];
      const dueStr =
        due && typeof due === "object" && "start" in due
          ? due.start
          : typeof due === "string"
            ? due
            : "";
      row.values[prop.name] =
        dueStr && dueStr.slice(0, 10) < todayIso && row.values["Status"] !== "Done"
          ? "Yes"
          : "No";
    } else if (prop.name === "Month" || prop.name === "Meeting Month") {
      const d = row.values["Date"] ?? row.values["Meeting Date"];
      const dStr =
        d && typeof d === "object" && "start" in d
          ? d.start
          : typeof d === "string"
            ? d
            : "";
      row.values[prop.name] = dStr ? dStr.slice(0, 7) : "";
    }
  }
}

export async function loadCurrentExecutive(
  workspaceId: string
): Promise<CurrentExecutiveProfile | null> {
  if (!isSupabaseConfigured() || !workspaceId) return null;
  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("executive_assignments")
    .select("id,email,full_name,office_name,position_title,role,office_page_id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!data) return null;
  return {
    id: String(data.id),
    email: String(data.email),
    fullName: String(data.full_name),
    officeName: String(data.office_name),
    positionTitle: String(data.position_title),
    role: data.role as CurrentExecutiveProfile["role"],
    officePageId: data.office_page_id ? String(data.office_page_id) : null,
  };
}

export async function loadOfficeDirectory(
  workspaceId: string
): Promise<OfficeDirectoryEntry[]> {
  if (!isSupabaseConfigured() || !workspaceId) return [];
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc("list_nsue_office_directory", {
    ws_id: workspaceId,
  });
  if (error || !data) return [];
  return (data as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    icon: String(r.icon ?? "file"),
    section: (r.section as "private" | "shared") ?? "private",
    position: String(r.position ?? "a0"),
    hasAccess: Boolean(r.has_access),
  }));
}

export async function loadFinanceTransparencySummary(
  workspaceId: string
): Promise<FinanceTransparencyRow[]> {
  if (!isSupabaseConfigured() || !workspaceId) return [];
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc(
    "get_nsue_finance_transparency_summary",
    { ws_id: workspaceId }
  );
  if (error || !data) return [];
  return (data as Array<Record<string, unknown>>).map((r) => ({
    category: String(r.category ?? "General"),
    totalIncome: Number(r.total_income ?? 0),
    totalSpent: Number(r.total_spent ?? 0),
    transactionCount: Number(r.transaction_count ?? 0),
  }));
}

export async function loadPageContent(
  pageId: string
): Promise<LoadedPageContent> {
  if (!isSupabaseConfigured() || !pageId) {
    return {
      blocks: [],
      hostedDatabases: [],
      hostedRowsByDbId: {},
      linkedDatabases: {},
      linkedRowsByDbId: {},
      relationTargetsByDbId: {},
      relationLinksByKey: {},
    };
  }

  const supabase = createSupabaseBrowserClient();

  // 1. Load page blocks
  const { data: blockRows } = await supabase
    .from("blocks")
    .select("*")
    .eq("page_id", pageId)
    .is("deleted_at", null)
    .order("position", { ascending: true });

  const blocks = (blockRows ?? []).map((r) =>
    mapBlockRow(r as Record<string, unknown>)
  );

  // 2. Load hosted databases on this page
  const { data: hostedDbRows } = await supabase
    .from("databases")
    .select("*")
    .eq("host_page_id", pageId)
    .is("deleted_at", null)
    .order("title", { ascending: true });

  const hostedIds = (hostedDbRows ?? []).map((d) => String(d.id));
  const linkedIds = blocks
    .filter((b) => b.type === "linked_database_view" && b.content.databaseId)
    .map((b) => String(b.content.databaseId));

  const primaryDbIds = Array.from(new Set([...hostedIds, ...linkedIds]));
  if (primaryDbIds.length === 0) {
    return {
      blocks,
      hostedDatabases: [],
      hostedRowsByDbId: {},
      linkedDatabases: {},
      linkedRowsByDbId: {},
      relationTargetsByDbId: {},
      relationLinksByKey: {},
    };
  }

  // Load properties first to discover target databases for relations & rollups
  const { data: primaryPropRows } = await supabase
    .from("database_properties")
    .select("*")
    .in("database_id", primaryDbIds)
    .is("deleted_at", null)
    .order("position", { ascending: true });

  const targetDbIds = new Set<string>();
  for (const p of primaryPropRows ?? []) {
    const cfg = (p.config as Record<string, unknown>) ?? {};
    if (p.type === "relation" && typeof cfg.targetDatabaseId === "string" && cfg.targetDatabaseId) {
      targetDbIds.add(cfg.targetDatabaseId);
    }
  }

  const allDbIds = Array.from(new Set([...primaryDbIds, ...targetDbIds]));

  // 3. Load all referenced database schemas, properties, views, and records
  const [
    { data: dbRows },
    { data: propRows },
    { data: viewRows },
    { data: recordRows },
  ] = await Promise.all([
    supabase.from("databases").select("*").in("id", allDbIds).is("deleted_at", null),
    supabase
      .from("database_properties")
      .select("*")
      .in("database_id", allDbIds)
      .is("deleted_at", null)
      .order("position", { ascending: true }),
    supabase
      .from("database_views")
      .select("*")
      .in("database_id", primaryDbIds)
      .is("deleted_at", null)
      .order("position", { ascending: true }),
    supabase
      .from("database_records")
      .select("*")
      .in("database_id", allDbIds)
      .is("deleted_at", null)
      .order("position", { ascending: true }),
  ]);

  const recordIds = (recordRows ?? []).map((r) => String(r.id));
  const [{ data: pvRows }, { data: relRows }] =
    recordIds.length > 0
      ? await Promise.all([
          supabase.from("property_values").select("*").in("record_id", recordIds),
          supabase
            .from("database_relations")
            .select("*")
            .or(
              `source_record_id.in.(${recordIds.join(",")}),target_record_id.in.(${recordIds.join(",")})`
            ),
        ])
      : [{ data: [] }, { data: [] }];

  const propsById = new Map<string, DatabasePropertyRecord>();
  const propsByDb = new Map<string, DatabasePropertyRecord[]>();
  for (const p of propRows ?? []) {
    const rec: DatabasePropertyRecord = {
      id: String(p.id),
      databaseId: String(p.database_id),
      name: String(p.name),
      slug: String(p.slug),
      type: p.type as DatabasePropertyRecord["type"],
      position: String(p.position ?? "a0"),
      config: (p.config as DatabasePropertyRecord["config"]) ?? {},
    };
    propsById.set(rec.id, rec);
    const list = propsByDb.get(rec.databaseId) ?? [];
    list.push(rec);
    propsByDb.set(rec.databaseId, list);
  }

  const viewsByDb = new Map<string, DatabaseViewRecord[]>();
  for (const v of viewRows ?? []) {
    const rec: DatabaseViewRecord = {
      id: String(v.id),
      databaseId: String(v.database_id),
      hostBlockId: v.host_block_id ? String(v.host_block_id) : null,
      name: String(v.name),
      layout: (v.layout as DatabaseViewRecord["layout"]) ?? "table",
      position: String(v.position ?? "a0"),
      peekMode: (v.peek_mode as DatabaseViewRecord["peekMode"]) ?? "side",
      visibleProperties: Array.isArray(v.visible_properties)
        ? (v.visible_properties as string[])
        : [],
      filterConfig: (v.filter_config as DatabaseViewRecord["filterConfig"]) ?? {
        operator: "and",
        filters: [],
      },
      sortConfig: Array.isArray(v.sort_config)
        ? (v.sort_config as DatabaseViewRecord["sortConfig"])
        : [],
      groupConfig: (v.group_config as DatabaseViewRecord["groupConfig"]) ?? null,
    };
    const list = viewsByDb.get(rec.databaseId) ?? [];
    list.push(rec);
    viewsByDb.set(rec.databaseId, list);
  }

  const valuesByRecord = new Map<string, Record<string, PropertyCellValue>>();
  for (const pv of pvRows ?? []) {
    const recId = String(pv.record_id);
    const prop = propsById.get(String(pv.property_id));
    if (!prop) continue;
    const map = valuesByRecord.get(recId) ?? {};
    map[prop.name] = extractCellValue(prop.type, pv as Record<string, unknown>);
    valuesByRecord.set(recId, map);
  }

  const rowsById = new Map<string, DatabaseRowRecord>();
  const rowsByDb: Record<string, DatabaseRowRecord[]> = {};
  for (const r of recordRows ?? []) {
    const dbId = String(r.database_id);
    const rec: DatabaseRowRecord = {
      id: String(r.id),
      databaseId: dbId,
      pageId: String(r.page_id),
      autoId: r.auto_id !== null && r.auto_id !== undefined ? Number(r.auto_id) : null,
      position: String(r.position ?? "a0"),
      values: valuesByRecord.get(String(r.id)) ?? {},
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
    rowsById.set(rec.id, rec);
    if (!rowsByDb[dbId]) rowsByDb[dbId] = [];
    rowsByDb[dbId].push(rec);
  }

  // Evaluate formulas on all loaded records first
  const todayIso = new Date().toISOString().slice(0, 10);
  for (const [dbId, rows] of Object.entries(rowsByDb)) {
    const dbProps = propsByDb.get(dbId) ?? [];
    for (const row of rows) {
      evaluateFormulasForRow(row, dbProps, todayIso);
    }
  }

  // Build relation target options + resolve relation links (both direct & reverse)
  const relationTargetsByDbId: Record<string, RelationTargetOption[]> = {};
  const recordTitleById = new Map<string, string>();
  for (const [dbId, rows] of Object.entries(rowsByDb)) {
    const dbProps = propsByDb.get(dbId) ?? [];
    const titleProp = dbProps.find((p) => p.type === "title") ?? dbProps[0];
    relationTargetsByDbId[dbId] = rows.map((r) => {
      const title =
        titleProp && typeof r.values[titleProp.name] === "string"
          ? String(r.values[titleProp.name])
          : "Untitled";
      recordTitleById.set(r.id, title);
      return {
        recordId: r.id,
        pageId: r.pageId,
        databaseId: dbId,
        title,
      };
    });
  }

  const relationLinksByKey: Record<string, string[]> = {};
  const reverseLinksByTargetAndSourceDb = new Map<string, string[]>();

  for (const rel of relRows ?? []) {
    const srcRecId = String(rel.source_record_id);
    const srcPropId = String(rel.source_property_id);
    const tgtRecId = String(rel.target_record_id);

    const key = `${srcRecId}:${srcPropId}`;
    if (!relationLinksByKey[key]) relationLinksByKey[key] = [];
    if (!relationLinksByKey[key].includes(tgtRecId)) {
      relationLinksByKey[key].push(tgtRecId);
    }

    const srcRec = rowsById.get(srcRecId);
    if (srcRec) {
      const revKey = `${tgtRecId}:${srcRec.databaseId}`;
      const arr = reverseLinksByTargetAndSourceDb.get(revKey) ?? [];
      if (!arr.includes(srcRecId)) arr.push(srcRecId);
      reverseLinksByTargetAndSourceDb.set(revKey, arr);
    }
  }

  // Populate relation & rollup values on each row
  for (const [dbId, rows] of Object.entries(rowsByDb)) {
    const dbProps = propsByDb.get(dbId) ?? [];
    for (const row of rows) {
      for (const prop of dbProps) {
        if (prop.type === "relation") {
          const directIds = relationLinksByKey[`${row.id}:${prop.id}`] ?? [];
          const targetDbId = prop.config.targetDatabaseId;
          const reverseIds = targetDbId
            ? reverseLinksByTargetAndSourceDb.get(`${row.id}:${targetDbId}`) ?? []
            : [];
          const combined = Array.from(new Set([...directIds, ...reverseIds]));
          if (combined.length > 0) {
            row.values[prop.name] = combined.map(
              (id) => recordTitleById.get(id) ?? "Linked record"
            );
          }
        }
      }

      // Second pass: evaluate rollups using resolved relation links
      for (const prop of dbProps) {
        if (prop.type !== "rollup") continue;
        const cfg = prop.config as Record<string, unknown>;
        const relPropName =
          typeof cfg.relationPropertyName === "string" ? cfg.relationPropertyName : "";
        const relProp = dbProps.find((p) => p.name === relPropName && p.type === "relation");
        if (!relProp || !relProp.config.targetDatabaseId) continue;

        const directIds = relationLinksByKey[`${row.id}:${relProp.id}`] ?? [];
        const reverseIds =
          reverseLinksByTargetAndSourceDb.get(
            `${row.id}:${relProp.config.targetDatabaseId}`
          ) ?? [];
        const linkedIdsForProp = Array.from(new Set([...directIds, ...reverseIds]));

        let matched = linkedIdsForProp
          .map((id) => rowsById.get(id))
          .filter((r): r is DatabaseRowRecord => Boolean(r));

        if (typeof cfg.filterProperty === "string" && typeof cfg.filterValue === "string") {
          const fp = cfg.filterProperty;
          const fv = cfg.filterValue;
          matched = matched.filter((r) => String(r.values[fp] ?? "") === fv);
        } else if (
          typeof cfg.filterProperty === "string" &&
          typeof cfg.filterNotValue === "string"
        ) {
          const fp = cfg.filterProperty;
          const fnv = cfg.filterNotValue;
          matched = matched.filter((r) => String(r.values[fp] ?? "") !== fnv);
        }

        row.values[prop.name] = matched.length;
      }
    }
  }

  const schemasById: Record<string, DatabaseSchema> = {};
  for (const d of dbRows ?? []) {
    const id = String(d.id);
    schemasById[id] = {
      id,
      workspaceId: String(d.workspace_id),
      hostPageId: d.host_page_id ? String(d.host_page_id) : null,
      title: String(d.title),
      icon: String(d.icon ?? "database"),
      isInline: Boolean(d.is_inline),
      autoIdPrefix: d.auto_id_prefix ? String(d.auto_id_prefix) : null,
      properties: propsByDb.get(id) ?? [],
      views: viewsByDb.get(id) ?? [],
    };
  }

  const hostedDatabases = hostedIds
    .map((id) => schemasById[id])
    .filter((d): d is DatabaseSchema => Boolean(d));
  const hostedRowsByDbId: Record<string, DatabaseRowRecord[]> = {};
  for (const id of hostedIds) {
    hostedRowsByDbId[id] = rowsByDb[id] ?? [];
  }

  const linkedDatabases: Record<string, DatabaseSchema> = {};
  const linkedRowsByDbId: Record<string, DatabaseRowRecord[]> = {};
  for (const id of linkedIds) {
    if (schemasById[id]) {
      linkedDatabases[id] = schemasById[id];
      linkedRowsByDbId[id] = rowsByDb[id] ?? [];
    }
  }

  return {
    blocks,
    hostedDatabases,
    hostedRowsByDbId,
    linkedDatabases,
    linkedRowsByDbId,
    relationTargetsByDbId,
    relationLinksByKey,
  };
}

function toRepoError(err: unknown, fallback: string): Error {
  if (err instanceof Error) return err;
  if (err && typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string") {
    return new Error((err as { message: string }).message);
  }
  return new Error(fallback);
}

export async function saveBlockToSupabase(block: BlockRecord): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const plainText = (block.content.runs ?? []).map((r) => r.text).join("");

  const { error } = await supabase.from("blocks").upsert({
    id: block.id,
    workspace_id: block.workspaceId,
    page_id: block.pageId,
    parent_block_id: block.parentBlockId,
    type: block.type,
    position: block.position,
    content: block.content,
    format: block.format,
    search_text: plainText,
    created_by: user.id,
    last_edited_by: user.id,
  });
  if (error) throw toRepoError(error, "Failed to save block");
}

export async function deleteBlockFromSupabase(blockId: string): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("blocks")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", blockId);
  if (error) throw toRepoError(error, "Failed to delete block");
}

export async function createDatabaseRecordInSupabase(
  schema: DatabaseSchema,
  title = "Untitled",
  templatePageId?: string
): Promise<DatabaseRowRecord | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Authentication required");

  const pageId = crypto.randomUUID();
  const recId = crypto.randomUUID();

  const { error: pageErr } = await supabase.from("pages").insert({
    id: pageId,
    workspace_id: schema.workspaceId,
    database_id: schema.id,
    section: "shared",
    visibility: "workspace",
    title,
    icon: "file",
    created_by: user.id,
    last_edited_by: user.id,
  });
  if (pageErr) throw toRepoError(pageErr, "Failed to create record page");

  const { error: recErr } = await supabase.from("database_records").insert({
    id: recId,
    database_id: schema.id,
    page_id: pageId,
    workspace_id: schema.workspaceId,
    position: `z${Date.now()}`,
    created_by: user.id,
  });
  if (recErr) throw toRepoError(recErr, "Failed to create database record");

  const { data: recData, error: fetchRecErr } = await supabase
    .from("database_records")
    .select("*")
    .eq("id", recId)
    .single();
  if (fetchRecErr || !recData) {
    throw toRepoError(fetchRecErr, "Record created but could not be loaded");
  }

  const titleProp = schema.properties.find((p) => p.type === "title") ?? schema.properties[0];
  if (titleProp) {
    await supabase.from("property_values").upsert({
      record_id: recData.id,
      property_id: titleProp.id,
      workspace_id: schema.workspaceId,
      value_text: title,
    });
  }

  if (templatePageId) {
    const { data: tplBlocks } = await supabase
      .from("blocks")
      .select("*")
      .eq("page_id", templatePageId)
      .is("deleted_at", null)
      .order("position", { ascending: true });
    if (tplBlocks && tplBlocks.length > 0) {
      await supabase.from("blocks").insert(
        tplBlocks.map((b) => ({
          workspace_id: schema.workspaceId,
          page_id: pageId,
          type: b.type,
          position: b.position,
          content: b.content,
          format: b.format,
          created_by: user.id,
          last_edited_by: user.id,
        }))
      );
    }
  }

  return {
    id: String(recData.id),
    databaseId: schema.id,
    pageId,
    autoId: recData.auto_id !== null && recData.auto_id !== undefined ? Number(recData.auto_id) : null,
    position: String(recData.position ?? "a0"),
    values: titleProp ? { [titleProp.name]: title } : {},
    createdAt: String(recData.created_at),
    updatedAt: String(recData.updated_at),
  };
}

export async function updateRecordPropertyInSupabase(
  recordId: string,
  pageId: string,
  workspaceId: string,
  prop: DatabasePropertyRecord,
  value: PropertyCellValue
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = createSupabaseBrowserClient();

  const row: Record<string, unknown> = {
    record_id: recordId,
    property_id: prop.id,
    workspace_id: workspaceId,
    value_text: null,
    value_number: null,
    value_boolean: null,
    value_date_start: null,
    value_date_end: null,
    value_json: null,
  };

  if (prop.type === "number") {
    row.value_number = value !== null && value !== "" ? Number(value) : null;
  } else if (prop.type === "checkbox") {
    row.value_boolean = Boolean(value);
  } else if (prop.type === "date") {
    if (value && typeof value === "object" && "start" in value) {
      row.value_date_start = value.start ? new Date(value.start).toISOString() : null;
      row.value_date_end = value.end ? new Date(value.end).toISOString() : null;
    } else if (typeof value === "string" && value) {
      row.value_date_start = new Date(value).toISOString();
    }
  } else if (prop.type === "multi_select" || prop.type === "file") {
    row.value_json = Array.isArray(value) ? value : [];
  } else {
    row.value_text = value !== null && value !== undefined ? String(value) : null;
  }

  const { error } = await supabase.from("property_values").upsert(row);
  if (error) throw error;

  if (prop.type === "title" && typeof value === "string") {
    await supabase
      .from("pages")
      .update({ title: value.trim() || "Untitled" })
      .eq("id", pageId);
  }
}

export async function setRecordRelationsInSupabase(
  workspaceId: string,
  sourceRecordId: string,
  sourcePropertyId: string,
  targetRecordIds: string[]
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = createSupabaseBrowserClient();

  await supabase
    .from("database_relations")
    .delete()
    .eq("source_record_id", sourceRecordId)
    .eq("source_property_id", sourcePropertyId);

  if (targetRecordIds.length > 0) {
    const { error } = await supabase.from("database_relations").insert(
      targetRecordIds.map((targetRecordId, idx) => ({
        workspace_id: workspaceId,
        source_record_id: sourceRecordId,
        source_property_id: sourcePropertyId,
        target_record_id: targetRecordId,
        position: `a${idx}`,
      }))
    );
    if (error) throw error;
  }
}

export async function assignExecutiveTaskInSupabase(input: {
  workspaceId: string;
  title: string;
  departmentOffice: string;
  executiveRecordId: string;
  priority: string;
  dueDate: string;
  assignedBy: string;
  notes?: string;
  committees?: string[];
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = createSupabaseBrowserClient();

  const { data: taskDb } = await supabase
    .from("databases")
    .select("*")
    .eq("workspace_id", input.workspaceId)
    .eq("title", "Executive Task Register")
    .is("deleted_at", null)
    .single();
  if (!taskDb) throw new Error("Executive Task Register database not found");

  const { data: props } = await supabase
    .from("database_properties")
    .select("*")
    .eq("database_id", taskDb.id)
    .is("deleted_at", null);

  const schema: DatabaseSchema = {
    id: String(taskDb.id),
    workspaceId: input.workspaceId,
    hostPageId: taskDb.host_page_id ? String(taskDb.host_page_id) : null,
    title: String(taskDb.title),
    icon: String(taskDb.icon ?? "database"),
    isInline: Boolean(taskDb.is_inline),
    autoIdPrefix: null,
    properties: (props ?? []).map((p) => ({
      id: String(p.id),
      databaseId: String(p.database_id),
      name: String(p.name),
      slug: String(p.slug),
      type: p.type as DatabasePropertyRecord["type"],
      position: String(p.position ?? "a0"),
      config: (p.config as DatabasePropertyRecord["config"]) ?? {},
    })),
    views: [],
  };

  const created = await createDatabaseRecordInSupabase(schema, input.title.trim());
  if (!created) throw new Error("Failed to create task record");

  const findProp = (name: string) =>
    schema.properties.find((p) => p.name === name);

  const updates: Array<Promise<void>> = [];
  const deptProp = findProp("Department / Office");
  if (deptProp && input.departmentOffice) {
    updates.push(
      updateRecordPropertyInSupabase(
        created.id,
        created.pageId,
        input.workspaceId,
        deptProp,
        input.departmentOffice
      )
    );
  }
  const prioProp = findProp("Priority");
  if (prioProp && input.priority) {
    updates.push(
      updateRecordPropertyInSupabase(
        created.id,
        created.pageId,
        input.workspaceId,
        prioProp,
        input.priority
      )
    );
  }
  const statusProp = findProp("Status");
  if (statusProp) {
    updates.push(
      updateRecordPropertyInSupabase(
        created.id,
        created.pageId,
        input.workspaceId,
        statusProp,
        "Not Started"
      )
    );
  }
  const approvalProp = findProp("Approval Status");
  if (approvalProp) {
    updates.push(
      updateRecordPropertyInSupabase(
        created.id,
        created.pageId,
        input.workspaceId,
        approvalProp,
        "Approved"
      )
    );
  }
  const dueProp = findProp("Due Date");
  if (dueProp && input.dueDate) {
    updates.push(
      updateRecordPropertyInSupabase(
        created.id,
        created.pageId,
        input.workspaceId,
        dueProp,
        { start: input.dueDate, end: null }
      )
    );
  }
  const assignedByProp = findProp("Assigned By");
  if (assignedByProp && input.assignedBy) {
    const normalizedAssigner = input.assignedBy.includes("President")
      ? input.assignedBy.includes("Vice")
        ? "Vice President"
        : "President"
      : input.assignedBy.includes("General")
        ? "General Secretary"
        : input.assignedBy;
    updates.push(
      updateRecordPropertyInSupabase(
        created.id,
        created.pageId,
        input.workspaceId,
        assignedByProp,
        normalizedAssigner
      )
    );
  }
  const notesProp = findProp("Task Description") ?? findProp("Progress Notes");
  if (notesProp && input.notes?.trim()) {
    updates.push(
      updateRecordPropertyInSupabase(
        created.id,
        created.pageId,
        input.workspaceId,
        notesProp,
        input.notes.trim()
      )
    );
  }

  let committeesProp = findProp("Committees");
  if (!committeesProp && input.committees && input.committees.length > 0) {
    const { data: createdProp } = await supabase
      .from("database_properties")
      .insert({
        database_id: taskDb.id,
        workspace_id: input.workspaceId,
        name: "Committees",
        slug: "committees",
        type: "multi_select",
        position: "z1",
      })
      .select("*")
      .maybeSingle();
    if (createdProp) {
      committeesProp = {
        id: String(createdProp.id),
        databaseId: String(createdProp.database_id),
        name: String(createdProp.name),
        slug: String(createdProp.slug),
        type: createdProp.type as DatabasePropertyRecord["type"],
        position: String(createdProp.position ?? "z1"),
        config: (createdProp.config as DatabasePropertyRecord["config"]) ?? {},
      };
    }
  }
  if (committeesProp && input.committees && input.committees.length > 0) {
    updates.push(
      updateRecordPropertyInSupabase(
        created.id,
        created.pageId,
        input.workspaceId,
        committeesProp,
        input.committees
      )
    );
  }

  await Promise.all(updates);

  const respExecProp = findProp("Responsible Executive");
  if (respExecProp && input.executiveRecordId) {
    await setRecordRelationsInSupabase(
      input.workspaceId,
      created.id,
      respExecProp.id,
      [input.executiveRecordId]
    );
  }
}

export async function loadExecutiveDirectoryOptions(
  workspaceId: string
): Promise<Array<{ recordId: string; name: string; position: string; office: string }>> {
  if (!isSupabaseConfigured() || !workspaceId) return [];
  const supabase = createSupabaseBrowserClient();

  const { data: execDb } = await supabase
    .from("databases")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("title", "Executive Directory")
    .is("deleted_at", null)
    .single();
  if (!execDb) return [];

  const [{ data: props }, { data: records }] = await Promise.all([
    supabase
      .from("database_properties")
      .select("id, name")
      .eq("database_id", execDb.id)
      .in("name", ["Executive Name", "Office / Position", "Office"]),
    supabase
      .from("database_records")
      .select("id")
      .eq("database_id", execDb.id)
      .is("deleted_at", null)
      .order("position", { ascending: true }),
  ]);

  if (!records || records.length === 0) return [];
  const recIds = records.map((r) => String(r.id));
  const { data: pvs } = await supabase
    .from("property_values")
    .select("record_id, property_id, value_text")
    .in("record_id", recIds);

  const propNameById = new Map((props ?? []).map((p) => [String(p.id), String(p.name)]));
  const byRec = new Map<string, { name: string; position: string; office: string }>();
  for (const id of recIds) {
    byRec.set(id, { name: "Executive", position: "", office: "" });
  }
  for (const pv of pvs ?? []) {
    const entry = byRec.get(String(pv.record_id));
    const pname = propNameById.get(String(pv.property_id));
    if (!entry || !pname || !pv.value_text) continue;
    if (pname === "Executive Name") entry.name = String(pv.value_text);
    if (pname === "Office / Position") entry.position = String(pv.value_text);
    if (pname === "Office") entry.office = String(pv.value_text);
  }

  return recIds.map((recordId) => ({
    recordId,
    ...(byRec.get(recordId) ?? { name: "Executive", position: "", office: "" }),
  }));
}
