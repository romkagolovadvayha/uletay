import { foodResponse, foodFailure, getFoodRatings } from '@/lib/food-reviews';
import { optionsResponse } from '@/lib/api-response';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return optionsResponse(); }
export async function GET() { try { return foodResponse(await getFoodRatings()); } catch (error) { return foodFailure(error); } }
