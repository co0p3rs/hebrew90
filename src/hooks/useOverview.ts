import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import { buildOverview, type OverviewStats } from '@/db/stats';

export function useOverview(): OverviewStats | undefined {
  return useLiveQuery(async () => {
    const [days, words, reviews] = await Promise.all([
      db.dailyActivity.toArray(),
      db.vocabulary.toArray(),
      db.reviews.toArray(),
    ]);
    return buildOverview(days, words, reviews);
  }, []);
}
