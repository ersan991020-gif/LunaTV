import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

// 成人搜索接口已下线，统一返回空结果
export async function GET() {
  return NextResponse.json({ results: [] });
}
