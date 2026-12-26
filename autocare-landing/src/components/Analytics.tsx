/**
 * Google Analytics 4, when NEXT_PUBLIC_GA_MEASUREMENT_ID is set at build time (the deploy
 * script sets it for production only). Google signals and ad personalisation stay off,
 * and browsers asking not to be tracked (Global Privacy Control, Do Not Track) are skipped.
 * The web app loads the same property from autocare-fe/src/utils/analytics.web.ts.
 * Microsoft Clarity recordings follow the same rules with NEXT_PUBLIC_CLARITY_PROJECT_ID, and
 * set no cookies. Clarity always masks what people type into forms.
 */
const RAW_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
const ID = (RAW_ID ?? '').trim();

const CLARITY_ID = (process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID ?? '').trim();

function Clarity() {
  if (!/^[a-z0-9]{6,20}$/.test(CLARITY_ID)) return null;
  const init = `(function(){try{var n=navigator;if(n.globalPrivacyControl||n.doNotTrack==='1')return;window.clarity=window.clarity||function(){(clarity.q=clarity.q||[]).push(arguments)};clarity('consentv2',{ad_Storage:'denied',analytics_Storage:'denied'});var s=document.createElement('script');s.async=true;s.src='https://www.clarity.ms/tag/${CLARITY_ID}';document.head.appendChild(s)}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: init }} />;
}

function GoogleAnalytics() {
  if (!/^G-[A-Z0-9]+$/.test(ID)) return null;
  const init = `(function(){try{var n=navigator;if(n.globalPrivacyControl||n.doNotTrack==='1')return;window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','${ID}',{allow_google_signals:false,allow_ad_personalization_signals:false});var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${ID}';document.head.appendChild(s)}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: init }} />;
}

export function Analytics() {
  return <><GoogleAnalytics /><Clarity /></>;
}
