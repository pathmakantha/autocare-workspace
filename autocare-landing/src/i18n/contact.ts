import type { Locale } from './index';

const en = {
  faq: 'Frequently asked questions', form: 'Send a message', name: 'Name', email: 'Email', message: 'How can we help?', send: 'Send message',
  unavailable: 'You can reach us by email while the contact form is being set up.',
  unavailableForm: 'The contact form is temporarily unavailable. Please email support.',
  loading: 'Loading verification…', sending: 'Sending…', success: 'Your message was sent.',
  verification: 'Complete the verification and try again.', failure: 'We could not send your message. Try again or email support.',
  questions: [
    ['Can I start for free?', 'Yes. Free includes one vehicle, service and fuel logs, expense tracking and in-app reminders.'],
    ['Where do I change or cancel my plan?', 'Sign in and open Profile → Subscription to see your plan and available billing controls.'],
    ['Where do I export my data or delete my account?', 'Sign in and open Profile → Privacy. Account deletion requires confirmation.'],
  ],
};
const si: typeof en = {
  faq: 'නිතර අසන ප්‍රශ්න', form: 'පණිවිඩයක් යවන්න', name: 'නම', email: 'ඊමේල්', message: 'අපට උදව් කළ හැක්කේ කෙසේද?', send: 'පණිවිඩය යවන්න',
  unavailable: 'පෝරමය සකස් කරන අතරතුර ඊමේල් මඟින් අප අමතන්න.',
  unavailableForm: 'පෝරමය තාවකාලිකව ලබා ගත නොහැක. කරුණාකර සහාය වෙත ඊමේල් කරන්න.',
  loading: 'තහවුරු කිරීම පූරණය වෙමින්…', sending: 'යවමින්…', success: 'ඔබේ පණිවිඩය යැවුවා.',
  verification: 'තහවුරු කිරීම සම්පූර්ණ කර නැවත උත්සාහ කරන්න.', failure: 'ඔබේ පණිවිඩය යැවීමට නොහැකි විය. නැවත උත්සාහ කරන්න හෝ ඊමේල් කරන්න.',
  questions: [
    ['නොමිලේ ආරම්භ කළ හැකිද?', 'ඔව්. එක් වාහනයක්, සේවා හා ඉන්ධන සටහන්, වියදම් සහ යෙදුම තුළ මතක් කිරීම් ඇතුළත් වේ.'],
    ['සැලසුම වෙනස් කිරීම හෝ අවලංගු කිරීම කොහේද?', 'පුරනය වී පැතිකඩ → දායකත්වය විවෘත කරන්න.'],
    ['දත්ත ලබා ගැනීම හෝ ගිණුම මකා දැමීම කොහේද?', 'පුරනය වී පැතිකඩ → රහස්‍යතාව විවෘත කරන්න. ගිණුම මකා දැමීමට තහවුරු කිරීම අවශ්‍යයි.'],
  ],
};
const ta: typeof en = {
  faq: 'அடிக்கடி கேட்கப்படும் கேள்விகள்', form: 'செய்தி அனுப்புங்கள்', name: 'பெயர்', email: 'மின்னஞ்சல்', message: 'எவ்வாறு உதவலாம்?', send: 'செய்தியை அனுப்புங்கள்',
  unavailable: 'படிவம் அமைக்கப்படும் வரை மின்னஞ்சலில் எங்களைத் தொடர்புகொள்ளலாம்.',
  unavailableForm: 'படிவம் தற்காலிகமாகக் கிடைக்கவில்லை. ஆதரவுக்கு மின்னஞ்சல் செய்யுங்கள்.',
  loading: 'சரிபார்ப்பு ஏற்றப்படுகிறது…', sending: 'அனுப்பப்படுகிறது…', success: 'உங்கள் செய்தி அனுப்பப்பட்டது.',
  verification: 'சரிபார்ப்பை முடித்து மீண்டும் முயலுங்கள்.', failure: 'செய்தியை அனுப்ப முடியவில்லை. மீண்டும் முயலுங்கள் அல்லது மின்னஞ்சல் செய்யுங்கள்.',
  questions: [
    ['இலவசமாகத் தொடங்கலாமா?', 'ஆம். ஒரு வாகனம், சேவை மற்றும் எரிபொருள் பதிவுகள், செலவுகள் மற்றும் செயலி நினைவூட்டல்கள் அடங்கும்.'],
    ['திட்டத்தை எங்கே மாற்றலாம் அல்லது ரத்து செய்யலாம்?', 'உள்நுழைந்து சுயவிவரம் → சந்தா பகுதியைத் திறக்கவும்.'],
    ['தரவைப் பதிவிறக்க அல்லது கணக்கை நீக்க எங்கே செல்ல வேண்டும்?', 'உள்நுழைந்து சுயவிவரம் → தனியுரிமை பகுதியைத் திறக்கவும். கணக்கை நீக்க உறுதிப்படுத்தல் தேவை.'],
  ],
};

export const contactCopy = { en, si, ta } satisfies Record<Locale, typeof en>;
