import React from 'react';
import { useSelector } from 'react-redux';

import { useConfiguration } from '../../context/configurationContext';
import { useIntl } from '../../util/reactIntl';
import { isScrollingDisabled } from '../../ducks/ui.duck';
import { Page, LayoutSingleColumn, NamedLink } from '../../components';
import FooterContainer from '../FooterContainer/FooterContainer';

import MarketingNav from './MarketingNav';
import css from './marketing.module.css';

const CAST = [
  { n: '01', title: 'Search', text: 'Filter by city, category, availability and budget.' },
  { n: '02', title: 'Book direct', text: 'Message and confirm with the model - no gatekeeper.' },
  { n: '03', title: 'Shoot', text: 'Contracts, releases and payment handled in-platform.' },
];

const PROTECT = [
  {
    title: 'Escrow payments',
    text:
      'Pay upfront into escrow; after the shoot, the model is paid - usually the next working day, always within five working days. A formal process covers any dispute.',
  },
  {
    title: 'Usage rights, locked in',
    text:
      'One standard content licence and model release on every booking - broad, worldwide image usage for the long term, agreed by both sides before the shoot. No per-shoot usage haggling.',
  },
  {
    title: 'Reviewed talent',
    text:
      'Every model profile is reviewed by our team before it goes live. After each booking, businesses and models review each other.',
  },
];

/** Hand-coded, pixel-matched Clients / business landing page (/p/for-business). */
export const ClientsLandingPage = () => {
  const config = useConfiguration();
  const intl = useIntl();
  const scrollingDisabled = useSelector(isScrollingDisabled);
  const marketplaceName = config.marketplaceName;

  const title = intl.formatMessage({ id: 'ClientsLandingPage.schemaTitle' }, { marketplaceName });
  const description = intl.formatMessage({ id: 'ClientsLandingPage.schemaDescription' });

  return (
    <Page title={title} description={description} scrollingDisabled={scrollingDisabled} contentType="website">
      <LayoutSingleColumn
        className={css.root}
        mainColumnClassName={css.main}
        topbar={<MarketingNav page="business" />}
        footer={<FooterContainer />}
      >
        {/* HERO */}
        <section className={css.hero}>
          <div className={css.heroOverlay} />
          <div className={`${css.inner} ${css.heroInner}`}>
            <div className={css.eyebrowLight}>For businesses</div>
            <h1 className={css.heroTitle}>Book reviewed models. Directly.</h1>
            <p className={css.heroIngress}>
              Search, book and pay talent without an agency in the loop. Faster casting, transparent
              rates, contracts handled.
            </p>
            <div className={css.heroButtons}>
              <NamedLink name="SignupPage" className={css.btnPrimary}>
                Create an account
              </NamedLink>
              <NamedLink name="SearchPage" className={css.btnGhostLight}>
                Browse talent
              </NamedLink>
            </div>
          </div>
        </section>

        {/* HOW CASTING WORKS */}
        <section className={css.section}>
          <div className={css.inner}>
            <h2 className={css.sectionTitle}>Cast direct, in three steps</h2>
            <p className={css.sectionIngress}>
              Skip the agency back-and-forth. Find, book and pay talent yourself.
            </p>
            <div className={css.grid3}>
              {CAST.map(s => (
                <div key={s.n} className={css.step}>
                  <div className={css.stepNum}>{s.n}</div>
                  <div className={css.stepTitle}>{s.title}</div>
                  <div className={css.stepText}>{s.text}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section className={css.features}>
          <div className={`${css.inner} ${css.featuresInner}`}>
            <div className={css.featureRow}>
              <div className={css.featureText}>
                <div className={css.eyebrow}>One flat fee</div>
                <h3 className={css.featureTitle}>The model keeps 100%. You pay one flat fee.</h3>
                <p className={css.featureBody}>
                  A flat 15% booking fee on top of the model's rate - no agency markup, and full
                  transparency on exactly what the talent earns.
                </p>
              </div>
              <div className={css.featureMedia} />
            </div>
            <div className={css.featureRow}>
              <div className={css.featureMedia} />
              <div className={css.featureText}>
                <div className={css.eyebrow}>Reviewed &amp; protected</div>
                <h3 className={css.featureTitle}>Every model reviewed. Every contract handled.</h3>
                <p className={css.featureBody}>
                  Profiles reviewed by our team, a standard licence and release agreed in-platform,
                  and secure payment - all inside Rogue.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* EVERY BOOKING PROTECTED */}
        <section className={css.section}>
          <div className={css.inner}>
            <h2 className={css.sectionTitle}>Every booking, protected</h2>
            <p className={css.sectionIngress}>
              Book with the confidence of an agency, without the agency.
            </p>
            <div className={css.grid3}>
              {PROTECT.map(c => (
                <div key={c.title} className={css.lightCard}>
                  <div className={css.lightCardTitle}>{c.title}</div>
                  <div className={css.lightCardText}>{c.text}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CLOSING */}
        <section className={css.closing}>
          <div className={css.inner}>
            <h2 className={css.closingTitle}>Post your first booking</h2>
            <p className={css.closingText}>Create a free account and start casting today.</p>
            <NamedLink name="SignupPage" className={css.btnOnAccent}>
              Create an account
            </NamedLink>
          </div>
        </section>
      </LayoutSingleColumn>
    </Page>
  );
};

export default ClientsLandingPage;
