# Production pricing preview checkout guard

The production web workflow forces `NEXT_PUBLIC_CHECKOUT_ENABLED=0` and
`EXPO_PUBLIC_CHECKOUT_ENABLED=0` even if a GitHub production environment variable is `1`.
Staging follows its environment variable. The production app renders local LKR/USD
Home and Home Plus preview prices without calling `/billing/prices`; Dodo status
and actions remain disabled. Existing PayHere LKR 990 renewals retain their
renewal copy and cancellation path. Enabling production checkout requires a
separate reviewed billing API and payment configuration release.
