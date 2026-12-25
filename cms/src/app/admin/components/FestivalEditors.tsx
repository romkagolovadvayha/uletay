import type { AppData } from '@/types';
import { resolveAdminFestivalHeroSrc, resolveAdminFestivalLogoSrc } from '@/lib/resolve-admin-image';
import { presetHint } from '@/lib/image-presets';
import { publicFestival } from '../../../../../shared/public-facts';
import { AdminImageUpload } from './AdminImageUpload';
import { EditorForm, SaveBar } from './EditorForm';
import { ContentRevision } from './ContentRevision';
import { FestivalFields, StageFields } from './FestivalFields';

type Props = { data: AppData; action: (data: FormData) => Promise<void> };
export function FestivalEditor({ data, action }: Props) {
  const festival = publicFestival(data.festival);
  const hero = resolveAdminFestivalHeroSrc(data.festival.heroImageUrl);
  const logo = resolveAdminFestivalLogoSrc(data.festival.logoImageUrl);
  return (
    <EditorForm action={action} className="admin-form festival-editor">
      <ContentRevision />
      <FestivalFields festival={festival} hero={hero} logo={logo} />
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Оформление</h2>
            <p>При сохранении изображения обрезаются и сжимаются автоматически.</p>
          </div>
        </div>
        <div className="image-fields-grid">
          <AdminImageUpload
            aspect="hero"
            label="Фон главной страницы"
            currentSrc={hero}
            currentValue={data.festival.heroImageUrl}
            fileName="heroFile"
            hint={presetHint('hero')}
            removeName="removeHeroImage"
            valueName="heroImageUrl"
          />
          <AdminImageUpload
            aspect="logo"
            label="Логотип"
            currentSrc={logo}
            currentValue={data.festival.logoImageUrl}
            fileName="logoFile"
            hint={presetHint('logo')}
            removeName="removeLogoImage"
            valueName="logoImageUrl"
          />
        </div>
      </section>
      <SaveBar />
    </EditorForm>
  );
}

export function StagesEditor({ data, action }: Props) {
  const rows = data.stages.map((s) => ({
    ...s,
    shows: data.schedule.filter((a) => a.stageId === s.id).length,
    meetings: data.autographs.filter((a) => a.stageId === s.id).length,
  }));
  return (
    <EditorForm action={action} className="admin-form">
      <ContentRevision />
      <StageFields stages={rows} />
      <SaveBar />
    </EditorForm>
  );
}
