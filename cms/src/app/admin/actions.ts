'use server';

import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/session';
import { getAppData } from '@/lib/app-data';
import type { AppData } from '@/types';
import * as festival from './operations/festival';
import { broadcast } from './operations/push';
import * as program from './operations/program';
import * as food from './operations/food';
import * as artists from './operations/artists';
import * as map from './operations/map';
import * as uploads from './operations/uploads';
import { reorderCatalog } from './operations/order';

async function requireSession(): Promise<number> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect('/admin/login');
  }
  return admin.id;
}

export async function sendPushBroadcastAction(formData: FormData) {
  return broadcast(formData, await requireSession());
}

export async function saveFestivalAction(formData: FormData) {
  await requireSession();
  return festival.saveFestival(formData);
}

export async function saveStagesAction(formData: FormData) {
  await requireSession();
  return festival.saveStages(formData);
}

export async function upsertScheduleAction(formData: FormData) {
  await requireSession();
  return program.upsertSchedule(formData);
}

export async function deleteScheduleAction(formData: FormData) {
  await requireSession();
  return program.deleteSchedule(formData);
}

export async function upsertAutographAction(formData: FormData) {
  await requireSession();
  return program.upsertAutograph(formData);
}

export async function deleteAutographAction(formData: FormData) {
  await requireSession();
  return program.deleteAutograph(formData);
}

export async function upsertFoodcourtAction(formData: FormData) {
  await requireSession();
  return food.upsertFoodcourt(formData);
}

export async function deleteFoodcourtAction(formData: FormData) {
  await requireSession();
  return food.deleteFoodcourt(formData);
}

export async function reorderFoodcourtAction(
  ids: string[],
  revision?: string,
): Promise<{ ok: true; revision: string } | { ok: false; error: string }> {
  await requireSession();
  return reorderCatalog('foodcourt', ids, revision);
}

export async function upsertHeadlinerAction(formData: FormData) {
  return artists.upsertHeadliner(formData, await requireSession());
}

export async function deleteHeadlinerAction(formData: FormData) {
  await requireSession();
  return artists.deleteHeadliner(formData);
}

export async function reorderHeadlinersAction(
  ids: string[],
  revision?: string,
): Promise<{ ok: true; revision: string } | { ok: false; error: string }> {
  await requireSession();
  return reorderCatalog('headliners', ids, revision);
}

export async function saveMapConfigAction(formData: FormData) {
  await requireSession();
  return map.saveMapConfig(formData);
}

export async function uploadMapSchemeAction(formData: FormData) {
  await requireSession();
  return map.uploadMapScheme(formData);
}

export async function saveMapOverlayGeorefAction(formData: FormData) {
  await requireSession();
  return map.saveMapOverlayGeoref(formData);
}

export async function removeMapSchemeAction(formData: FormData) {
  await requireSession();
  return map.removeMapScheme(formData);
}

export async function saveMapLayersAction(formData: FormData) {
  await requireSession();
  return map.saveMapLayers(formData);
}

export async function saveMapPoisAction(formData: FormData) {
  await requireSession();
  return map.saveMapPois(formData);
}

export async function saveMapGeoJsonAction(formData: FormData) {
  await requireSession();
  return map.saveMapGeoJson(formData);
}

export async function uploadImageAction(formData: FormData) {
  await requireSession();
  return uploads.uploadImage(formData);
}

export async function loadAdminData(): Promise<AppData> {
  await requireSession();
  return getAppData();
}
