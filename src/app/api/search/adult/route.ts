/* eslint-disable @typescript-eslint/no-explicit-any,no-console */

import { NextRequest, NextResponse } from 'next/server';

import { getAuthInfoFromCookie } from '@/lib/auth';
import { getAvailableApiSites } from '@/lib/config';
import { searchFromApi } from '@/lib/downstream';

export const runtime = 'nodejs';

// 只搜索 🔞 来源的专用接口
export async function GET(request: NextRequest) {
  const authInfo = getAuthInfoFromCookie(request);
  if (!authInfo || !authInfo.username) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const query = new URL(request.url).searchParams.get('q') || '';
  if (!query) {
    return NextResponse.json({ results: [] });
  }

  const sites = (await getAvailableApiSites(authInfo.username)).filter((s) =>
    (s.name || '').includes('🔞')
  );

  const searchPromises = sites.map((site) =>
    Promise.race([
      searchFromApi(site, query),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`${site.name} timeout`)), 20000)
      ),
    ]).catch(() => [])
  );

  try {
    const settled = await Promise.allSettled(searchPromises);
    const results = settled
      .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled')
      .map((r) => r.value)
      .flat();

    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json({ error: '搜索失败' }, { status: 500 });
  }
}
