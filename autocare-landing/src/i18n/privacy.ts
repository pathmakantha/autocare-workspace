import type { Locale } from '.';

export type Block = string | string[];
export interface PrivacyText {
  title: string;
  updated: string;
  back: string;
  intro: string;
  sections: { h: string; body: Block[] }[];
  contactMissing: string;
  operatorMissing: string;
}

/*
 * Written from what the code actually does (autocare-be/prisma/schema.prisma, the app's
 * screens, scripts/web-vercel.json). Change it whenever that changes. A list item array
 * renders as a bullet list; a string as a paragraph. {email} and {operator} are filled in
 * from src/lib/legal.ts.
 */
const en: PrivacyText = {
  title: 'Privacy policy',
  updated: 'Last updated {date}',
  back: 'Back to RiyaLog',
  intro:
    'RiyaLog keeps your vehicle records: services, documents, reminders and costs. This page explains what we store, why, who else handles it, and how you can see or delete it. RiyaLog is run by {operator}.',
  sections: [
    { h: 'Vehicle sharing', body: ['We store the invited email address, access level and invitation status. After acceptance, we link the recipient account to the vehicle and show the owner’s name, vehicle photo, registration, mileage, specifications and renewal dates. Documents, service history, expenses, fuel logs and Fuel Pass stay private.', 'If the owner’s Home plan expires, sharing pauses. If the recipient’s plan expires, access becomes view only. Renewal restores any permissions still granted.'] },
    {
      h: 'Using RiyaLog without an account',
      body: ['In guest mode your vehicles and records stay on your device and are not sent to us. The only exception is app feedback you choose to send: we store the rating, any note you write, the app version, language and type of device, without your name or vehicle details. Clearing the app’s data, or "Delete data on this device" in Privacy & security, removes what is on your device, but not feedback you have already sent.'],
    },
    {
      h: 'What we store when you have an account',
      body: [
        [
          'Account: your name, email address, an optional phone number, and your password stored only as a one-way hash (we cannot read it).',
          'Buying a plan: your phone number, which we ask for before payment, the plan you chose and how far you got. Notes about unfinished purchases are deleted after 180 days. Your card details go only to Dodo Payments.',
          'Google sign-in: if you use it, your Google account’s name, email and a sign-in ID from Google.',
          'Vehicles: the details you enter, such as make, model, year, registration number, mileage, renewal dates and an optional photo.',
          'Records: service history, reminders, expenses, fuel fills, the photos of documents you add (such as insurance cards or revenue licences) and your Fuel Pass QR if you import it.',
          'Preferences: your country, currency, units, language, reminder timing, plan and primary vehicle, so every device shows the same.',
          'Security data: when you last changed your password or signed out everywhere, and short-lived password reset codes (stored only as a hash).',
          'App feedback: if you send it, your star rating, any note you write, the app version, language and type of device. It is linked to your account and never shown publicly. Our support inbox gets a copy without your account details.',
        ],
        'We do not use advertising tools and we do not collect your location.',
        'On the website and the web app, Google Analytics counts visits: which pages are opened, roughly where from (country or city), and the type of device and browser. It does not receive your records, your email or your account details, and we have turned off Google signals and ad personalisation. If your browser sends a Do Not Track or Global Privacy Control signal, analytics is not loaded. The phone apps do not use it.',
        'On the website and the plan page of the web app we may also use Microsoft Clarity, which records clicks, scrolling and page layout so we can see where people get stuck. What you type is always hidden, it sets no cookies, and it does not run on pages with your vehicles, documents or records. The same browser signals turn it off.',
      ],
    },
    {
      h: 'Why we use it',
      body: [
        [
          'To keep your records and show them on every device you sign in on.',
          'To remind you about renewals and services you set up.',
          'To keep your account secure: signing in, password resets and blocking repeated failed attempts.',
          'To sell and support paid plans, which includes contacting you by email or phone if you start buying a plan and do not finish.',
        ],
        'We do not sell your data, share it for advertising, or use it for anything else.',
      ],
    },
    {
      h: 'Who else handles it',
      body: [
        'These companies run parts of RiyaLog for us and only process data to provide that service:',
        [
          'Vercel: hosts the app and our servers. Our servers currently run in the United States.',
          'Neon: hosts the database your account data is kept in.',
          'Google Firebase: only if you sign in with Google.',
          'Google Analytics: visit statistics for the website and web app, as described above.',
          'Microsoft Clarity: recordings of the website and plan page, as described above.',
          'Dodo Payments: takes payments for paid plans. We send your name, email and country, and it collects your card details itself.',
        ],
        'Fuel prices come from the Ceylon Petroleum Corporation. That request does not include any of your data.',
      ],
    },
    {
      h: 'How it is protected',
      body: [
        [
          'All traffic between the app and our servers is encrypted (HTTPS).',
          'Passwords and reset codes are stored only as hashes.',
          'We check the account and sharing permissions on each request. Free recipients have view-only access. Editing requires active Home plans for both accounts and permission from the owner, who can revoke access at any time.',
          'On phones, your sign-in is kept in the system’s secure storage (Keychain or Keystore).',
          'You can sign out of every device at once from Privacy & security.',
        ],
      ],
    },
    {
      h: 'How long we keep it',
      body: ['We keep your data while you have an account. When you delete your account, your vehicles, records, documents, reminders, expenses and the app feedback linked to your account are deleted at once. The copy in our support inbox, which does not name your account, is not deleted automatically. Copies in our providers’ backups expire on their normal schedule.'],
    },
    {
      h: 'Your choices and rights',
      body: [
        [
          'See and correct: everything is visible and editable in the app.',
          'Download: Privacy & security → Download my data.',
          'Delete: Privacy & security → Delete account. This cannot be undone.',
        ],
        'You also have the rights given by Sri Lanka’s Personal Data Protection Act, No. 9 of 2022, including asking what we hold about you. Contact us below for anything the app cannot do.',
      ],
    },
    {
      h: 'Children',
      body: ['RiyaLog is for drivers and vehicle owners. It is not meant for children under 16, and we do not knowingly hold their data.'],
    },
    {
      h: 'Changes',
      body: ['If we change what we collect or how we use it, we will update this page and its date, and tell you in the app before the change applies to you.'],
    },
    {
      h: 'Contact',
      body: ['Privacy questions and requests: {email}'],
    },
  ],
  contactMissing: 'contact address to be added',
  operatorMissing: 'its developer (name to be added)',
};

const si: PrivacyText = {
  title: 'රහස්‍යතා ප්‍රතිපත්තිය',
  updated: 'අවසන් වරට යාවත්කාලීන කළේ {date}',
  back: 'RiyaLog වෙත ආපසු',
  intro:
    'RiyaLog ඔබගේ වාහන වාර්තා තබා ගනී: සේවා, ලේඛන, සිහිකැඳවීම් සහ වියදම්. අප ගබඩා කරන්නේ කුමක්ද, ඇයි, වෙනත් කවුරුන් එය හසුරුවන්නේද, සහ ඔබට එය බැලීමට හෝ මකා දැමීමට හැක්කේ කෙසේද යන්න මෙම පිටුව පැහැදිලි කරයි. RiyaLog පවත්වාගෙන යන්නේ {operator}.',
  sections: [
    { h: 'වාහන බෙදාගැනීම', body: ['අපි ආරාධිත ඊමේල් ලිපිනය, අවසර මට්ටම සහ ආරාධනාවේ තත්ත්වය ගබඩා කරමු. ආරාධනාව පිළිගත් පසු ලබන්නාගේ ගිණුම වාහනයට සම්බන්ධ කර හිමිකරුගේ නම, වාහනයේ ඡායාරූපය, ලියාපදිංචි අංකය, ධාවන දුර, වාහන විස්තර සහ අලුත් කිරීමේ දින පෙන්වමු. ලේඛන, සේවා ඉතිහාසය, වියදම්, ඉන්ධන සටහන් සහ Fuel Pass පෞද්ගලිකව පවතී.', 'හිමිකරුගේ Home සැලසුම අවසන් වූ විට බෙදාගැනීම අත්හිටුවයි. ලබන්නාගේ සැලසුම අවසන් වූ විට බැලීමට පමණක් හැකියි. සැලසුම අලුත් කළ විට තවමත් ලබා දී ඇති අවසර නැවත ක්‍රියාත්මක වේ.'] },
    {
      h: 'ගිණුමක් නොමැතිව RiyaLog භාවිතය',
      body: ['අමුත්තා ආකාරයේදී ඔබගේ වාහන සහ වාර්තා ඔබගේ උපාංගයේ පමණක් රැඳෙන අතර අප වෙත නොඑවේ. එකම ව්‍යතිරේකය ඔබ කැමැත්තෙන් එවන යෙදුම් ප්‍රතිචාරයයි: ඔබගේ නම හෝ වාහන විස්තර නොමැතිව, ඇගයීම, ඔබ ලියන සටහන, යෙදුම් අනුවාදය, භාෂාව සහ උපාංග වර්ගය අපි ගබඩා කරමු. යෙදුමේ දත්ත මැකීමෙන් හෝ රහස්‍යතාව සහ ආරක්ෂාව තුළ "මෙම උපාංගයේ දත්ත මකන්න" මගින් උපාංගයේ ඇති දේ ඉවත් වේ. ඔබ දැනටමත් එවූ ප්‍රතිචාර එයින් මැකෙන්නේ නැත.'],
    },
    {
      h: 'ඔබට ගිණුමක් ඇති විට අප ගබඩා කරන දේ',
      body: [
        [
          'ගිණුම: ඔබගේ නම, ඊමේල් ලිපිනය, අමතර දුරකථන අංකයක්, සහ එක්-මාර්ග හෑෂ් එකක් ලෙස පමණක් ගබඩා කළ මුරපදය (අපට එය කියවිය නොහැක).',
          'සැලැස්මක් මිලදී ගැනීම: ගෙවීමට පෙර අප ඉල්ලන ඔබගේ දුරකථන අංකය, ඔබ තෝරාගත් සැලැස්ම සහ ඔබ ගිය පියවර. සම්පූර්ණ නොකළ මිලදී ගැනීම් පිළිබඳ සටහන් දින 180කට පසු මකා දැමේ. ඔබගේ කාඩ්පත් විස්තර යන්නේ Dodo Payments වෙත පමණි.',
          'Google පිවිසුම: ඔබ එය භාවිත කරන්නේ නම්, ඔබගේ Google ගිණුමේ නම, ඊමේල් සහ Google වෙතින් ලැබෙන පිවිසුම් හැඳුනුම්පතක්.',
          'වාහන: නිෂ්පාදකයා, මාදිලිය, වර්ෂය, ලියාපදිංචි අංකය, ධාවන දුර, අලුත් කිරීමේ දින සහ අමතර ඡායාරූපයක් වැනි ඔබ ඇතුළත් කරන විස්තර.',
          'වාර්තා: සේවා ඉතිහාසය, සිහිකැඳවීම්, වියදම්, ඉන්ධන පිරවීම්, ඔබ එක් කරන ලේඛනවල ඡායාරූප (රක්ෂණ කාඩ්පත් හෝ ආදායම් බලපත්‍ර වැනි) සහ ඔබ ආනයනය කරන්නේ නම් ඔබගේ ඉන්ධන පාස් QR.',
          'මනාපයන්: ඔබගේ රට, මුදල් ඒකකය, ඒකක, භාෂාව, සිහිකැඳවීම් කාලය, සැලැස්ම සහ ප්‍රධාන වාහනය, සෑම උපාංගයකම එකම දේ පෙන්වීමට.',
          'ආරක්ෂක දත්ත: ඔබ අවසන් වරට මුරපදය වෙනස් කළ හෝ සියලු උපාංගවලින් පිටවූ කාලය, සහ කෙටි කාලීන මුරපද යළි සැකසීමේ කේත (හෑෂ් ලෙස පමණි).',
          'යෙදුම් ප්‍රතිචාර: ඔබ එවන්නේ නම්, ඔබගේ තරු ඇගයීම, ඔබ ලියන සටහන, යෙදුම් අනුවාදය, භාෂාව සහ උපාංග වර්ගය. එය ඔබගේ ගිණුමට සම්බන්ධ වන අතර කිසි විටෙක ප්‍රසිද්ධියේ පෙන්වන්නේ නැත. අපගේ සහාය ඊමේල් පෙට්ටියට ඔබගේ ගිණුම් විස්තර නොමැති පිටපතක් ලැබේ.',
        ],
        'අපි දැන්වීම් මෙවලම් භාවිත නොකරන අතර ඔබගේ ස්ථානය එකතු නොකරමු.',
        'වෙබ් අඩවියේ සහ වෙබ් යෙදුමේ, Google Analytics මඟින් පැමිණීම් ගණන් කරයි: විවෘත කරන පිටු, දළ වශයෙන් කොහි සිටද (රට හෝ නගරය), සහ උපාංගයේ හා බ්‍රවුසරයේ වර්ගය. එයට ඔබගේ වාර්තා, ඊමේල් හෝ ගිණුම් තොරතුරු ලැබෙන්නේ නැත, තවද අපි Google signals සහ දැන්වීම් පුද්ගලීකරණය අක්‍රිය කර ඇත. ඔබගේ බ්‍රවුසරය Do Not Track හෝ Global Privacy Control සංඥාවක් යවන්නේ නම්, විශ්ලේෂණ පූරණය නොවේ. දුරකථන යෙදුම් එය භාවිත නොකරයි.',
        'වෙබ් අඩවියේ සහ වෙබ් යෙදුමේ සැලසුම් පිටුවේ අප Microsoft Clarity ද භාවිත කළ හැක. එය ක්ලික් කිරීම්, අනුචලනය සහ පිටු සැකැස්ම පටිගත කරන අතර, මිනිසුන්ට අපහසු වන්නේ කොතැනදැයි දැකීමට එය උපකාරී වේ. ඔබ ටයිප් කරන දේ සැමවිටම සඟවා ඇත, එය කුකීස් භාවිත නොකරයි, ඔබගේ වාහන, ලේඛන හෝ වාර්තා ඇති පිටුවල එය ක්‍රියා නොකරයි. ඉහත බ්‍රවුසර සංඥාම එය ද අක්‍රිය කරයි.',
      ],
    },
    {
      h: 'අප එය භාවිත කරන්නේ ඇයි',
      body: [
        [
          'ඔබගේ වාර්තා තබා ගැනීමට සහ ඔබ පිවිසෙන සෑම උපාංගයකම පෙන්වීමට.',
          'ඔබ සකසන අලුත් කිරීම් සහ සේවා පිළිබඳ ඔබට මතක් කිරීමට.',
          'ඔබගේ ගිණුම ආරක්ෂිතව තබා ගැනීමට: පිවිසීම, මුරපද යළි සැකසීම සහ නැවත නැවත අසාර්ථක උත්සාහයන් අවහිර කිරීම.',
          'ගෙවන සැලසුම් විකිණීමට සහ ඒවාට සහාය දීමට. ඔබ සැලැස්මක් මිලදී ගැනීම ආරම්භ කර සම්පූර්ණ නොකළහොත් ඊමේල් හෝ දුරකථනයෙන් ඔබව සම්බන්ධ කර ගැනීම ද මෙයට ඇතුළත් වේ.',
        ],
        'අපි ඔබගේ දත්ත විකුණන්නේ නැත, දැන්වීම් සඳහා බෙදා ගන්නේ නැත, වෙනත් කිසිවකට භාවිත කරන්නේද නැත.',
      ],
    },
    {
      h: 'වෙනත් කවුරුන් එය හසුරුවන්නේද',
      body: [
        'මෙම සමාගම් අප වෙනුවෙන් RiyaLog හි කොටස් ක්‍රියාත්මක කරන අතර එම සේවාව සැපයීමට පමණක් දත්ත සකසයි:',
        [
          'Vercel: යෙදුම සහ අපගේ සේවාදායක සත්කාරකත්වය. අපගේ සේවාදායක දැනට එක්සත් ජනපදයේ ක්‍රියාත්මක වේ.',
          'Neon: ඔබගේ ගිණුම් දත්ත තබා ඇති දත්ත ගබඩාවේ සත්කාරකත්වය.',
          'Google Firebase: ඔබ Google සමඟ පිවිසෙන්නේ නම් පමණි.',
          'Google Analytics: ඉහත විස්තර කළ පරිදි වෙබ් අඩවියේ සහ වෙබ් යෙදුමේ පැමිණීම් සංඛ්‍යාලේඛන.',
          'Microsoft Clarity: ඉහත විස්තර කළ පරිදි වෙබ් අඩවියේ සහ සැලසුම් පිටුවේ පටිගත කිරීම්.',
          'Dodo Payments: ගෙවන සැලසුම් සඳහා ගෙවීම් ලබා ගනී. අප ඔබගේ නම, ඊමේල් සහ රට යවන අතර, කාඩ්පත් විස්තර ලබා ගන්නේ එම සමාගමයි.',
        ],
        'ඉන්ධන මිල ලංකා ඛනිජ තෙල් නීතිගත සංස්ථාවෙන් ලැබේ. එම ඉල්ලීමට ඔබගේ කිසිදු දත්තයක් ඇතුළත් නොවේ.',
      ],
    },
    {
      h: 'එය ආරක්ෂා කරන ආකාරය',
      body: [
        [
          'යෙදුම සහ අපගේ සේවාදායක අතර සියලු සන්නිවේදනය සංකේතනය කර ඇත (HTTPS).',
          'මුරපද සහ යළි සැකසීමේ කේත හෑෂ් ලෙස පමණක් ගබඩා කෙරේ.',
          'සෑම ඉල්ලීමකදීම ගිණුම සහ අවසර පරීක්ෂා කරමු. Free ගිණුම්වලට බැලීමට පමණයි. සංස්කරණයට දෙපාර්ශ්වයටම සක්‍රිය Home සැලසුම් සහ හිමිකරුගේ අවසරය අවශ්‍යයි. හිමිකරුට ඕනෑම විටක අවසර ඉවත් කළ හැකියි.',
          'දුරකථනවල, ඔබගේ පිවිසුම පද්ධතියේ ආරක්ෂිත ගබඩාවේ (Keychain හෝ Keystore) තබා ඇත.',
          'රහස්‍යතාව සහ ආරක්ෂාව තුළින් ඔබට එකවර සියලු උපාංගවලින් පිටවිය හැක.',
        ],
      ],
    },
    {
      h: 'අප එය කොපමණ කාලයක් තබා ගන්නේද',
      body: ['ඔබට ගිණුමක් ඇති තාක් අපි ඔබගේ දත්ත තබා ගනිමු. ඔබ ගිණුම මකා දැමූ විට, ඔබගේ වාහන, වාර්තා, ලේඛන, සිහිකැඳවීම්, වියදම් සහ ගිණුමට සම්බන්ධ යෙදුම් ප්‍රතිචාර වහාම මැකේ. අපගේ සහාය ඊමේල් පෙට්ටියේ ඇති, ඔබගේ ගිණුම හඳුනා නොගන්නා පිටපත ස්වයංක්‍රීයව මැකෙන්නේ නැත. අපගේ සේවා සපයන්නන්ගේ උපස්ථවල ඇති පිටපත් ඔවුන්ගේ සාමාන්‍ය කාලසටහනට අනුව කල් ඉකුත් වේ.'],
    },
    {
      h: 'ඔබගේ තේරීම් සහ අයිතිවාසිකම්',
      body: [
        [
          'බැලීම සහ නිවැරදි කිරීම: සියල්ල යෙදුම තුළ දැකිය හැකි අතර සංස්කරණය කළ හැක.',
          'බාගත කිරීම: රහස්‍යතාව සහ ආරක්ෂාව → මගේ දත්ත බාගන්න.',
          'මැකීම: රහස්‍යතාව සහ ආරක්ෂාව → ගිණුම මකන්න. මෙය අහෝසි කළ නොහැක.',
        ],
        '2022 අංක 9 දරන ශ්‍රී ලංකා පුද්ගලික දත්ත ආරක්ෂණ පනත මගින් ලබා දෙන අයිතිවාසිකම්ද ඔබට ඇත, අප ඔබ ගැන තබා ඇත්තේ කුමක්දැයි විමසීම ඇතුළුව. යෙදුමට කළ නොහැකි ඕනෑම දෙයක් සඳහා පහතින් අප අමතන්න.',
      ],
    },
    {
      h: 'ළමයින්',
      body: ['RiyaLog රියදුරන් සහ වාහන හිමියන් සඳහා ය. එය වයස අවුරුදු 16ට අඩු ළමයින් සඳහා නොවන අතර, අපි දැනුවත්ව ඔවුන්ගේ දත්ත තබා නොගනිමු.'],
    },
    {
      h: 'වෙනස්කම්',
      body: ['අප එකතු කරන දේ හෝ එය භාවිත කරන ආකාරය වෙනස් කරන්නේ නම්, අපි මෙම පිටුව සහ එහි දිනය යාවත්කාලීන කර, වෙනස ඔබට අදාළ වීමට පෙර යෙදුම තුළ ඔබට දන්වන්නෙමු.'],
    },
    {
      h: 'සම්බන්ධ වන්න',
      body: ['රහස්‍යතා ප්‍රශ්න සහ ඉල්ලීම්: {email}'],
    },
  ],
  contactMissing: 'සම්බන්ධතා ලිපිනය තවම එක් කර නැත',
  operatorMissing: 'එහි සංවර්ධකයා විසිනි (නම තවම එක් කර නැත)',
};

const ta: PrivacyText = {
  title: 'தனியுரிமைக் கொள்கை',
  updated: 'கடைசியாகப் புதுப்பிக்கப்பட்டது {date}',
  back: 'RiyaLog-க்குத் திரும்பு',
  intro:
    'RiyaLog உங்கள் வாகனப் பதிவுகளை வைத்திருக்கிறது: சேவைகள், ஆவணங்கள், நினைவூட்டல்கள் மற்றும் செலவுகள். நாங்கள் எதைச் சேமிக்கிறோம், ஏன், வேறு யார் அதைக் கையாளுகிறார்கள், அதை நீங்கள் எப்படிப் பார்க்கலாம் அல்லது நீக்கலாம் என்பதை இந்தப் பக்கம் விளக்குகிறது. RiyaLog-ஐ நடத்துவது {operator}.',
  sections: [
    { h: 'வாகனப் பகிர்வு', body: ['அழைக்கப்பட்ட மின்னஞ்சல் முகவரி, அனுமதி மற்றும் அழைப்பின் நிலையைச் சேமிக்கிறோம். அழைப்பை ஏற்றதும் பெறுநரின் கணக்கை வாகனத்துடன் இணைக்கிறோம். உரிமையாளரின் பெயர், வாகனப் படம், பதிவு எண், பயணத் தூரம், வாகன விவரங்கள் மற்றும் புதுப்பிப்பு தேதிகள் பெறுநருக்குத் தெரியும். ஆவணங்கள், சேவை வரலாறு, செலவுகள், எரிபொருள் பதிவுகள் மற்றும் Fuel Pass தனிப்பட்டவையாக இருக்கும்.', 'உரிமையாளரின் Home திட்டம் முடிந்தால் பகிர்வு நிறுத்தப்படும். பெறுநரின் திட்டம் முடிந்தால் பார்க்க மட்டுமே முடியும். புதுப்பித்ததும் இன்னும் வழங்கப்பட்டுள்ள அனுமதிகள் மீண்டும் செயல்படும்.'] },
    {
      h: 'கணக்கு இல்லாமல் RiyaLog-ஐப் பயன்படுத்துதல்',
      body: ['விருந்தினர் முறையில் உங்கள் வாகனங்களும் பதிவுகளும் உங்கள் சாதனத்திலேயே இருக்கும், எங்களுக்கு அனுப்பப்படாது. நீங்கள் விரும்பி அனுப்பும் செயலிக் கருத்து மட்டுமே விதிவிலக்கு: உங்கள் பெயர் அல்லது வாகன விவரங்கள் இல்லாமல், மதிப்பீடு, நீங்கள் எழுதும் குறிப்பு, செயலிப் பதிப்பு, மொழி மற்றும் சாதன வகையைச் சேமிக்கிறோம். செயலியின் தரவை அழிப்பது, அல்லது தனியுரிமை & பாதுகாப்பில் "இந்தச் சாதனத்தின் தரவை நீக்கு" சாதனத்தில் உள்ளதை நீக்கும். நீங்கள் ஏற்கெனவே அனுப்பிய கருத்தை அது நீக்காது.'],
    },
    {
      h: 'உங்களுக்குக் கணக்கு இருக்கும்போது நாங்கள் சேமிப்பவை',
      body: [
        [
          'கணக்கு: உங்கள் பெயர், மின்னஞ்சல் முகவரி, விருப்பத் தொலைபேசி எண், மற்றும் ஒருவழி ஹாஷாக மட்டுமே சேமிக்கப்படும் கடவுச்சொல் (அதை எங்களால் படிக்க முடியாது).',
          'திட்டம் வாங்குதல்: கட்டணத்திற்கு முன் நாங்கள் கேட்கும் உங்கள் தொலைபேசி எண், நீங்கள் தேர்ந்தெடுத்த திட்டம் மற்றும் நீங்கள் சென்ற படி. முடிக்கப்படாத கொள்முதல் பற்றிய குறிப்புகள் 180 நாட்களுக்குப் பிறகு நீக்கப்படும். உங்கள் அட்டை விவரங்கள் Dodo Payments-க்கு மட்டுமே செல்லும்.',
          'Google உள்நுழைவு: நீங்கள் அதைப் பயன்படுத்தினால், உங்கள் Google கணக்கின் பெயர், மின்னஞ்சல் மற்றும் Google வழங்கும் உள்நுழைவு அடையாளம்.',
          'வாகனங்கள்: தயாரிப்பு, மாடல், ஆண்டு, பதிவு எண், ஓடிய தூரம், புதுப்பிப்புத் தேதிகள் மற்றும் விருப்பப் புகைப்படம் போன்ற நீங்கள் உள்ளிடும் விவரங்கள்.',
          'பதிவுகள்: சேவை வரலாறு, நினைவூட்டல்கள், செலவுகள், எரிபொருள் நிரப்புதல்கள், நீங்கள் சேர்க்கும் ஆவணங்களின் புகைப்படங்கள் (காப்பீட்டு அட்டைகள் அல்லது வருமான உரிமங்கள் போன்றவை) மற்றும் நீங்கள் இறக்குமதி செய்தால் உங்கள் எரிபொருள் அனுமதி QR.',
          'விருப்பங்கள்: உங்கள் நாடு, நாணயம், அலகுகள், மொழி, நினைவூட்டல் நேரம், திட்டம் மற்றும் முதன்மை வாகனம், ஒவ்வொரு சாதனத்திலும் ஒரே மாதிரி காட்ட.',
          'பாதுகாப்புத் தரவு: நீங்கள் கடைசியாகக் கடவுச்சொல்லை மாற்றிய அல்லது எல்லா சாதனங்களிலிருந்தும் வெளியேறிய நேரம், மற்றும் குறுகிய கால கடவுச்சொல் மீட்டமைப்புக் குறியீடுகள் (ஹாஷாக மட்டும்).',
          'செயலிக் கருத்து: நீங்கள் அனுப்பினால், உங்கள் நட்சத்திர மதிப்பீடு, நீங்கள் எழுதும் குறிப்பு, செயலிப் பதிப்பு, மொழி மற்றும் சாதன வகை. அது உங்கள் கணக்குடன் இணைக்கப்படும், ஒருபோதும் பொதுவில் காட்டப்படாது. எங்கள் ஆதரவு மின்னஞ்சல் பெட்டிக்கு உங்கள் கணக்கு விவரங்கள் இல்லாத நகல் கிடைக்கும்.',
        ],
        'நாங்கள் விளம்பரக் கருவிகளைப் பயன்படுத்துவதில்லை, உங்கள் இருப்பிடத்தைச் சேகரிப்பதில்லை.',
        'இணையதளத்திலும் வலைச் செயலியிலும், Google Analytics வருகைகளைக் கணக்கிடுகிறது: திறக்கப்படும் பக்கங்கள், தோராயமாக எங்கிருந்து (நாடு அல்லது நகரம்), சாதனம் மற்றும் உலாவியின் வகை. உங்கள் பதிவுகள், மின்னஞ்சல் அல்லது கணக்கு விவரங்கள் அதற்குச் செல்வதில்லை, Google signals மற்றும் விளம்பரத் தனிப்பயனாக்கத்தை நாங்கள் முடக்கியுள்ளோம். உங்கள் உலாவி Do Not Track அல்லது Global Privacy Control சமிக்ஞையை அனுப்பினால், பகுப்பாய்வு ஏற்றப்படாது. தொலைபேசிச் செயலிகள் அதைப் பயன்படுத்துவதில்லை.',
        'இணையதளத்திலும் வலைச் செயலியின் திட்டப் பக்கத்திலும் Microsoft Clarity-ஐயும் நாங்கள் பயன்படுத்தலாம். மக்கள் எங்கே சிரமப்படுகிறார்கள் என்பதை அறிய, அது கிளிக்குகள், உருட்டல் மற்றும் பக்க அமைப்பைப் பதிவு செய்கிறது. நீங்கள் தட்டச்சு செய்வது எப்போதும் மறைக்கப்படும், அது குக்கீகளைப் பயன்படுத்தாது, உங்கள் வாகனங்கள், ஆவணங்கள் அல்லது பதிவுகள் உள்ள பக்கங்களில் இயங்காது. மேலே உள்ள அதே உலாவி சமிக்ஞைகள் அதையும் முடக்கும்.',
      ],
    },
    {
      h: 'நாங்கள் அதை ஏன் பயன்படுத்துகிறோம்',
      body: [
        [
          'உங்கள் பதிவுகளை வைத்திருக்கவும், நீங்கள் உள்நுழையும் ஒவ்வொரு சாதனத்திலும் காட்டவும்.',
          'நீங்கள் அமைக்கும் புதுப்பிப்புகள் மற்றும் சேவைகள் பற்றி நினைவூட்ட.',
          'உங்கள் கணக்கைப் பாதுகாப்பாக வைக்க: உள்நுழைவு, கடவுச்சொல் மீட்டமைப்பு மற்றும் தொடர்ச்சியான தோல்வி முயற்சிகளைத் தடுத்தல்.',
          'கட்டணத் திட்டங்களை விற்கவும் ஆதரவளிக்கவும். நீங்கள் ஒரு திட்டத்தை வாங்கத் தொடங்கி முடிக்காவிட்டால் மின்னஞ்சல் அல்லது தொலைபேசி மூலம் உங்களைத் தொடர்புகொள்வதும் இதில் அடங்கும்.',
        ],
        'நாங்கள் உங்கள் தரவை விற்பதில்லை, விளம்பரத்திற்காகப் பகிர்வதில்லை, வேறு எதற்கும் பயன்படுத்துவதில்லை.',
      ],
    },
    {
      h: 'வேறு யார் அதைக் கையாளுகிறார்கள்',
      body: [
        'இந்த நிறுவனங்கள் எங்களுக்காக RiyaLog-இன் பகுதிகளை இயக்குகின்றன, அந்தச் சேவையை வழங்க மட்டுமே தரவைச் செயலாக்குகின்றன:',
        [
          'Vercel: செயலி மற்றும் எங்கள் சேவையகங்களை வழங்குகிறது. எங்கள் சேவையகங்கள் தற்போது அமெரிக்காவில் இயங்குகின்றன.',
          'Neon: உங்கள் கணக்குத் தரவு வைக்கப்படும் தரவுத்தளத்தை வழங்குகிறது.',
          'Google Firebase: நீங்கள் Google மூலம் உள்நுழைந்தால் மட்டும்.',
          'Google Analytics: மேலே விவரிக்கப்பட்டபடி இணையதளம் மற்றும் வலைச் செயலிக்கான வருகைப் புள்ளிவிவரங்கள்.',
          'Microsoft Clarity: மேலே விவரிக்கப்பட்டபடி இணையதளம் மற்றும் திட்டப் பக்கத்தின் பதிவுகள்.',
          'Dodo Payments: கட்டணத் திட்டங்களுக்கான கட்டணங்களைப் பெறுகிறது. உங்கள் பெயர், மின்னஞ்சல் மற்றும் நாட்டை நாங்கள் அனுப்புகிறோம், அட்டை விவரங்களை அதுவே பெறுகிறது.',
        ],
        'எரிபொருள் விலைகள் இலங்கை பெற்றோலியக் கூட்டுத்தாபனத்திடமிருந்து வருகின்றன. அந்தக் கோரிக்கையில் உங்கள் தரவு எதுவும் இல்லை.',
      ],
    },
    {
      h: 'அது எப்படிப் பாதுகாக்கப்படுகிறது',
      body: [
        [
          'செயலிக்கும் எங்கள் சேவையகங்களுக்கும் இடையிலான அனைத்துப் போக்குவரத்தும் மறையாக்கப்பட்டுள்ளது (HTTPS).',
          'கடவுச்சொற்களும் மீட்டமைப்புக் குறியீடுகளும் ஹாஷாக மட்டுமே சேமிக்கப்படுகின்றன.',
          'ஒவ்வொரு கோரிக்கையிலும் கணக்கையும் அனுமதிகளையும் சரிபார்க்கிறோம். Free கணக்குகள் பார்க்க மட்டுமே முடியும். திருத்த இருவருக்கும் செயலில் உள்ள Home திட்டமும் உரிமையாளரின் அனுமதியும் தேவை. உரிமையாளர் எப்போது வேண்டுமானாலும் அணுகலை நீக்கலாம்.',
          'தொலைபேசிகளில், உங்கள் உள்நுழைவு கணினியின் பாதுகாப்பான சேமிப்பகத்தில் (Keychain அல்லது Keystore) வைக்கப்படுகிறது.',
          'தனியுரிமை & பாதுகாப்பிலிருந்து எல்லா சாதனங்களிலிருந்தும் ஒரே நேரத்தில் வெளியேறலாம்.',
        ],
      ],
    },
    {
      h: 'எவ்வளவு காலம் வைத்திருக்கிறோம்',
      body: ['உங்களுக்குக் கணக்கு இருக்கும் வரை உங்கள் தரவை வைத்திருக்கிறோம். நீங்கள் கணக்கை நீக்கும்போது, உங்கள் வாகனங்கள், பதிவுகள், ஆவணங்கள், நினைவூட்டல்கள், செலவுகள் மற்றும் கணக்குடன் இணைந்த செயலிக் கருத்து உடனடியாக நீக்கப்படும். எங்கள் ஆதரவு மின்னஞ்சல் பெட்டியில் உள்ள, உங்கள் கணக்கை அடையாளம் காட்டாத நகல் தானாக நீக்கப்படாது. எங்கள் வழங்குநர்களின் காப்புப்பிரதிகளில் உள்ள நகல்கள் அவற்றின் வழக்கமான அட்டவணைப்படி காலாவதியாகும்.'],
    },
    {
      h: 'உங்கள் தேர்வுகளும் உரிமைகளும்',
      body: [
        [
          'பார்த்தல் மற்றும் திருத்துதல்: அனைத்தும் செயலியில் தெரியும், திருத்தலாம்.',
          'பதிவிறக்கம்: தனியுரிமை & பாதுகாப்பு → என் தரவைப் பதிவிறக்கு.',
          'நீக்குதல்: தனியுரிமை & பாதுகாப்பு → கணக்கை நீக்கு. இதை மீட்க முடியாது.',
        ],
        '2022 ஆம் ஆண்டின் 9 ஆம் இலக்க இலங்கை தனிப்பட்ட தரவுப் பாதுகாப்புச் சட்டம் வழங்கும் உரிமைகளும் உங்களுக்கு உண்டு, நாங்கள் உங்களைப் பற்றி என்ன வைத்திருக்கிறோம் என்று கேட்பது உட்பட. செயலியால் செய்ய முடியாத எதற்கும் கீழே எங்களைத் தொடர்பு கொள்ளுங்கள்.',
      ],
    },
    {
      h: 'சிறுவர்கள்',
      body: ['RiyaLog ஓட்டுநர்கள் மற்றும் வாகன உரிமையாளர்களுக்கானது. இது 16 வயதுக்குட்பட்ட சிறுவர்களுக்கானது அல்ல, அவர்களின் தரவை நாங்கள் தெரிந்து வைத்திருப்பதில்லை.'],
    },
    {
      h: 'மாற்றங்கள்',
      body: ['நாங்கள் சேகரிப்பதையோ அதைப் பயன்படுத்தும் விதத்தையோ மாற்றினால், இந்தப் பக்கத்தையும் அதன் தேதியையும் புதுப்பித்து, மாற்றம் உங்களுக்குப் பொருந்துவதற்கு முன் செயலியில் தெரிவிப்போம்.'],
    },
    {
      h: 'தொடர்பு',
      body: ['தனியுரிமைக் கேள்விகள் மற்றும் கோரிக்கைகள்: {email}'],
    },
  ],
  contactMissing: 'தொடர்பு முகவரி இன்னும் சேர்க்கப்படவில்லை',
  operatorMissing: 'அதன் உருவாக்குநர் (பெயர் இன்னும் சேர்க்கப்படவில்லை)',
};

const TEXT: Record<Locale, PrivacyText> = { en, si, ta };
export const getPrivacyText = (l: Locale) => TEXT[l];
