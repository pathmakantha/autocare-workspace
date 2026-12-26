import { useAppSelector } from '@/redux/hooks';

const en = {
  perMonth: 'per month', perYear: 'per year',
  terms: 'Renews automatically until you cancel. Payment is handled by Dodo Payments, and any tax is shown there before you pay.',
  renewsOn: 'Renews on {date}', accessUntil: 'Access until {date}. It will not renew.',
  currentAccess: 'Your current access is valid until {date}. You can subscribe when it ends.',
  cancel: 'Cancel subscription',
  cancelBody: 'You keep your plan until {date}. You will not be charged again.',
  cancelNow: 'Your last renewal was not paid, so the subscription ends now. You will not be charged again.',
  paymentFailed: 'The last renewal payment failed. Update your card from the email Dodo Payments sent you, or cancel and subscribe again.',
  confirming: 'Confirming your payment. This can take a minute.',
  notConfirmed: 'Your payment is not confirmed yet. If you completed it, your plan will update by itself shortly.',
  cancelled: 'You left checkout before paying.',
  test: 'Test checkout. No real money is charged.',
  complimentary: 'Complimentary access',
  contactTitle: 'Your contact details',
  email: 'Email', phone: 'Phone number',
  phoneHint: 'We may call or message you about this subscription, for example if you do not finish paying. It is saved to your profile.',
  phoneInvalid: 'Enter a valid phone number',
  continue: 'Continue to payment',
};
const si: typeof en = {
  perMonth: 'මසකට', perYear: 'වසරකට',
  terms: 'අවලංගු කරන තුරු ස්වයංක්‍රීයව අලුත් වේ. ගෙවීම Dodo Payments හරහා සිදු වන අතර, බදු ඇත්නම් ගෙවීමට පෙර එහි පෙන්වයි.',
  renewsOn: '{date} දින අලුත් වේ', accessUntil: '{date} දක්වා භාවිත කළ හැක. නැවත අලුත් නොවේ.',
  currentAccess: 'ඔබේ වත්මන් සැලසුම {date} දක්වා වලංගුයි. එය අවසන් වූ පසු මිලදී ගත හැක.',
  cancel: 'දායකත්වය අවලංගු කරන්න',
  cancelBody: '{date} දක්වා ඔබේ සැලසුම භාවිත කළ හැක. නැවත මුදල් අය නොකෙරේ.',
  cancelNow: 'අවසන් අලුත් කිරීමේ ගෙවීම සිදු නොවූ නිසා දායකත්වය දැන් අවසන් වේ. නැවත මුදල් අය නොකෙරේ.',
  paymentFailed: 'අවසන් අලුත් කිරීමේ ගෙවීම අසාර්ථකයි. Dodo Payments එවූ ඊමේල් පණිවිඩයෙන් කාඩ්පත යාවත්කාලීන කරන්න, නැතහොත් අවලංගු කර නැවත මිලදී ගන්න.',
  confirming: 'ඔබේ ගෙවීම තහවුරු කරමින් පවතී. මිනිත්තුවක් පමණ ගත විය හැක.',
  notConfirmed: 'ඔබේ ගෙවීම තවම තහවුරු වී නැත. ඔබ ගෙවීම සම්පූර්ණ කළේ නම්, සැලසුම ඉක්මනින් යාවත්කාලීන වේ.',
  cancelled: 'ගෙවීමට පෙර ඔබ ආපසු පැමිණ ඇත.',
  test: 'පරීක්ෂණ ගෙවීමකි. සැබෑ මුදල් අය නොකෙරේ.',
  complimentary: 'නොමිලේ ලබා දුන් ප්‍රවේශය',
  contactTitle: 'ඔබව සම්බන්ධ කරගත හැකි තොරතුරු',
  email: 'ඊමේල්', phone: 'දුරකථන අංකය',
  phoneHint: 'මෙම දායකත්වය ගැන අපි ඔබට ඇමතුමක් හෝ පණිවිඩයක් දිය හැක, උදාහරණයක් ලෙස ගෙවීම සම්පූර්ණ නොකළහොත්. අංකය ඔබගේ පැතිකඩෙහි සුරැකේ.',
  phoneInvalid: 'වලංගු දුරකථන අංකයක් ඇතුළත් කරන්න',
  continue: 'ගෙවීමට යන්න',
};
const ta: typeof en = {
  perMonth: 'மாதத்திற்கு', perYear: 'ஆண்டுக்கு',
  terms: 'ரத்து செய்யும் வரை தானாகப் புதுப்பிக்கப்படும். கட்டணத்தை Dodo Payments கையாளுகிறது. வரி இருந்தால் செலுத்தும் முன் அங்கே காட்டப்படும்.',
  renewsOn: '{date} அன்று புதுப்பிக்கப்படும்', accessUntil: '{date} வரை பயன்படுத்தலாம். மீண்டும் புதுப்பிக்கப்படாது.',
  currentAccess: 'உங்கள் தற்போதைய திட்டம் {date} வரை செல்லுபடியாகும். அது முடிந்ததும் வாங்கலாம்.',
  cancel: 'சந்தாவை ரத்து செய்க',
  cancelBody: '{date} வரை உங்கள் திட்டத்தைப் பயன்படுத்தலாம். மீண்டும் கட்டணம் வசூலிக்கப்படாது.',
  cancelNow: 'கடைசிப் புதுப்பிப்புக் கட்டணம் செலுத்தப்படாததால் சந்தா இப்போதே முடிவடையும். மீண்டும் கட்டணம் வசூலிக்கப்படாது.',
  paymentFailed: 'கடைசிப் புதுப்பிப்புக் கட்டணம் தோல்வியடைந்தது. Dodo Payments அனுப்பிய மின்னஞ்சல் மூலம் அட்டையைப் புதுப்பிக்கவும், அல்லது ரத்து செய்து மீண்டும் வாங்கவும்.',
  confirming: 'உங்கள் கட்டணம் உறுதிப்படுத்தப்படுகிறது. ஒரு நிமிடம் ஆகலாம்.',
  notConfirmed: 'உங்கள் கட்டணம் இன்னும் உறுதிப்படுத்தப்படவில்லை. நீங்கள் செலுத்தியிருந்தால், திட்டம் விரைவில் தானாகப் புதுப்பிக்கப்படும்.',
  cancelled: 'கட்டணம் செலுத்தும் முன் திரும்பிவிட்டீர்கள்.',
  test: 'சோதனைக் கட்டணம். உண்மையான பணம் வசூலிக்கப்படாது.',
  complimentary: 'இலவச அணுகல்',
  contactTitle: 'உங்கள் தொடர்பு விவரங்கள்',
  email: 'மின்னஞ்சல்', phone: 'தொலைபேசி எண்',
  phoneHint: 'இந்தச் சந்தா பற்றி உங்களை அழைக்கலாம் அல்லது செய்தி அனுப்பலாம், உதாரணமாக நீங்கள் கட்டணத்தை முடிக்காவிட்டால். எண் உங்கள் சுயவிவரத்தில் சேமிக்கப்படும்.',
  phoneInvalid: 'சரியான தொலைபேசி எண்ணை உள்ளிடவும்',
  continue: 'கட்டணத்திற்குத் தொடரவும்',
};

export function useBillingCopy() {
  const language = useAppSelector((state) => state.settings.language);
  return language === 'si' ? si : language === 'ta' ? ta : en;
}
