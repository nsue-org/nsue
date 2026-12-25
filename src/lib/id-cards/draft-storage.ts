export type DraftFileSlot = "profile_photo" | "eligibility_doc" | "payment_proof";

export interface IdCardDraftState {
  draftId: string;
  step: number;
  nameEnglish: string;
  nameArabic: string;
  email: string;
  phone: string;
  university: string;
  universityOther: string;
  faculty: string;
  department: string;
  dateOfBirth: string;
  passportNumber: string;
  membershipTier: "normal" | "honorary";
  selectedMerch: Array<{
    merchItemId: string;
    selectedSize: string | null;
    quantity: number;
  }>;
  paymentMode: "pay_now_instapay" | "pay_later";
  instapayReference: string;
  photoOffset: { x: number; y: number };
  uploadedFiles: Partial<
    Record<
      DraftFileSlot,
      {
        storagePath: string;
        fileName: string;
        mimeType: string;
      }
    >
  >;
  updatedAt: number;
}

const DRAFT_STORAGE_KEY = "nsue_id_card_draft_v1";
const LAST_REF_KEY = "nsue_id_card_last_ref_v1";
const IDB_NAME = "nsue_id_card_draft_files";
const IDB_STORE = "files";

export function createEmptyDraft(): IdCardDraftState {
  const randomId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return {
    draftId: randomId,
    step: 0,
    nameEnglish: "",
    nameArabic: "",
    email: "",
    phone: "",
    university: "Al-Azhar University",
    universityOther: "",
    faculty: "",
    department: "",
    dateOfBirth: "",
    passportNumber: "",
    membershipTier: "normal",
    selectedMerch: [],
    paymentMode: "pay_now_instapay",
    instapayReference: "",
    photoOffset: { x: 0, y: 0 },
    uploadedFiles: {},
    updatedAt: Date.now(),
  };
}

export function loadDraftFromStorage(): IdCardDraftState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IdCardDraftState>;
    if (!parsed || typeof parsed.draftId !== "string") return null;
    return {
      ...createEmptyDraft(),
      ...parsed,
      selectedMerch: Array.isArray(parsed.selectedMerch) ? parsed.selectedMerch : [],
      photoOffset:
        parsed.photoOffset &&
        typeof parsed.photoOffset.x === "number" &&
        typeof parsed.photoOffset.y === "number"
          ? { x: parsed.photoOffset.x, y: parsed.photoOffset.y }
          : { x: 0, y: 0 },
      uploadedFiles: parsed.uploadedFiles ?? {},
    };
  } catch {
    return null;
  }
}

export function saveDraftToStorage(draft: IdCardDraftState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ ...draft, updatedAt: Date.now() })
    );
  } catch {
    // Quota or private browsing — safely ignore
  }
}

export function clearDraftStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
  void clearDraftBlobs();
}

export function saveLastSubmittedRef(refCode: string, email: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LAST_REF_KEY,
      JSON.stringify({ refCode, email, savedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

export function loadLastSubmittedRef(): { refCode: string; email: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_REF_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { refCode: string; email: string };
  } catch {
    return null;
  }
}

function openDraftDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveDraftBlob(slot: DraftFileSlot, file: File): Promise<void> {
  const db = await openDraftDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(
        { file, name: file.name, type: file.type, savedAt: Date.now() },
        slot
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadDraftBlob(
  slot: DraftFileSlot
): Promise<{ file: Blob; name: string; type: string } | null> {
  const db = await openDraftDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(slot);
      req.onsuccess = () => {
        const val = req.result as
          | { file: Blob; name: string; type: string }
          | undefined;
        resolve(val ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function clearDraftBlobs(): Promise<void> {
  const db = await openDraftDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
