import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import type {
  CreatePageInput,
  PageRecord,
  PageSection,
  UpdatePageInput,
  WorkspaceSnapshot,
  WorkspaceSummary,
} from "./types";

export interface WorkspaceRepository {
  getSnapshot(workspaceId?: string): Promise<WorkspaceSnapshot>;
  createPage(input: CreatePageInput): Promise<PageRecord>;
  updatePage(id: string, patch: UpdatePageInput): Promise<PageRecord>;
  duplicatePage(id: string): Promise<PageRecord>;
  movePage(
    id: string,
    targetParentId: string | null,
    targetSection?: PageSection
  ): Promise<PageRecord>;
  softDeletePage(id: string): Promise<void>;
  restorePage(id: string): Promise<PageRecord>;
  permanentlyDeletePage(id: string): Promise<void>;
  recordVisit(id: string): Promise<void>;
  createWorkspace(name: string, icon?: string): Promise<WorkspaceSummary>;
}

async function postAction<T>(payload: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/workspace", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Workspace request failed");
  }
  return data as T;
}

class ApiWorkspaceRepository implements WorkspaceRepository {
  async getSnapshot(workspaceId?: string): Promise<WorkspaceSnapshot> {
    const qs = workspaceId
      ? `?workspaceId=${encodeURIComponent(workspaceId)}`
      : "";
    const res = await fetch(`/api/workspace${qs}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load workspace snapshot");
    return (await res.json()) as WorkspaceSnapshot;
  }

  async createPage(input: CreatePageInput): Promise<PageRecord> {
    const data = await postAction<{ page: PageRecord }>({
      action: "createPage",
      input,
    });
    return data.page;
  }

  async updatePage(id: string, patch: UpdatePageInput): Promise<PageRecord> {
    const data = await postAction<{ page: PageRecord }>({
      action: "updatePage",
      id,
      patch,
    });
    return data.page;
  }

  async duplicatePage(id: string): Promise<PageRecord> {
    const data = await postAction<{ page: PageRecord }>({
      action: "duplicatePage",
      id,
    });
    return data.page;
  }

  async movePage(
    id: string,
    targetParentId: string | null,
    targetSection?: PageSection
  ): Promise<PageRecord> {
    const data = await postAction<{ page: PageRecord }>({
      action: "movePage",
      id,
      targetParentId,
      targetSection,
    });
    return data.page;
  }

  async softDeletePage(id: string): Promise<void> {
    await postAction({ action: "softDeletePage", id });
  }

  async restorePage(id: string): Promise<PageRecord> {
    const data = await postAction<{ page: PageRecord }>({
      action: "restorePage",
      id,
    });
    return data.page;
  }

  async permanentlyDeletePage(id: string): Promise<void> {
    await postAction({ action: "permanentlyDeletePage", id });
  }

  async recordVisit(id: string): Promise<void> {
    await postAction({ action: "recordVisit", id });
  }

  async createWorkspace(name: string, icon?: string): Promise<WorkspaceSummary> {
    const data = await postAction<{ workspace: WorkspaceSummary }>({
      action: "createWorkspace",
      name,
      icon,
    });
    return data.workspace;
  }
}

function toError(err: unknown, fallback = "Workspace request failed"): Error {
  if (err instanceof Error) return err;
  if (err && typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string") {
    return new Error((err as { message: string }).message);
  }
  return new Error(fallback);
}

class SupabaseWorkspaceRepository implements WorkspaceRepository {
  private mapRow(
    row: Record<string, unknown>,
    favIds: Set<string>,
    dbRecordPageIds: Set<string> = new Set()
  ): PageRecord {
    const id = String(row.id);
    return {
      id,
      workspaceId: String(row.workspace_id),
      parentId: row.parent_id ? String(row.parent_id) : null,
      teamspaceId: row.teamspace_id ? String(row.teamspace_id) : null,
      isDatabaseRecord: Boolean(row.database_id) || dbRecordPageIds.has(id),
      section: (row.section as PageSection) ?? "private",
      title: String(row.title ?? "Untitled"),
      icon: String(row.icon ?? "file"),
      cover: row.cover ? String(row.cover) : null,
      appearance: (row.appearance as PageRecord["appearance"]) ?? {
        font: "default",
        smallText: false,
        fullWidth: false,
      },
      isFavorite: favIds.has(String(row.id)),
      isLocked: Boolean(row.is_locked),
      isArchived: Boolean(row.is_archived),
      position: String(row.position ?? "a0"),
      ownerId: String(row.created_by),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      lastVisitedAt: null,
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  async getSnapshot(workspaceId?: string): Promise<WorkspaceSnapshot> {
    const supabase = createSupabaseBrowserClient();

    const PAGE_COLUMNS =
      "id,workspace_id,parent_id,teamspace_id,database_id,section,title,icon,cover,appearance,is_locked,is_archived,position,created_by,created_at,updated_at,deleted_at";

    let pagesQuery = supabase.from("pages").select(PAGE_COLUMNS);
    if (workspaceId) pagesQuery = pagesQuery.eq("workspace_id", workspaceId);

    const [
      { data: wsRows, error: wsErr },
      { data: pageRows, error: pErr },
      { data: favRows },
      { data: dbRecRows },
    ] = await Promise.all([
      supabase
        .from("workspaces")
        .select("id,name,icon,slug,plan_tier,created_by,created_at")
        .is("deleted_at", null),
      pagesQuery,
      supabase.from("page_favorites").select("page_id"),
      supabase
        .from("database_records")
        .select("page_id")
        .is("deleted_at", null),
    ]);

    if (wsErr) throw toError(wsErr, "Failed to load workspaces");
    if (pErr) throw toError(pErr, "Failed to load pages");

    const workspaces: WorkspaceSummary[] = (wsRows ?? []).map((w) => ({
      id: w.id,
      name: w.name,
      icon: w.icon,
      slug: w.slug,
      planTier: w.plan_tier,
      ownerId: w.created_by,
      createdAt: w.created_at,
    }));

    const favIds = new Set((favRows ?? []).map((f) => String(f.page_id)));
    const dbRecordPageIds = new Set(
      (dbRecRows ?? []).map((r) => String(r.page_id))
    );

    return {
      workspaces,
      pages: (pageRows ?? []).map((r) => this.mapRow(r as unknown as Record<string, unknown>, favIds, dbRecordPageIds)),
      backendMode: "supabase",
    };
  }

  async createPage(input: CreatePageInput): Promise<PageRecord> {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Authentication required");

    const newId = crypto.randomUUID();
    const section = input.section ?? "private";
    const visibility = section === "shared" ? "workspace" : "private";

    const { error: insErr } = await supabase.from("pages").insert({
      id: newId,
      workspace_id: input.workspaceId,
      parent_id: input.parentId ?? null,
      section,
      visibility,
      title: input.title ?? "Untitled",
      icon: input.icon ?? "file",
      created_by: user.id,
      last_edited_by: user.id,
    });
    if (insErr) throw toError(insErr, "Failed to create page");

    const { data, error: fetchErr } = await supabase
      .from("pages")
      .select("*")
      .eq("id", newId)
      .single();
    if (fetchErr || !data) throw toError(fetchErr, "Page created but could not be loaded");
    return this.mapRow(data, new Set());
  }

  async updatePage(id: string, patch: UpdatePageInput): Promise<PageRecord> {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (typeof patch.isFavorite === "boolean" && user) {
      if (patch.isFavorite) {
        const { error: favErr } = await supabase
          .from("page_favorites")
          .upsert({ user_id: user.id, page_id: id });
        if (favErr) throw toError(favErr, "Failed to star page");
      } else {
        const { error: favErr } = await supabase
          .from("page_favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("page_id", id);
        if (favErr) throw toError(favErr, "Failed to unstar page");
      }
    }

    const dbPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.icon !== undefined) dbPatch.icon = patch.icon;
    if (patch.cover !== undefined) dbPatch.cover = patch.cover;
    if (patch.section !== undefined) {
      dbPatch.section = patch.section;
      dbPatch.visibility = patch.section === "shared" ? "workspace" : "private";
    }
    if (patch.isLocked !== undefined) dbPatch.is_locked = patch.isLocked;
    if (patch.isArchived !== undefined) dbPatch.is_archived = patch.isArchived;
    if (patch.appearance !== undefined) dbPatch.appearance = patch.appearance;

    if (Object.keys(dbPatch).length > 0) {
      const { error: updErr } = await supabase
        .from("pages")
        .update(dbPatch)
        .eq("id", id);
      if (updErr) throw toError(updErr, "Failed to update page");
    }

    const { data, error } = await supabase
      .from("pages")
      .select("*")
      .eq("id", id)
      .single();
    if (error || !data) throw toError(error, "Failed to reload updated page");

    const favSet = new Set<string>();
    if (patch.isFavorite === true) {
      favSet.add(id);
    } else if (patch.isFavorite === undefined && user) {
      const { data: fav } = await supabase
        .from("page_favorites")
        .select("page_id")
        .eq("user_id", user.id)
        .eq("page_id", id)
        .maybeSingle();
      if (fav) favSet.add(id);
    }
    return this.mapRow(data, favSet);
  }

  async duplicatePage(id: string): Promise<PageRecord> {
    const supabase = createSupabaseBrowserClient();
    const { data: src, error } = await supabase
      .from("pages")
      .select("*")
      .eq("id", id)
      .single();
    if (error || !src) throw toError(error, "Page not found");

    return this.createPage({
      workspaceId: src.workspace_id,
      parentId: src.parent_id,
      section: src.section,
      title: `${src.title} (Copy)`,
      icon: src.icon,
    });
  }

  async movePage(
    id: string,
    targetParentId: string | null,
    targetSection?: PageSection
  ): Promise<PageRecord> {
    const supabase = createSupabaseBrowserClient();
    const update: Record<string, unknown> = { parent_id: targetParentId };
    if (targetSection) {
      update.section = targetSection;
      update.visibility = targetSection === "shared" ? "workspace" : "private";
    }
    const { data, error } = await supabase
      .from("pages")
      .update(update)
      .eq("id", id)
      .select()
      .single();
    if (error) throw toError(error, "Failed to move page");
    return this.mapRow(data, new Set());
  }

  async softDeletePage(id: string): Promise<void> {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("pages")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw toError(error, "Failed to move page to Trash");
  }

  async restorePage(id: string): Promise<PageRecord> {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("pages")
      .update({ deleted_at: null })
      .eq("id", id)
      .select()
      .single();
    if (error) throw toError(error, "Failed to restore page");
    return this.mapRow(data, new Set());
  }

  async permanentlyDeletePage(id: string): Promise<void> {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.from("pages").delete().eq("id", id);
    if (error) throw toError(error, "Failed to delete page");
  }

  async recordVisit(id: string): Promise<void> {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from("page_visits")
      .upsert({ user_id: user.id, page_id: id, visited_at: new Date().toISOString() });
  }

  async createWorkspace(name: string, icon = "building-2"): Promise<WorkspaceSummary> {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Authentication required");
    const { data, error } = await supabase
      .from("workspaces")
      .insert({
        name,
        icon,
        slug: `ws-${Date.now()}`,
        created_by: user.id,
      })
      .select()
      .single();
    if (error) throw error;
    await supabase.from("workspace_members").insert({
      workspace_id: data.id,
      user_id: user.id,
      role: "owner",
    });
    return {
      id: data.id,
      name: data.name,
      icon: data.icon,
      slug: data.slug,
      planTier: data.plan_tier,
      ownerId: data.created_by,
      createdAt: data.created_at,
    };
  }
}

let cachedRepo: WorkspaceRepository | null = null;

export function getWorkspaceRepository(): WorkspaceRepository {
  if (!cachedRepo) {
    cachedRepo = isSupabaseConfigured()
      ? new SupabaseWorkspaceRepository()
      : new ApiWorkspaceRepository();
  }
  return cachedRepo;
}
