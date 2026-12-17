import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Facebook, Instagram, Linkedin, Twitter, Mail, Phone, MapPin, Clock } from 'lucide-react';
import { useSettings } from '@/lib/hooks';
import { settingValue, splitBrandName } from '@/lib/utils';
import { telHref, whatsappHref } from '@/lib/contact';
import { MessageCircle } from 'lucide-react';

export function Footer() {
  const { t } = useTranslation();
  const settings = useSettings();

  const name = settingValue<string>(settings, 'company.name', 'Quick Move Rwanda');
  const { main, tag } = splitBrandName(name);
  const description = settingValue<string>(
    settings,
    'company.description',
    t('footer.aboutText', { defaultValue: 'Quick Move Rwanda connects customers with property owners, sellers and advertisers across Rwanda.' }),
  );
  const email = settingValue<string>(settings, 'contact.email', '');
  const phone = settingValue<string>(settings, 'contact.phone', '');
  const whatsapp = settingValue<string>(settings, 'contact.whatsapp', '');
  const address = settingValue<string>(settings, 'contact.address', '');
  const hours = settingValue<string>(settings, 'contact.hours', '');

  const socials = [
    { label: 'Facebook', href: settingValue<string>(settings, 'social.facebook', ''), Icon: Facebook },
    { label: 'Instagram', href: settingValue<string>(settings, 'social.instagram', ''), Icon: Instagram },
    { label: 'LinkedIn', href: settingValue<string>(settings, 'social.linkedin', ''), Icon: Linkedin },
    { label: 'Twitter / X', href: settingValue<string>(settings, 'social.twitter', ''), Icon: Twitter },
  ].filter((s) => s.href);

  return (
    <footer className="mt-16 border-t bg-brand text-white">
      <div className="page-container grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5">
            <img src="/quickmove-mark.svg" alt="" className="h-10 w-10" />
            <span className="leading-none">
              <span className="block font-display text-lg font-bold">{main}</span>
              <span className="mt-1 block text-[10px] font-bold tracking-[0.3em] text-brand-orange">
                {tag}
              </span>
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-white/70">{description}</p>
          {socials.length > 0 && (
            <div className="mt-4 flex gap-2">
              {socials.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 transition hover:bg-brand-orange"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          )}
        </div>

        <nav aria-label={t('footer.quickLinks', { defaultValue: 'Quick links' })}>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-brand-orange">
            {t('footer.quickLinks', { defaultValue: 'Quick links' })}
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-white/80">
            <li><Link className="hover:text-white" to="/browse">{t('nav.browse')}</Link></li>
            <li><Link className="hover:text-white" to="/categories">{t('nav.categories')}</Link></li>
            <li><Link className="hover:text-white" to="/favorites">{t('nav.favorites')}</Link></li>
            <li><Link className="hover:text-white" to="/contact">{t('nav.contact')}</Link></li>
          </ul>
        </nav>

        <nav aria-label={t('footer.categories', { defaultValue: 'Categories' })}>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-brand-orange">
            {t('footer.categories', { defaultValue: 'Categories' })}
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-white/80">
            {[
              ['houses', 'Houses'],
              ['apartments', 'Apartments'],
              ['land', 'Land'],
              ['vehicles', 'Vehicles'],
              ['electronics', 'Electronics'],
              ['furniture', 'Furniture'],
            ].map(([slug, label]) => (
              <li key={slug}>
                <Link className="hover:text-white" to={`/browse?category=${slug}`}>
                  {t(`categories.${slug}`, { defaultValue: label })}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-brand-orange">
            {t('footer.contact', { defaultValue: 'Contact' })}
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm text-white/80">
            {address && (
              <li className="flex gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{address}</span>
              </li>
            )}
            {email && (
              <li className="flex gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" />
                <a className="hover:text-white" href={`mailto:${email}`}>{email}</a>
              </li>
            )}
            {phone && telHref(phone) && (
              <li className="flex gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0" />
                <a className="hover:text-white" href={telHref(phone)}>{phone}</a>
              </li>
            )}
            {whatsapp && whatsappHref(whatsapp) && (
              <li className="flex gap-2">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <a className="hover:text-white" href={whatsappHref(whatsapp)} target="_blank" rel="noopener noreferrer">
                  WhatsApp — {whatsapp}
                </a>
              </li>
            )}
            {hours && (
              <li className="flex gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{hours}</span>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="page-container flex flex-col items-center justify-between gap-2 py-4 text-xs text-white/60 sm:flex-row">
          <p>© {new Date().getFullYear()} {name}. {t('footer.rights', { defaultValue: 'All rights reserved.' })}</p>
          <p className="flex gap-4">
            <span>{t('footer.privacy', { defaultValue: 'Privacy policy' })}</span>
            <span>{t('footer.terms', { defaultValue: 'Terms of service' })}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}