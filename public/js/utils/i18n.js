/**
 * Internationalization (i18n) helper for NL / EN bilingual support.
 * Persists language choice to localStorage ('scrum_lang').
 */

export const translations = {
  nl: {
    // ── Header / General ──
    'lang-toggle': 'NL',
    'theme-toggle-title': 'Kies thema',
    'qr-btn-title': 'QR-code tonen / link delen',
    'deck-btn-title': 'Kaartdek wijzigen',
    'name-btn-title': 'Naam aanpassen',

    // ── Landing Page (index.html) ──
    'hero-subtitle': 'Planning poker voor je team.',
    'tab-create': 'Maak Room',
    'tab-join': 'Join Room',
    'tab-present': '📺 Presenteer',
    'present-hint': 'Toon een bestaande room op een groot scherm. Je doet zelf niet mee — deelnemen doe je op je eigen apparaat.',
    'btn-present': 'Open presenter-scherm',
    'label-name': 'Jouw naam',
    'label-room-name': 'Room naam',
    'label-where-vote': 'Waar doe je zelf mee?',
    'mode-elsewhere': '📱 Op mijn telefoon of ander apparaat',
    'mode-elsewhere-sub': 'Dit scherm wordt het presenter-scherm.',
    'mode-here': '💻 Op dit apparaat',
    'mode-here-sub': 'Je komt meteen in de room te zitten.',
    'label-deck': 'Kaartdek',
    'deck-standard': 'Standaard — 0 1 2 3 4 5 6 8 12 16 24 32 40 ♾️ ❓ ☕',
    'deck-fibonacci': 'Fibonacci — 0 1 2 3 5 8 13 21 34 55 89 ❓ ☕',
    'deck-tshirt': 'T-Shirt — XS S M L XL XXL ❓ ☕',
    'deck-custom': 'Aangepast…',
    'label-custom-cards': 'Kaarten (komma-gescheiden)',
    'placeholder-custom-cards': '1, 2, 4, 8, 16, ❓',
    'btn-create': 'Maak Room aan',
    'label-room-code': 'Room code',
    'placeholder-code': 'ABC123',
    'btn-join': 'Meedoen',

    // ── Room Page (room.html) Modals ──
    'join-modal-title': 'Join de Room',
    'modal-join-btn': 'Meedoen',
    'modal-back-btn': '← Terug naar home',
    'name-modal-title': 'Naam aanpassen',
    'name-modal-label': 'Nieuwe naam',
    'name-modal-save': 'Opslaan',
    'name-modal-cancel': 'Annuleer',
    'confirm-modal-title': 'Bevestigen',
    'confirm-modal-ok': 'Bevestigen',
    'confirm-modal-cancel': 'Annuleer',
    'qr-modal-title': 'Uitnodigen',
    'sm-qr-img-title': 'Klik om te vergroten',
    'qr-modal-img-title': 'Klik op de QR-code om te sluiten',
    'qr-copy-btn': 'Kopieer link',
    'qr-close-btn': 'Sluiten',
    'deck-modal-title': 'Kaartdek wijzigen',
    'deck-modal-subtitle': 'Het huidige deck wordt vervangen en alle stemmen worden gereset.',
    'deck-modal-label': 'Dek type',
    'deck-modal-custom-label': 'Kaarten (komma-gescheiden)',
    'deck-modal-save': 'Toepassen',
    'deck-modal-cancel': 'Annuleer',
    'options-btn-title': 'Opties & instellingen',
    'options-modal-title': 'Opties & Instellingen',
    'options-label-name': 'Jouw naam',
    'options-label-role': 'Jouw rol',
    'options-label-claim': 'Scrum Master',
    'options-sub-claim': 'Neem het beheer over',
    'claim-sm-btn-text': 'Overnemen',
    'options-label-lang': 'Taal / Language',
    'options-label-theme': 'Thema',
    'options-sub-theme': 'Kies de stijl van de app',
    'options-label-confetti': 'Confetti',
    'options-sub-confetti': 'Feestje bij unanieme stem',
    'confetti-btn-title': 'Confetti aan/uit',
    'confetti-on': 'Aan',
    'confetti-off': 'Uit',
    'options-label-chaos': 'Onenigheid-alarm',
    'options-sub-chaos': 'Kabaal als niemand het eens is',
    'chaos-btn-title': 'Onenigheid-alarm aan/uit',
    'options-label-australia': 'Australië-modus',
    'options-sub-australia': 'Alles ondersteboven',
    'australia-btn-title': 'Australië-modus aan/uit',
    'options-version-label': 'Versie',

    // ── Room Page UI ──
    'panel-title-participants': 'Deelnemers',
    'voting-phase-title': 'Kies je schatting',
    'voting-phase-subtitle': 'Selecteer een kaart. Je stem is pas zichtbaar na de reveal.',
    'role-master': 'Scrum Master',
    'role-participant': 'Deelnemer',
    'role-spectator': 'Toeschouwer',
    'role-voter': 'Stemmer',
    'join-as-spectator': 'Alleen meekijken, niet stemmen',
    'spectator-banner-title': 'Je kijkt mee als Toeschouwer',
    'spectator-banner-sub': 'Je stemt niet mee.',
    'btn-switch-to-voter': 'Word Stemmer',
    'toast-spectator-on': 'Je bent nu Toeschouwer 👁️',
    'toast-spectator-off': 'Je bent nu Stemmer 🃏',
    'user-you': '(jij)',
    'participant-away-title': 'Tijdelijk offline — kan terugkomen',
    'presenter-join-title': 'Doe mee',
    'presenter-options-sub': 'Instellingen van dit scherm.',
    'presenter-collapse-side': 'Inklappen',
    'presenter-expand-side': 'Uitklappen',
    'presenter-empty': 'Nog niemand in de room. Scan de QR-code om mee te doen.',
    'presenter-table-title': 'Aan tafel',
    'waiting-voted': 'heeft gestemd',
    'waiting-pending': 'nog niet gestemd',
    'presenter-closed': 'Deze room bestaat niet meer.',
    'vote-status-text-init': 'Nog niet gestemd',
    'results-phase-title': 'Resultaten',
    'flow:results-phase-title': 'Alles gekoppeld',
    'flow:voting-phase-title': 'Stuur je schatting door',
    'flow:vote-status-picked': 'Verstuurd ✓',
    'flow:vote-status-text-init': 'Nog niets verstuurd',
    'sm-section-progress': 'Voortgang',
    'sm-section-actions': 'Acties',
    'sm-reveal-btn': 'Reveal',
    'sm-reset-btn': 'Nieuwe ronde',
    // The presenter's own labels: it carries the glyph in a separate element
    // so it can drop the label in the collapsed rail.
    'sm-reveal-label': 'Reveal',
    'sm-reset-label': 'Nieuwe ronde',
    'sm-auto-reveal': 'Auto-reveal',
    'sm-auto-reveal-title': 'Onthul automatisch zodra iedereen gestemd heeft',
    'toast-auto-reveal-on': 'Auto-reveal staat aan',
    'toast-auto-reveal-off': 'Auto-reveal staat uit',
    'sm-section-deck': 'Kaartdek',
    'sm-change-deck-btn': 'Kaartdek wijzigen',
    'sm-section-invite': 'Uitnodigen',
    'qr-placeholder': 'Laden…',
    'sm-copy-link-btn': 'Kopieer link',

    // ── Dynamic & Toasts ──
    'toast-new-round': 'Nieuwe ronde gestart',
    'toast-total-disagreement': '🔥 Niemand is het eens. Niemand. Succes met de discussie.',
    'toast-jackpot': '🎰 De automaat zegt: {card}',
    'toast-code-copied': 'Code "{id}" gekopieerd!',
    'toast-min-cards': 'Voer minimaal 2 kaarten in',
    'toast-name-empty': 'Naam mag niet leeg zijn',
    'toast-name-updated': 'Naam bijgewerkt ✓',
    'toast-sm-promoted': 'Je bent nu de Scrum Master 👑',
    'toast-kicked': 'Je bent uit de room verwijderd.',
    'toast-superseded': 'Deze room staat nu open in een ander tabblad.',
    'toast-kicked-success': '{name} is uit de room verwijderd.',
    'confirm-kick': 'Weet je zeker dat je "{name}" uit de room wilt verwijderen?',
    'btn-kick-title': '{name} uit de room verwijderen',
    'toast-disconnect': 'Verbinding verbroken — opnieuw verbinden…',
    'toast-reconnected': 'Opnieuw verbonden!',
    'toast-room-not-found': 'Room "{id}" bestaat niet.',
    'toast-room-not-found-generic': 'Room niet gevonden. Controleer de code.',
    'toast-enter-name': 'Voer je naam in',
    'toast-enter-room-name': 'Voer een room naam in',
    'toast-enter-code': 'Voer een room code in',
    'toast-qr-loading': 'QR code nog niet geladen…',
    'toast-link-not-ready': 'Link nog niet beschikbaar',
    'toast-link-copied': 'Link gekopieerd ✓',
    'toast-server-offline': 'De server reageert niet of is offline.',
    'toast-rate-limit': 'Te veel acties achter elkaar. Wacht een seconde.',
    'toast-server-full': 'Er kan nu geen room bij. Probeer het zo opnieuw.',
    'toast-rooms-limit': 'De server zit aan zijn maximum aantal rooms. Probeer het later opnieuw.',
    'toast-room-full': 'Deze room is vol.',
    'toast-screens-full': 'Er kijken al te veel presentatieschermen naar deze room.',
    'toast-generic-error': 'Er ging iets mis. Probeer het opnieuw.',

    // ── Stats & Dynamic texts ──
    'stat-average': 'Gemiddelde',
    'stat-median': 'Mediaan',
    'stat-other': 'Overig',
    'stat-distribution': 'Verdeling',
    'qa-label': 'Voor het issue',
    'qa-edit-btn': 'Wijzig',
    'qa-template-title': 'Tekst voor het issue',
    'toast-qa-copied': 'Gekopieerd:',
    'qa-template-reset': 'Standaard',
    'qa-template-hint': '{value} wordt de gekozen kaart. Eén commando per regel. Bewaard op dit apparaat.',
    'qa-no-value': '—',
    'qa-copy-for-issue': 'Kopieer voor issue',
    'qa-group-title': 'Kopieer de GitLab-commando\'s voor de gekozen kaart, om in het issue te plakken',
    'toast-qa-template-saved': 'Sjabloon opgeslagen',
    'vote-status-picked': 'Kaart geselecteerd ✓',
    'progress-text': '{voted} / {total} gestemd',
    'story-label': 'Actueel Issue:',
    'story-empty': 'Geen issue ingevoerd',
    'story-placeholder': 'Bijv. Login refactor (#104)',
    'story-btn-save': 'Opslaan',
    'story-add': '+ Actueel issue',
    'leave-btn-title': 'Verlaat de room',
    'confirm-leave-room': 'Weet je zeker dat je deze room wilt verlaten?',
    'claim-sm-btn': '👑',
    'claim-sm-title': 'Scrum Master rol overnemen',
    'confirm-claim-sm': 'Wil je de rol van Scrum Master overnemen?',
    'transfer-sm-title': 'Maak deze deelnemer Scrum Master',
    'confirm-transfer-sm': 'Wil je de rol van Scrum Master overdragen aan {name}?',
    'btn-creating': 'Aanmaken…',
    'btn-continuing': 'Doorgaan…',
    'story-saved': 'Actueel issue opgeslagen ✓',
    'story-cleared': 'Actueel issue gewist ✓',
    'qr-not-available': 'QR niet beschikbaar',
    'theme-dark': 'Donker',
    'theme-light': 'Licht',
    'theme-mode-dark': 'Donkere modus',
    'theme-mode-light': 'Lichte modus',
    'theme-flow': 'Flow',
    'theme-mode-flow': 'Lichte kaarten met lijnen naar het gemiddelde',
    'theme-flow-dark': 'Flow donker',
    'theme-mode-flow-dark': 'Donkere kaarten met lijnen naar het gemiddelde',
    'theme-table': 'Kaarttafel',
    'theme-mode-table': 'Groen vilt en speelkaarten',
    'theme-paper': 'Papier',
    'theme-mode-paper': 'Systeemkaartjes op gelinieerd papier',
    'theme-blueprint': 'Blauwdruk',
    'theme-mode-blueprint': 'Technische tekening op blauwdrukpapier',
    'theme-random': 'Willekeurig',
    'theme-mode-random': 'Elke keer dat je de app opent een ander thema',
    'theme-random-now': 'Elk bezoek een ander thema. Nu: {theme}',
    'theme-follow-room': 'Thema van de room ({theme})',
    'theme-mode-follow-room': 'Volgt het thema van het presenterscherm',
    'theme-gallery-title': 'Thema',
    'theme-classic': 'Klassiek',
    'theme-accent': 'Accentkleur',
    'prompt-copy-manual': 'Kopieer handmatig:',
    'participant-vote-title': 'Stem: {vote}',
    'participant-voted-title': 'Gestemd',
    'aria-vote-card': 'Stem {val}'
  },
  en: {
    // ── Header / General ──
    'lang-toggle': 'EN',
    'theme-toggle-title': 'Choose theme',
    'qr-btn-title': 'Show QR code / share link',
    'deck-btn-title': 'Change card deck',
    'name-btn-title': 'Change name',

    // ── Landing Page (index.html) ──
    'hero-subtitle': 'Planning poker for your team.',
    'tab-create': 'Create Room',
    'tab-join': 'Join Room',
    'tab-present': '📺 Present',
    'present-hint': 'Show an existing room on a big screen. You are not taking part — join from your own device for that.',
    'btn-present': 'Open presenter screen',
    'label-name': 'Your name',
    'label-room-name': 'Room name',
    'label-where-vote': 'Where will you be voting?',
    'mode-elsewhere': '📱 On my phone or another device',
    'mode-elsewhere-sub': 'This screen becomes the presenter screen.',
    'mode-here': '💻 On this device',
    'mode-here-sub': 'You are seated in the room right away.',
    'label-deck': 'Card deck',
    'deck-standard': 'Standard — 0 1 2 3 4 5 6 8 12 16 24 32 40 ♾️ ❓ ☕',
    'deck-fibonacci': 'Fibonacci — 0 1 2 3 5 8 13 21 34 55 89 ❓ ☕',
    'deck-tshirt': 'T-Shirt — XS S M L XL XXL ❓ ☕',
    'deck-custom': 'Custom…',
    'label-custom-cards': 'Cards (comma-separated)',
    'placeholder-custom-cards': '1, 2, 4, 8, 16, ❓',
    'btn-create': 'Create Room',
    'label-room-code': 'Room code',
    'placeholder-code': 'ABC123',
    'btn-join': 'Join Room',

    // ── Room Page (room.html) Modals ──
    'join-modal-title': 'Join the Room',
    'modal-join-btn': 'Join Room',
    'modal-back-btn': '← Back to home',
    'name-modal-title': 'Change Name',
    'name-modal-label': 'New name',
    'name-modal-save': 'Save',
    'name-modal-cancel': 'Cancel',
    'confirm-modal-title': 'Confirm',
    'confirm-modal-ok': 'Confirm',
    'confirm-modal-cancel': 'Cancel',
    'qr-modal-title': 'Invite Others',
    'sm-qr-img-title': 'Click to enlarge',
    'qr-modal-img-title': 'Click QR code to close',
    'qr-copy-btn': 'Copy link',
    'qr-close-btn': 'Close',
    'deck-modal-title': 'Change Deck',
    'deck-modal-subtitle': 'The current deck will be replaced and all votes will be reset.',
    'deck-modal-label': 'Deck type',
    'deck-modal-custom-label': 'Cards (comma-separated)',
    'deck-modal-save': 'Apply',
    'deck-modal-cancel': 'Cancel',
    'options-btn-title': 'Options & Settings',
    'options-modal-title': 'Options & Settings',
    'options-label-name': 'Your name',
    'options-label-role': 'Your role',
    'options-label-claim': 'Scrum Master',
    'options-sub-claim': 'Take over room management',
    'claim-sm-btn-text': 'Take over',
    'options-label-lang': 'Language / Taal',
    'options-label-theme': 'Theme',
    'options-sub-theme': 'Choose how the app looks',
    'options-label-confetti': 'Confetti',
    'options-sub-confetti': 'Celebration on unanimous vote',
    'confetti-btn-title': 'Toggle confetti',
    'confetti-on': 'On',
    'confetti-off': 'Off',
    'options-label-chaos': 'Disagreement Alarm',
    'options-sub-chaos': 'Noise when nobody agrees',
    'chaos-btn-title': 'Toggle the disagreement alarm',
    'options-label-australia': 'Australia Mode',
    'options-sub-australia': 'Everything upside down',
    'australia-btn-title': 'Toggle Australia mode',
    'options-version-label': 'Version',

    // ── Room Page UI ──
    'panel-title-participants': 'Participants',
    'voting-phase-title': 'Pick your estimate',
    'voting-phase-subtitle': 'Select a card. Your vote will only be visible after the reveal.',
    'role-master': 'Scrum Master',
    'role-participant': 'Participant',
    'role-spectator': 'Spectator',
    'role-voter': 'Voter',
    'join-as-spectator': 'Watch only, no voting',
    'spectator-banner-title': 'You are watching as Spectator',
    'spectator-banner-sub': 'You are not voting.',
    'btn-switch-to-voter': 'Become Voter',
    'toast-spectator-on': 'You are now a Spectator 👁️',
    'toast-spectator-off': 'You are now a Voter 🃏',
    'user-you': '(you)',
    'participant-away-title': 'Temporarily offline — may reconnect',
    'presenter-join-title': 'Join in',
    'presenter-options-sub': 'Settings for this screen.',
    'presenter-collapse-side': 'Collapse',
    'presenter-expand-side': 'Expand',
    'presenter-empty': 'Nobody has joined yet. Scan the QR code to take part.',
    'presenter-table-title': 'At the table',
    'waiting-voted': 'has voted',
    'waiting-pending': 'has not voted yet',
    'presenter-closed': 'This room no longer exists.',
    'vote-status-text-init': 'No card selected',
    'results-phase-title': 'Results',
    'flow:results-phase-title': 'All connected',
    'flow:voting-phase-title': 'Send in your estimate',
    'flow:vote-status-picked': 'Sent ✓',
    'flow:vote-status-text-init': 'Nothing sent yet',
    'sm-section-progress': 'Progress',
    'sm-section-actions': 'Actions',
    'sm-reveal-btn': 'Reveal',
    'sm-reset-btn': 'New round',
    'sm-reveal-label': 'Reveal',
    'sm-reset-label': 'New round',
    'sm-auto-reveal': 'Auto-reveal',
    'sm-auto-reveal-title': 'Reveal automatically once everyone has voted',
    'toast-auto-reveal-on': 'Auto-reveal is on',
    'toast-auto-reveal-off': 'Auto-reveal is off',
    'sm-section-deck': 'Card Deck',
    'sm-change-deck-btn': 'Change deck',
    'sm-section-invite': 'Invite',
    'qr-placeholder': 'Loading…',
    'sm-copy-link-btn': 'Copy link',

    // ── Dynamic & Toasts ──
    'toast-new-round': 'New round started',
    'toast-total-disagreement': '🔥 Nobody agrees. Nobody. Good luck with that.',
    'toast-jackpot': '🎰 The machine says: {card}',
    'toast-code-copied': 'Code "{id}" copied!',
    'toast-min-cards': 'Please enter at least 2 cards',
    'toast-name-empty': 'Name cannot be empty',
    'toast-name-updated': 'Name updated ✓',
    'toast-sm-promoted': 'You are now the Scrum Master 👑',
    'toast-kicked': 'You have been removed from the room.',
    'toast-superseded': 'This room is now open in another tab.',
    'toast-kicked-success': '{name} has been removed from the room.',
    'confirm-kick': 'Are you sure you want to remove "{name}" from the room?',
    'btn-kick-title': 'Remove {name} from the room',
    'toast-disconnect': 'Connection lost — reconnecting…',
    'toast-reconnected': 'Reconnected!',
    'toast-room-not-found': 'Room "{id}" does not exist.',
    'toast-room-not-found-generic': 'Room not found. Check the code.',
    'toast-enter-name': 'Please enter your name',
    'toast-enter-room-name': 'Please enter a room name',
    'toast-enter-code': 'Please enter a room code',
    'toast-qr-loading': 'QR code not loaded yet…',
    'toast-link-not-ready': 'Link not ready yet',
    'toast-link-copied': 'Link copied ✓',
    'toast-server-offline': 'Server is not responding or offline.',
    'toast-rate-limit': 'Too many actions. Please wait a second.',
    'toast-server-full': 'No room can be created right now. Try again shortly.',
    'toast-rooms-limit': 'The server has reached its room limit. Try again later.',
    'toast-room-full': 'This room is full.',
    'toast-screens-full': 'Too many presenter screens are already watching this room.',
    'toast-generic-error': 'Something went wrong. Please try again.',

    // ── Stats & Dynamic texts ──
    'stat-average': 'Average',
    'stat-median': 'Median',
    'stat-other': 'Other',
    'stat-distribution': 'Distribution',
    'qa-label': 'For the issue',
    'qa-edit-btn': 'Edit',
    'qa-template-title': 'Text for the issue',
    'toast-qa-copied': 'Copied:',
    'qa-template-reset': 'Default',
    'qa-template-hint': '{value} becomes the chosen card. One command per line. Saved on this device.',
    'qa-no-value': '—',
    'qa-copy-for-issue': 'Copy for issue',
    'qa-group-title': 'Copy the GitLab quick actions for the chosen card, to paste into the issue',
    'toast-qa-template-saved': 'Template saved',
    'vote-status-picked': 'Card selected ✓',
    'progress-text': '{voted} / {total} voted',
    'story-label': 'Current Issue:',
    'story-empty': 'No issue entered',
    'story-placeholder': 'e.g., Login refactor (#104)',
    'story-btn-save': 'Save',
    'story-add': '+ Current issue',
    'leave-btn-title': 'Leave room',
    'confirm-leave-room': 'Are you sure you want to leave this room?',
    'claim-sm-btn': '👑',
    'claim-sm-title': 'Take over Scrum Master role',
    'confirm-claim-sm': 'Do you want to take over the Scrum Master role?',
    'transfer-sm-title': 'Make this participant Scrum Master',
    'confirm-transfer-sm': 'Do you want to transfer the Scrum Master role to {name}?',
    'btn-creating': 'Creating…',
    'btn-continuing': 'Continuing…',
    'story-saved': 'Current issue saved ✓',
    'story-cleared': 'Current issue cleared ✓',
    'qr-not-available': 'QR not available',
    'theme-dark': 'Dark',
    'theme-light': 'Light',
    'theme-mode-dark': 'Dark mode',
    'theme-mode-light': 'Light mode',
    'theme-flow': 'Flow',
    'theme-mode-flow': 'Light cards with lines into the average',
    'theme-flow-dark': 'Flow dark',
    'theme-mode-flow-dark': 'Dark cards with lines into the average',
    'theme-table': 'Card table',
    'theme-mode-table': 'Green felt and playing cards',
    'theme-paper': 'Paper',
    'theme-mode-paper': 'Index cards on ruled paper',
    'theme-blueprint': 'Blueprint',
    'theme-mode-blueprint': 'A technical drawing on blueprint paper',
    'theme-random': 'Random',
    'theme-mode-random': 'A different theme every time you open the app',
    'theme-random-now': 'A different theme every visit. Now: {theme}',
    'theme-follow-room': 'Room theme ({theme})',
    'theme-mode-follow-room': 'Follows the presenter screen\'s theme',
    'theme-gallery-title': 'Theme',
    'theme-classic': 'Classic',
    'theme-accent': 'Accent colour',
    'prompt-copy-manual': 'Copy manually:',
    'participant-vote-title': 'Vote: {vote}',
    'participant-voted-title': 'Voted',
    'aria-vote-card': 'Vote {val}'
  }
};

/** @returns {'nl'|'en'} */
export function getLang() {
  return localStorage.getItem('scrum_lang') || 'nl';
}

/**
 * A theme can reword a few strings: a `<theme>:<key>` entry wins over
 * `<key>` while that theme is on. Only Flow does this, for a little wink
 * in its tone; its dark variant speaks the same way (THEME_VOICE). Own-property lookups only, so a theme name like
 * 'constructor' can never reach the prototype.
 * @param {string} lang
 * @param {string} key
 * @returns {string|undefined}
 */
/** Variants that share another theme's wording. */
const THEME_VOICE = { 'flow-dark': 'flow' };

function themed(lang, key) {
  // No document in Node, where the tests import this module.
  const theme = globalThis.document?.documentElement?.getAttribute('data-theme');
  if (!theme) return undefined;
  const voice = Object.hasOwn(THEME_VOICE, theme) ? THEME_VOICE[theme] : theme;
  const k = `${voice}:${key}`;
  const table = translations[lang] || translations.nl;
  return Object.hasOwn(table, k) ? table[k] : undefined;
}

/**
 * Get translation by key, replacing optional {param} placeholders.
 * @param {string} key
 * @param {Record<string, any>} [params]
 * @returns {string}
 */
export function t(key, params = {}) {
  const lang = getLang();
  let str = themed(lang, key) || translations[lang]?.[key] || translations.nl[key] || key;
  for (const [k, v] of Object.entries(params)) {
    str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
  }
  return str;
}

/**
 * Translate an incoming server error string into the viewer's language.
 *
 * The server speaks English everywhere now — logs, API bodies and these
 * messages — and this is the one seam where that meets the bilingual UI. The
 * match is on a substring rather than an error code, which is the weak point:
 * reword one of these sentences in `src/` without touching the arm that
 * catches it and the toast silently shows the raw English to a Dutch viewer,
 * with nothing failing anywhere. `tests/serverMessages.test.js` is what stops
 * that — it drives the real handlers and feeds what they actually emit
 * through here. Keep that test in step when adding a message.
 *
 * Anything unrecognised passes through untouched, which is also how
 * already-translated client strings survive the trip (every `toast()` goes
 * through here).
 *
 * @param {string} msg
 * @returns {string}
 */
export function translateServerMsg(msg) {
  if (msg.includes('Too many actions')) return t('toast-rate-limit');
  if (msg.includes('Enter at least 2 cards')) return t('toast-min-cards');
  if (msg.includes('Could not generate')) return t('toast-server-full');
  if (msg.includes('room limit')) return t('toast-rooms-limit');
  if (msg.includes('is full (max')) return t('toast-room-full');
  if (msg.includes('too many presenter screens')) return t('toast-screens-full');
  if (msg.includes('does not exist')) return t('toast-room-not-found-generic');
  if (msg.includes('Something went wrong')) return t('toast-generic-error');
  return msg;
}

/**
 * Apply translations to all DOM elements with data-i18n attributes.
 */
export function applyI18n() {
  const lang = getLang();
  document.documentElement.setAttribute('lang', lang);

  document.querySelectorAll('[data-i18n]').forEach(el => {
    if (el.id === 'story-title-display' && el.classList.contains('has-title')) return;
    const key = el.getAttribute('data-i18n');
    const val = t(key);
    if (val) el.innerHTML = val;
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    const val = t(key);
    if (val) el.setAttribute('placeholder', val);
  });

  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    const val = t(key);
    if (val) el.setAttribute('title', val);
  });

  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) {
    langBtn.textContent = lang === 'nl' ? 'NL' : 'EN';
    langBtn.setAttribute('title', lang === 'nl' ? 'Taal: Nederlands (Klik voor Engels)' : 'Language: English (Click for Dutch)');
  }
}

/**
 * Initialize language toggle button and bind event listener.
 * @param {Function} [onLangChange] Optional callback triggered on language switch
 */
export function initI18n(onLangChange) {
  applyI18n();

  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) {
    langBtn.addEventListener('click', () => {
      const nextLang = getLang() === 'nl' ? 'en' : 'nl';
      localStorage.setItem('scrum_lang', nextLang);
      applyI18n();
      onLangChange?.();
      window.dispatchEvent(new CustomEvent('lang-changed', { detail: nextLang }));
    });
  }

  // Themed wording (see themed()) follows a theme switch the same way it
  // follows a language switch: the pages re-render on 'lang-changed'.
  window.addEventListener('theme-changed', () => {
    applyI18n();
    onLangChange?.();
    window.dispatchEvent(new CustomEvent('lang-changed', { detail: getLang() }));
  });
}
