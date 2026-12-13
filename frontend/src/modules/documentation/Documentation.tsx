// Documentation page: shows the project documents kept in the docs/ folder
import { Printer } from 'lucide-react';
import { marked } from 'marked';
import { useEffect, useState } from 'react';
import { api } from '../../shared/api';
import { useApp } from '../../shared/app';
import PageTitle from '../../shared/components/PageTitle';
import Tabs from '../../shared/components/Tabs';

interface Doc { name: string; title: string; text: string }

export default function Documentation() {
  const { t, toast } = useApp();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [current, setCurrent] = useState('PROJECT_REPORT');
  useEffect(() => { api<Doc[]>('/documents').then(setDocs).catch((e) => toast(e.message, true)); }, []);
  const doc = docs.find((d) => d.name === current) ?? docs[0];
  return (
    <>
      <PageTitle title={t('Documentation')} hint={t('Project report, user guide, use cases, workflows and data model.')}>
        <button className="btn" onClick={() => window.print()}><Printer size={16} /> {t('Print / Save as PDF')}</button>
      </PageTitle>
      <Tabs tabs={docs.map((d) => ({ key: d.name, label: t(d.title) }))} active={doc?.name ?? ''} onChange={setCurrent} />
      {/* the documents are files from this project, not user input */}
      {doc && <article className="card markdown table-wrap" dangerouslySetInnerHTML={{ __html: marked.parse(doc.text) as string }} />}
    </>
  );
}
