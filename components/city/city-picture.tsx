import {useLocale, useTranslations} from 'next-intl';
import type {CityMapImage} from '@/lib/city-map-image';
import {pictureAlt} from '@/lib/city-map-image';

/** The city's map as a picture to keep or send. Small here, and the whole of it a tap away. */
export function CityPicture({picture, city}: {picture: CityMapImage; city: string}) {
  const t = useTranslations('pages');
  const locale = useLocale();
  const {src, width, height} = picture;
  return (
    <section className="section-gap">
      <h2 className="type-section">{t('pictureTitle')}</h2>
      <a href={src} target="_blank" className="mt-4 block max-w-xl overflow-hidden rounded-xl border border-border">
        {/* The file is already the size and weight it should be, and image search needs its plain address. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={width} height={height} loading="lazy" decoding="async" alt={t('pictureAlt', pictureAlt(picture, city, locale))} className="h-auto w-full" />
      </a>
    </section>
  );
}
