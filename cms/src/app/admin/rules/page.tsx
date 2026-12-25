import Link from 'next/link';
import { ArrowLeft, CircleAlert, History, Info } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/session';
import { getAppData } from '@/lib/app-data';
import { editableRules, readRules } from '@/lib/rules-editor';
import { FAMILY_POLICY, RULES_SOURCE, usingReferenceRules } from '../../../../../shared/public-facts';
import { saveAdminSnapshot } from '../operations/snapshot';
import { EditorForm, SaveBar } from '../components/EditorForm';
import { AdminNotice } from '../components/AdminNotice';
import { SectionShell } from '../components/SectionShell';
import { RulesSections } from '../components/RulesSections';

async function publish(form: FormData) {
  'use server';
  if (!(await getCurrentAdmin())) redirect('/admin/login');
  const data = await getAppData();
  if (form.get('_revision') !== data.revision) redirect('/admin/rules?error=conflict');
  try {
    data.rules = readRules(form, data.rules, data.festival.year);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Проверьте заполнение разделов.';
    redirect('/admin/rules?error=' + encodeURIComponent(message));
  }
  await saveAdminSnapshot(data, form);
  redirect('/admin/rules?ok=1');
}

export default async function RulesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');
  const { error, ok } = await searchParams;
  const data = await getAppData();
  const { revision, festival, rules } = data;
  const publication = rules[0]?.id === 'publication-' + festival.year ? rules[0] : null;
  const source = publication?.blocks[0]?.link?.url;
  const history = publication?.blocks.find((item) => item.items)?.items;
  const reference = usingReferenceRules(rules, festival.year);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Samara' }).format();
  return (
    <SectionShell activeTab="rules" admin={admin} data={data}>
      {error && (
        <AdminNotice tone="error">
          {error === 'conflict'
            ? 'Каталог уже обновился. Сверьте правила с новой версией и повторите публикацию.'
            : error}
        </AdminNotice>
      )}
      {ok && <AdminNotice tone="success">Правила опубликованы</AdminNotice>}
      <EditorForm action={publish} className="admin-form cm-space" key={revision}>
        <input type="hidden" name="_revision" value={revision} />
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Правила посещения · {festival.year}</h2>
              <p>
                {publication?.blocks[0]?.paragraphs?.[0] ??
                  'Укажите источник и дату проверки перед публикацией.'}
              </p>
            </div>
            <div className="cm-actions">
              <Link className="btn-secondary" href="/admin?tab=festival">
                <ArrowLeft size={15} /> К фестивалю
              </Link>
              <a className="btn-primary" href="#publish-rules">
                К публикации
              </a>
            </div>
          </div>
          {(reference || festival.year === 2027) && (
            <div className="panel-body cm-stack">
              {reference && (
                <p className="cm-warning">
                  <CircleAlert size={17} /> Посетители видят справочную памятку. Перед первой публикацией
                  сезона проверьте текст, цены и ссылки.
                </p>
              )}
              {festival.year === 2027 && (
                <div className="cm-info">
                  <Info size={17} />
                  <span>{FAMILY_POLICY} Это пояснение добавляется автоматически.</span>
                </div>
              )}
            </div>
          )}
        </section>
        <RulesSections tabs={editableRules(rules)} />
        <section className="panel" id="publish-rules">
          <div className="panel-heading">
            <div>
              <h2>Публикация</h2>
              <p>Изменения появятся на сайте и в приложении.</p>
            </div>
          </div>
          <div className="panel-body cm-stack">
            <div className="cm-fields">
              <label>
                Ссылка организатора
                <input
                  type="url"
                  name="source"
                  pattern="https://.+"
                  title="Укажите ссылку https"
                  required
                  defaultValue={source ?? RULES_SOURCE}
                />
              </label>
              <label>
                Дата сверки с организатором
                <input type="date" name="checked" max={today} required />
              </label>
            </div>
            <label>
              Что изменилось для посетителей
              <input
                name="change"
                maxLength={180}
                required
                placeholder="Коротко опишите изменения для истории публикаций"
              />
            </label>
            {!!history?.length && (
              <details className="cm-history">
                <summary>
                  <History size={16} /> История публикаций · {history.length}
                </summary>
                <ul>
                  {history.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </section>
        <SaveBar label="Опубликовать правила" />
      </EditorForm>
    </SectionShell>
  );
}
