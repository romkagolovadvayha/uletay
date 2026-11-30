import { foodResponse, foodFailure, reportFoodReview } from '@/lib/food-reviews';
import { optionsResponse } from '@/lib/api-response';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return optionsResponse(); }
export async function POST(request: Request) { try { return foodResponse(await reportFoodReview(request)); } catch (error) { return foodFailure(error); } }
