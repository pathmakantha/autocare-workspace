import { prepaid } from './prepaid';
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
  termsSections: [
    ['Vehicle sharing', 'RiyaLog Home owners can invite a signed-in recipient by email. The code expires in seven days. Free recipients can only view shared profiles. Editing requires the owner’s permission and active Home access for both accounts. Edits change the original profile. Shared vehicles do not count toward the recipient’s limit. Owners may change or revoke access at any time. If the owner’s Home plan expires, sharing pauses. If the recipient’s plan expires, access becomes view only. Renewal restores any permissions still granted.'],
    ['Using RiyaLog', 'RiyaLog helps you record maintenance, fuel, expenses and renewal dates. Check official renewal dates before acting on a reminder.'],
    ['Your account and records', 'Keep your sign-in details secure. Only upload records you have permission to store or share. Review the access you grant when sharing a vehicle.'],
    ['Plans and billing', prepaid.en.terms, prepaid.en.access],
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
  termsSections: [
    ['වාහන බෙදාගැනීම', 'RiyaLog Home හිමිකරුවන්ට ඊමේල් මඟින් ආරාධනා කළ හැකියි. කේතය දින හතකින් කල් ඉකුත් වේ. Free ගිණුම්වලට බෙදාගත් වාහන බැලීමට පමණක් හැකියි. සංස්කරණයට හිමිකරුගේ අවසරය සහ දෙපාර්ශ්වයටම සක්‍රිය Home සැලසුම් අවශ්‍යයි. වෙනස්කම් මුල් වාහන පැතිකඩට අදාළ වේ. ලැබුණු වාහන ලබන්නාගේ සීමාවට ගණන් නොගනී. හිමිකරුට ඕනෑම විටක අවසර වෙනස් කිරීමට හෝ ඉවත් කිරීමට හැකියි. හිමිකරුගේ Home සැලසුම අවසන් වූ විට බෙදාගැනීම අත්හිටුවයි. ලබන්නාගේ සැලසුම අවසන් වූ විට බැලීමට පමණක් හැකියි. සැලසුම අලුත් කළ විට තවමත් ලබා දී ඇති අවසර නැවත ක්‍රියාත්මක වේ.'],
    ['RiyaLog භාවිතය', 'නඩත්තු, ඉන්ධන, වියදම් සහ අලුත් කිරීමේ දින සටහන් කිරීමට RiyaLog උපකාරී වේ. මතක් කිරීමක් අනුව කටයුතු කිරීමට පෙර නිල දිනය පරීක්ෂා කරන්න.'],
    ['ඔබේ ගිණුම සහ වාර්තා', 'පිවිසුම් තොරතුරු ආරක්ෂිතව තබා ගන්න. ගබඩා කිරීමට හෝ බෙදා ගැනීමට අවසර ඇති වාර්තා පමණක් උඩුගත කරන්න. වාහනයක් බෙදා ගන්නා විට ලබා දෙන ප්‍රවේශය පරීක්ෂා කරන්න.'],
    ['සැලසුම් සහ ගෙවීම්', prepaid.si.terms, prepaid.si.access],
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
  termsSections: [
    ['வாகனப் பகிர்வு', 'RiyaLog Home உரிமையாளர்கள் மின்னஞ்சல் மூலம் அழைக்கலாம். குறியீடு ஏழு நாட்களில் காலாவதியாகும். Free பயனர்கள் பகிரப்பட்ட வாகனங்களைப் பார்க்க மட்டுமே முடியும். திருத்த உரிமையாளரின் அனுமதியும் இருவருக்கும் செயலில் உள்ள Home திட்டமும் தேவை. திருத்தங்கள் அசல் பதிவில் சேரும். பகிரப்பட்ட வாகனங்கள் பெறுநரின் வரம்பில் சேராது. உரிமையாளர் எப்போது வேண்டுமானாலும் அனுமதியை மாற்றலாம் அல்லது நீக்கலாம். உரிமையாளரின் Home திட்டம் முடிந்தால் பகிர்வு நிறுத்தப்படும். பெறுநரின் திட்டம் முடிந்தால் பார்க்க மட்டுமே முடியும். புதுப்பித்ததும் இன்னும் வழங்கப்பட்டுள்ள அனுமதிகள் மீண்டும் செயல்படும்.'],
    ['RiyaLog பயன்பாடு', 'பராமரிப்பு, எரிபொருள், செலவுகள் மற்றும் புதுப்பித்தல் தேதிகளைப் பதிவு செய்ய RiyaLog உதவுகிறது. நினைவூட்டலின்படி செயல்படும் முன் அதிகாரப்பூர்வ தேதிகளைச் சரிபார்க்கவும்.'],
    ['உங்கள் கணக்கும் பதிவுகளும்', 'உள்நுழைவு விவரங்களைப் பாதுகாப்பாக வைத்திருங்கள். சேமிக்க அல்லது பகிர அனுமதியுள்ள பதிவுகளை மட்டும் பதிவேற்றுங்கள். வாகனத்தைப் பகிரும்போது வழங்கும் அணுகலைச் சரிபாருங்கள்.'],
    ['திட்டங்களும் கட்டணங்களும்', prepaid.ta.terms, prepaid.ta.access],
    ['தனியுரிமையும் கணக்கு நீக்கமும்', 'உங்கள் பதிவுகளையும் கணக்குத் தரவையும் RiyaLog எவ்வாறு கையாள்கிறது என்பதைத் தனியுரிமைக் கொள்கை விளக்குகிறது. செயலியின் தனியுரிமைப் பகுதியில் கணக்கை நிர்வகிக்கலாம் அல்லது நீக்கலாம்.'],
  ],
};

export const publicInfo = { en, si, ta } satisfies Record<Locale, typeof en>;
