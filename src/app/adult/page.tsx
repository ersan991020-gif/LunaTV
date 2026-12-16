'use client';

import Link from 'next/link';

const CATS: [string, string][] = [
  ['🔞 AV', 'AV'],
  ['🔞 国产', '国产'],
  ['🔞 自拍', '自拍'],
  ['🔞 主播', '主播'],
  ['🔞 解说', '解说'],
  ['🔞 伦理', '伦理'],
];

export default function AdultPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-6">🔞 成人专区</h1>
      <div className="flex flex-wrap gap-3">
        {CATS.map(([name, q]) => (
          <Link
            key={q}
            href={'/search?q=' + encodeURIComponent(q)}
            className="px-5 py-2.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 transition-colors"
          >
            {name}
          </Link>
        ))}
      </div>
    </div>
  );
}
