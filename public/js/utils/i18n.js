/**
 * Internationalization (i18n) helper for NL / EN bilingual support.
 * Persists language choice to localStorage ('scrum_lang').
 */

export const translations = {
  nl: {
    // Header / General
    'lang-toggle': 'NL',
    'theme-toggle-title': 'Kies thema',
    'qr-btn-title': 'QR-code tonen / link delen',
    'deck-btn-title': 'Kaartdek wijzigen',
    'name-btn-title': 'Naam wijzigen',

    // Landing Page (index.html)
    'hero-subtitle': 'Planning poker voor je team.',
    'tab-create': 'Room maken',
    'tab-join': 'Meedoen',
    'tab-present': 'Presenteren',
    'present-hint': 'Toon een bestaande room op een groot scherm. Stemmen doe je op je eigen apparaat.',
    'present-create': 'Nog geen code? Maak een room',
    'btn-present': 'Presenterscherm openen',
    'label-name': 'Jouw naam',
    'label-room-name': 'Roomnaam (niet verplicht)',
    'label-where-vote': 'Waar doe je zelf mee?',
    'mode-elsewhere': 'Op mijn telefoon of ander apparaat',
    'mode-elsewhere-sub': 'Dit scherm toont de QR-code en straks de kaarten.',
    'mode-here': 'Op dit apparaat',
    'mode-here-sub': 'Je komt meteen in de room.',
    'label-deck': 'Kaartdek',
    'deck-standard': 'Standaard — 0 1 2 3 4 5 6 8 12 16 24 32 40 ♾️ ❓ ☕',
    'deck-fibonacci': 'Fibonacci — 0 1 2 3 5 8 13 21 34 55 89 ❓ ☕',
    'deck-tshirt': 'T-Shirt — XS S M L XL XXL ❓ ☕',
    'deck-custom': 'Aangepast…',
    'label-custom-cards': 'Kaarten, gescheiden door komma\'s',
    'placeholder-custom-cards': '1, 2, 4, 8, 16, ❓',
    'btn-create': 'Room maken',
    'label-room-code': 'Roomcode',
    'placeholder-code': 'ABC123',
    'btn-join': 'Meedoen',

    // Room Page (room.html) Modals
    'join-modal-title': 'Meedoen aan de room',
    'modal-join-btn': 'Meedoen',
    'modal-back-btn': '← Terug naar start',
    'name-modal-title': 'Naam wijzigen',
    'name-modal-label': 'Nieuwe naam',
    'name-modal-save': 'Opslaan',
    'name-modal-cancel': 'Annuleren',
    'confirm-modal-cancel': 'Annuleren',
    'qr-modal-title': 'Uitnodigen',
    'sm-qr-img-title': 'Klik om te vergroten',
    'qr-modal-img-title': 'Klik op de QR-code om te sluiten',
    'qr-copy-btn': 'Link kopiëren',
    'qr-close-btn': 'Sluiten',
    'deck-modal-title': 'Kaartdek wijzigen',
    'deck-modal-subtitle': 'Alle stemmen van deze ronde vervallen.',
    'deck-modal-label': 'Kaartdek',
    'deck-modal-custom-label': 'Kaarten, gescheiden door komma\'s',
    'deck-modal-save': 'Wijzigen',
    'deck-modal-cancel': 'Annuleren',
    'options-btn-title': 'Instellingen',
    'options-modal-title': 'Instellingen',
    'options-label-name': 'Jouw naam',
    'options-label-role': 'Jouw rol',
    'options-label-claim': 'Scrum Master',
    'options-sub-claim': 'Neem de bediening over',
    'claim-sm-btn-text': 'Overnemen',
    'options-sub-claim-free': 'Er is nog geen Scrum Master',
    'claim-sm-btn-free': 'Word Scrum Master',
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

    // Room Page UI
    'panel-title-participants': 'Deelnemers',
    'voting-phase-title': 'Kies je schatting',
    'voting-phase-subtitle': 'Anderen zien je stem pas na de reveal.',
    'role-master': 'Scrum Master',
    'role-participant': 'Deelnemer',
    'role-spectator': 'Toeschouwer',
    'role-voter': 'Stemmer',
    'name-anonymous': 'Anoniem',
    'join-as-spectator': 'Alleen meekijken, niet stemmen',
    'spectator-banner-title': 'Je kijkt mee als toeschouwer',
    'spectator-banner-sub': 'Je ziet de stemmen na de reveal.',
    'btn-switch-to-voter': 'Meestemmen',
    'btn-switch-to-spectator': 'Alleen meekijken',
    'toast-spectator-on': 'Je kijkt nu mee en stemt niet 👁️',
    'toast-spectator-off': 'Je stemt nu mee 🃏',
    'user-you': '(jij)',
    'participant-away-title': 'Even offline, kan terugkomen',
    'presenter-join-title': 'Doe mee',
    'presenter-collapse-side': 'Inklappen',
    'presenter-expand-side': 'Uitklappen',
    'presenter-empty': 'Nog niemand. Wie meedoet, verschijnt hier.',
    'presenter-lobby-title': 'Doe mee met je telefoon',
    'presenter-lobby-hint': 'Scan de QR-code. Lukt dat niet? Ga naar {host} en vul deze code in:',
    'presenter-lobby-start': 'De ronde begint zodra iemand een kaart kiest.',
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
    'next-round-btn': 'Volgende ronde',
    'qa-suggestion': 'Voorstel',
    'qa-suggestion-title': 'Voorstel op basis van de stemmen',
    'card-infinite': 'Te groot',
    'card-unknown': 'Twijfel',
    'card-break': 'Pauze',
    'aria-vote-special': 'Stem {val}, {meaning}',
    'history-title': 'Rondes tot nu toe',
    'history-sub': 'Bekijk en kopieer de uitkomsten',
    'history-open': 'Bekijken',
    'history-empty': 'Nog geen ronde gedaan. Na de eerste reveal staat de uitkomst hier.',
    'history-round': 'Ronde {n}',
    'history-stats': 'Gemiddelde {avg}, mediaan {median}',
    'history-copy': 'Kopieer als tabel',
    'history-copied': 'Rondes gekopieerd ✓',
    'history-col-round': 'Ronde',
    'history-col-issue': 'Issue',
    'history-col-average': 'Gemiddelde',
    'history-col-median': 'Mediaan',
    'history-col-votes': 'Stemmen',
    'sm-reveal-partial': 'Reveal ({voted}/{total})',
    'shortcut-reveal-title': 'Reveal (sneltoets: R)',
    'shortcut-reset-title': 'Nieuwe ronde (sneltoets: N)',
    'verdict-same': 'Alle schattingen zijn gelijk',
    'verdict-close': 'Dicht bij elkaar: {low} en {high}',
    'verdict-spread': 'Van {low} tot {high}. Laat de laagste en de hoogste toelichten.',
    'announce-reveal': 'De kaarten liggen open.',
    'late-vote-btn': 'Alsnog stemmen',
    'join-closed-sub': 'Vraag om een nieuwe link of QR-code.',
    'options-group-you': 'Jij',
    'options-group-room': 'Voor de hele room',
    'options-group-screen': 'Op dit scherm',
    'options-group-device': 'Op dit apparaat',
    'options-group-extras': 'Voor de lol',
    // The presenter's own labels: it carries the glyph in a separate element
    // so it can drop the label in the collapsed rail.
    'sm-reveal-label': 'Reveal',
    'sm-reset-label': 'Nieuwe ronde',
    'sm-auto-reveal': 'Auto-reveal',
    'sm-auto-reveal-title': 'Reveal vanzelf zodra iedereen gestemd heeft',
    'toast-auto-reveal-on': 'Auto-reveal staat aan',
    'toast-auto-reveal-off': 'Auto-reveal staat uit',
    'sm-section-deck': 'Kaartdek',
    'sm-change-deck-btn': 'Kaartdek wijzigen',
    'sm-section-invite': 'Uitnodigen',
    'qr-placeholder': 'Laden…',
    'sm-copy-link-btn': 'Link kopiëren',

    // Dynamic & Toasts
    'toast-new-round': 'Nieuwe ronde gestart',
    'toast-new-round-by': '{name} is een nieuwe ronde gestart',
    'undo-btn': 'Ongedaan maken',
    'toast-total-disagreement': '🔥 Niemand is het eens. Niemand. Succes met de discussie.',
    'toast-jackpot': '🎰 De automaat zegt: {card}',
    'toast-code-copied': 'Roomcode {id} gekopieerd ✓',
    'toast-min-cards': 'Vul minstens 2 kaarten in, gescheiden door komma\'s',
    'toast-name-empty': 'Vul je naam in',
    'toast-name-updated': 'Naam gewijzigd ✓',
    'toast-sm-promoted': 'Je bent nu de Scrum Master 👑',
    'toast-kicked': 'Je bent uit de room verwijderd.',
    'toast-superseded': 'Deze room staat nu open in een ander tabblad.',
    'toast-kicked-success': '{name} is uit de room verwijderd.',
    'confirm-kick': '{name} gaat uit de room en moet opnieuw meedoen om te stemmen.',
    'confirm-kick-title': 'Deelnemer verwijderen?',
    'confirm-kick-ok': 'Verwijderen',
    'btn-kick-title': '{name} uit de room verwijderen',
    'toast-disconnect': 'Verbinding weg. We proberen opnieuw te verbinden…',
    'toast-reconnected': 'Weer verbonden ✓',
    'toast-room-not-found': 'Room {id} is er niet (meer). Controleer de code.',
    'toast-room-not-found-generic': 'Deze room is er niet (meer). Controleer de code.',
    'toast-enter-name': 'Vul je naam in',
    'toast-enter-code': 'Vul de roomcode in',
    'toast-qr-loading': 'De QR-code wordt nog geladen. Probeer het zo opnieuw.',
    'toast-link-not-ready': 'De link is nog niet klaar. Probeer het zo opnieuw.',
    'toast-link-copied': 'Link gekopieerd ✓',
    'toast-server-offline': 'De server reageert niet. Controleer je verbinding en probeer het opnieuw.',
    'toast-rate-limit': 'Te veel acties achter elkaar. Wacht een seconde.',
    'toast-server-full': 'Er kan nu geen room bij. Probeer het zo opnieuw.',
    'toast-rooms-limit': 'De server zit aan zijn maximum aantal rooms. Probeer het later opnieuw.',
    'toast-room-full': 'Deze room is vol.',
    'toast-screens-full': 'Er kijken al te veel presentatieschermen naar deze room.',
    'toast-generic-error': 'Er ging iets mis. Probeer het opnieuw.',

    // Stats & Dynamic texts
    'stat-average': 'Gemiddelde',
    'stat-median': 'Mediaan',
    'stat-other': 'Overig',
    'stat-distribution': 'Verdeling',
    'qa-label': 'Voor het issue',
    'qa-edit-btn': 'Wijzig',
    'qa-template-title': 'Tekst voor het issue',
    'toast-qa-copied': 'Gekopieerd:',
    'qa-template-reset': 'Herstellen',
    'qa-template-hint': '{value} wordt de gekozen kaart. Eén commando per regel. Bewaard op dit apparaat.',
    'qa-no-value': '—',
    'qa-copy-for-issue': 'Kopieer voor issue',
    'qa-group-title': 'Kopieer de GitLab-commando\'s voor de gekozen kaart, om in het issue te plakken',
    'toast-qa-template-saved': 'Tekst opgeslagen ✓',
    'vote-status-picked': 'Gestemd ✓',
    'vote-status-waiting': 'Je stem gaat mee zodra je weer verbonden bent',
    'toast-vote-too-late': 'Je stem kwam te laat: de kaarten lagen al open.',
    'progress-text': '{voted} / {total} gestemd',
    'story-label': 'Actueel issue:',
    'story-empty': 'Nog geen issue',
    'story-placeholder': 'Bijv. Login refactor (#104)',
    'story-btn-save': 'Opslaan',
    'story-add': 'Invullen',
    'story-option-title': 'Actueel issue',
    'story-option-sub': 'Zet boven de kaarten waar jullie over stemmen',
    'leave-btn-title': 'Verlaat de room',
    'confirm-leave-room': 'Terugkomen kan met dezelfde link of roomcode.',
    'confirm-leave-title': 'Room verlaten?',
    'confirm-leave-ok': 'Verlaten',
    'claim-sm-title': 'Scrum Master worden',
    'confirm-claim-sm': 'Je kunt dan vanaf dit apparaat de reveal doen, een nieuwe ronde starten en deelnemers verwijderen.',
    'confirm-claim-title': 'Scrum Master worden?',
    'transfer-sm-title': 'Maak {name} Scrum Master',
    'confirm-transfer-sm': '{name} wordt Scrum Master en krijgt de bediening. Jij blijft in de room.',
    'confirm-transfer-title': 'Rol overdragen?',
    'confirm-transfer-ok': 'Overdragen',
    'btn-creating': 'Room maken…',
    'btn-continuing': 'Room openen…',
    'story-saved': 'Issue opgeslagen ✓',
    'story-cleared': 'Issue gewist ✓',
    'qr-not-available': 'QR-code laden is mislukt',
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
    'aria-vote-card': 'Stem {val}',
    'aria-online': 'Verbonden deelnemers',
    'aria-stats': 'Statistieken',
    'aria-host-panel': 'Scrum Master bedieningspaneel',
    'aria-qa-value': 'Kaart',
    'room-code-title': 'Roomcode kopiëren',
    'story-clear-title': 'Issue wissen',
    'placeholder-name': 'Bijv. Alice',
    'placeholder-room-name': 'Bijv. Sprint 42 Planning'
  },
  en: {
    // Header / General
    'lang-toggle': 'EN',
    'theme-toggle-title': 'Choose theme',
    'qr-btn-title': 'Show QR code / share link',
    'deck-btn-title': 'Change card deck',
    'name-btn-title': 'Change name',

    // Landing Page (index.html)
    'hero-subtitle': 'Planning poker for your team.',
    'tab-create': 'Create room',
    'tab-join': 'Join room',
    'tab-present': 'Present',
    'present-hint': 'Show an existing room on a big screen. You vote on your own device.',
    'present-create': 'No code yet? Create a room',
    'btn-present': 'Open presenter screen',
    'label-name': 'Your name',
    'label-room-name': 'Room name (optional)',
    'label-where-vote': 'Where will you be voting?',
    'mode-elsewhere': 'On my phone or another device',
    'mode-elsewhere-sub': 'This screen shows the QR code, and the cards later.',
    'mode-here': 'On this device',
    'mode-here-sub': 'You go straight into the room.',
    'label-deck': 'Card deck',
    'deck-standard': 'Standard — 0 1 2 3 4 5 6 8 12 16 24 32 40 ♾️ ❓ ☕',
    'deck-fibonacci': 'Fibonacci — 0 1 2 3 5 8 13 21 34 55 89 ❓ ☕',
    'deck-tshirt': 'T-Shirt — XS S M L XL XXL ❓ ☕',
    'deck-custom': 'Custom…',
    'label-custom-cards': 'Cards, separated by commas',
    'placeholder-custom-cards': '1, 2, 4, 8, 16, ❓',
    'btn-create': 'Create room',
    'label-room-code': 'Room code',
    'placeholder-code': 'ABC123',
    'btn-join': 'Join room',

    // Room Page (room.html) Modals
    'join-modal-title': 'Join the room',
    'modal-join-btn': 'Join room',
    'modal-back-btn': '← Back to start',
    'name-modal-title': 'Change name',
    'name-modal-label': 'New name',
    'name-modal-save': 'Save',
    'name-modal-cancel': 'Cancel',
    'confirm-modal-cancel': 'Cancel',
    'qr-modal-title': 'Invite others',
    'sm-qr-img-title': 'Click to enlarge',
    'qr-modal-img-title': 'Click QR code to close',
    'qr-copy-btn': 'Copy link',
    'qr-close-btn': 'Close',
    'deck-modal-title': 'Change card deck',
    'deck-modal-subtitle': 'All votes in this round will be cleared.',
    'deck-modal-label': 'Card deck',
    'deck-modal-custom-label': 'Cards, separated by commas',
    'deck-modal-save': 'Change',
    'deck-modal-cancel': 'Cancel',
    'options-btn-title': 'Settings',
    'options-modal-title': 'Settings',
    'options-label-name': 'Your name',
    'options-label-role': 'Your role',
    'options-label-claim': 'Scrum Master',
    'options-sub-claim': 'Take over the controls',
    'claim-sm-btn-text': 'Take over',
    'options-sub-claim-free': 'There is no Scrum Master yet',
    'claim-sm-btn-free': 'Become Scrum Master',
    'options-label-lang': 'Language / Taal',
    'options-label-theme': 'Theme',
    'options-sub-theme': 'Choose how the app looks',
    'options-label-confetti': 'Confetti',
    'options-sub-confetti': 'Celebration on unanimous vote',
    'confetti-btn-title': 'Toggle confetti',
    'confetti-on': 'On',
    'confetti-off': 'Off',
    'options-label-chaos': 'Disagreement alarm',
    'options-sub-chaos': 'Noise when nobody agrees',
    'chaos-btn-title': 'Toggle the disagreement alarm',
    'options-label-australia': 'Australia mode',
    'options-sub-australia': 'Everything upside down',
    'australia-btn-title': 'Toggle Australia mode',
    'options-version-label': 'Version',

    // Room Page UI
    'panel-title-participants': 'Participants',
    'voting-phase-title': 'Pick your estimate',
    'voting-phase-subtitle': 'Others only see your vote after the reveal.',
    'role-master': 'Scrum Master',
    'role-participant': 'Participant',
    'role-spectator': 'Spectator',
    'role-voter': 'Voter',
    'name-anonymous': 'Anonymous',
    'join-as-spectator': 'Watch only, no voting',
    'spectator-banner-title': 'You are watching as a spectator',
    'spectator-banner-sub': 'You will see the votes after the reveal.',
    'btn-switch-to-voter': 'Start voting',
    'btn-switch-to-spectator': 'Only watch',
    'toast-spectator-on': 'You are now watching, not voting 👁️',
    'toast-spectator-off': 'You are now voting 🃏',
    'user-you': '(you)',
    'participant-away-title': 'Temporarily offline, may reconnect',
    'presenter-join-title': 'Join in',
    'presenter-collapse-side': 'Collapse',
    'presenter-expand-side': 'Expand',
    'presenter-empty': 'Nobody yet. Whoever joins shows up here.',
    'presenter-lobby-title': 'Join with your phone',
    'presenter-lobby-hint': 'Scan the QR code. Not working? Go to {host} and enter this code:',
    'presenter-lobby-start': 'The round starts as soon as someone picks a card.',
    'presenter-table-title': 'At the table',
    'waiting-voted': 'has voted',
    'waiting-pending': 'has not voted yet',
    'presenter-closed': 'This room no longer exists.',
    'vote-status-text-init': 'Not voted yet',
    'results-phase-title': 'Results',
    'flow:results-phase-title': 'All connected',
    'flow:voting-phase-title': 'Send in your estimate',
    'flow:vote-status-picked': 'Sent ✓',
    'flow:vote-status-text-init': 'Nothing sent yet',
    'sm-section-progress': 'Progress',
    'sm-section-actions': 'Actions',
    'sm-reveal-btn': 'Reveal',
    'sm-reset-btn': 'New round',
    'next-round-btn': 'Next round',
    'qa-suggestion': 'Suggestion',
    'qa-suggestion-title': 'Suggestion based on the votes',
    'card-infinite': 'Too big',
    'card-unknown': 'Unsure',
    'card-break': 'Break',
    'aria-vote-special': 'Vote {val}, {meaning}',
    'history-title': 'Rounds so far',
    'history-sub': 'View and copy the outcomes',
    'history-open': 'View',
    'history-empty': 'No rounds yet. The outcome appears here after the first reveal.',
    'history-round': 'Round {n}',
    'history-stats': 'Average {avg}, median {median}',
    'history-copy': 'Copy as a table',
    'history-copied': 'Rounds copied ✓',
    'history-col-round': 'Round',
    'history-col-issue': 'Issue',
    'history-col-average': 'Average',
    'history-col-median': 'Median',
    'history-col-votes': 'Votes',
    'sm-reveal-partial': 'Reveal ({voted}/{total})',
    'shortcut-reveal-title': 'Reveal (shortcut: R)',
    'shortcut-reset-title': 'New round (shortcut: N)',
    'verdict-same': 'All estimates are the same',
    'verdict-close': 'Close together: {low} and {high}',
    'verdict-spread': 'From {low} to {high}. Ask the lowest and the highest to explain.',
    'announce-reveal': 'The cards are on the table.',
    'late-vote-btn': 'Vote after all',
    'join-closed-sub': 'Ask for a new link or QR code.',
    'options-group-you': 'You',
    'options-group-room': 'For the whole room',
    'options-group-screen': 'On this screen',
    'options-group-device': 'On this device',
    'options-group-extras': 'For fun',
    'sm-reveal-label': 'Reveal',
    'sm-reset-label': 'New round',
    'sm-auto-reveal': 'Auto-reveal',
    'sm-auto-reveal-title': 'Reveal automatically once everyone has voted',
    'toast-auto-reveal-on': 'Auto-reveal is on',
    'toast-auto-reveal-off': 'Auto-reveal is off',
    'sm-section-deck': 'Card deck',
    'sm-change-deck-btn': 'Change card deck',
    'sm-section-invite': 'Invite',
    'qr-placeholder': 'Loading…',
    'sm-copy-link-btn': 'Copy link',

    // Dynamic & Toasts
    'toast-new-round': 'New round started',
    'toast-new-round-by': '{name} started a new round',
    'undo-btn': 'Undo',
    'toast-total-disagreement': '🔥 Nobody agrees. Nobody. Good luck with that.',
    'toast-jackpot': '🎰 The machine says: {card}',
    'toast-code-copied': 'Room code {id} copied ✓',
    'toast-min-cards': 'Enter at least two cards, separated by commas',
    'toast-name-empty': 'Enter your name',
    'toast-name-updated': 'Name changed ✓',
    'toast-sm-promoted': 'You are now the Scrum Master 👑',
    'toast-kicked': 'You have been removed from the room.',
    'toast-superseded': 'This room is now open in another tab.',
    'toast-kicked-success': '{name} has been removed from the room.',
    'confirm-kick': '{name} leaves the room and has to join again to vote.',
    'confirm-kick-title': 'Remove participant?',
    'confirm-kick-ok': 'Remove',
    'btn-kick-title': 'Remove {name} from the room',
    'toast-disconnect': 'Connection lost. Trying to reconnect…',
    'toast-reconnected': 'Reconnected ✓',
    'toast-room-not-found': 'Room {id} was not found. Check the code.',
    'toast-room-not-found-generic': 'Room not found. Check the code.',
    'toast-enter-name': 'Enter your name',
    'toast-enter-code': 'Enter the room code',
    'toast-qr-loading': 'The QR code is still loading. Try again shortly.',
    'toast-link-not-ready': 'The link is not ready yet. Try again shortly.',
    'toast-link-copied': 'Link copied ✓',
    'toast-server-offline': 'The server is not responding. Check your connection and try again.',
    'toast-rate-limit': 'Too many actions. Please wait a second.',
    'toast-server-full': 'No room can be created right now. Try again shortly.',
    'toast-rooms-limit': 'The server has reached its room limit. Try again later.',
    'toast-room-full': 'This room is full.',
    'toast-screens-full': 'Too many presenter screens are already watching this room.',
    'toast-generic-error': 'Something went wrong. Please try again.',

    // Stats & Dynamic texts
    'stat-average': 'Average',
    'stat-median': 'Median',
    'stat-other': 'Other',
    'stat-distribution': 'Distribution',
    'qa-label': 'For the issue',
    'qa-edit-btn': 'Edit',
    'qa-template-title': 'Text for the issue',
    'toast-qa-copied': 'Copied:',
    'qa-template-reset': 'Reset',
    'qa-template-hint': '{value} becomes the chosen card. One command per line. Saved on this device.',
    'qa-no-value': '—',
    'qa-copy-for-issue': 'Copy for issue',
    'qa-group-title': 'Copy the GitLab quick actions for the chosen card, to paste into the issue',
    'toast-qa-template-saved': 'Text saved ✓',
    'vote-status-picked': 'Voted ✓',
    'vote-status-waiting': 'Your vote goes through once you are back online',
    'toast-vote-too-late': 'Your vote came too late: the cards were already shown.',
    'progress-text': '{voted} / {total} voted',
    'story-label': 'Current issue:',
    'story-empty': 'No issue yet',
    'story-placeholder': 'e.g., Login refactor (#104)',
    'story-btn-save': 'Save',
    'story-add': 'Fill in',
    'story-option-title': 'Current issue',
    'story-option-sub': 'Show above the cards what you are voting on',
    'leave-btn-title': 'Leave room',
    'confirm-leave-room': 'You can come back with the same link or room code.',
    'confirm-leave-title': 'Leave the room?',
    'confirm-leave-ok': 'Leave',
    'claim-sm-title': 'Become Scrum Master',
    'confirm-claim-sm': 'You can then reveal, start a new round and remove participants from this device.',
    'confirm-claim-title': 'Become Scrum Master?',
    'transfer-sm-title': 'Make {name} the Scrum Master',
    'confirm-transfer-sm': '{name} becomes Scrum Master and gets the controls. You stay in the room.',
    'confirm-transfer-title': 'Hand over the role?',
    'confirm-transfer-ok': 'Hand over',
    'btn-creating': 'Creating room…',
    'btn-continuing': 'Opening room…',
    'story-saved': 'Issue saved ✓',
    'story-cleared': 'Issue cleared ✓',
    'qr-not-available': 'Could not load the QR code',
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
    'aria-vote-card': 'Vote {val}',
    'aria-online': 'Connected participants',
    'aria-stats': 'Statistics',
    'aria-host-panel': 'Scrum Master controls',
    'aria-qa-value': 'Card',
    'room-code-title': 'Copy room code',
    'story-clear-title': 'Clear issue',
    'placeholder-name': 'e.g., Alice',
    'placeholder-room-name': 'e.g., Sprint 42 Planning'
  }
};

/** @returns {'nl'|'en'} */
export function getLang() {
  return localStorage.getItem('scrum_lang') || 'nl';
}

/**
 * A theme can reword a few strings: a `<theme>:<key>` entry wins over `<key>`
 * while that theme is on. Only Flow does this, and its dark variant uses the
 * same texts (THEME_VOICE). Own-property lookups only, so a theme name like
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
 * The match is on a substring, so rewording a message in `src/` can break it
 * without an error. tests/serverMessages.test.js guards that. Add a case there
 * for every new message.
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

  for (const attr of ['placeholder', 'title', 'aria-label']) {
    document.querySelectorAll(`[data-i18n-${attr}]`).forEach(el => {
      el.setAttribute(attr, t(el.getAttribute(`data-i18n-${attr}`)));
    });
  }

  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) {
    langBtn.textContent = lang === 'nl' ? 'NL' : 'EN';
    langBtn.setAttribute('title', lang === 'nl' ? 'Taal: Nederlands (Klik voor Engels)' : 'Language: English (Click for Dutch)');
  }
}

/**
 * Initialize language toggle button and bind event listener.
 */
export function initI18n() {
  applyI18n();

  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) {
    langBtn.addEventListener('click', () => {
      const nextLang = getLang() === 'nl' ? 'en' : 'nl';
      localStorage.setItem('scrum_lang', nextLang);
      applyI18n();
      window.dispatchEvent(new CustomEvent('lang-changed', { detail: nextLang }));
    });
  }

  // Themed wording (see themed()) follows a theme switch the same way it
  // follows a language switch: the pages re-render on 'lang-changed'.
  window.addEventListener('theme-changed', () => {
    applyI18n();
    window.dispatchEvent(new CustomEvent('lang-changed', { detail: getLang() }));
  });
}
