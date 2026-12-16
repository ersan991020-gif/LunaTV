'use client';

import Link from 'next/link';
import { useState } from 'react';

const CATS: [string, string][] = [
  ['🔞 AV', 'AV'],
  ['🔞 国产', '国产'],
  ['🔞 自拍', '自拍'],
  ['🔞 主播', '主播'],
  ['🔞 解说', '解说'],
  ['🔞 伦理', '伦理'],
];

interface AdultResult {
  id: string;
  title: string;
  poster?: string;
  source?: string;
  source_name?: string;
}

export default function AdultPage() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<AdultResult[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async (kw: string) => {
    setQ(kw);
    setLoading(true);
    setResults([]);
    try {
      const r = await fetch('/api/search/adult?q=' + encodeURIComponent(kw));
      const d = await r.json();
      setResults(d.results || []);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='max-w-6xl mx-auto px-4 py-10'>
      <h1 className='text-2xl font-bold mb-6'>🔞 成人专区</h1>
      <div className='flex flex-wrap gap-3 mb-8'>
        {CATS.map(([name, kw]) => (
          <button
            key={kw}
            onClick={() => search(kw)}
            className='px-5 py-2.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 transition-colors'
          >
            {name}
          </button>
        ))}
      </div>

      {loading && <div className='opacity-70 py-2'>搜索中…</div>}
      {!loading && q && results.length === 0 && (
        <div className='opacity-70 py-2'>没有结果</div>
      )}

      <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4'>
        {results.map((r) => (
          <Link
            key={(r.source || '') + '|' + r.id}
            href={
              '/play?source=' +
              encodeURIComponent(r.source || '') +
              '&id=' +
              encodeURIComponent(r.id) +
              '&title=' +
              encodeURIComponent(r.title || '')
            }
            className='block'
          >
            {r.poster ? (
              <img
                src={r.poster}
                alt={r.title}
                className='w-full aspect-[2/3] object-cover rounded-lg bg-white/5'
              />
            ) : (
              <div className='w-full aspect-[2/3] rounded-lg bg-white/5' />
            )}
            <div className='mt-1 text-sm line-clamp-2'>{r.title}</div>
            <div className='text-xs opacity-60'>{r.source_name}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
