import { cookies } from 'next/headers';
import { parseRegion, REGION_COOKIE, type Region } from './region';

/** Регион из cookie — для server components. Делает страницу динамической. */
export async function getRegion(): Promise<Region> {
  return parseRegion((await cookies()).get(REGION_COOKIE)?.value);
}
