import { redirect } from 'next/navigation';

// 成人专区已下线：访问该路径直接跳回首页
export default function AdultPage() {
  redirect('/');
}
