// The fonts the editor and the AI designer engrave with.
//   SITE   - the ten fonts of "סוג כתב" on the product pages (label = the exact option text).
//            Since 25.12.2026 all are free/open fonts. The file names in the custom-fonts
//            repo stayed as they were, because the 2all page template points at them:
//            see custom-fonts/README.md for what is really inside each file.
//            was = the option's name until 25.12.2026; both names are recognised.
//   GOOGLE - a tested selection from Google Fonts ("עוד גופנים" in the editor)
// Every Google font here is a fixed-weight TTF at a pinned version, checked with
// the engine: all letters, digits and punctuation exist, and overlapping
// strokes merge into clean outlines. To add one: an @expo-google-fonts/<name>
// package, the path of its TTF, and a test run through the engine.
(function (root) {
  const SITE_BASE = 'https://danharita.github.io/custom-fonts/';
  const GOOGLE_BASE = 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/';
  const SITE = [
    { id: 'david', label: 'דפוס קלאסי', was: 'דפוס דוד', file: 'DAVID.TTF' },
    { id: 'stam', label: 'תנכי', was: 'גוטמן סתם', file: 'STAM.TTF' },
    { id: 'ktavyad', label: 'כתב יד', file: 'KTAVYADCLM-BOLDITALIC.OTF' },
    { id: 'anka', label: 'כתב יד אנקה', file: 'ANKACLM-BOLD.OTF' },
    { id: 'gyad', label: 'גברת לוין', was: 'גוטמן ברש', file: 'GYADBR.TTF' },
    { id: 'en1', label: 'English 1', file: 'Times New Roman Bold.ttf', en: true },
    { id: 'en2', label: 'English 2', file: 'Lucida Calligraphy Font.ttf', en: true },
    { id: 'en3', label: 'English 3', file: 'Goldie Boxing.ttf', en: true },
    { id: 'en4', label: 'English 4 (כתב מחובר)', file: 'Madina.ttf', en: true },
    { id: 'en5', label: 'English 5', was: 'English 5 Segoe', file: 'segoepr.ttf', en: true },
  ];
  // id, family, language, style, file, smallest letter in mm (decorated letters
  // lose their detail when small). Chosen so that no two look alike.
  const GOOGLE = [
    ['g_suez_one', 'Suez One', 'he', 'print', 'suez-one@0.4.1/400Regular/SuezOne_400Regular.ttf'],
    ['g_heebo', 'Heebo', 'he', 'print', 'heebo@0.4.2/700Bold/Heebo_700Bold.ttf'],
    ['g_varela_round', 'Varela Round', 'he', 'print', 'varela-round@0.4.1/400Regular/VarelaRound_400Regular.ttf'],
    ['g_fredoka', 'Fredoka', 'he', 'print', 'fredoka@0.4.1/600SemiBold/Fredoka_600SemiBold.ttf'],
    ['g_karantina', 'Karantina', 'he', 'print', 'karantina@0.4.1/700Bold/Karantina_700Bold.ttf'],
    ['g_handjet', 'Handjet', 'he', 'print', 'handjet@0.4.3/600SemiBold/Handjet_600SemiBold.ttf'],
    ['g_frank_ruhl_libre', 'Frank Ruhl Libre', 'he', 'serif', 'frank-ruhl-libre@0.4.1/700Bold/FrankRuhlLibre_700Bold.ttf'],
    ['g_bellefair', 'Bellefair', 'he', 'serif', 'bellefair@0.4.1/400Regular/Bellefair_400Regular.ttf'],
    ['g_noto_rashi_hebrew', 'Noto Rashi Hebrew', 'he', 'serif', 'noto-rashi-hebrew@0.4.2/600SemiBold/NotoRashiHebrew_600SemiBold.ttf'],
    ['h_shira', 'Harita Shira', 'he', 'hand', SITE_BASE + 'HaritaShira-Regular.ttf', 5],   // our own, drawn from scratch (custom-fonts/tools)
    ['g_playpen_sans_hebrew', 'Playpen Sans Hebrew', 'he', 'hand', 'playpen-sans-hebrew@0.4.1/600SemiBold/PlaypenSansHebrew_600SemiBold.ttf'],
    ['g_amatic_sc', 'Amatic SC', 'he', 'hand', 'amatic-sc@0.4.2/700Bold/AmaticSC_700Bold.ttf'],
    ['g_rubik_bubbles', 'Rubik Bubbles', 'he', 'print', 'rubik-bubbles@0.4.0/400Regular/RubikBubbles_400Regular.ttf', 8],
    ['g_rubik_wet_paint', 'Rubik Wet Paint', 'he', 'print', 'rubik-wet-paint@0.4.0/400Regular/RubikWetPaint_400Regular.ttf', 8],
    ['g_rubik_gemstones', 'Rubik Gemstones', 'he', 'print', 'rubik-gemstones@0.4.0/400Regular/RubikGemstones_400Regular.ttf', 8],
    ['g_rubik_marker_hatch', 'Rubik Marker Hatch', 'he', 'print', 'rubik-marker-hatch@0.4.0/400Regular/RubikMarkerHatch_400Regular.ttf', 8],
    ['g_great_vibes', 'Great Vibes', 'en', 'script', 'great-vibes@0.4.1/400Regular/GreatVibes_400Regular.ttf'],
    ['h_bella', 'Harita Bella', 'en', 'script', SITE_BASE + 'HaritaBella-Regular.ttf', 7],   // our own: Ephesis capitals + Carattere small letters
    ['g_dancing_script', 'Dancing Script', 'en', 'script', 'dancing-script@0.4.2/700Bold/DancingScript_700Bold.ttf'],
    ['g_pacifico', 'Pacifico', 'en', 'script', 'pacifico@0.4.1/400Regular/Pacifico_400Regular.ttf'],
    ['g_lobster', 'Lobster', 'en', 'script', 'lobster@0.4.1/400Regular/Lobster_400Regular.ttf'],
    ['g_kaushan_script', 'Kaushan Script', 'en', 'script', 'kaushan-script@0.4.1/400Regular/KaushanScript_400Regular.ttf'],
    ['g_sacramento', 'Sacramento', 'en', 'script', 'sacramento@0.4.1/400Regular/Sacramento_400Regular.ttf'],
    ['g_shadows_into_light', 'Shadows Into Light', 'en', 'script', 'shadows-into-light@0.4.1/400Regular/ShadowsIntoLight_400Regular.ttf'],
    ['g_permanent_marker', 'Permanent Marker', 'en', 'script', 'permanent-marker@0.4.0/400Regular/PermanentMarker_400Regular.ttf'],
    ['g_cinzel_decorative', 'Cinzel Decorative', 'en', 'serif', 'cinzel-decorative@0.4.1/700Bold/CinzelDecorative_700Bold.ttf'],
    ['g_abril_fatface', 'Abril Fatface', 'en', 'serif', 'abril-fatface@0.4.1/400Regular/AbrilFatface_400Regular.ttf'],
    ['g_bebas_neue', 'Bebas Neue', 'en', 'print', 'bebas-neue@0.4.1/400Regular/BebasNeue_400Regular.ttf'],
    ['g_montserrat', 'Montserrat', 'en', 'print', 'montserrat@0.4.2/700Bold/Montserrat_700Bold.ttf'],
    ['g_righteous', 'Righteous', 'en', 'print', 'righteous@0.4.1/400Regular/Righteous_400Regular.ttf'],
    ['g_comfortaa', 'Comfortaa', 'en', 'print', 'comfortaa@0.4.2/700Bold/Comfortaa_700Bold.ttf'],
    ['g_orbitron', 'Orbitron', 'en', 'print', 'orbitron@0.4.2/700Bold/Orbitron_700Bold.ttf'],
    ['g_black_ops_one', 'Black Ops One', 'en', 'print', 'black-ops-one@0.4.1/400Regular/BlackOpsOne_400Regular.ttf'],
    ['g_bangers', 'Bangers', 'en', 'print', 'bangers@0.4.1/400Regular/Bangers_400Regular.ttf'],
    ['g_ribeye', 'Ribeye', 'en', 'serif', 'ribeye@0.4.1/400Regular/Ribeye_400Regular.ttf'],   // the closest free one to Algerian
    ['h_saloon', 'Harita Saloon', 'en', 'serif', SITE_BASE + 'HaritaSaloon-Regular.ttf', 8],   // our own: Ribeye with an engraving shadow (custom-fonts/tools/shade.py)
    ['g_rye', 'Rye', 'en', 'serif', 'rye@0.4.1/400Regular/Rye_400Regular.ttf', 6],
    ['g_manufacturing_consent', 'Manufacturing Consent', 'en', 'serif', 'manufacturing-consent@0.4.0/400Regular/ManufacturingConsent_400Regular.ttf', 7],   // Old English
    ['g_pirata_one', 'Pirata One', 'en', 'serif', 'pirata-one@0.4.1/400Regular/PirataOne_400Regular.ttf'],
    ['g_uncial_antiqua', 'Uncial Antiqua', 'en', 'serif', 'uncial-antiqua@0.4.1/400Regular/UncialAntiqua_400Regular.ttf'],
    ['g_marck_script', 'Marck Script', 'ru', 'script', 'marck-script@0.4.1/400Regular/MarckScript_400Regular.ttf'],
    ['g_caveat', 'Caveat', 'ru', 'script', 'caveat@0.4.2/700Bold/Caveat_700Bold.ttf'],
    ['g_bad_script', 'Bad Script', 'ru', 'script', 'bad-script@0.4.1/400Regular/BadScript_400Regular.ttf'],
    ['g_shantell_sans', 'Shantell Sans', 'ru', 'script', 'shantell-sans@0.4.1/600SemiBold/ShantellSans_600SemiBold.ttf'],
    ['g_playfair_display', 'Playfair Display', 'ru', 'serif', 'playfair-display@0.4.2/700Bold/PlayfairDisplay_700Bold.ttf'],
    ['g_oswald', 'Oswald', 'ru', 'print', 'oswald@0.4.2/600SemiBold/Oswald_600SemiBold.ttf'],
    ['g_ruslan_display', 'Ruslan Display', 'ru', 'serif', 'ruslan-display@0.4.1/400Regular/RuslanDisplay_400Regular.ttf'],
    ['g_cairo', 'Cairo', 'ar', 'print', 'cairo@0.4.2/700Bold/Cairo_700Bold.ttf'],
    ['g_amiri', 'Amiri', 'ar', 'serif', 'amiri@0.4.1/700Bold/Amiri_700Bold.ttf'],
    ['g_aref_ruqaa', 'Aref Ruqaa', 'ar', 'hand', 'aref-ruqaa@0.4.1/700Bold/ArefRuqaa_700Bold.ttf'],
    ['g_noto_nastaliq_urdu', 'Noto Nastaliq Urdu', 'ar', 'hand', 'noto-nastaliq-urdu@0.4.2/700Bold/NotoNastaliqUrdu_700Bold.ttf'],
    ['g_playpen_sans_arabic', 'Playpen Sans Arabic', 'ar', 'hand', 'playpen-sans-arabic@0.4.1/600SemiBold/PlaypenSansArabic_600SemiBold.ttf'],
    ['g_marhey', 'Marhey', 'ar', 'hand', 'marhey@0.4.2/600SemiBold/Marhey_600SemiBold.ttf'],
    ['g_katibeh', 'Katibeh', 'ar', 'serif', 'katibeh@0.4.1/400Regular/Katibeh_400Regular.ttf'],
    ['g_lemonada', 'Lemonada', 'ar', 'print', 'lemonada@0.4.2/600SemiBold/Lemonada_600SemiBold.ttf'],
    ['g_lalezar', 'Lalezar', 'ar', 'print', 'lalezar@0.4.1/400Regular/Lalezar_400Regular.ttf'],
    ['g_reem_kufi', 'Reem Kufi', 'ar', 'print', 'reem-kufi@0.4.2/700Bold/ReemKufi_700Bold.ttf'],
    ['g_kufam', 'Kufam', 'ar', 'print', 'kufam@0.4.1/700Bold/Kufam_700Bold.ttf'],
    ['g_badeen_display', 'Badeen Display', 'ar', 'print', 'badeen-display@0.4.0/400Regular/BadeenDisplay_400Regular.ttf'],
  ];
  // Offered for a few hours on 24.12.2026 and dropped as too alike. Still
  // loadable, so drafts and designs made with them keep working.
  const DROPPED = [
    ['g_gveret_levin', 'Gveret Levin', 'he', 'hand', 'gveret-levin@0.4.0/400Regular/GveretLevin_400Regular.ttf'],   // now the site font "גברת לוין"
    ['g_solitreo', 'Solitreo', 'he', 'hand', 'solitreo@0.4.0/400Regular/Solitreo_400Regular.ttf'],
    ['g_secular_one', 'Secular One', 'he', 'print', 'secular-one@0.4.1/400Regular/SecularOne_400Regular.ttf'],
    ['g_rubik', 'Rubik', 'he', 'print', 'rubik@0.4.2/600SemiBold/Rubik_600SemiBold.ttf'],
    ['g_assistant', 'Assistant', 'he', 'print', 'assistant@0.4.1/700Bold/Assistant_700Bold.ttf'],
    ['g_alef', 'Alef', 'he', 'print', 'alef@0.4.1/700Bold/Alef_700Bold.ttf'],
    ['g_david_libre', 'David Libre', 'he', 'serif', 'david-libre@0.4.1/700Bold/DavidLibre_700Bold.ttf'],
    ['g_bona_nova', 'Bona Nova', 'he', 'serif', 'bona-nova@0.4.1/700Bold/BonaNova_700Bold.ttf'],
    ['g_noto_serif_hebrew', 'Noto Serif Hebrew', 'he', 'serif', 'noto-serif-hebrew@0.4.2/700Bold/NotoSerifHebrew_700Bold.ttf'],
    ['g_miriam_libre', 'Miriam Libre', 'he', 'print', 'miriam-libre@0.4.1/700Bold/MiriamLibre_700Bold.ttf'],
    ['g_allura', 'Allura', 'en', 'script', 'allura@0.4.2/400Regular/Allura_400Regular.ttf'],
    ['g_parisienne', 'Parisienne', 'en', 'script', 'parisienne@0.4.1/400Regular/Parisienne_400Regular.ttf'],
    ['g_satisfy', 'Satisfy', 'en', 'script', 'satisfy@0.4.1/400Regular/Satisfy_400Regular.ttf'],
    ['g_alex_brush', 'Alex Brush', 'en', 'script', 'alex-brush@0.4.1/400Regular/AlexBrush_400Regular.ttf'],
    ['g_cookie', 'Cookie', 'en', 'script', 'cookie@0.4.1/400Regular/Cookie_400Regular.ttf'],
    ['g_courgette', 'Courgette', 'en', 'script', 'courgette@0.4.1/400Regular/Courgette_400Regular.ttf'],
    ['g_tangerine', 'Tangerine', 'en', 'script', 'tangerine@0.4.1/700Bold/Tangerine_700Bold.ttf'],
    ['g_yellowtail', 'Yellowtail', 'en', 'script', 'yellowtail@0.4.1/400Regular/Yellowtail_400Regular.ttf'],
    ['g_pinyon_script', 'Pinyon Script', 'en', 'script', 'pinyon-script@0.4.1/400Regular/PinyonScript_400Regular.ttf'],
    ['g_italianno', 'Italianno', 'en', 'script', 'italianno@0.4.1/400Regular/Italianno_400Regular.ttf'],
    ['g_cinzel', 'Cinzel', 'en', 'serif', 'cinzel@0.4.2/700Bold/Cinzel_700Bold.ttf'],
    ['g_cormorant_garamond', 'Cormorant Garamond', 'en', 'serif', 'cormorant-garamond@0.4.1/700Bold/CormorantGaramond_700Bold.ttf'],
    ['g_merriweather', 'Merriweather', 'en', 'serif', 'merriweather@0.4.2/700Bold/Merriweather_700Bold.ttf'],
    ['g_eb_garamond', 'EB Garamond', 'en', 'serif', 'eb-garamond@0.4.3/600SemiBold/EBGaramond_600SemiBold.ttf'],
    ['g_anton', 'Anton', 'en', 'print', 'anton@0.4.2/400Regular/Anton_400Regular.ttf'],
    ['g_poppins', 'Poppins', 'en', 'print', 'poppins@0.4.1/600SemiBold/Poppins_600SemiBold.ttf'],
    ['g_raleway', 'Raleway', 'en', 'print', 'raleway@0.4.2/700Bold/Raleway_700Bold.ttf'],
    ['g_stardos_stencil', 'Stardos Stencil', 'en', 'print', 'stardos-stencil@0.4.0/700Bold/StardosStencil_700Bold.ttf'],
    ['g_medievalsharp', 'MedievalSharp', 'en', 'serif', 'medievalsharp@0.4.1/400Regular/MedievalSharp_400Regular.ttf'],
  ];
  // Fonts per language, in the order they are shown. A font may serve two.
  const RUSSIAN = ['g_great_vibes', 'g_marck_script', 'g_caveat', 'g_pacifico', 'g_lobster', 'g_bad_script', 'g_shantell_sans', 'g_montserrat', 'g_playfair_display', 'g_comfortaa', 'g_oswald', 'g_amatic_sc', 'g_ruslan_display'];
  const ARABIC = ['g_cairo', 'g_amiri', 'g_aref_ruqaa', 'g_noto_nastaliq_urdu', 'g_playpen_sans_arabic', 'g_marhey', 'g_katibeh', 'g_lemonada', 'g_lalezar', 'g_reem_kufi', 'g_kufam', 'g_badeen_display'];
  // The site has no option for these, so the closest "סוג כתב" is ticked and
  // the real name goes into the notes.
  const NEAR = { 'he-print': 'דפוס קלאסי', 'he-serif': 'תנכי', 'he-hand': 'כתב יד', 'en-script': 'English 4 (כתב מחובר)', 'en-serif': 'English 1', 'en-print': 'English 1',
    'ru-script': 'English 1', 'ru-serif': 'English 1', 'ru-print': 'English 1', 'ar-serif': 'דפוס קלאסי', 'ar-hand': 'דפוס קלאסי', 'ar-print': 'דפוס קלאסי' };
  const FONTS = SITE.map(f => Object.assign({ url: SITE_BASE + f.file.split('/').map(encodeURIComponent).join('/') + '?v=2' }, f))
    .concat(GOOGLE.concat(DROPPED).map(([id, label, lang, kind, file, minMm]) => ({
      id, label, en: lang === 'en', kind, google: true, minMm: minMm || 0, near: NEAR[lang + '-' + kind], url: /^https:/.test(file) ? file : GOOGLE_BASE + file,
      lang, ru: RUSSIAN.indexOf(id) + 1, ar: ARABIC.indexOf(id) + 1,   // 0 = not for that language, else its place
      rtlKern: id === 'h_shira',
      dropped: DROPPED.some(d => d[0] === id),
    })));
  if (typeof module === 'object' && module.exports) module.exports = FONTS;
  else root.DH_FONTS = FONTS;
}(typeof self !== 'undefined' ? self : this));
