import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { Directory, File, Paths } from "expo-file-system";
import * as Network from "expo-network";
import { AppState, DeviceEventEmitter, Platform } from "react-native";
import {
  CreateReportPayload,
  getErrorMessage,
  isRetryableRequestError,
  reportsApi,
  uploadsApi,
} from "./api";

const QUEUE_KEY = "etanod.offlineReports";
const QUEUE_CHANGED_EVENT = "offline-reports-changed";
const PHOTO_DIRECTORY = new Directory(Paths.document, "queued-report-photos");

export interface QueuedReport {
  queueId: string;
  accountId: number;
  payload: CreateReportPayload;
  photoUri: string | null;
  photoMimeType: string | null;
  photoFileName: string | null;
  photoUrl: string | null;
  createdAt: string;
  status: "pending" | "syncing" | "failed";
  lastError: string | null;
}

export interface OfflinePhoto {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
}

let storageOperation: Promise<unknown> = Promise.resolve();
const syncOperations = new Map<number, Promise<void>>();
const syncAgain = new Set<number>();
const forceSyncAgain = new Set<number>();
let recoveryOperation: Promise<void> | null = null;

export function createReportSubmissionId(): string {
  const hex = () => Math.floor(Math.random() * 16).toString(16);
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const value = Number.parseInt(hex(), 16);
    return (character === "x" ? value : (value & 0x3) | 0x8).toString(16);
  });
}

function emitQueueChanged() {
  DeviceEventEmitter.emit(QUEUE_CHANGED_EVENT);
}

async function loadQueue(): Promise<QueuedReport[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("The saved report queue is invalid.");
  return parsed as QueuedReport[];
}

async function mutateQueue(
  mutate: (items: QueuedReport[]) => QueuedReport[],
): Promise<QueuedReport[]> {
  const operation = storageOperation.then(async () => {
    const items = await loadQueue();
    const updated = mutate(items);
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(updated));
    emitQueueChanged();
    return updated;
  });
  storageOperation = operation.then(() => undefined, () => undefined);
  return operation;
}

export async function getQueuedReports(accountId: number): Promise<QueuedReport[]> {
  await storageOperation;
  return (await loadQueue())
    .filter((report) => report.accountId === accountId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function subscribeToQueuedReports(listener: () => void) {
  return DeviceEventEmitter.addListener(QUEUE_CHANGED_EVENT, listener);
}

export async function isInternetAvailable(): Promise<boolean> {
  if (Platform.OS === "web") {
    return typeof navigator === "undefined" || navigator.onLine;
  }
  try {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected !== false && state.isInternetReachable !== false;
  } catch {
    return true;
  }
}

export async function enqueueOfflineReport(
  payload: CreateReportPayload,
  photo: OfflinePhoto | null,
): Promise<QueuedReport> {
  if (Platform.OS === "web") {
    throw new Error("Offline report storage is available in the mobile app only.");
  }

  const queueId = payload.clientSubmissionId ?? createReportSubmissionId();
  const stablePayload = { ...payload, clientSubmissionId: queueId };
  let photoUri: string | null = null;
  let fileName: string | null = null;

  if (photo) {
    if (!PHOTO_DIRECTORY.exists) PHOTO_DIRECTORY.create({ intermediates: true, idempotent: true });
    const sourceFile = new File(photo.uri);
    if (!sourceFile.exists) throw new Error("The selected photo is no longer available. Please choose it again.");
    const extension = photo.fileName?.match(/\.(jpg|jpeg|png|webp|heic)$/i)?.[1]?.toLowerCase()
      ?? (photo.mimeType?.split("/")[1] === "png" ? "png" : "jpg");
    fileName = `${queueId}.${extension}`;
    const destination = new File(PHOTO_DIRECTORY, fileName);
    await sourceFile.copy(destination);
    photoUri = destination.uri;
  }

  const queued: QueuedReport = {
    queueId,
    accountId: payload.accountId,
    payload: stablePayload,
    photoUri,
    photoMimeType: photo?.mimeType ?? null,
    photoFileName: fileName,
    photoUrl: payload.photoUrl ?? null,
    createdAt: new Date().toISOString(),
    status: "pending",
    lastError: null,
  };

  try {
    await mutateQueue((items) => [...items, queued]);
  } catch (error) {
    if (photoUri) {
      try {
        new File(photoUri).delete();
      } catch {
        console.warn("[offline reports] queued photo cleanup failed");
      }
    }
    throw error;
  }
  return queued;
}

async function updateQueuedReport(
  queueId: string,
  update: (report: QueuedReport) => QueuedReport,
): Promise<void> {
  await mutateQueue((items) => items.map((item) => item.queueId === queueId ? update(item) : item));
}

async function removeQueuedReport(queueId: string): Promise<QueuedReport | null> {
  await storageOperation;
  const removed = (await loadQueue()).find((item) => item.queueId === queueId) ?? null;
  await mutateQueue((items) => items.filter((item) => item.queueId !== queueId));
  if (removed?.photoUri) {
    try {
      const file = new File(removed.photoUri);
      if (file.exists) file.delete();
    } catch {
      console.warn("[offline reports] synced photo cleanup failed");
    }
  }
  return removed;
}

async function recoverInterruptedReports(): Promise<void> {
  if (!recoveryOperation) {
    recoveryOperation = mutateQueue((items) => items.map((item) =>
      item.status === "syncing"
        ? { ...item, status: "pending", lastError: null }
        : item,
    )).then(() => undefined);
  }
  await recoveryOperation;
}

async function syncOne(report: QueuedReport): Promise<void> {
  await updateQueuedReport(report.queueId, (item) => ({
    ...item,
    status: "syncing",
    lastError: null,
  }));
  try {
    let photoUrl = report.photoUrl;
    if (report.photoUri && !photoUrl) {
      const photoFile = new File(report.photoUri);
      if (!photoFile.exists) throw new Error("The saved report photo is missing. Remove this draft and submit it again.");
      photoUrl = await uploadsApi.photo(report.photoUri, report.photoMimeType, report.photoFileName);
      await updateQueuedReport(report.queueId, (item) => ({ ...item, photoUrl }));
    }
    await reportsApi.create({ ...report.payload, photoUrl });
    await removeQueuedReport(report.queueId);
    DeviceEventEmitter.emit("offline-report-synced", { queueId: report.queueId });
  } catch (error) {
    await updateQueuedReport(report.queueId, (item) => ({
      ...item,
      status: isRetryableRequestError(error) ? "pending" : "failed",
      lastError: axios.isAxiosError(error)
        ? getErrorMessage(error)
        : error instanceof Error ? error.message : getErrorMessage(error),
    }));
  }
}

async function syncPass(accountId: number, force: boolean): Promise<void> {
  if (!force && !(await isInternetAvailable())) return;
  const queued = await getQueuedReports(accountId);
  for (const report of queued) {
    if (report.status === "pending") await syncOne(report);
  }
}

export async function syncQueuedReports(accountId: number, force = false): Promise<void> {
  const existing = syncOperations.get(accountId);
  if (existing) {
    if (force) forceSyncAgain.add(accountId);
    syncAgain.add(accountId);
    return existing;
  }

  const operation = (async () => {
    await recoverInterruptedReports();
    let forceThisPass = force;
    do {
      syncAgain.delete(accountId);
      forceThisPass = forceThisPass || forceSyncAgain.delete(accountId);
      await syncPass(accountId, forceThisPass);
      forceThisPass = false;
    } while (syncAgain.has(accountId));
  })();
  syncOperations.set(accountId, operation);
  try {
    await operation;
  } finally {
    syncOperations.delete(accountId);
  }
}

export async function retryQueuedReport(queueId: string, accountId: number): Promise<void> {
  const queued = await getQueuedReports(accountId);
  const report = queued.find((item) => item.queueId === queueId);
  if (!report || report.status === "syncing") return;
  if (report.status === "failed") {
    await updateQueuedReport(queueId, (item) => ({ ...item, status: "pending", lastError: null }));
  }
  await syncQueuedReports(accountId, true);
}

export async function discardQueuedReport(queueId: string, accountId: number): Promise<void> {
  const queued = await getQueuedReports(accountId);
  const item = queued.find((report) => report.queueId === queueId);
  if (!item) return;
  if (item.status === "syncing") throw new Error("Wait for this report to finish syncing before removing it.");
  await removeQueuedReport(queueId);
}

export function observeQueuedReports(accountId: number): () => void {
  const sync = () => {
    void syncQueuedReports(accountId).catch((error: unknown) => {
      console.warn("[offline reports] sync could not start", getErrorMessage(error));
    });
  };

  sync();
  const networkSubscription = Network.addNetworkStateListener((state) => {
    if (state.isConnected && state.isInternetReachable !== false) sync();
  });
  const appSubscription = AppState.addEventListener("change", (state) => {
    if (state === "active") sync();
  });
  return () => {
    networkSubscription.remove();
    appSubscription.remove();
  };
}

