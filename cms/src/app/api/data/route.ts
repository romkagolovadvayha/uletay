import { NextRequest, NextResponse } from 'next/server';
import { AppDataConflictError, AppDataValidationError, getClientAppResponse, saveClientAppData, validateAppData } from '@/lib/app-data';
import { verifyBearerToken } from '@/lib/auth';
import { corsHeaders, jsonResponse, optionsResponse } from '@/lib/api-response';
import { readRequestJson, RequestJsonError } from '@/lib/request-json';
import { matchesIfNoneMatch } from '@/lib/http-cache';

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: NextRequest) {
  try {
    const snapshot = await getClientAppResponse();
    const etag = `"${snapshot.revision}"`;
    if (matchesIfNoneMatch(request.headers.get('if-none-match'), etag)) {
      return new NextResponse(null, { status: 304, headers: { ...corsHeaders(), ETag: etag, 'Cache-Control': 'no-cache' } });
    }
    return new NextResponse(snapshot.json, {
      status: 200,
      headers: {
        ...corsHeaders(),
        ETag: etag,
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('GET /api/data failed', error);
    return jsonResponse({ error: 'Не удалось загрузить данные' }, 500);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authorized = await verifyBearerToken(request.headers.get('authorization'));
    if (!authorized) return jsonResponse({ error: 'Unauthorized' }, 401);
    const body = await readRequestJson(request, 16 * 1024 * 1024);
    if (!validateAppData(body)) {
      return jsonResponse({ error: 'Invalid payload' }, 400);
    }
    await saveClientAppData(body);
    return jsonResponse({ ok: true, revision: body.revision });
  } catch (error) {
    if (error instanceof RequestJsonError) return jsonResponse({ error: error.message }, error.status);
    if (error instanceof AppDataConflictError) return jsonResponse({ error: error.message }, 409);
    if (error instanceof AppDataValidationError) return jsonResponse({ error: error.message }, 400);
    console.error('PUT /api/data failed', error);
    return jsonResponse({ error: 'Не удалось сохранить данные' }, 500);
  }
}
