import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/session';
import { getAppData } from '@/lib/app-data';
import { editableRules, readRules } from '@/lib/rules-editor';
import { FAMILY_POLICY, RULES_SOURCE, usingReferenceRules } from '../../../../../shared/public-facts';
import { saveAdminSnapshot } from '../operations/snapshot';
import { EditorForm, SaveBar } from '../components/EditorForm';
import { AdminNotice } from '../components/AdminNotice';
import type { FestivalRulesBlock } from '@/types';

async function publish(form: FormData) {
  'use server';
  if (!await getCurrentAdmin()) redirect('/admin/login');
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

function Block({ prefix, block = {} }: { prefix: string; block?: FestivalRulesBlock }) {
  return <fieldset className="grid">
    <label>Заголовок<input name={prefix + '.title'} defaultValue={block.title}/></label>
    <label>Выделить<input type="checkbox" name={prefix + '.important'} defaultChecked={block.important}/></label>
    <label>Абзацы<textarea name={prefix + '.paragraphs'} rows={4} defaultValue={block.paragraphs?.join('\n')}/></label>
    <label>Пункты списка<textarea name={prefix + '.items'} rows={4} defaultValue={block.items?.join('\n')}/></label>
    <label>Подпись ссылки<input name={prefix + '.label'} defaultValue={block.link?.label}/></label>
    <label>Адрес ссылки<input type="url" name={prefix + '.url'} defaultValue={block.link?.url}/></label>
  </fieldset>;
}

export default async function RulesPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  if (!await getCurrentAdmin()) redirect('/admin/login');
  const { error, ok } = await searchParams;
  const { revision, festival, rules } = await getAppData();
  const source = rules[0]?.id === 'publication-' + festival.year ? rules[0].blocks[0].link?.url : null;
  return <main style={{ maxWidth: 980, margin: '30px auto', padding: 20 }}>
    <a href="/admin?tab=festival">Вернуться к фестивалю</a>
    <h1>Правила Улетай {festival.year}</h1>
    {error && <AdminNotice tone="error">{error === 'conflict' ? 'Изменения не сохранены. Каталог уже обновился.' : error}</AdminNotice>}
    {ok && <AdminNotice tone="success">Правила опубликованы</AdminNotice>}
    {usingReferenceRules(rules, festival.year) && <p>Гости видят справочную памятку. Проверьте весь текст, цены и ссылки перед первой публикацией на этот сезон.</p>}
    {festival.year === 2027 && <p>{FAMILY_POLICY} Это пояснение добавляется автоматически.</p>}
    <EditorForm action={publish} className="admin-form">
      <input type="hidden" name="_revision" value={revision}/>
      <section className="panel"><div className="panel-body grid">
        <label>Ссылка организатора<input type="url" name="source" required defaultValue={source ?? RULES_SOURCE}/></label>
        <label>Дата сверки<input type="date" name="checked" required/></label>
        <label className="span-2">Что изменилось для посетителей<input name="change" maxLength={180} required/></label>
      </div></section>
      <p>Каждый абзац или пункт начинается с новой строки. Полностью пустой блок не публикуется.</p>
      {editableRules(rules).map((tab, i) => <details className="panel" key={tab.id}>
        <summary className="panel-heading">{tab.label}</summary>
        <div className="panel-body">
          <label>Название вкладки<input name={'label' + i} defaultValue={tab.label} required/></label>
          {tab.blocks.map((block, j) => <Block key={j} prefix={i + '.' + j} block={block}/>)}
          <h3>Новый блок</h3><Block prefix={i + '.' + tab.blocks.length}/>
        </div>
      </details>)}
      <SaveBar label="Опубликовать правила"/>
    </EditorForm>
  </main>;
}
