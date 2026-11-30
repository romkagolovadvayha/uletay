import { foodResponse, foodFailure, deleteFoodReview } from '@/lib/food-reviews';
import { optionsResponse } from '@/lib/api-response';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return optionsResponse(); }
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) { try { return foodResponse(await deleteFoodReview(request, (await context.params).id)); } catch (error) { return foodFailure(error); } }
