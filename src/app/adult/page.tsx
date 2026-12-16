'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';

import PageLayout from '@/components/PageLayout';

const CATS: [string, string][] = [
  ['🔞 AV', 'AV'],
  ['🔞 国产', '国产'],
  ['🔞 自拍', '自拍'],
  ['🔞 主播', '主播'],
  ['🔞 解说', '解说'],
  ['🔞 伦理', '伦理'],
];

const PAGE_SIZE = 60;

interface AdultResult {
  id: string;
  title: string;
  poster?: string;
  source?: string;
  source_name?: string;
}

interface AdultSearchResponse {
  results?: AdultResult[];
  error?: string;
}

export default function AdultPage() {
  const [inputValue, setInputValue] = useState('');
  const [currentQuery, setCurrentQuery] = useState('');
  const [results, setResults] = useState<AdultResult[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const runSearch = useCallback(async (rawKeyword: string, updateUrl = true) => {
    const keyword = rawKeyword.trim().replace(/\s+/g, ' ');
    if (!keyword) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    setInputValue(keyword);
    setCurrentQuery(keyword);
    setVisibleCount(PAGE_SIZE);
    setLoading(true);
    setError(null);
    setResults([]);

    if (updateUrl && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('q', keyword);
      window.history.replaceState(null, '', url.toString());
    }

    try {
      const response = await fetch(
        '/api/search/adult?q=' + encodeURIComponent(keyword),
        { signal: controller.signal }
      );
      if (!response.ok) {
        let detail = '';
        try {
          const payload = (await response.json()) as AdultSearchResponse;
          detail = payload.error || '';
        } catch {
          // 响应不是 JSON 时使用通用错误文案
        }
        if (response.status === 401) {
          detail = detail || '登录状态已失效，请重新登录';
        }
        throw new Error(detail || '搜索失败，请稍后重试');
      }
      const payload = (await response.json()) as AdultSearchResponse;
      if (requestId !== requestIdRef.current) return;
      setResults(Array.isArray(payload.results) ? payload.results : []);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setResults([]);
      setError(err instanceof Error ? err.message : '搜索失败，请稍后重试');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        if (abortRef.current === controller) abortRef.current = null;
      }
    }
  }, []);

  // 从播放页等页面返回时，根据 URL 中的 q 恢复上一次搜索
  useEffect(() => {
    const urlQuery = (new URLSearchParams(window.location.search).get('q') || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (urlQuery) {
      void runSearch(urlQuery, false);
    }
    return () => {
      requestIdRef.current += 1;
      abortRef.current?.abort();
    };
  }, [runSearch]);

  const clearSearch = () => {
    requestIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setInputValue('');
    setCurrentQuery('');
    setResults([]);
    setError(null);
    setLoading(false);
    setVisibleCount(PAGE_SIZE);
    window.history.replaceState(null, '', '/adult');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runSearch(inputValue);
  };

  const visibleResults = results.slice(0, visibleCount);

  return (
    <PageLayout activePath='/adult'>
      <div className='max-w-6xl mx-auto px-4 py-10'>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
          <h1 className='text-2xl font-bold text-gray-900 dark:text-gray-100'>🔞 成人专区</h1>
          <Link
            href='/search'
            className='text-sm text-green-600 hover:text-green-700 dark:text-green-400 dark:hover:text-green-300'
          >
            返回普通搜索
          </Link>
        </div>

        <form onSubmit={handleSubmit} className='mb-6'>
          <div className='flex flex-wrap items-center gap-2'>
            <input
              id='adultSearchInput'
              type='text'
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder='在 18 禁内容中搜索片名或关键词...'
              autoComplete='off'
              className='h-12 min-w-[220px] flex-1 rounded-lg border border-gray-200 bg-gray-50 px-4 text-sm text-gray-700 placeholder-gray-400 shadow-sm focus:border-green-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:placeholder-gray-500 dark:focus:bg-gray-700'
            />
            {inputValue && (
              <button
                type='button'
                onClick={clearSearch}
                className='h-12 rounded-lg border border-gray-200 px-4 text-sm text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-700'
              >
                清空
              </button>
            )}
            <button
              type='submit'
              disabled={!inputValue.trim()}
              className='h-12 rounded-lg bg-green-600 px-6 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50'
            >
              {loading ? '搜索中…' : '搜索'}
            </button>
          </div>
        </form>

        <div className='mb-8 flex flex-wrap gap-3'>
          {CATS.map(([name, keyword]) => {
            const active = currentQuery === keyword;
            return (
              <button
                key={keyword}
                type='button'
                aria-pressed={active}
                onClick={() => void runSearch(keyword)}
                className={
                  'rounded-lg border px-5 py-2.5 text-sm transition-colors ' +
                  (active
                    ? 'border-green-500 bg-green-50 text-green-700 dark:border-green-500 dark:bg-green-900/30 dark:text-green-300'
                    : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700')
                }
              >
                {name}
              </button>
            );
          })}
        </div>

        {loading && (
          <div className='flex items-center gap-2 py-2 text-sm text-gray-500 dark:text-gray-400'>
            <span className='inline-block h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-green-500' />
            正在搜索 18 禁内容…
          </div>
        )}

        {!loading && error && (
          <div className='rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400'>
            {error}
          </div>
        )}

        {!loading && !error && currentQuery && results.length === 0 && (
          <div className='py-2 text-sm text-gray-500 dark:text-gray-400'>没有找到相关内容</div>
        )}

        {!loading && results.length > 0 && (
          <div className='mb-4 text-sm text-gray-500 dark:text-gray-400'>
            “{currentQuery}” 共 {results.length} 条结果
          </div>
        )}

        <div className='grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'>
          {visibleResults.map((item) => (
            <Link
              key={(item.source || '') + '|' + item.id}
              href={
                '/play?source=' +
                encodeURIComponent(item.source || '') +
                '&id=' +
                encodeURIComponent(item.id) +
                '&title=' +
                encodeURIComponent(item.title || '')
              }
              className='block'
            >
              {item.poster ? (
                <img
                  src={item.poster}
                  alt={item.title}
                  loading='lazy'
                  className='aspect-[2/3] w-full rounded-lg bg-gray-100 object-cover dark:bg-white/5'
                />
              ) : (
                <div className='aspect-[2/3] w-full rounded-lg bg-gray-100 dark:bg-white/5' />
              )}
              <div className='mt-1 line-clamp-2 text-sm text-gray-900 dark:text-gray-200'>
                {item.title}
              </div>
              <div className='text-xs text-gray-500 dark:text-gray-400'>{item.source_name}</div>
            </Link>
          ))}
        </div>

        {results.length > visibleCount && (
          <div className='mt-8 flex justify-center'>
            <button
              type='button'
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              className='rounded-lg border border-gray-200 px-6 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800'
            >
              加载更多（剩余 {results.length - visibleCount} 条）
            </button>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
