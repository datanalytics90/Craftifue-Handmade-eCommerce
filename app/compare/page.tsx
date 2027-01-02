import type { Metadata } from 'next';
import Shell from '../components/Shell';
import CompareTable from './CompareTable';

export const metadata: Metadata = { title: 'Compare products | Craftifue', robots: { index: false } };
export default function Compare() {
  return <Shell crumbs={[['Compare']]}><div className="page-head"><h1>Compare</h1></div><CompareTable /></Shell>;
}
