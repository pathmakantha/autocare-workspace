# Clarity opt-in and explicit trial activation

Clarity is disabled in all authenticated app builds and defaults off on the public website. A separate staging project may be configured, but the known production project ID is rejected. Only allowlisted public pages without URL query or fragment can load the script, after a user actively opts in. Users can refuse or revoke, at which point recording is stopped. Advertising storage remains denied and page content is masked. Browser privacy signals block recording. Dashboard verification requires an authorized project and sign-in.

A Home trial remains available only after an administrator explicitly enables it. The new forward-only migration changes the default of ExperienceConfig.trialEnabled to false; existing explicit settings are untouched. Local tests enable trials explicitly using a disposable database. Do not activate a real trial or deploy to production as part of this staging review.
