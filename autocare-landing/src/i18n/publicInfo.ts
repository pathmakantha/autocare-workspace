import type { Locale } from './index';

const en = {
  contact: 'Contact us',
  contactIntro: 'Help with your RiyaLog account, vehicle records or subscription.',
  supportUnavailable: 'A public support inbox is being set up. The app Help page has answers to common questions.',
  help: 'Open app help',
  accountPrivacy: 'Account privacy and deletion',
  legal: 'Legal',
  legalCentre: 'Legal centre',
  legalIntro: 'Read how RiyaLog handles your data and review the terms for using the app.',
  terms: 'Terms and conditions',
  draft: 'Draft for review. The operator details, effective date and billing policies are pending confirmation.',
  termsSections: [
    ['Using RiyaLog', 'RiyaLog helps you record maintenance, fuel, expenses and renewal dates. Check official renewal dates before acting on a reminder.'],
    ['Your account and records', 'Keep your sign-in details secure. Only upload records you have permission to store or share. Review the access you grant when sharing a vehicle.'],
    ['Plans and billing', 'When paid checkout is available, review the amount and billing interval in checkout before confirming. You can manage renewal from the Subscription screen.'],
    ['Privacy and deletion', 'The Privacy Policy explains how RiyaLog handles records and account data. You can manage or delete your account from Privacy in the app.'],
  ],
};
const si: typeof en = {
  contact: 'අප හා සම්බන්ධ වන්න',
  contactIntro: 'ඔබේ RiyaLog ගිණුම, වාහන වාර්තා හෝ දායකත්වය පිළිබඳ උදව් ලබා ගන්න.',
  supportUnavailable: 'සහාය සඳහා පොදු ඊමේල් ලිපිනයක් සකස් කරමින් පවතී. නිතර අසන ප්‍රශ්නවලට පිළිතුරු යෙදුමේ උදව් පිටුවේ ඇත.',
  help: 'යෙදුමේ උදව් බලන්න',
  accountPrivacy: 'ගිණුමේ රහස්‍යතාව සහ මකා දැමීම',
  legal: 'නීතිමය තොරතුරු',
  legalCentre: 'නීතිමය තොරතුරු මධ්‍යස්ථානය',
  legalIntro: 'RiyaLog ඔබේ දත්ත භාවිත කරන ආකාරය සහ යෙදුම භාවිත කිරීමේ කොන්දේසි කියවන්න.',
  terms: 'නියමයන් සහ කොන්දේසි',
  draft: 'සමාලෝචනය සඳහා කෙටුම්පතකි. සේවා සපයන්නාගේ තොරතුරු, බලපැවැත්වෙන දිනය සහ ගෙවීම් ප්‍රතිපත්ති තහවුරු කිරීමට ඇත.',
  termsSections: [
    ['RiyaLog භාවිතය', 'නඩත්තු, ඉන්ධන, වියදම් සහ අලුත් කිරීමේ දින සටහන් කිරීමට RiyaLog උපකාරී වේ. මතක් කිරීමක් අනුව කටයුතු කිරීමට පෙර නිල දිනය පරීක්ෂා කරන්න.'],
    ['ඔබේ ගිණුම සහ වාර්තා', 'පිවිසුම් තොරතුරු ආරක්ෂිතව තබා ගන්න. ගබඩා කිරීමට හෝ බෙදා ගැනීමට අවසර ඇති වාර්තා පමණක් උඩුගත කරන්න. වාහනයක් බෙදා ගන්නා විට ලබා දෙන ප්‍රවේශය පරීක්ෂා කරන්න.'],
    ['සැලසුම් සහ ගෙවීම්', 'ගෙවීම් ලබා ගත හැකි විට, තහවුරු කිරීමට පෙර මුදල සහ ගෙවීම් කාල පරාසය පරීක්ෂා කරන්න. දායකත්ව තිරයෙන් අලුත් කිරීම කළමනාකරණය කළ හැකිය.'],
    ['රහස්‍යතාව සහ මකා දැමීම', 'RiyaLog ඔබේ වාර්තා සහ ගිණුම් දත්ත භාවිත කරන ආකාරය රහස්‍යතා ප්‍රතිපත්තියෙන් විස්තර කරයි. යෙදුමේ රහස්‍යතා තිරයෙන් ගිණුම කළමනාකරණය හෝ මකා දැමිය හැකිය.'],
  ],
};
const ta: typeof en = {
  contact: 'எங்களைத் தொடர்புகொள்ளுங்கள்',
  contactIntro: 'உங்கள் RiyaLog கணக்கு, வாகனப் பதிவுகள் அல்லது சந்தாவிற்கான உதவி.',
  supportUnavailable: 'பொது ஆதரவு மின்னஞ்சல் முகவரி அமைக்கப்படுகிறது. பொதுவான கேள்விகளுக்கான பதில்கள் செயலியின் உதவிப் பக்கத்தில் உள்ளன.',
  help: 'செயலியின் உதவியைத் திறக்கவும்',
  accountPrivacy: 'கணக்குத் தனியுரிமை மற்றும் நீக்கம்',
  legal: 'சட்டத் தகவல்',
  legalCentre: 'சட்டத் தகவல் மையம்',
  legalIntro: 'RiyaLog உங்கள் தரவை எவ்வாறு கையாள்கிறது என்பதையும் செயலியின் பயன்பாட்டு விதிகளையும் படியுங்கள்.',
  terms: 'விதிமுறைகளும் நிபந்தனைகளும்',
  draft: 'மதிப்பாய்வுக்கான வரைவு. சேவை வழங்குநர் விவரங்கள், அமல்படும் தேதி மற்றும் கட்டணக் கொள்கைகள் உறுதிப்படுத்தப்பட வேண்டும்.',
  termsSections: [
    ['RiyaLog பயன்பாடு', 'பராமரிப்பு, எரிபொருள், செலவுகள் மற்றும் புதுப்பித்தல் தேதிகளைப் பதிவு செய்ய RiyaLog உதவுகிறது. நினைவூட்டலின்படி செயல்படும் முன் அதிகாரப்பூர்வ தேதிகளைச் சரிபார்க்கவும்.'],
    ['உங்கள் கணக்கும் பதிவுகளும்', 'உள்நுழைவு விவரங்களைப் பாதுகாப்பாக வைத்திருங்கள். சேமிக்க அல்லது பகிர அனுமதியுள்ள பதிவுகளை மட்டும் பதிவேற்றுங்கள். வாகனத்தைப் பகிரும்போது வழங்கும் அணுகலைச் சரிபாருங்கள்.'],
    ['திட்டங்களும் கட்டணங்களும்', 'கட்டணம் செலுத்தும் வசதி கிடைக்கும்போது, உறுதிப்படுத்தும் முன் தொகையையும் கட்டண இடைவெளியையும் சரிபாருங்கள். சந்தாத் திரையில் புதுப்பித்தலை நிர்வகிக்கலாம்.'],
    ['தனியுரிமையும் கணக்கு நீக்கமும்', 'உங்கள் பதிவுகளையும் கணக்குத் தரவையும் RiyaLog எவ்வாறு கையாள்கிறது என்பதைத் தனியுரிமைக் கொள்கை விளக்குகிறது. செயலியின் தனியுரிமைப் பகுதியில் கணக்கை நிர்வகிக்கலாம் அல்லது நீக்கலாம்.'],
  ],
};

export const publicInfo = { en, si, ta } satisfies Record<Locale, typeof en>;
