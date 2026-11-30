import { foodResponse, foodFailure, listFoodReviews, saveFoodReview } from '@/lib/food-reviews';
import { optionsResponse } from '@/lib/api-response';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return optionsResponse(); }
export async function GET(request: Request) { try { return foodResponse(await listFoodReviews(request)); } catch (error) { return foodFailure(error); } }
export async function POST(request: Request) { try { return foodResponse(await saveFoodReview(request)); } catch (error) { return foodFailure(error); } }
